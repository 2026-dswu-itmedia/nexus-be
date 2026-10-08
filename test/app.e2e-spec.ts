import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ThrottlerStorage, ThrottlerStorageService } from '@nestjs/throttler';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { Visitor } from '../src/visitor-sessions/entities/visitor.entity';
import { Review } from '../src/reviews/entities/review.entity';
import { Coupon } from '../src/coupons/entities/coupon.entity';
import { QrToken } from '../src/coupons/entities/qr-token.entity';
import { hashQrToken } from '../src/coupons/coupons.service';
import type { CouponResponseDto } from '../src/coupons/dto/coupon-response.dto';
import type { ListReviewsResponseDto } from '../src/reviews/dto/review-response.dto';

describe('Exhibition API (real MySQL)', () => {
  let app: NestExpressApplication;
  let server: Server;
  let db: DataSource;
  const token = 'test-venue-qr-token';
  const session = async () => {
    const response = await request(server)
      .post('/api/visitor-sessions')
      .expect(201);
    return (response.headers['set-cookie'] as unknown as string[])[0].split(
      ';',
    )[0];
  };
  const issue = (cookie: string, qrToken = token) =>
    request(server)
      .post('/api/coupons')
      .set('Cookie', cookie)
      .send({ qrToken });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>();
    setupApp(app);
    db = app.get(DataSource);
    if (!String(db.options.database).endsWith('_test'))
      throw new Error('Refusing to modify a non-test database');
    await db.runMigrations();
    expect(await db.runMigrations()).toHaveLength(0);
    await app.init();
    server = app.getHttpServer<Server>();
  });
  beforeEach(async () => {
    for (const entity of [Coupon, Review, QrToken, Visitor])
      await db.getRepository(entity).createQueryBuilder().delete().execute();
    app.get<ThrottlerStorageService>(ThrottlerStorage).onApplicationShutdown();
    await db.getRepository(QrToken).save({
      tokenHash: hashQrToken(token),
      active: true,
      validFrom: new Date(Date.now() - 60000),
      expiresAt: new Date(Date.now() + 3600000),
    });
  });
  afterAll(async () => {
    if (app) await app.close();
  });

  it('issues a persistent HttpOnly signed cookie and reuses the visitor', async () => {
    const response = await request(server)
      .post('/api/visitor-sessions')
      .expect(201);
    expect(response.body).toEqual({ data: { created: true } });
    expect(response.headers['cache-control']).toBe('no-store');
    const header = (response.headers['set-cookie'] as unknown as string[])[0];
    expect(header).toContain('HttpOnly');
    expect(header).toContain('Max-Age=');
    expect(header).toContain('SameSite=Lax');
    await request(server)
      .post('/api/visitor-sessions')
      .set('Cookie', header.split(';')[0])
      .expect(200)
      .expect({ data: { created: false } });
    expect(await db.getRepository(Visitor).count()).toBe(1);
  });
  it('rejects unsigned, forged, missing and expired visitor sessions', async () => {
    await request(server).get('/api/coupons/me').expect(401);
    const cookie = await session();
    const visitor = (await db.getRepository(Visitor).find())[0];
    await request(server)
      .get('/api/coupons/me')
      .set('Cookie', `visitor_session=${visitor.id}`)
      .expect(401);
    await request(server)
      .get('/api/coupons/me')
      .set('Cookie', `${cookie}tampered`)
      .expect(401);
    await db
      .getRepository(Visitor)
      .update(visitor.id, { expiresAt: new Date(0) });
    await request(server)
      .get('/api/coupons/me')
      .set('Cookie', cookie)
      .expect(401);
    await request(server)
      .post('/api/visitor-sessions')
      .set('Cookie', cookie)
      .expect(201);
  });
  it('creates a content-only review linked to a Korean artwork ID', async () => {
    const cookie = await session();
    const path = `/api/artworks/${encodeURIComponent('noroon-노른')}/reviews`;
    const response = await request(server)
      .post(path)
      .set('Cookie', cookie)
      .send({ content: '  멋진 작품이에요 🎉  ' })
      .expect(201);
    expect(response.body).toEqual({
      data: {
        id: expect.any(String),
        artworkId: 'noroon-노른',
        content: '멋진 작품이에요 🎉',
        createdAt: expect.any(String),
      },
    });
    const body = (await request(server).get(path).expect(200))
      .body as ListReviewsResponseDto;
    expect(body.data.items[0]).not.toHaveProperty('visitorId');
    expect(body.data.items[0]).not.toHaveProperty('nickname');
  });
  it.each([
    { content: '  ' },
    { content: 123 },
    {},
    { content: 'x'.repeat(1001) },
    { content: 'hello', nickname: 'not-allowed' },
  ])('rejects invalid review input %#', async (body) => {
    const cookie = await session();
    const response = await request(server)
      .post('/api/artworks/poco/reviews')
      .set('Cookie', cookie)
      .send(body)
      .expect(400);
    expect(response.body).toMatchObject({
      error: { code: 'VALIDATION_ERROR', details: expect.any(Array) },
    });
  });
  it('requires a session to create a review', async () => {
    await request(server)
      .post('/api/artworks/poco/reviews')
      .send({ content: 'hello' })
      .expect(401);
  });
  it('paginates 8 + 1, sorts newest first, isolates artwork IDs and returns empty pages', async () => {
    await session();
    const visitor = (await db.getRepository(Visitor).find())[0];
    await db.getRepository(Review).save(
      Array.from({ length: 9 }, (_, i) => ({
        artworkId: 'poco',
        visitorId: visitor.id,
        content: String(i),
        createdAt: new Date(1700000000000 + i * 1000),
      })),
    );
    await db.getRepository(Review).save({
      artworkId: 'POCO',
      visitorId: visitor.id,
      content: 'different id',
    });
    const first = (
      await request(server).get('/api/artworks/poco/reviews').expect(200)
    ).body as ListReviewsResponseDto;
    expect(first.data.items).toHaveLength(8);
    expect(first.data.items[0].content).toBe('8');
    expect(first.data.pagination).toEqual({
      page: 1,
      pageSize: 8,
      totalCount: 9,
      totalPages: 2,
      hasNext: true,
    });
    const second = (
      await request(server).get('/api/artworks/poco/reviews?page=2').expect(200)
    ).body as ListReviewsResponseDto;
    expect(second.data.items.map((item) => item.content)).toEqual(['0']);
    const empty = (
      await request(server).get('/api/artworks/poco/reviews?page=3').expect(200)
    ).body as ListReviewsResponseDto;
    expect(empty.data.items).toEqual([]);
    expect(empty.data.pagination.totalCount).toBe(9);
    const unknown = (
      await request(server).get('/api/artworks/not-in-json/reviews').expect(200)
    ).body as ListReviewsResponseDto;
    expect(unknown.data.pagination.totalPages).toBe(0);
  });
  it.each([
    'page=0',
    'page=-1',
    'page=1.5',
    'page=abc',
    'page=',
    'page=1&page=2',
    'limit=9',
  ])('rejects invalid pagination: %s', async (query) => {
    await request(server)
      .get(`/api/artworks/poco/reviews?${query}`)
      .expect(400);
  });
  it('rejects malformed artwork IDs and accepts an unknown well-formed ID', async () => {
    await request(server).get('/api/artworks/bad%20id/reviews').expect(400);
    const cookie = await session();
    await request(server)
      .post('/api/artworks/not-in-json/reviews')
      .set('Cookie', cookie)
      .send({ content: 'allowed' })
      .expect(201);
  });
  it('issues one coupon across concurrent HTTP requests and returns the same record on retry', async () => {
    const cookie = await session();
    const responses = await Promise.all(
      Array.from({ length: 8 }, () => issue(cookie)),
    );
    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 200, 200, 200, 200, 200, 200, 201,
    ]);
    const bodies = responses.map(
      (response) => response.body as CouponResponseDto,
    );
    expect(new Set(bodies.map((body) => body.data.id)).size).toBe(1);
    expect(new Set(bodies.map((body) => body.data.issuedAt)).size).toBe(1);
    expect(await db.getRepository(Coupon).count()).toBe(1);
    await request(server)
      .get('/api/coupons/me')
      .set('Cookie', cookie)
      .expect(200)
      .expect(bodies[0]);
    const otherCookie = await session();
    await request(server)
      .get('/api/coupons/me')
      .set('Cookie', otherCookie)
      .expect(404);
    await issue(otherCookie).expect(201);
  });
  it('enforces the visitor UNIQUE constraint independently of application locks', async () => {
    await issue(await session()).expect(201);
    const coupon = (await db.getRepository(Coupon).find())[0];
    await expect(
      db.getRepository(Coupon).insert({ ...coupon, id: randomUUID() }),
    ).rejects.toMatchObject({ driverError: { code: 'ER_DUP_ENTRY' } });
  });
  it('rejects invalid and inactive QR tokens without creating coupons', async () => {
    const cookie = await session();
    await issue(cookie, 'wrong').expect(403);
    await db
      .getRepository(QrToken)
      .update({ tokenHash: hashQrToken(token) }, { active: false });
    await issue(cookie).expect(410);
    expect(await db.getRepository(Coupon).count()).toBe(0);
  });
  it('rejects expired and not-yet-valid QR tokens', async () => {
    const cookie = await session();
    await db
      .getRepository(QrToken)
      .update({ tokenHash: hashQrToken(token) }, { expiresAt: new Date(0) });
    await issue(cookie).expect(410);
    await db.getRepository(QrToken).update(
      { tokenHash: hashQrToken(token) },
      {
        validFrom: new Date(Date.now() + 60000),
        expiresAt: new Date(Date.now() + 120000),
      },
    );
    await issue(cookie).expect(403);
  });
  it('validates coupon requests', async () => {
    const cookie = await session();
    await request(server)
      .post('/api/coupons')
      .set('Cookie', cookie)
      .send({})
      .expect(400);
    await request(server)
      .post('/api/coupons')
      .set('Cookie', cookie)
      .send({ qrToken: token, visitorId: randomUUID() })
      .expect(400);
  });
  it('does not reissue an expired coupon', async () => {
    const cookie = await session();
    const issued = (await issue(cookie).expect(201)).body as CouponResponseDto;
    await db
      .getRepository(Coupon)
      .update(issued.data.id, { expiresAt: new Date(0) });
    const retry = (await issue(cookie).expect(200)).body as CouponResponseDto;
    expect(retry.data.id).toBe(issued.data.id);
    expect(retry.data.status).toBe('EXPIRED');
  });
  it('blocks new issuance outside the window while allowing existing coupons', async () => {
    const first = await session();
    await issue(first).expect(201);
    const config = app.get(ConfigService);
    const original = config.get<string>('COUPON_ISSUANCE_ENDS_AT');
    config.set('COUPON_ISSUANCE_ENDS_AT', new Date(0).toISOString());
    try {
      await issue(await session()).expect(409);
      await issue(first).expect(200);
      await request(server)
        .get('/api/coupons/me')
        .set('Cookie', first)
        .expect(200);
    } finally {
      config.set('COUPON_ISSUANCE_ENDS_AT', original);
    }
  });
  it('rejects untrusted origins and supports credentialed CORS', async () => {
    await request(server)
      .post('/api/visitor-sessions')
      .set('Origin', 'https://untrusted.example')
      .expect(403);
    const response = await request(server)
      .post('/api/visitor-sessions')
      .set('Origin', 'http://localhost:5173')
      .expect(201);
    expect(response.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });
  it('returns 429 after the configured session rate limit', async () => {
    const cookie = await session();
    for (let i = 0; i < 179; i++)
      await request(server)
        .post('/api/visitor-sessions')
        .set('Cookie', cookie)
        .expect(200);
    const response = await request(server)
      .post('/api/visitor-sessions')
      .set('Cookie', cookie)
      .expect(429);
    expect(response.body).toMatchObject({
      error: { code: 'RATE_LIMIT_EXCEEDED' },
    });
  });
  it('publishes Swagger with request and response DTO schemas', async () => {
    await request(server).get('/api-docs/').expect(200);
    const response = await request(server).get('/api-docs-json').expect(200);
    expect(response.body).toMatchObject({
      paths: {
        '/api/coupons': expect.any(Object),
        '/api/artworks/{artworkId}/reviews': expect.any(Object),
      },
      components: {
        schemas: {
          CreateReviewDto: expect.any(Object),
          CouponResponseDto: expect.any(Object),
        },
      },
    });
  });
});
