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

  // Application Settings
  VITE_API_BASE: z.string().default('/api/v1'),
  VITE_DEMO_MODE: z.preprocess((val) => val === 'true' || val === true, z.boolean()).default(false),
  // Sign in against the Horizon server instead of Firebase, for machines without internet
  VITE_OFFLINE_SIGN_IN: z.preprocess((val) => val === 'true' || val === true, z.boolean()).default(false),
  VITE_ENVIRONMENT: z.enum(['development', 'staging', 'production']).default('production'),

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
  VITE_API_BASE: import.meta.env.VITE_API_BASE,
  VITE_DEMO_MODE: import.meta.env.VITE_DEMO_MODE,
  VITE_OFFLINE_SIGN_IN: import.meta.env.VITE_OFFLINE_SIGN_IN,
  VITE_ENVIRONMENT: import.meta.env.VITE_ENVIRONMENT,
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

  return result.data;
};

export const env = parseEnv();
export type ClientEnv = typeof env;
