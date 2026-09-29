import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { DataSource } from 'typeorm';
import { apiError } from '../common/api-error';
import { Visitor } from '../visitor-sessions/entities/visitor.entity';
import { CouponResponseDto } from './dto/coupon-response.dto';
import { Coupon } from './entities/coupon.entity';
import { QrToken } from './entities/qr-token.entity';

export function hashQrToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class CouponsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {}

  async issue(
    visitorId: string,
    token: string,
  ): Promise<{ created: boolean; response: CouponResponseDto }> {
    return this.dataSource.transaction('READ COMMITTED', async (manager) => {
      // Serialize issuance for the same visitor, including requests on different API instances.
      const visitor = await manager.findOne(Visitor, {
        where: { id: visitorId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!visitor || visitor.expiresAt.getTime() <= Date.now())
        throw apiError(
          401,
          'INVALID_VISITOR_SESSION',
          '방문자 세션이 없거나 유효하지 않습니다.',
        );
      // A shared lock prevents QR revocation from racing with an in-flight issuance.
      const qr = await manager.findOne(QrToken, {
        where: { tokenHash: hashQrToken(token) },
        lock: { mode: 'pessimistic_read' },
      });
      const now = new Date();
      if (!qr || qr.validFrom > now)
        throw apiError(403, 'INVALID_QR_TOKEN', '유효하지 않은 QR 코드입니다.');
      if (!qr.active || qr.expiresAt <= now)
        throw apiError(
          410,
          'QR_TOKEN_INACTIVE',
          '사용이 종료된 QR 코드입니다. 현장 QR 코드를 다시 확인해 주세요.',
        );
      const existing = await manager.findOneBy(Coupon, { visitorId });
      if (existing)
        return { created: false, response: this.serialize(existing) };
      const starts = new Date(
        this.config.getOrThrow<string>('COUPON_ISSUANCE_STARTS_AT'),
      );
      const ends = new Date(
        this.config.getOrThrow<string>('COUPON_ISSUANCE_ENDS_AT'),
      );
      if (now < starts || now >= ends)
        throw apiError(
          409,
          'COUPON_ISSUANCE_CLOSED',
          '쿠폰 발급 기간이 아닙니다.',
        );
      const coupon = await manager.save(
        Coupon,
        manager.create(Coupon, {
          visitorId,
          name: this.config.getOrThrow<string>('COUPON_NAME'),
          benefitDescription: this.config.getOrThrow<string>(
            'COUPON_BENEFIT_DESCRIPTION',
          ),
          issuedAt: now,
          expiresAt: new Date(
            this.config.getOrThrow<string>('COUPON_EXPIRES_AT'),
          ),
        }),
      );
      return { created: true, response: this.serialize(coupon) };
    });
  }

  async findMine(visitorId: string): Promise<CouponResponseDto> {
    const coupon = await this.dataSource
      .getRepository(Coupon)
      .findOneBy({ visitorId });
    if (!coupon)
      throw apiError(404, 'COUPON_NOT_FOUND', '발급받은 쿠폰이 없습니다.');
    return this.serialize(coupon);
  }

  private serialize(coupon: Coupon): CouponResponseDto {
    return {
      data: {
        id: coupon.id,
        name: coupon.name,
        benefitDescription: coupon.benefitDescription,
        status: Date.now() >= coupon.expiresAt.getTime() ? 'EXPIRED' : 'ISSUED',
        issuedAt: coupon.issuedAt.toISOString(),
        expiresAt: coupon.expiresAt.toISOString(),
      },
    };
  }
}
