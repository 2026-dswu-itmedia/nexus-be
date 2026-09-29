import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { ApiErrorResponseDto } from './dto/api-error-response.dto';

export function ApiErrors(...statuses: number[]) {
  return applyDecorators(
    ...statuses.map((status) =>
      ApiResponse({
        status,
        description: (
          {
            400: '입력값 검증 실패',
            401: '방문자 세션 없음 또는 만료',
            403: '유효하지 않은 QR 또는 허용되지 않은 Origin',
            404: '쿠폰 없음',
            409: '쿠폰 발급 기간 아님',
            410: 'QR 비활성 또는 만료',
            429: '요청 횟수 초과',
            500: '서버 오류',
          } as Record<number, string>
        )[status],
        type: ApiErrorResponseDto,
      }),
    ),
  );
}
