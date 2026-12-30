const { getServerConfig } = require('../config/server');

describe('server configuration', () => {
  it('normalizes environment settings and applies defaults', () => {
    expect(getServerConfig({
      ALLOWED_ORIGINS: ' https://app.example,https://admin.example ',
      JSON_LIMIT: '2mb',
      TRUST_PROXY: '1',
      RATE_WINDOW_MS: '30000',
      RATE_MAX: '25',
      ANALYZE_CACHE_TTL_MS: '120000',
      MODEL_OUTPUT_CACHE_TTL_MS: '600000',
      MONGO_URL: 'mongodb://localhost/test',
      NODE_ENV: 'test',
    })).toEqual({
      allowedOrigins: ['https://app.example', 'https://admin.example'],
      jsonLimit: '2mb',
      trustProxy: true,
      rateWindowMs: 30000,
      rateMax: 25,
      analyzeCacheTtlMs: 120000,
      modelOutputCacheTtlMs: 600000,
      mongoUrl: 'mongodb://localhost/test',
      useInMemory: true,
    });
  });

  it('uses the production database mode when in-memory storage is not requested', () => {
    const config = getServerConfig({ NODE_ENV: 'production' });

    expect(config.mongoUrl).toBe('mongodb://mongo:27017/ethixai');
    expect(config.useInMemory).toBe(false);
    expect(config.allowedOrigins).toEqual([]);
  });
});
