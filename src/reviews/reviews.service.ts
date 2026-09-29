import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateReviewDto } from './dto/create-review.dto';
import {
  CreateReviewResponseDto,
  ListReviewsResponseDto,
  ReviewDataDto,
} from './dto/review-response.dto';
import { Review } from './entities/review.entity';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
  ) {}

  async create(
    artworkId: string,
    visitorId: string,
    dto: CreateReviewDto,
  ): Promise<CreateReviewResponseDto> {
    const review = await this.reviews.save(
      this.reviews.create({ artworkId, visitorId, content: dto.content }),
    );
    return { data: { ...this.serialize(review), artworkId: review.artworkId } };
  }

  async list(artworkId: string, page: number): Promise<ListReviewsResponseDto> {
    const pageSize = 8;
    const [reviews, totalCount] = await this.reviews.findAndCount({
      where: { artworkId },
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    const totalPages = Math.ceil(totalCount / pageSize);
    return {
      data: {
        items: reviews.map((review) => this.serialize(review)),
        pagination: {
          page,
          pageSize,
          totalCount,
          totalPages,
          hasNext: page < totalPages,
        },
      },
    };
  }

  private serialize(review: Review): ReviewDataDto {
    return {
      id: review.id,
      content: review.content,
      createdAt: review.createdAt.toISOString(),
    };
  }
}
