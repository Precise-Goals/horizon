/** Simulated services and YAML helpers for the Observability page. */
import {
  parseCustomDagYaml,
  validateAndCompilePipeline,
  type CustomNodeDefinition,
  type PipelineValidationResult,
} from '../engine/customDagPipeline';

export interface TelemetryPoint {
  time: string;
  latencyMs: number;
  errorRate: number;
  cpuPercent: number;
}

export interface ServiceProbe {
  id: string;
  name: string;
  type: string;
  status: 'healthy' | 'degraded' | 'down';
  latencyMs: number;
  errorRate: number;
  consecutiveMisses: number;
}

export const DEFAULT_PIPELINE_NAME = 'Default 7-service cluster';

export const DEFAULT_PROBES: ServiceProbe[] = [
  {
    id: 'db-primary',
    name: 'PostgreSQL Primary',
    type: 'database',
    status: 'healthy',
    latencyMs: 4.2,
    errorRate: 0.0,
    consecutiveMisses: 0,
  },
  { id: 'redis-cache', name: 'Redis Cache Master', type: 'cache', status: 'healthy', latencyMs: 1.8, errorRate: 0.0, consecutiveMisses: 0 },
  { id: 'kafka-queue', name: 'Kafka Event Bus', type: 'queue', status: 'healthy', latencyMs: 6.5, errorRate: 0.0, consecutiveMisses: 0 },
  {
    id: 'auth-service',
    name: 'OAuth2 / JWT Service',
    type: 'service',
    status: 'healthy',
    latencyMs: 14.1,
    errorRate: 0.0,
    consecutiveMisses: 0,
  },
  {
    id: 'payment-worker',
    name: 'Payment Worker',
    type: 'service',
    status: 'healthy',
    latencyMs: 18.4,
    errorRate: 0.0,
    consecutiveMisses: 0,
  },
  {
    id: 'api-gateway',
    name: 'Envoy API Gateway',
    type: 'ingress',
    status: 'healthy',
    latencyMs: 8.2,
    errorRate: 0.0,
    consecutiveMisses: 0,
  },
  { id: 'web-frontend', name: 'Client Portal', type: 'frontend', status: 'healthy', latencyMs: 22.0, errorRate: 0.0, consecutiveMisses: 0 },
];

export const DEFAULT_BLAST_RADIUS: Record<string, string[]> = {
  'db-primary': ['redis-cache', 'kafka-queue', 'auth-service', 'payment-worker', 'api-gateway', 'web-frontend'],
  'redis-cache': ['auth-service', 'api-gateway', 'web-frontend'],
  'kafka-queue': ['payment-worker', 'api-gateway', 'web-frontend'],
  'auth-service': ['api-gateway', 'web-frontend'],
  'payment-worker': ['api-gateway', 'web-frontend'],
  'api-gateway': ['web-frontend'],
  'web-frontend': [],
};

const HEALTHY_LATENCY: Record<string, number> = { database: 4.2, cache: 1.8, gateway: 8.5 };
export const healthyLatency = (type: string) => HEALTHY_LATENCY[type] ?? 14;

export const probesFor = (nodes: CustomNodeDefinition[]): ServiceProbe[] =>
  nodes.map((n) => ({
    id: n.id,
    name: n.name || n.id,
    type: n.type,
    status: 'healthy',
    latencyMs: healthyLatency(n.type),
    errorRate: 0,
    consecutiveMisses: 0,
  }));

export function compileYaml(yaml: string): PipelineValidationResult {
  try {
    return validateAndCompilePipeline(parseCustomDagYaml(yaml));
  } catch (err) {
    return {
      isValid: false,
      pipelineName: 'invalid',
      nodes: [],
      topologicalLevels: [],
      blastRadiusMap: {},
      cycleDetected: false,
      errors: [err instanceof Error ? err.message : String(err)],
      warnings: [],
    };
  }
}

export function getSavedOrStagedPipeline(): {
  yaml: string;
  name: string;
  validation: PipelineValidationResult;
  initialProbes: ServiceProbe[];
} | null {
  try {
    const stagedYaml = localStorage.getItem('horizon_staged_custom_dag_yaml');
    const stagedName = localStorage.getItem('horizon_staged_custom_dag_name');
    const activeYaml = localStorage.getItem('horizon_active_custom_dag_yaml');
    const activeName = localStorage.getItem('horizon_active_custom_dag_name');

    const yamlToUse = stagedYaml || activeYaml;
    const nameToUse = stagedName || activeName || 'Custom Infrastructure Pipeline';

    if (yamlToUse && yamlToUse.trim().length > 0) {
      const spec = parseCustomDagYaml(yamlToUse);
      const validation = validateAndCompilePipeline(spec);
      if (validation.isValid && validation.nodes.length > 0) {
        return {
          yaml: yamlToUse,
          name: nameToUse,
          validation,
          initialProbes: probesFor(validation.nodes),
        };
      }
    }
  } catch (err) {
    console.warn('[observability] Error retrieving custom pipeline:', err);
  }
  return null;
}

export const defaultRecoveryYaml = (incidentId?: string, target?: string) => `apiVersion: horizon.resilience/v1alpha1
kind: AutonomousRecoveryPlan
metadata:
 incidentId: "${incidentId ?? 'none'}"
 targetNode: "${target ?? 'db-primary'}"
 generatedAt: "${new Date().toISOString()}"
 algorithm: "Kahn-Topological-Sort-O(V+E)"
spec:
 governanceGate:
 required: true
 standard: "human-approval"
 recoveryTiers:
 - tier: 0
 name: "Foundational Storage & State"
 services:
 - id: "${target ?? 'db-primary'}"
 action: "promote_replica_and_pitr"
 healthProbe: "pg_isready -h localhost -p 5432"
 timeoutSeconds: 30
 - tier: 1
 name: "Caching & Event Bus"
 services:
 - id: "redis-cache"
 action: "purge_and_warm_sessions"
 healthProbe: "redis-cli ping"
 - id: "kafka-queue"
 action: "rebalance_consumer_groups"
 - tier: 2
 name: "Application Edge & Ingress"
 services:
 - id: "auth-service"
 action: "restart_jwt_verifier"
 - id: "api-gateway"
 action: "route_traffic_cutover"
 healthProbe: "curl -f http://localhost:8080/health"
`;
