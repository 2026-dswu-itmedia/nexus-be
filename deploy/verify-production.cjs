// Run inside the API container: node deploy/verify-production.cjs https://PUBLIC_IP
// Uses a unique test artwork/session/QR and removes only those records afterward.
const assert = require('node:assert/strict');
const { randomBytes, randomUUID, createHash } = require('node:crypto');
const database = require('/app/dist/database/data-source').default;
const { QrToken } = require('/app/dist/coupons/entities/qr-token.entity');
const { Coupon } = require('/app/dist/coupons/entities/coupon.entity');
const { Review } = require('/app/dist/reviews/entities/review.entity');
const {
  Visitor,
} = require('/app/dist/visitor-sessions/entities/visitor.entity');

async function main() {
  const base = process.argv[2];
  assert.ok(base && new URL(base).protocol === 'https:');
  const artwork = `deployment-check-${randomUUID()}`;
  const origin = 'http://localhost:3000';
  let visitorId;
  let cookie;
  let qr;
  let checks = 0;
  async function request(path, status, options = {}) {
    const response = await fetch(base + path, {
      ...options,
      headers: {
        Origin: origin,
        ...(cookie ? { Cookie: cookie } : {}),
        ...options.headers,
      },
    });
    assert.equal(response.status, status, `${options.method || 'GET'} ${path}`);
    checks++;
    return response;
  }
  const post = (body) => ({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  await database.initialize();
  try {
    await request('/api-docs', 200);
    await request('/api/coupons/me', 401);
    const initial = await request('/api/visitor-sessions', 201, post());
    const setCookie = initial.headers.get('set-cookie');
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /Secure/i);
    assert.match(setCookie, /SameSite=None/i);
    assert.equal(initial.headers.get('access-control-allow-origin'), origin);
    assert.equal(
      initial.headers.get('access-control-allow-credentials'),
      'true',
    );
    cookie = setCookie.split(';')[0];
    visitorId = decodeURIComponent(cookie.slice(cookie.indexOf('=') + 1))
      .slice(2)
      .split('.')[0];
    assert.match(visitorId, /^[a-f0-9-]{36}$/);
    const repeated = await request('/api/visitor-sessions', 200, post());
    assert.equal((await repeated.json()).data.created, false);
    await request('/api/visitor-sessions', 403, {
      ...post(),
      headers: { Origin: 'https://untrusted.invalid' },
    });
    await request(
      `/api/artworks/${artwork}/reviews`,
      400,
      post({ content: '' }),
    );
    for (let i = 0; i < 9; i++) {
      await request(
        `/api/artworks/${artwork}/reviews`,
        201,
        post({ content: `Deployment verification ${i}` }),
      );
    }
    const page1 = await (
      await request(`/api/artworks/${artwork}/reviews?page=1`, 200)
    ).json();
    const page2 = await (
      await request(`/api/artworks/${artwork}/reviews?page=2`, 200)
    ).json();
    assert.equal(page1.data.items.length, 8);
    assert.equal(page1.data.pagination.totalCount, 9);
    assert.equal(page2.data.items.length, 1);
    await request('/api/coupons/me', 404);
    const token = randomBytes(32).toString('base64url');
    qr = await database.getRepository(QrToken).save({
      tokenHash: createHash('sha256').update(token).digest('hex'),
      active: true,
      validFrom: new Date(Date.now() - 60000),
      expiresAt: new Date(process.env.COUPON_ISSUANCE_ENDS_AT),
    });
    const responses = await Promise.all(
      Array.from({ length: 8 }, () =>
        fetch(base + '/api/coupons', {
          ...post({ qrToken: token }),
          headers: {
            'Content-Type': 'application/json',
            Origin: origin,
            Cookie: cookie,
          },
        }),
      ),
    );
    assert.equal(responses.filter((r) => r.status === 201).length, 1);
    assert.equal(responses.filter((r) => r.status === 200).length, 7);
    const issued = await Promise.all(responses.map((r) => r.json()));
    assert.equal(new Set(issued.map((r) => r.data.id)).size, 1);
    assert.equal(issued[0].data.expiresAt, '2026-11-20T14:59:00.000Z');
    assert.equal(issued[0].data.benefitDescription, '제휴 매장 할인 쿠폰');
    checks += 8;
    await request('/api/coupons/me', 200);
    console.log(
      JSON.stringify({
        passedRequests: checks,
        pagination: '8 + 1',
        concurrentIssuance: '1 created, 7 reused',
      }),
    );
  } finally {
    await database.transaction(async (manager) => {
      if (visitorId) {
        await manager.delete(Coupon, { visitorId });
        await manager.delete(Review, { visitorId, artworkId: artwork });
        await manager.delete(Visitor, { id: visitorId });
      }
      if (qr) await manager.delete(QrToken, { id: qr.id });
    });
    await database.destroy();
    console.log('Temporary verification records removed.');
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
