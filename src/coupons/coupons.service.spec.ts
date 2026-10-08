import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { CouponsService } from './coupons.service';

describe('Coupon issuance deadline', () => {
  afterEach(() => jest.useRealTimers());

  function setup(now: string) {
    jest.useFakeTimers().setSystemTime(new Date(now));
    const manager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce({
          id: 'visitor',
          expiresAt: new Date('2030-01-01T00:00:00.000Z'),
        })
        .mockResolvedValueOnce({
          active: true,
          validFrom: new Date('2026-01-01T00:00:00.000Z'),
          expiresAt: new Date('2030-01-01T00:00:00.000Z'),
        }),
      findOneBy: jest.fn().mockResolvedValue(null),
      create: jest.fn((_entity: unknown, value: object) => value),
      save: jest.fn((_entity: unknown, value: object) =>
        Promise.resolve({ id: 'coupon', ...value }),
      ),
    };
    const source = {
      transaction: jest.fn(
        (_isolation: string, work: (value: typeof manager) => unknown) =>
          work(manager),
      ),
    } as unknown as DataSource;
    const service = new CouponsService(
      source,
      new ConfigService({
        // A leftover environment variable must not postpone issuance.
        COUPON_ISSUANCE_STARTS_AT: '2026-11-20T00:00:00.000Z',
        COUPON_ISSUANCE_ENDS_AT: '2026-11-20T14:59:00.000Z',
        COUPON_EXPIRES_AT: '2026-11-20T14:59:00.000Z',
        COUPON_NAME: 'coupon',
        COUPON_BENEFIT_DESCRIPTION: 'benefit',
      }),
    );
    return { service, manager };
  }

  it('issues immediately even when a legacy start date is in the future', async () => {
    const { service, manager } = setup('2026-10-08T00:00:00.000Z');
    await expect(service.issue('visitor', 'token')).resolves.toMatchObject({
      created: true,
      response: { data: { expiresAt: '2026-11-20T14:59:00.000Z' } },
    });
    expect(manager.save).toHaveBeenCalledTimes(1);
  });

  it('allows issuance immediately before the deadline', async () => {
    const { service } = setup('2026-11-20T14:58:59.999Z');
    await expect(service.issue('visitor', 'token')).resolves.toMatchObject({
      created: true,
    });
  });

  it('rejects issuance at 23:59:00 KST without writing a coupon', async () => {
    const { service, manager } = setup('2026-11-20T14:59:00.000Z');
    await expect(service.issue('visitor', 'token')).rejects.toMatchObject({
      status: 409,
    });
    expect(manager.save).not.toHaveBeenCalled();
  });
});
