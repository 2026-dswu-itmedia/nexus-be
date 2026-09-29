import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';

export class ReviewDataDto {
  @ApiProperty({
    example: 'c28b9cd5-92d1-43c2-a7d4-a9216c31b82f',
    description: '감상평 ID',
  })
  @IsUUID('4')
  id!: string;
  @ApiProperty({
    example: '작품의 색감이 인상적이었어요.',
    description: '감상평 내용',
  })
  @IsString()
  content!: string;
  @ApiProperty({
    example: '2026-11-20T05:30:00.000Z',
    description: 'UTC 작성 일시',
  })
  @IsDateString()
  createdAt!: string;
}

export class CreatedReviewDataDto extends ReviewDataDto {
  @ApiProperty({
    example: 'noroon-노른',
    description: '프런트 JSON의 작품 식별값',
  })
  @IsString()
  artworkId!: string;
}

export class CreateReviewResponseDto {
  @ApiProperty({
    type: CreatedReviewDataDto,
    example: {
      id: 'c28b9cd5-92d1-43c2-a7d4-a9216c31b82f',
      artworkId: 'noroon-노른',
      content: '작품의 색감이 인상적이었어요.',
      createdAt: '2026-11-20T05:30:00.000Z',
    },
    description: '생성된 감상평',
  })
  @ValidateNested()
  @Type(() => CreatedReviewDataDto)
  data!: CreatedReviewDataDto;
}

export class ReviewPaginationDto {
  @ApiProperty({ example: 1, description: '요청 페이지 번호' })
  @IsInt()
  page!: number;
  @ApiProperty({ example: 8, description: '페이지 크기. 항상 8' })
  @IsInt()
  pageSize!: number;
  @ApiProperty({ example: 9, description: '작품별 전체 감상평 수' })
  @IsInt()
  totalCount!: number;
  @ApiProperty({ example: 2, description: '전체 페이지 수. 감상평이 없으면 0' })
  @IsInt()
  totalPages!: number;
  @ApiProperty({ example: true, description: '다음 페이지 존재 여부' })
  @IsBoolean()
  hasNext!: boolean;
}

export class ReviewListDataDto {
  @ApiProperty({
    type: [ReviewDataDto],
    example: [],
    description: '현재 페이지 감상평. 최대 8개',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReviewDataDto)
  items!: ReviewDataDto[];
  @ApiProperty({
    type: ReviewPaginationDto,
    example: {
      page: 1,
      pageSize: 8,
      totalCount: 0,
      totalPages: 0,
      hasNext: false,
    },
    description: '페이지네이션 정보',
  })
  @ValidateNested()
  @Type(() => ReviewPaginationDto)
  pagination!: ReviewPaginationDto;
}

export class ListReviewsResponseDto {
  @ApiProperty({
    type: ReviewListDataDto,
    example: {
      items: [],
      pagination: {
        page: 1,
        pageSize: 8,
        totalCount: 0,
        totalPages: 0,
        hasNext: false,
      },
    },
    description: '감상평 목록과 페이지네이션',
  })
  @ValidateNested()
  @Type(() => ReviewListDataDto)
  data!: ReviewListDataDto;
}
