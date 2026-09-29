import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('reviews')
@Index('IDX_reviews_artwork_created', ['artworkId', 'createdAt', 'id'])
export class Review {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({
    name: 'artwork_id',
    type: 'varchar',
    length: 100,
    collation: 'utf8mb4_bin',
  })
  artworkId!: string;
  @Column({ name: 'visitor_id', type: 'varchar', length: 36 })
  visitorId!: string;
  @Column({ type: 'text' }) content!: string;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 })
  createdAt!: Date;
}
