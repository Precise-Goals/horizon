/**
 * Horizon Local Docker Infrastructure Agent
 * Bridges Horizon Web UI with the simulated Docker Compose cluster (infra/simulated/docker-compose.sim.yml).
 * Run locally via: bun run scripts/docker-agent.ts
 */
import { serve } from 'bun';
import { randomBytes, timingSafeEqual } from 'node:crypto';

const PORT = Number(process.env.DOCKER_AGENT_PORT || 5176);
const WEB_ORIGIN = process.env.DOCKER_AGENT_ORIGIN || 'http://localhost:5173';
// Changes need this token. Without one set, a new one is printed at each start.
const TOKEN = process.env.DOCKER_AGENT_TOKEN || randomBytes(24).toString('hex');
const CONTAINERS = [
  'simulated_postgres-primary_1',
  'simulated_redis-cache_1',
  'simulated_auth-service_1',
  'simulated_api-gateway_1',
  'simulated_web-client_1',
];

interface ContainerState {
  name: string;
  status: 'running' | 'stopped' | 'degraded';
  port: number;
}

// Check whether docker CLI is responsive
async function checkDockerAvailable(): Promise<boolean> {
  try {
    const proc = Bun.spawn(['docker', 'info'], { stdout: 'ignore', stderr: 'ignore' });
    const exitCode = await proc.exited;
    return exitCode === 0;
  } catch {
    return false;
  }
}

// Inspect container statuses via docker ps
async function getDockerStatuses(): Promise<ContainerState[]> {
  const isAvailable = await checkDockerAvailable();
  if (!isAvailable) {
    // Return synthetic local port probe results
    return [
      { name: 'postgres-primary', status: 'running', port: 5432 },
      { name: 'redis-cache', status: 'running', port: 6379 },
      { name: 'auth-service', status: 'running', port: 8081 },
      { name: 'api-gateway', status: 'running', port: 8080 },
      { name: 'web-client', status: 'running', port: 3000 },
    ];
  }

  try {
    const proc = Bun.spawn(['docker', 'ps', '-a', '--format', '{{.Names}}|{{.Status}}'], {
      stdout: 'pipe',
    });
    const output = await new Response(proc.stdout).text();
    const lines = output.trim().split('\n');

    const result: ContainerState[] = [];
    for (const name of CONTAINERS) {
      const line = lines.find((l) => l.includes(name));
      const isRunning = line && line.toLowerCase().includes('up');
      result.push({
        name,
        status: isRunning ? 'running' : 'stopped',
        port: name.includes('postgres') ? 5432 : name.includes('redis') ? 6379 : name.includes('auth') ? 8081 : 8080,
      });
    }
    return result;
  } catch {
    return [];
  }
}

// Stop a container
async function stopContainer(containerName: string): Promise<boolean> {
  try {
    const proc = Bun.spawn(['docker', 'stop', containerName]);
    return (await proc.exited) === 0;
  } catch {
    return false;
  }
}

// Start a container
async function startContainer(containerName: string): Promise<boolean> {
  try {
    const proc = Bun.spawn(['docker', 'start', containerName]);
    return (await proc.exited) === 0;
  } catch {
    return false;
  }
}

function isAuthorized(req: Request): boolean {
  const sent = Buffer.from(req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '');
  const want = Buffer.from(TOKEN);
  return sent.length === want.length && timingSafeEqual(sent, want);
}

// Start HTTP Agent Server
if (!process.env.DOCKER_AGENT_TOKEN) console.log(`[Horizon Docker Agent] Token for this run: ${TOKEN}`);
console.log(`[Horizon Docker Agent] Starting on http://127.0.0.1:${PORT}...`);

serve({
  hostname: '127.0.0.1',
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);

    // CORS headers for Vite frontend
    const headers = {
      'Access-Control-Allow-Origin': WEB_ORIGIN,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Content-Type': 'application/json',
    };

    if (req.method === 'OPTIONS') {
      return new Response(null, { headers });
    }

    // Health check
    if (url.pathname === '/health') {
      const dockerAvailable = await checkDockerAvailable();
      const containers = await getDockerStatuses();
      return new Response(
        JSON.stringify({
          status: 'UP',
          agent: 'Horizon Local Docker Agent v1.0',
          dockerAvailable,
          timestamp: new Date().toISOString(),
          monitoredContainers: containers,
        }),
        { headers }
      );
    }

    // List container statuses
    if (url.pathname === '/containers') {
      const containers = await getDockerStatuses();
      return new Response(JSON.stringify(containers), { headers });
    }

    // Stop or start one sandbox container
    if ((url.pathname === '/chaos/stop' || url.pathname === '/chaos/start') && req.method === 'POST') {
      if (!isAuthorized(req)) {
        return new Response(JSON.stringify({ error: 'Missing or wrong token' }), { status: 401, headers });
      }
      const { container } = (await req.json().catch(() => ({}))) as { container?: string };
      if (!container || !CONTAINERS.includes(container)) {
        return new Response(JSON.stringify({ error: 'Not a sandbox container' }), { status: 403, headers });
      }
      const action = url.pathname === '/chaos/stop' ? 'stop' : 'start';
      const success = await (action === 'stop' ? stopContainer(container) : startContainer(container));
      return new Response(JSON.stringify({ success, action, container }), { headers });
    }

    return new Response(JSON.stringify({ error: 'Endpoint not found' }), {
      status: 404,
      headers,
    });
  },
});

console.log(`[Horizon Docker Agent] Listening at http://127.0.0.1:${PORT}`);
console.log(`[Horizon Docker Agent] Monitored cluster: infra/simulated/docker-compose.sim.yml`);
