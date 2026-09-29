import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, Matches } from 'class-validator';

export class IssueCouponDto {
  @ApiProperty({
    example: 'qT7nYv4Jp9Kx2Lm8Rc5Ws3Hd6Af0Bu1Ze',
    description: '현장 QR URL에 포함된 인증 토큰',
    maxLength: 512,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  @Matches(/\S/)
  qrToken!: string;
}
