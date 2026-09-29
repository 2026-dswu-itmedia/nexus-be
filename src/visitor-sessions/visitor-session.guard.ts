import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { apiError } from '../common/api-error';
import { Visitor } from './entities/visitor.entity';
import { VisitorSessionsService } from './visitor-sessions.service';

export type VisitorRequest = Request & { visitor: Visitor };

@Injectable()
export class VisitorSessionGuard implements CanActivate {
  constructor(private readonly sessions: VisitorSessionsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<VisitorRequest>();
    const visitor = await this.sessions.findValid(request);
    if (!visitor)
      throw apiError(
        401,
        'INVALID_VISITOR_SESSION',
        '방문자 세션이 없거나 유효하지 않습니다.',
      );
    request.visitor = visitor;
    return true;
  }
}
