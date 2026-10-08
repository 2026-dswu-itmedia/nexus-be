import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ApiErrors } from '../common/swagger';
import { VisitorSessionGuard } from '../visitor-sessions/visitor-session.guard';
import type { VisitorRequest } from '../visitor-sessions/visitor-session.guard';
import { ArtworkParamsDto } from './dto/artwork-params.dto';
import { CreateReviewDto } from './dto/create-review.dto';
import { ListReviewsQueryDto } from './dto/list-reviews-query.dto';
import {
  CreateReviewResponseDto,
  ListReviewsResponseDto,
} from './dto/review-response.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('reviews')
@Controller('artworks/:artworkId/reviews')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Post()
  @UseGuards(VisitorSessionGuard)
  @ApiCookieAuth()
  @Throttle({ default: { limit: 180, ttl: 60000 } })
  @ApiOperation({
    summary: '작품 감상평 작성',
    description:
      '닉네임 없이 내용만 작성합니다. 작품 식별값은 프런트 JSON의 works[].id입니다.',
  })
  @ApiCreatedResponse({ type: CreateReviewResponseDto })
  @ApiErrors(400, 401, 403, 429, 500)
  create(
    @Param() params: ArtworkParamsDto,
    @Body() dto: CreateReviewDto,
    @Req() request: VisitorRequest,
  ): Promise<CreateReviewResponseDto> {
    return this.reviews.create(params.artworkId, request.visitor.id, dto);
  }

  @Get()
  @ApiOperation({
    summary: '작품 감상평 목록 조회',
    description:
      '최신순, 페이지당 8개. 작품 존재 여부를 검증하지 않으며 결과가 없으면 빈 배열을 반환합니다.',
  })
  @ApiOkResponse({ type: ListReviewsResponseDto })
  @ApiErrors(400, 429, 500)
  list(
    @Param() params: ArtworkParamsDto,
    @Query() query: ListReviewsQueryDto,
  ): Promise<ListReviewsResponseDto> {
    return this.reviews.list(params.artworkId, query.page);
  }
}
