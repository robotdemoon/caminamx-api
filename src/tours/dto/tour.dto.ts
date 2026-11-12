import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsInt, IsNumber, IsOptional, IsString, Matches, Max, Min, ValidateNested } from 'class-validator';
import { LocalizedDto, LocalizedListDto } from '../../common/localized.dto.js';

export class ItineraryStepDto {
  @ApiProperty() @IsString() time: string;
  @ApiProperty({ type: LocalizedDto }) @ValidateNested() @Type(() => LocalizedDto) text: LocalizedDto;
}

export class CreateTourDto {
  @ApiProperty() @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) slug: string;
  @ApiProperty() @IsString() code: string;
  @ApiProperty({ minimum: 1, maximum: 4 }) @IsInt() @Min(1) @Max(4) slot: number;
  @ApiProperty() @IsString() hour: string;
  @ApiProperty() @IsString() duration: string;
  @ApiProperty() @IsInt() @Min(1) maxGroup: number;
  @ApiProperty() @IsNumber() @Min(0) priceUsd: number;
  @ApiProperty({ description: 'URL https o ruta del sitio (/uploads/…)' }) @Matches(/^(https?:\/\/\S+|\/[\w\-./%]+)$/) image: string;
  @ApiProperty({ type: LocalizedDto }) @ValidateNested() @Type(() => LocalizedDto) name: LocalizedDto;
  @ApiProperty({ type: LocalizedDto }) @ValidateNested() @Type(() => LocalizedDto) place: LocalizedDto;
  @ApiProperty({ type: LocalizedDto }) @ValidateNested() @Type(() => LocalizedDto) description: LocalizedDto;
  @ApiProperty({ type: LocalizedDto }) @ValidateNested() @Type(() => LocalizedDto) meetingPoint: LocalizedDto;
  @ApiProperty({ type: LocalizedListDto }) @ValidateNested() @Type(() => LocalizedListDto) includes: LocalizedListDto;
  @ApiProperty({ type: LocalizedListDto }) @ValidateNested() @Type(() => LocalizedListDto) excludes: LocalizedListDto;
  @ApiPropertyOptional({ type: [ItineraryStepDto] }) @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => ItineraryStepDto) itinerary?: ItineraryStepDto[];
  @ApiPropertyOptional() @IsOptional() @IsArray() @IsString({ each: true }) relatedSlugs?: string[];
  @ApiPropertyOptional() @IsOptional() @IsBoolean() published?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsInt() order?: number;
}
export class UpdateTourDto extends PartialType(CreateTourDto) {}
