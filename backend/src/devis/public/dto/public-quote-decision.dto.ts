import { IsOptional, IsString, MinLength } from 'class-validator';

export class RejectPublicQuoteDto {
  @IsString()
  @MinLength(5)
  reason!: string;
}

