import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { APPLICATION_STATUS } from './application.schema.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Campos de texto del formulario (llega como multipart; el CV va en el campo `cv`). */
export class CreateApplicationDto {
  @ApiProperty() @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(120) name: string;
  @ApiProperty() @Transform(trim) @Matches(/^\+?[\d\s().-]{8,30}$/, { message: 'whatsapp no es un teléfono válido' }) whatsapp: string;
  @ApiProperty() @Transform(trim) @IsEmail() @MaxLength(160) email: string;
  @ApiProperty() @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(2000) message: string;
  @ApiProperty({ enum: ['true'] }) @IsIn(['true'], { message: 'Falta aceptar el uso de datos' }) consent: string;
  @ApiPropertyOptional({ enum: ['es', 'en'] }) @IsOptional() @IsIn(['es', 'en']) locale?: string;
}

export class UpdateApplicationStatusDto {
  @ApiProperty({ enum: APPLICATION_STATUS }) @IsIn(APPLICATION_STATUS as unknown as string[]) status: (typeof APPLICATION_STATUS)[number];
}
