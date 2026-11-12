import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsEmail, IsIn, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateIf, ValidateNested } from 'class-validator';
import { GUIDE_STATUS, LANGUAGES } from '../guide.schema.js';

export class UnavailabilityDto {
  @ApiProperty() @Matches(/^\d{4}-\d{2}-\d{2}$/) from: string;
  @ApiProperty() @Matches(/^\d{4}-\d{2}-\d{2}$/) to: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) reason?: string;
}

export class BioDto {
  @ApiProperty() @IsString() @MaxLength(1200) es: string;
  @ApiProperty() @IsString() @MaxLength(1200) en: string;
}

export class CreateGuideDto {
  @ApiProperty() @IsString() @MaxLength(60) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) last?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @ApiPropertyOptional() @IsOptional() @ValidateIf((o: { email?: string }) => o.email !== "") @IsEmail() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(2000) @Max(2100) sinceYear?: number;
  @ApiPropertyOptional({ enum: GUIDE_STATUS }) @IsOptional() @IsIn(GUIDE_STATUS as unknown as string[]) status?: (typeof GUIDE_STATUS)[number];
  @ApiProperty({ type: [String], enum: LANGUAGES }) @IsArray() @ArrayMinSize(1) @IsIn(LANGUAGES as unknown as string[], { each: true }) languages: string[];
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayMaxSize(12) @IsString({ each: true }) skills?: string[];
  @ApiPropertyOptional({ type: [Boolean] }) @IsOptional() @IsArray() @ArrayMinSize(7) @ArrayMaxSize(7) @IsBoolean({ each: true }) days?: boolean[];
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) @Max(5000) ratePerTour?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) payMethod?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30) clabe?: string;
  @ApiPropertyOptional({ type: BioDto }) @IsOptional() @ValidateNested() @Type(() => BioDto) bio?: BioDto;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() showOnWeb?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() appAccess?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() autoAssign?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(400) photo?: string;
  @ApiPropertyOptional({ type: [UnavailabilityDto] }) @IsOptional() @IsArray() @ArrayMaxSize(40) @ValidateNested({ each: true }) @Type(() => UnavailabilityDto) unavailable?: UnavailabilityDto[];
}
export class UpdateGuideDto extends PartialType(CreateGuideDto) {}

export class AssignDto {
  @ApiProperty() @IsString() @MaxLength(20) tourCode: string;
  @ApiProperty() @Matches(/^\d{4}-\d{2}-\d{2}$/) date: string;
  @ApiProperty({ nullable: true, description: 'Código del guía; null para quitar la asignación' }) @IsOptional() @IsString() @MaxLength(20) guideCode: string | null;
  @ApiPropertyOptional({ description: 'Avisar por correo al guía y a los clientes (por defecto sí)' }) @IsOptional() @IsBoolean() notify?: boolean;
}

/** Un guía marca sus propios días no disponibles. */
export class MyUnavailabilityDto {
  @ApiProperty({ type: [UnavailabilityDto] }) @IsArray() @ArrayMaxSize(40) @ValidateNested({ each: true }) @Type(() => UnavailabilityDto) ranges: UnavailabilityDto[];
}
