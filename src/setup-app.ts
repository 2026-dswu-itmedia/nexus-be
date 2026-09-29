import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import type { Request, Response, NextFunction } from 'express';
import { ApiExceptionFilter } from './common/api-exception.filter';

export function setupApp(app: NestExpressApplication) {
  const config = app.get(ConfigService);
  const origins = config.getOrThrow<string[]>('CORS_ORIGINS');
  app.setGlobalPrefix('api');
  app.set('trust proxy', config.getOrThrow<number>('TRUST_PROXY_HOPS'));
  app.use(cookieParser(config.getOrThrow<string>('SESSION_SECRET')));
  app.enableCors({ origin: origins, credentials: true });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      req.headers.origin &&
      !origins.includes(req.headers.origin)
    ) {
      res.status(403).json({
        error: {
          code: 'FORBIDDEN_ORIGIN',
          message: '허용되지 않은 요청 출처입니다.',
        },
      });
      return;
    }
    next();
  });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      exceptionFactory: (errors) =>
        new BadRequestException({
          error: {
            code: 'VALIDATION_ERROR',
            message: '입력값을 확인해 주세요.',
            details: errors.flatMap((error) =>
              Object.values(error.constraints ?? {}).map((message) => ({
                field: error.property,
                message,
              })),
            ),
          },
        }),
    }),
  );
  app.useGlobalFilters(new ApiExceptionFilter());
  if (config.get<boolean>('SWAGGER_ENABLED')) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('NEXUS 졸업전시 API')
        .setDescription(
          '작품 감상평과 현장 QR 쿠폰 API. 세션 발급 후 브라우저 쿠키로 인증합니다.',
        )
        .setVersion('1.0.0')
        .addCookieAuth('visitor_session')
        .build(),
    );
    SwaggerModule.setup('api-docs', app, document, {
      swaggerOptions: { withCredentials: true },
    });
  }
}
