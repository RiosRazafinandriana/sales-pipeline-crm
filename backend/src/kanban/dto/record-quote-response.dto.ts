import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

export class RecordQuoteResponseDto {
  @IsUUID()
  quoteId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  content!: string;
}
