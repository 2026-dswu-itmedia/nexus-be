# Project conventions

- NestJS, TypeScript, Yarn Classic, TypeORM, MySQL, class-validator, Swagger.
- Keep feature modules with controller/service/module files and `dto/`, `entities/` directories.
- File names are kebab-case; classes are PascalCase; DTO names describe their purpose.
- Request and response contracts use DTOs. Do not accept raw `any` request bodies.
- Every DTO property uses class-validator and `ApiProperty` with description and example; mark optional properties explicitly.
- Every controller has `ApiTags`; every endpoint has `ApiOperation` and typed Swagger responses.
- Authentication currently uses signed cookies, not JWT. Document cookie authentication with `ApiCookieAuth`.
- API prefix `/api`, port 4000, Swagger `/api-docs`.
- Enforce LF, ESLint, Prettier and format-on-save settings.
- `main` is deployment; `develop` is development. Split commits into logical changes.
- Commit format: `🎉 Init : ...`, `🔧 Setting : ...`, `✨ Feat : ...`, `🐛 Fix : ...`, `♻️ Refactor : ...`, `📝 Docs : ...`, `💡 Add : ...`, `🔥 Del : ...`, `🚚 Mod : ...`, `🚀 Deploy : ...`.
- No artwork table. Match reviews by frontend JSON `works[].id`; 8 reviews per page, content only.
- Coupons are unique per visitor; preserve issuance history even after expiration.
- Use migrations, never schema synchronization. Integration tests use only dedicated `_test` databases.
