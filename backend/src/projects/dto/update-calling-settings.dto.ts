import { IsIn } from 'class-validator';

export class UpdateCallingSettingsDto {
  @IsIn(['fake_softphone', 'browser_recording'])
  callingMode!: 'fake_softphone' | 'browser_recording';
}
