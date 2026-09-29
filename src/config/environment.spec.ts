import { validateEnvironment } from './environment';

const valid = {
  SESSION_SECRET: 'a'.repeat(48),
  DB_PASSWORD: 'local-test',
  COUPON_NAME: 'coupon',
  COUPON_BENEFIT_DESCRIPTION: 'benefit',
  COUPON_ISSUANCE_STARTS_AT: '2026-11-20T00:00:00.000Z',
  COUPON_ISSUANCE_ENDS_AT: '2026-11-23T09:00:00.000Z',
  COUPON_EXPIRES_AT: '2026-11-23T09:00:00.000Z',
};

describe('Environment validation', () => {
  it('defaults to port 4000 and local cookies', () => {
    expect(validateEnvironment(valid)).toMatchObject({
      PORT: 4000,
      COOKIE_SECURE: false,
    });
  });
  it.each([
    { SESSION_SECRET: 'short' },
    { COOKIE_SAME_SITE: 'none', COOKIE_SECURE: 'false' },
    { NODE_ENV: 'production', COOKIE_SECURE: 'false' },
    { CORS_ORIGINS: '*' },
    { COUPON_ISSUANCE_ENDS_AT: '2026-11-19T00:00:00.000Z' },
    { DB_PORT: 'invalid' },
    { SESSION_TTL_SECONDS: '-1' },
  ])('rejects invalid configuration %j', (overrides) => {
    expect(() => validateEnvironment({ ...valid, ...overrides })).toThrow();
  });
});
