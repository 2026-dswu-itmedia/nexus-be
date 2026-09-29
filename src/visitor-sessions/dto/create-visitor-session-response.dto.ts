import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, ValidateNested } from 'class-validator';

export class VisitorSessionDataDto {
  @ApiProperty({
    example: true,
    description: '새 세션 생성 여부. 기존 세션이면 false',
  })
  @IsBoolean()
  created!: boolean;
}

export class CreateVisitorSessionResponseDto {
  @ApiProperty({
    type: VisitorSessionDataDto,
    example: { created: true },
    description: '방문자 세션 발급 결과',
  })
  @ValidateNested()
  @Type(() => VisitorSessionDataDto)
  data!: VisitorSessionDataDto;
}
