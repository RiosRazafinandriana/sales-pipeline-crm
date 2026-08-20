import { IsIn } from 'class-validator';

export class UpdateCallingSettingsDto {
  @IsIn(['ringover', 'browser_recording'])
  callingMode!: 'ringover' | 'browser_recording';
}
