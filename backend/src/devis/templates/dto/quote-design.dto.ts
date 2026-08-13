import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const QUOTE_ELEMENT_KINDS = [
  'text',
  'heading',
  'image',
  'box',
  'container',
  'divider',
  'line',
  'variable',
  'lineItems',
  'totals',
  'signature',
] as const;

export type QuoteElementKind = (typeof QUOTE_ELEMENT_KINDS)[number];

export class QuoteElementStyleDto {
  @IsOptional() @IsString() @Matches(/^#[0-9A-Fa-f]{6}$/) color?: string;
  @IsOptional()
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/)
  backgroundColor?: string;
  @IsOptional() @IsString() @Matches(/^#[0-9A-Fa-f]{6}$/) borderColor?: string;
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(6)
  @Max(96)
  fontSize?: number;
  @IsOptional() @IsIn(['normal', 'bold']) fontWeight?: 'normal' | 'bold';
  @IsOptional() @IsIn(['left', 'center', 'right']) textAlign?:
    'left' | 'center' | 'right';
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(20)
  borderWidth?: number;
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(80)
  borderRadius?: number;
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  @Max(1)
  opacity?: number;
  @IsOptional()
  @IsIn(['ascending', 'descending'])
  lineDirection?: 'ascending' | 'descending';
}

export class QuoteDesignElementDto {
  @IsUUID() id!: string;
  @IsOptional() @IsUUID() parentId?: string;
  @IsIn(QUOTE_ELEMENT_KINDS) kind!: QuoteElementKind;
  @Type(() => Number) @IsNumber() @Min(0) @Max(794) x!: number;
  @Type(() => Number) @IsNumber() @Min(0) @Max(1123) y!: number;
  @Type(() => Number) @IsNumber() @Min(8) @Max(794) width!: number;
  @Type(() => Number) @IsNumber() @Min(4) @Max(1123) height!: number;
  @IsOptional() @IsString() @MaxLength(10_000) content?: string;
  @IsOptional() @IsString() @MaxLength(3_000_000) src?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(6) level?: number;
  @IsOptional()
  @ValidateNested()
  @Type(() => QuoteElementStyleDto)
  style?: QuoteElementStyleDto;
}

export class QuoteDesignPageDto {
  @IsUUID() id!: string;
  @IsString() @MaxLength(80) name!: string;
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => QuoteDesignElementDto)
  elements!: QuoteDesignElementDto[];
}

export class QuoteDesignDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(1) version!: number;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => QuoteDesignPageDto)
  pages!: QuoteDesignPageDto[];
}
