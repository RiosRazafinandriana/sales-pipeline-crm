import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { QuoteLineItemDto } from '../../shared/dto/quote-line-item.dto';
import { QuoteDesignDto } from './quote-design.dto';

export class UpdateQuoteTemplateDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  issuerName!: string;

  @IsString()
  @MaxLength(500)
  issuerAddress!: string;

  @ValidateIf((_, value: unknown) => value !== '')
  @IsEmail()
  @MaxLength(200)
  issuerEmail!: string;

  @IsString()
  @MaxLength(60)
  issuerPhone!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  issuerRegistration?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  defaultSubject!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1500)
  defaultIntroduction?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  defaultTerms?: string;

  @IsOptional()
  @IsString()
  @MaxLength(800)
  footerText?: string;

  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  defaultTaxRate!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  validityDays!: number;

  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/)
  accentColor!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => QuoteLineItemDto)
  defaultLineItems!: QuoteLineItemDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => QuoteDesignDto)
  design?: QuoteDesignDto;
}
