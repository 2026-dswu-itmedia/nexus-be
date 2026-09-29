import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';

export class ArtworkParamsDto {
  @ApiProperty({
    example: 'noroon-노른',
    description:
      'exhibition.json works[].id. 작품 존재 여부는 검증하지 않습니다.',
    minLength: 1,
    maxLength: 100,
  })
  @IsString()
  @Length(1, 100)
  @Matches(/^[가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9_-]+$/, {
    message: 'artworkId는 한글·영문·숫자·하이픈·밑줄만 허용합니다.',
  })
  artworkId!: string;
}
