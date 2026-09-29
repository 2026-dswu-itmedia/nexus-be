import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const status =
      exception instanceof HttpException ? exception.getStatus() : 500;
    if (exception instanceof HttpException) {
      const body = exception.getResponse();
      if (
        typeof body === 'object' &&
        body !== null &&
        'error' in body &&
        typeof body.error === 'object'
      ) {
        response.status(status).json(body);
        return;
      }
    }
    const known: Record<number, [string, string]> = {
      400: ['VALIDATION_ERROR', '입력값을 확인해 주세요.'],
      403: ['FORBIDDEN', '허용되지 않은 요청입니다.'],
      404: ['NOT_FOUND', '요청한 API를 찾을 수 없습니다.'],
      413: ['PAYLOAD_TOO_LARGE', '요청 본문이 너무 큽니다.'],
      429: [
        'RATE_LIMIT_EXCEEDED',
        '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.',
      ],
    };
    if (status >= 500)
      this.logger.error(
        exception instanceof Error ? exception.stack : 'Unknown server error',
      );
    const [code, message] = known[status] ?? [
      'INTERNAL_SERVER_ERROR',
      '서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
    ];
    response.status(status).json({ error: { code, message } });
  }
}
