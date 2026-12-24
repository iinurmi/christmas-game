// All configuration comes from environment variables. See .env.example.
const env = process.env;

export function loadConfig() {
  const port = Number(env.PORT || 3200);
  return {
    port,
    host: env.HOST || '127.0.0.1',
    baseUrl: env.BASE_URL || `http://localhost:${port}`,
    trustProxy: ['1', 'true', 'yes'].includes(String(env.TRUST_PROXY || '').toLowerCase()),
  };
}
