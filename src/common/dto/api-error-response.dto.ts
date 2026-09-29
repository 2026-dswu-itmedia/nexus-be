import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsOptional, IsString, ValidateNested } from 'class-validator';

export class ValidationDetailDto {
  @ApiProperty({ example: 'content', description: '검증에 실패한 필드' })
  @IsString()
  field!: string;

  @ApiProperty({
    example: '감상평은 1자 이상 1,000자 이하로 입력해 주세요.',
    description: '검증 오류 설명',
  })
  @IsString()
  message!: string;
}

export class ApiErrorDto {
  @ApiProperty({ example: 'VALIDATION_ERROR', description: '오류 코드' })
  @IsString()
  code!: string;

  @ApiProperty({
    example: '입력값을 확인해 주세요.',
    description: '오류 안내 메시지',
  })
  @IsString()
  message!: string;

  @ApiProperty({
    type: [ValidationDetailDto],
    required: false,
    example: [
      {
        field: 'content',
        message: '감상평은 1자 이상 1,000자 이하로 입력해 주세요.',
      },
    ],
    description: '필드별 검증 오류. 검증 오류일 때만 반환',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ValidationDetailDto)
  details?: ValidationDetailDto[];
}

export class ApiErrorResponseDto {
  @ApiProperty({
    type: ApiErrorDto,
    example: {
      code: 'INVALID_VISITOR_SESSION',
      message: '방문자 세션이 없거나 유효하지 않습니다.',
    },
    description: '오류 정보',
  })
  @ValidateNested()
  @Type(() => ApiErrorDto)
  error!: ApiErrorDto;
}
