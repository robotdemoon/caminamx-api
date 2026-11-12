import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, Min, ValidateNested } from 'class-validator';
import { LocalizedDto } from '../../common/localized.dto.js';
import { REVIEW_SOURCES } from '../review.schema.js';

export class CreateReviewDto {
  @ApiProperty({ type: LocalizedDto }) @ValidateNested() @Type(() => LocalizedDto) text: LocalizedDto;
  @ApiProperty() @IsString() author: string;
  @ApiProperty({ enum: REVIEW_SOURCES }) @IsIn(REVIEW_SOURCES as unknown as string[]) source: (typeof REVIEW_SOURCES)[number];
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) @Max(5) rating?: number;
  @ApiPropertyOptional() @IsOptional() @IsArray() @IsString({ each: true }) tourSlugs?: string[];
  @ApiPropertyOptional() @IsOptional() @IsBoolean() published?: boolean;
}
export class UpdateReviewDto extends PartialType(CreateReviewDto) {}
