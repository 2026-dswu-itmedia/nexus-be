Object.assign(process.env, {
  NODE_ENV: 'test',
  DB_HOST: process.env.TEST_DB_HOST || '127.0.0.1',
  DB_PORT: process.env.TEST_DB_PORT || '3308',
  DB_USERNAME: process.env.TEST_DB_USERNAME || 'nexus_test',
  DB_PASSWORD: process.env.TEST_DB_PASSWORD || 'nexus-test-only',
  DB_DATABASE: process.env.TEST_DB_DATABASE || 'nexus_test',
  DB_SSL: 'false',
  SESSION_SECRET: 'test-only-secret-0123456789-abcdefghijklmnopqrstuvwxyz',
  SESSION_TTL_SECONDS: '7776000',
  COOKIE_SECURE: 'false',
  COOKIE_SAME_SITE: 'lax',
  CORS_ORIGINS: 'http://localhost:5173',
  SWAGGER_ENABLED: 'true',
  TRUST_PROXY_HOPS: '0',
  COUPON_NAME: '테스트 쿠폰',
  COUPON_BENEFIT_DESCRIPTION: '테스트 기념품',
  COUPON_ISSUANCE_STARTS_AT: new Date(Date.now() - 86400000).toISOString(),
  COUPON_ISSUANCE_ENDS_AT: new Date(Date.now() + 86400000).toISOString(),
  COUPON_EXPIRES_AT: new Date(Date.now() + 172800000).toISOString(),
});
if (!process.env.DB_DATABASE.endsWith('_test'))
  throw new Error('E2E requires a dedicated database ending in _test');
