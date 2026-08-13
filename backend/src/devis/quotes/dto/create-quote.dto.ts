import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
  IsUUID,
} from 'class-validator';
import { QuoteLineItemDto } from '../../shared/dto/quote-line-item.dto';
import { QuoteDesignDto } from '../../templates/dto/quote-design.dto';

export class CreateQuoteDto {
  @IsOptional()
  @IsUUID()
  templateId?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => QuoteDesignDto)
  design?: QuoteDesignDto;

  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  subject!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1500)
  introduction?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  terms?: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  taxRate!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  validityDays!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => QuoteLineItemDto)
  lineItems!: QuoteLineItemDto[];
}
