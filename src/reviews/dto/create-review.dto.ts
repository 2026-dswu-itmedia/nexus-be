import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Length } from 'class-validator';

export class CreateReviewDto {
  @ApiProperty({
    example: '작품의 색감이 인상적이었어요.',
    description: '앞뒤 공백 제거 후 감상평 내용. 일반 텍스트로 표시합니다.',
    minLength: 1,
    maxLength: 1000,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @Length(1, 1000, {
    message: '감상평은 1자 이상 1,000자 이하로 입력해 주세요.',
  })
  content!: string;
}
