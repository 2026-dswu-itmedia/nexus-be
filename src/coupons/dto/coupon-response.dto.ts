import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';

export class CouponDataDto {
  @ApiProperty({
    example: 'ddbb4f77-677d-49ec-b35c-51ec5dafb5c6',
    description: '쿠폰 발급 기록 UUID',
  })
  @IsUUID('4')
  id!: string;
  @ApiProperty({ example: '졸업전시 방문 기념 쿠폰', description: '쿠폰 이름' })
  @IsString()
  name!: string;
  @ApiProperty({
    example: '현장 기념품 1개 교환',
    description: '발급 당시 쿠폰 혜택',
  })
  @IsString()
  benefitDescription!: string;
  @ApiProperty({
    example: 'ISSUED',
    enum: ['ISSUED', 'EXPIRED'],
    description: '유효 기간 내 ISSUED, 만료 시 EXPIRED',
  })
  @IsIn(['ISSUED', 'EXPIRED'])
  status!: 'ISSUED' | 'EXPIRED';
  @ApiProperty({
    example: '2026-11-20T05:35:00.000Z',
    description: '최초 발급 UTC 일시',
  })
  @IsDateString()
  issuedAt!: string;
  @ApiProperty({
    example: '2026-11-23T09:00:00.000Z',
    description: '쿠폰 만료 UTC 일시',
  })
  @IsDateString()
  expiresAt!: string;
}

export class CouponResponseDto {
  @ApiProperty({
    type: CouponDataDto,
    example: {
      id: 'ddbb4f77-677d-49ec-b35c-51ec5dafb5c6',
      name: '졸업전시 방문 기념 쿠폰',
      benefitDescription: '현장 기념품 1개 교환',
      status: 'ISSUED',
      issuedAt: '2026-11-20T05:35:00.000Z',
      expiresAt: '2026-11-23T09:00:00.000Z',
    },
    description: '현재 방문자의 쿠폰',
  })
  @ValidateNested()
  @Type(() => CouponDataDto)
  data!: CouponDataDto;
}
