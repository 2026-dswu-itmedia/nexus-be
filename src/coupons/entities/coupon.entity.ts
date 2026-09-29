import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('coupons')
@Index('UQ_coupons_visitor', ['visitorId'], { unique: true })
export class Coupon {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'visitor_id', type: 'varchar', length: 36 })
  visitorId!: string;
  @Column({ type: 'varchar', length: 100 }) name!: string;
  @Column({ name: 'benefit_description', type: 'varchar', length: 500 })
  benefitDescription!: string;
  @CreateDateColumn({ name: 'issued_at', type: 'datetime', precision: 3 })
  issuedAt!: Date;
  @Column({ name: 'expires_at', type: 'datetime', precision: 3 })
  expiresAt!: Date;
}
