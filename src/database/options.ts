import { readFileSync } from 'node:fs';
import { DataSourceOptions } from 'typeorm';
import { Coupon } from '../coupons/entities/coupon.entity';
import { QrToken } from '../coupons/entities/qr-token.entity';
import { Review } from '../reviews/entities/review.entity';
import { Visitor } from '../visitor-sessions/entities/visitor.entity';
import { InitialSchema1790000000000 } from './migrations/1790000000000-initial-schema';

export function databaseOptions(
  env: Record<string, string | number | boolean | undefined>,
): DataSourceOptions {
  return {
    type: 'mysql',
    host: String(env.DB_HOST ?? 'localhost'),
    port: Number(env.DB_PORT ?? 3307),
    username: String(env.DB_USERNAME ?? 'nexus'),
    password: String(env.DB_PASSWORD ?? ''),
    database: String(env.DB_DATABASE ?? 'nexus'),
    charset: 'utf8mb4',
    timezone: 'Z',
    ssl:
      env.DB_SSL === true || env.DB_SSL === 'true'
        ? {
            rejectUnauthorized: true,
            ...(env.DB_SSL_CA_PATH
              ? { ca: readFileSync(String(env.DB_SSL_CA_PATH), 'utf8') }
              : {}),
          }
        : undefined,
    entities: [Visitor, Review, QrToken, Coupon],
    migrations: [InitialSchema1790000000000],
    migrationsTransactionMode: 'none',
    synchronize: false,
    migrationsRun: false,
    logging: false,
  };
}
