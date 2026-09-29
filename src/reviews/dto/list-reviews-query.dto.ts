import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class ListReviewsQueryDto {
  @ApiProperty({
    example: 1,
    description: '페이지 번호. 페이지당 8개 고정.',
    required: false,
    default: 1,
    minimum: 1,
    maximum: 2147483647,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && /^[1-9]\d*$/.test(value)
      ? Number(value)
      : value,
  )
  @IsInt({ message: 'page는 1 이상의 정수여야 합니다.' })
  @Min(1)
  @Max(2147483647)
  page: number = 1;
}
