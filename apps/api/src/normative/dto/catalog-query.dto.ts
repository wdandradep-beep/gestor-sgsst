import { IsIn, IsOptional } from 'class-validator';

const PROFILE_CODES = ['BASIC_7', 'INTERMEDIATE_21', 'FULL'] as const;

export class CatalogQueryDto {
  @IsOptional()
  @IsIn(PROFILE_CODES, {
    message: 'El perfil debe ser BASIC_7, INTERMEDIATE_21 o FULL.',
  })
  profile?: (typeof PROFILE_CODES)[number];
}

