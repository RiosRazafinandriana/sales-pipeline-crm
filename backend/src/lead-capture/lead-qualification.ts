export type LeadQualification = 'froid' | 'tiede' | 'chaud';

export function qualificationFromScore(score: number): LeadQualification {
  if (score <= 30) return 'froid';
  if (score <= 60) return 'tiede';
  return 'chaud';
}
