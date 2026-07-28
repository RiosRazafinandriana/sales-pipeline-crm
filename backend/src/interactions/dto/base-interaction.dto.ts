import { IsEnum, IsUUID } from 'class-validator';
import { InteractionType } from '../interactions.constants';
import type { PostableInteractionType } from '../interactions.constants';

export abstract class BaseInteractionDto {
  @IsUUID()
  qualifiedLeadId!: string;

  @IsEnum(InteractionType)
  type!: PostableInteractionType;
}
