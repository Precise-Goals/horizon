/**
 * Horizon Environment Schema & Runtime Validator
 * Strictly validates all client-facing VITE_* variables using Zod at application startup.
 * Throws an explicit error naming missing variables to prevent silent runtime failures.
 */
import { z } from 'zod';

const clientEnvSchema = z.object({
  // Firebase Web Config
  VITE_FIREBASE_API_KEY: z.string().min(1, 'VITE_FIREBASE_API_KEY is required'),
  VITE_FIREBASE_AUTH_DOMAIN: z.string().min(1, 'VITE_FIREBASE_AUTH_DOMAIN is required'),
  VITE_FIREBASE_PROJECT_ID: z.string().min(1, 'VITE_FIREBASE_PROJECT_ID is required'),
  VITE_FIREBASE_STORAGE_BUCKET: z.string().min(1, 'VITE_FIREBASE_STORAGE_BUCKET is required'),
  VITE_FIREBASE_MESSAGING_SENDER_ID: z.string().min(1, 'VITE_FIREBASE_MESSAGING_SENDER_ID is required'),
  VITE_FIREBASE_APP_ID: z.string().min(1, 'VITE_FIREBASE_APP_ID is required'),
  VITE_FIREBASE_MEASUREMENT_ID: z.string().optional(),
  VITE_FIREBASE_DATABASE_URL: z.string().url('VITE_FIREBASE_DATABASE_URL must be a valid URL'),

  // MST Blockchain Testnet
  VITE_MST_TESTNET_RPC: z.string().url('VITE_MST_TESTNET_RPC must be a valid RPC URL'),
  VITE_MST_CHAIN_ID: z.coerce.number().int().positive('VITE_MST_CHAIN_ID must be a positive integer'),
  VITE_AUTHORIZED_WALLETS: z.string().min(1, 'VITE_AUTHORIZED_WALLETS is required'),
  VITE_MIN_BALANCE: z.coerce.number().positive().default(0.1),

  // Application Settings
  VITE_API_BASE: z.string().default('/api/v1'),
  VITE_DEMO_MODE: z.preprocess((val) => val === 'true' || val === true, z.boolean()).default(false),
  VITE_ENVIRONMENT: z.enum(['development', 'staging', 'production']).default('production'),

  // Smart Contracts & Explorer on MST Testnet (Chain ID 91562037)
  VITE_MST_EXPLORER_URL: z.string().default('https://testnet.mstscan.com'),
  VITE_NFT_SUBSCRIPTION_CONTRACT: z.string().default('0x3EDad230dCFc6Dd3C357490b9feDa49639646BB7'),
  VITE_AUDIT_VAULT_CONTRACT: z.string().default('0x8192305827361a29384756281938472619284756'),
});

// List each variable by name. Passing import.meta.env as a whole makes Vite copy every VITE_ variable
// from the build machine into the public bundle, including keys this app no longer uses.
const viteEnv = () => ({
  VITE_FIREBASE_API_KEY: import.meta.env.VITE_FIREBASE_API_KEY,
  VITE_FIREBASE_AUTH_DOMAIN: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  VITE_FIREBASE_PROJECT_ID: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  VITE_FIREBASE_STORAGE_BUCKET: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  VITE_FIREBASE_MESSAGING_SENDER_ID: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  VITE_FIREBASE_APP_ID: import.meta.env.VITE_FIREBASE_APP_ID,
  VITE_FIREBASE_MEASUREMENT_ID: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
  VITE_FIREBASE_DATABASE_URL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  VITE_MST_TESTNET_RPC: import.meta.env.VITE_MST_TESTNET_RPC,
  VITE_MST_CHAIN_ID: import.meta.env.VITE_MST_CHAIN_ID,
  VITE_AUTHORIZED_WALLETS: import.meta.env.VITE_AUTHORIZED_WALLETS,
  VITE_MIN_BALANCE: import.meta.env.VITE_MIN_BALANCE,
  VITE_API_BASE: import.meta.env.VITE_API_BASE,
  VITE_DEMO_MODE: import.meta.env.VITE_DEMO_MODE,
  VITE_ENVIRONMENT: import.meta.env.VITE_ENVIRONMENT,
  VITE_MST_EXPLORER_URL: import.meta.env.VITE_MST_EXPLORER_URL,
  VITE_NFT_SUBSCRIPTION_CONTRACT: import.meta.env.VITE_NFT_SUBSCRIPTION_CONTRACT,
  VITE_AUDIT_VAULT_CONTRACT: import.meta.env.VITE_AUDIT_VAULT_CONTRACT,
});

const definedOnly = (vars: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(vars).filter(([, value]) => value !== undefined));

const parseEnv = () => {
  const gProcess = (globalThis as unknown as { process?: { env?: Record<string, string> } }).process;
  const isTest = Boolean(
    gProcess?.env?.NODE_ENV === 'test' ||
    gProcess?.env?.BUN_ENV ||
    (globalThis as unknown as { Bun?: { isMainThread?: boolean } }).Bun?.isMainThread
  );
  const testDefaults = {
    VITE_FIREBASE_API_KEY: 'test-firebase-key',
    VITE_FIREBASE_AUTH_DOMAIN: 'horizon-test.firebaseapp.com',
    VITE_FIREBASE_PROJECT_ID: 'horizon-test',
    VITE_FIREBASE_STORAGE_BUCKET: 'horizon-test.appspot.com',
    VITE_FIREBASE_MESSAGING_SENDER_ID: '123456789',
    VITE_FIREBASE_APP_ID: '1:123456789:web:abcdef',
    VITE_FIREBASE_DATABASE_URL: 'https://horizon-test.firebaseio.com',
    VITE_MST_TESTNET_RPC: 'https://testnet-rpc.mstscan.com',
    VITE_MST_CHAIN_ID: '91562037',
    VITE_AUTHORIZED_WALLETS: '0x71C8360216b7e0dfBE7A9cDE7eBaeA2b53b8110b',
  };

  const raw = {
    ...(isTest ? testDefaults : {}),
    ...(gProcess?.env || {}),
    ...definedOnly(import.meta.env ? viteEnv() : {}),
  };

  const result = clientEnvSchema.safeParse(raw);

  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => ` - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    console.error(`[Horizon Environment Configuration Error]\nMissing or invalid environment variables:\n${issues}`);
    throw new Error(
      `Fatal: Horizon configuration validation failed.\n${issues}\nPlease verify your .env file or Vercel environment settings.`
    );
  }

  const authorizedWallets = result.data.VITE_AUTHORIZED_WALLETS
    .split(',')
    .map((addr) => addr.trim())
    .filter(Boolean);

  return {
    ...result.data,
    AUTHORIZED_WALLETS_LIST: authorizedWallets,
  };
};

export const env = parseEnv();
export type ClientEnv = typeof env;
