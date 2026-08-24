function required(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export const env = {
  POCKETBASE_URL: required('POCKETBASE_URL', 'http://127.0.0.1:8090'),
  PB_ADMIN_EMAIL: process.env.PB_ADMIN_EMAIL ?? '',
  PB_ADMIN_PASSWORD: process.env.PB_ADMIN_PASSWORD ?? '',
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY ?? '',
  ANTHROPIC_MODEL: process.env.ANTHROPIC_MODEL ?? 'claude-sonnet-5',
  GENIUS_ACCESS_TOKEN: process.env.GENIUS_ACCESS_TOKEN ?? '',
  PORT: Number(process.env.PORT ?? 8787),
};
