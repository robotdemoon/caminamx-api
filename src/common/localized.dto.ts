import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsString, ValidateNested } from 'class-validator';

export class LocalizedDto {
  @ApiProperty() @IsString() es: string;
  @ApiProperty() @IsString() en: string;
}

export class LocalizedListDto {
  @ApiProperty({ type: [String] }) @IsArray() @IsString({ each: true }) es: string[];
  @ApiProperty({ type: [String] }) @IsArray() @IsString({ each: true }) en: string[];
}

export { Type, ValidateNested };
