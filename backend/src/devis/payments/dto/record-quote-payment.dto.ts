import { Type } from 'class-transformer';
import {
  IsEnum,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { QuotePaymentMethod } from 'src/domain';

export class RecordQuotePaymentDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @IsISO8601()
  paidAt!: string;

  @IsEnum(QuotePaymentMethod)
  method!: QuotePaymentMethod;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  reference?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;

  // Rend le POST idempotent en cas de double clic ou de reconnexion réseau.
  @IsUUID()
  @IsNotEmpty()
  requestId!: string;
}
