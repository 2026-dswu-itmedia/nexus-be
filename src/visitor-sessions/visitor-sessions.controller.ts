import { Controller, Header, Post, Req, Res } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { ApiErrors } from '../common/swagger';
import { CreateVisitorSessionResponseDto } from './dto/create-visitor-session-response.dto';
import {
  VISITOR_COOKIE,
  VisitorSessionsService,
} from './visitor-sessions.service';

@ApiTags('visitor-sessions')
@Controller('visitor-sessions')
export class VisitorSessionsController {
  constructor(private readonly sessions: VisitorSessionsService) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 180, ttl: 60000 } })
  @ApiOperation({
    summary: '방문자 세션 발급',
    description:
      '유효한 쿠키가 있으면 세션을 유지합니다. 새 세션은 서명된 HttpOnly 쿠키로 발급합니다.',
  })
  @ApiCreatedResponse({
    type: CreateVisitorSessionResponseDto,
    description: '새 세션 생성 및 Set-Cookie 반환',
  })
  @ApiOkResponse({
    type: CreateVisitorSessionResponseDto,
    description: '기존 세션 유지, created=false',
  })
  @ApiErrors(403, 429, 500)
  async create(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CreateVisitorSessionResponseDto> {
    const existing = await this.sessions.findValid(request);
    if (existing) {
      response.status(200);
      return { data: { created: false } };
    }
    const visitor = await this.sessions.create();
    response.cookie(
      VISITOR_COOKIE,
      visitor.id,
      this.sessions.cookieOptions(visitor),
    );
    response.status(201);
    return { data: { created: true } };
  }
}
