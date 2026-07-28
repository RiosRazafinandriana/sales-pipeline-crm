import type { QuoteAttachment } from "@/features/quotes/model/quote.types";

export type LeadPriority = "Basse" | "Moyenne" | "Haute";

export type LeadStage =
  | "to-contact"
  | "quote-preparation"
  | "quote-to-send"
  | "follow-up"
  | "replied"
  | "waiting";

export type StageTone = "warning" | "success";

export interface LeadComment {
  id: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface LeadTreatment {
  userId: string;
  userName: string;
  startedAt: string;
}

export interface CommercialLead {
  id: string;
  company: string;
  createdAt: string;
  description: string;
  email: string;
  phone: string;
  country: string;
  countryCode: string;
  source: string;
  action: string;
  score: number;
  callCount: number;
  messageCount: number;
  appointmentAt?: string;
  hasCallSummary: boolean;
  hasCallRecording: boolean;
  isPriority: boolean;
  priority: LeadPriority;
  owner: string;
  stage: LeadStage;
  comments: LeadComment[];
  treatment?: LeadTreatment;
  responseLabel?: string;
  overdue?: boolean;
  dueToday?: boolean;
  noRecentActivity?: boolean;
  quote?: QuoteAttachment;
}

export interface KanbanStage {
  id: LeadStage;
  label: string;
  tone: StageTone;
}
