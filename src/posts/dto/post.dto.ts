import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsDateString, IsInt, IsObject, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { LocalizedDto } from '../../common/localized.dto.js';

export class CreatePostDto {
  @ApiProperty() @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) slug: string;
  @ApiProperty({ example: 'Comida' }) @IsString() @MaxLength(40) category: string;
  @ApiPropertyOptional({ minimum: 1, maximum: 5, description: '1 Opinión · 2 Historia + Lista · 3 Itinerario · 4 Guía práctica · 5 Fotoensayo' }) @IsOptional() @IsInt() @Min(1) @Max(5) layout?: number;
  @ApiPropertyOptional({ description: 'Contenido del diseño: { txt: {…}, top, itin, faqs… }' }) @IsOptional() @IsObject() content?: Record<string, unknown>;
  @ApiPropertyOptional() @IsOptional() @IsObject() contentEn?: Record<string, unknown>;
  @ApiPropertyOptional() @IsOptional() @IsDateString() publishedAt?: string;
  @ApiProperty({ type: LocalizedDto }) @ValidateNested() @Type(() => LocalizedDto) title: LocalizedDto;
  @ApiProperty({ type: LocalizedDto }) @ValidateNested() @Type(() => LocalizedDto) excerpt: LocalizedDto;
  @ApiPropertyOptional({ type: LocalizedDto }) @IsOptional() @ValidateNested() @Type(() => LocalizedDto) body?: LocalizedDto;
  @ApiProperty() @IsString() author: string;
  @ApiProperty({ description: 'URL https o ruta del sitio (/brand/…)' }) @Matches(/^(https?:\/\/\S+|\/[\w\-./%]+)$/) image: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) readMinutes?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() tourSlug?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() featured?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() published?: boolean;
}
export class UpdatePostDto extends PartialType(CreatePostDto) {}
