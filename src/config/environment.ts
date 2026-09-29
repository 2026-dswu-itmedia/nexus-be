export function validateEnvironment(env: Record<string, unknown>) {
  const value = (key: string, fallback?: string): string => {
    const result = env[key] ?? fallback;
    if (typeof result !== 'string' || !result.trim()) {
      throw new Error(`${key} must be configured`);
    }
    return result;
  };
  const integer = (key: string, fallback: string, min: number, max: number) => {
    const result = Number(value(key, fallback));
    if (!Number.isSafeInteger(result) || result < min || result > max) {
      throw new Error(`${key} must be an integer between ${min} and ${max}`);
    }
    return result;
  };
  const boolean = (key: string, fallback: string) => {
    const result = value(key, fallback);
    if (!['true', 'false'].includes(result))
      throw new Error(`${key} must be true or false`);
    return result === 'true';
  };
  const date = (key: string) => {
    const result = value(key);
    if (
      !/^\d{4}-\d{2}-\d{2}T.*Z$/.test(result) ||
      !Number.isFinite(Date.parse(result))
    ) {
      throw new Error(`${key} must be an ISO 8601 UTC date`);
    }
    return result;
  };
  const nodeEnv = value('NODE_ENV', 'development');
  const secret = value('SESSION_SECRET');
  if (secret.length < 32 || secret.includes('replace-me'))
    throw new Error(
      'SESSION_SECRET must contain at least 32 random characters',
    );
  const sameSite = value('COOKIE_SAME_SITE', 'lax');
  if (!['lax', 'strict', 'none'].includes(sameSite))
    throw new Error('Invalid COOKIE_SAME_SITE');
  const secure = boolean(
    'COOKIE_SECURE',
    nodeEnv === 'production' ? 'true' : 'false',
  );
  if ((sameSite === 'none' || nodeEnv === 'production') && !secure)
    throw new Error('Secure cookies are required');
  const origins = value('CORS_ORIGINS', 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim());
  for (const origin of origins) {
    const url = new URL(origin);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin)
      throw new Error('CORS_ORIGINS must contain exact origins');
  }
  const starts = date('COUPON_ISSUANCE_STARTS_AT');
  const ends = date('COUPON_ISSUANCE_ENDS_AT');
  const expires = date('COUPON_EXPIRES_AT');
  if (
    Date.parse(starts) >= Date.parse(ends) ||
    Date.parse(ends) > Date.parse(expires)
  ) {
    throw new Error('Coupon dates must satisfy starts < ends <= expires');
  }
  const name = value('COUPON_NAME');
  const benefit = value('COUPON_BENEFIT_DESCRIPTION');
  if (name.length > 100 || benefit.length > 500)
    throw new Error('Coupon description exceeds database limits');
  return {
    ...env,
    NODE_ENV: nodeEnv,
    PORT: integer('PORT', '4000', 1, 65535),
    DB_HOST: value('DB_HOST', 'localhost'),
    DB_PORT: integer('DB_PORT', '3307', 1, 65535),
    DB_USERNAME: value('DB_USERNAME', 'nexus'),
    DB_PASSWORD: value('DB_PASSWORD'),
    DB_DATABASE: value('DB_DATABASE', 'nexus'),
    DB_SSL: boolean('DB_SSL', 'false'),
    DB_SSL_CA_PATH: env.DB_SSL_CA_PATH,
    SESSION_SECRET: secret,
    SESSION_TTL_SECONDS: integer(
      'SESSION_TTL_SECONDS',
      '7776000',
      60,
      31536000,
    ),
    COOKIE_SECURE: secure,
    COOKIE_SAME_SITE: sameSite,
    CORS_ORIGINS: origins,
    TRUST_PROXY_HOPS: integer('TRUST_PROXY_HOPS', '0', 0, 5),
    SWAGGER_ENABLED: boolean(
      'SWAGGER_ENABLED',
      nodeEnv === 'production' ? 'false' : 'true',
    ),
    COUPON_ISSUANCE_STARTS_AT: starts,
    COUPON_ISSUANCE_ENDS_AT: ends,
    COUPON_EXPIRES_AT: expires,
    COUPON_NAME: name,
    COUPON_BENEFIT_DESCRIPTION: benefit,
  };
}
