import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import type { CookieOptions, Request } from 'express';
import { MoreThan, Repository } from 'typeorm';
import { Visitor } from './entities/visitor.entity';

export const VISITOR_COOKIE = 'visitor_session';

@Injectable()
export class VisitorSessionsService {
  constructor(
    @InjectRepository(Visitor) private readonly visitors: Repository<Visitor>,
    private readonly config: ConfigService,
  ) {}

  async findValid(request: Request): Promise<Visitor | null> {
    const cookies = request.signedCookies as
      Record<string, unknown> | undefined;
    const id = cookies?.[VISITOR_COOKIE];
    if (typeof id !== 'string' || !isUUID(id, '4')) return null;
    return this.visitors.findOneBy({ id, expiresAt: MoreThan(new Date()) });
  }

  async create(): Promise<Visitor> {
    return this.visitors.save(
      this.visitors.create({
        expiresAt: new Date(
          Date.now() +
            this.config.getOrThrow<number>('SESSION_TTL_SECONDS') * 1000,
        ),
      }),
    );
  }

  cookieOptions(visitor: Visitor): CookieOptions {
    return {
      httpOnly: true,
      signed: true,
      secure: this.config.getOrThrow<boolean>('COOKIE_SECURE'),
      sameSite: this.config.getOrThrow<'lax' | 'strict' | 'none'>(
        'COOKIE_SAME_SITE',
      ),
      path: '/',
      expires: visitor.expiresAt,
      maxAge: Math.max(0, visitor.expiresAt.getTime() - Date.now()),
    };
  }
}
