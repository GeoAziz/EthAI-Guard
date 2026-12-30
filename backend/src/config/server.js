function getServerConfig(env = process.env) {
  return {
    allowedOrigins: (env.ALLOWED_ORIGINS || '')
      .split(',')
      .map(origin => origin.trim())
      .filter(Boolean),
    jsonLimit: env.JSON_LIMIT || '1mb',
    trustProxy: env.TRUST_PROXY === '1',
    rateWindowMs: Number(env.RATE_WINDOW_MS || 60_000),
    rateMax: Number(env.RATE_MAX || 60),
    analyzeCacheTtlMs: Number(env.ANALYZE_CACHE_TTL_MS || 5 * 60 * 1000),
    modelOutputCacheTtlMs: Number(env.MODEL_OUTPUT_CACHE_TTL_MS || 15 * 60 * 1000),
    mongoUrl: env.MONGO_URL || 'mongodb://mongo:27017/ethixai',
    useInMemory: env.NODE_ENV === 'test' || env.USE_IN_MEMORY_DB === '1',
  };
}

module.exports = { getServerConfig };
