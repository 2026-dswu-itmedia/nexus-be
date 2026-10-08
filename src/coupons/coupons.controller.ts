import {
  Body,
  Controller,
  Get,
  Header,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { ApiErrors } from '../common/swagger';
import { VisitorSessionGuard } from '../visitor-sessions/visitor-session.guard';
import type { VisitorRequest } from '../visitor-sessions/visitor-session.guard';
import { CouponsService } from './coupons.service';
import { CouponResponseDto } from './dto/coupon-response.dto';
import { IssueCouponDto } from './dto/issue-coupon.dto';

@ApiTags('coupons')
@ApiCookieAuth()
@UseGuards(VisitorSessionGuard)
@Controller('coupons')
export class CouponsController {
  constructor(private readonly coupons: CouponsService) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 180, ttl: 60000 } })
  @ApiOperation({
    summary: '현장 QR 인증 및 쿠폰 발급',
    description:
      '방문자당 1회 발급. 유효한 QR로 재요청하면 기존 쿠폰을 반환합니다.',
  })
  @ApiCreatedResponse({ type: CouponResponseDto, description: '최초 발급' })
  @ApiOkResponse({ type: CouponResponseDto, description: '기존 쿠폰 반환' })
  @ApiErrors(400, 401, 403, 409, 410, 429, 500)
  async issue(
    @Body() dto: IssueCouponDto,
    @Req() request: VisitorRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CouponResponseDto> {
    const result = await this.coupons.issue(request.visitor.id, dto.qrToken);
    response.status(result.created ? 201 : 200);
    return result.response;
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: '내 쿠폰 조회',
    description:
      'QR 재인증 없이 현재 방문자의 쿠폰을 조회합니다. 만료된 쿠폰도 조회됩니다.',
  })
  @ApiOkResponse({ type: CouponResponseDto })
  @ApiErrors(401, 404, 429, 500)
  findMine(@Req() request: VisitorRequest): Promise<CouponResponseDto> {
    return this.coupons.findMine(request.visitor.id);
  }
}
