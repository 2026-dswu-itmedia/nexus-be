import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1790000000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE visitors (
      id varchar(36) NOT NULL PRIMARY KEY,
      created_at datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      expires_at datetime(3) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
    await queryRunner.query(`CREATE TABLE reviews (
      id varchar(36) NOT NULL PRIMARY KEY,
      artwork_id varchar(100) COLLATE utf8mb4_bin NOT NULL,
      visitor_id varchar(36) NOT NULL,
      content text NOT NULL,
      created_at datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      INDEX IDX_reviews_artwork_created (artwork_id, created_at, id),
      CONSTRAINT FK_reviews_visitor FOREIGN KEY (visitor_id) REFERENCES visitors(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
    await queryRunner.query(`CREATE TABLE qr_tokens (
      id varchar(36) NOT NULL PRIMARY KEY,
      token_hash char(64) NOT NULL,
      active tinyint NOT NULL DEFAULT 1,
      valid_from datetime(3) NOT NULL,
      expires_at datetime(3) NOT NULL,
      created_at datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      UNIQUE KEY UQ_qr_tokens_hash (token_hash)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
    await queryRunner.query(`CREATE TABLE coupons (
      id varchar(36) NOT NULL PRIMARY KEY,
      visitor_id varchar(36) NOT NULL,
      name varchar(100) NOT NULL,
      benefit_description varchar(500) NOT NULL,
      issued_at datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      expires_at datetime(3) NOT NULL,
      UNIQUE KEY UQ_coupons_visitor (visitor_id),
      CONSTRAINT FK_coupons_visitor FOREIGN KEY (visitor_id) REFERENCES visitors(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE coupons');
    await queryRunner.query('DROP TABLE qr_tokens');
    await queryRunner.query('DROP TABLE reviews');
    await queryRunner.query('DROP TABLE visitors');
  }
}
