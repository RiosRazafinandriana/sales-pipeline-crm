export type LeadPriority = "Basse" | "Moyenne" | "Haute";

export type LeadStage =
  | "to-contact"
  | "quote-preparation"
  | "quote-to-send"
  | "follow-up"
  | "replied"
  | "waiting";

export type StageTone = "warning" | "success";

export interface CommercialLead {
  id: string;
  company: string;
  country: string;
  countryCode: string;
  source: string;
  action: string;
  score: number;
  priority: LeadPriority;
  owner: string;
  stage: LeadStage;
  responseLabel?: string;
  overdue?: boolean;
  dueToday?: boolean;
  noRecentActivity?: boolean;
}

export interface KanbanStage {
  id: LeadStage;
  label: string;
  tone: StageTone;
}
