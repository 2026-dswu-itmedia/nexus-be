import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('qr_tokens')
export class QrToken {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'token_hash', type: 'char', length: 64, unique: true })
  tokenHash!: string;
  @Column({ type: 'boolean', default: true }) active!: boolean;
  @Column({ name: 'valid_from', type: 'datetime', precision: 3 })
  validFrom!: Date;
  @Column({ name: 'expires_at', type: 'datetime', precision: 3 })
  expiresAt!: Date;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 })
  createdAt!: Date;
}
