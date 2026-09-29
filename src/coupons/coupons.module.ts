import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VisitorSessionsModule } from '../visitor-sessions/visitor-sessions.module';
import { CouponsController } from './coupons.controller';
import { CouponsService } from './coupons.service';
import { Coupon } from './entities/coupon.entity';
import { QrToken } from './entities/qr-token.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Coupon, QrToken]), VisitorSessionsModule],
  controllers: [CouponsController],
  providers: [CouponsService],
})
export class CouponsModule {}
