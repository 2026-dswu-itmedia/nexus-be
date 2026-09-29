# NEX:US BE

덕성여자대학교 IT미디어공학전공 제14회 졸업전시 웹페이지를 위한 백엔드 프로젝트입니다.

## 주요 기능

- 작품별 익명 감상평 작성 및 조회
- 현장 QR 인증을 통한 쿠폰 발급 및 조회

## 기술 스택

| 역할 | 종류 |
| --- | --- |
| Framework | Nest JS |
| Programming Language | TypeScript |
| Package Management | Yarn |
| ORM | TypeORM |
| Database | MySQL |
| Validation | class-validator |
| Formatting | ESLint, Prettier |
| Docs | Swagger |
| Deployment | AWS EC2, RDS, Docker |
| CI/CD | Github Actions |

## 로컬 실행

```bash
yarn install
yarn setup:local
docker compose up -d --wait mysql
yarn migration:run
yarn start:dev
```

## API 문서

http://localhost:4000/api-docs
