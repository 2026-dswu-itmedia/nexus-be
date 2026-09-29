import { randomBytes } from 'node:crypto';
import { isUUID } from 'class-validator';
import dataSource from '../database/data-source';
import { QrToken } from '../coupons/entities/qr-token.entity';
import { hashQrToken } from '../coupons/coupons.service';

async function main() {
  const [command, argument] = process.argv.slice(2);
  if (command !== 'create' && command !== 'revoke')
    throw new Error(
      'Usage: yarn qr:create <frontend-url> | yarn qr:revoke <qr-id>',
    );
  if (command === 'revoke' && !isUUID(argument ?? '', '4'))
    throw new Error('A valid QR record UUID is required');
  let url: URL | undefined;
  let starts: Date | undefined;
  let ends: Date | undefined;
  if (command === 'create') {
    url = new URL(argument);
    if (!['http:', 'https:'].includes(url.protocol))
      throw new Error('Frontend URL must use HTTP or HTTPS');
    starts = new Date(process.env.COUPON_ISSUANCE_STARTS_AT ?? '');
    ends = new Date(process.env.COUPON_ISSUANCE_ENDS_AT ?? '');
    if (
      !Number.isFinite(starts.getTime()) ||
      !Number.isFinite(ends.getTime()) ||
      starts >= ends
    )
      throw new Error('Configure valid coupon issuance dates first');
  }
  await dataSource.initialize();
  try {
    const repository = dataSource.getRepository(QrToken);
    if (command === 'revoke') {
      const result = await repository.update(
        { id: argument },
        { active: false },
      );
      if (!result.affected) throw new Error('QR record not found');
      console.log('QR revoked. Existing coupons remain valid.');
    } else if (url && starts && ends) {
      const token = randomBytes(32).toString('base64url');
      const qr = await repository.save(
        repository.create({
          tokenHash: hashQrToken(token),
          validFrom: starts,
          expiresAt: ends,
          active: true,
        }),
      );
      url.searchParams.set('qrToken', token);
      console.log(
        JSON.stringify(
          {
            qrId: qr.id,
            url: url.toString(),
            note: 'Encode this URL into the venue QR. The raw token is shown only now; do not commit or publish it.',
          },
          null,
          2,
        ),
      );
    }
  } finally {
    await dataSource.destroy();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'QR command failed');
  process.exitCode = 1;
});
