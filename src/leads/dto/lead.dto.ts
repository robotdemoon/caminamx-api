import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEmail, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { EVENT_TYPES, LEAD_STATUS } from '../lead.schema.js';

export class CreateLeadDto {
  @ApiProperty() @IsString() @MaxLength(120) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) company?: string;
  @ApiProperty() @IsEmail() email: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() tentativeDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) @Max(5000) pax?: number;
  @ApiPropertyOptional({ enum: EVENT_TYPES }) @IsOptional() @IsIn(EVENT_TYPES as unknown as string[]) eventType?: (typeof EVENT_TYPES)[number];
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) notes?: string;
  @ApiPropertyOptional() @IsOptional() @IsIn(['es', 'en']) locale?: string;
}

export class UpdateLeadStatusDto {
  @ApiProperty({ enum: LEAD_STATUS }) @IsIn(LEAD_STATUS as unknown as string[]) status: (typeof LEAD_STATUS)[number];
}
