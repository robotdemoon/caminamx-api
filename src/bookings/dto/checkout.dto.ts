import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, Equals, IsArray, IsEmail, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateNested } from 'class-validator';

export class MerchDto {
  @ApiProperty() @IsString() @MaxLength(20) id: string;
  @ApiProperty({ minimum: 1, maximum: 9 }) @IsInt() @Min(1) @Max(9) qty: number;
  @ApiPropertyOptional() @IsOptional() @IsIn(['S', 'M', 'L', 'XL']) size?: string;
}

export class CustomerDto {
  @ApiProperty() @IsString() @MaxLength(120) name: string;
  @ApiProperty() @IsEmail() email: string;
  @ApiProperty() @IsString() @Matches(/^[+\d][\d\s()-]{6,24}$/, { message: 'phone inválido' }) phone: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) hotel?: string;
  @ApiPropertyOptional() @IsOptional() @IsIn(['es', 'en']) tourLang?: string;
}

export class CheckoutDto {
  @ApiProperty({ type: [String], description: 'Códigos de tour (walk, tlaq…) elegidos para el día' })
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(6) @ArrayUnique() @IsString({ each: true }) tours: string[];
  @ApiProperty({ example: '2026-12-10' }) @Matches(/^\d{4}-\d{2}-\d{2}$/) date: string;
  @ApiProperty() @IsInt() @Min(1) @Max(40) adults: number;
  @ApiProperty() @IsInt() @Min(0) @Max(40) kids: number;
  @ApiPropertyOptional({ type: [MerchDto] }) @IsOptional() @IsArray() @ArrayMaxSize(12) @ValidateNested({ each: true }) @Type(() => MerchDto) merch?: MerchDto[];
  @ApiPropertyOptional({ enum: ['tour', 'home'] }) @IsOptional() @IsIn(['tour', 'home']) ship?: 'tour' | 'home';
  @ApiProperty({ type: CustomerDto }) @ValidateNested() @Type(() => CustomerDto) customer: CustomerDto;
  @ApiProperty({ enum: ['es', 'en'] }) @IsIn(['es', 'en']) lang: 'es' | 'en';
  @ApiProperty({ description: 'Aceptó políticas y términos' }) @Equals(true, { message: 'Debes aceptar las políticas y términos' }) acceptedTerms: boolean;
}

export class RefundDto {
  @ApiPropertyOptional({ description: 'Monto en USD; si se omite, reembolso total' }) @IsOptional() @IsInt() @Min(1) amountUsd?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) reason?: string;
}
