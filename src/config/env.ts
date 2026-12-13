import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  JOLPICA_BASE_URL: z.url().default('https://api.jolpi.ca/ergast/f1'),
  USER_AGENT: z.string().min(1).default('DeskHub/0.1.0'),
  GSE_API_URL: z.url().default('https://treasury-bills.onrender.com'),
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\/.+/, 'must start with mongodb:// or mongodb+srv://'),
  ADMIN_PASSWORD_HASH: z.string().regex(/^scrypt:[A-Za-z0-9_-]{22}:[A-Za-z0-9_-]{86}$/, 'must be a valid scrypt hash'),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
});

export type Env = z.infer<typeof EnvSchema>;

function loadEnv(): Env {
  const result = EnvSchema.safeParse(process.env);

  if (!result.success) {
    // Names only: values may be secrets.
    console.error('Invalid environment variables:');
    for (const issue of result.error.issues) {
      console.error(`  ${issue.path.join('.')}: ${issue.message}`);
    }
    process.exit(1);
  }

  return result.data;
}

export const env = loadEnv();
