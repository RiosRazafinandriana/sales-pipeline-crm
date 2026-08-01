import type { QuoteAttachment } from "@/features/quotes/model/quote.types";

export type LeadPriority = "Basse" | "Moyenne" | "Haute";

export type LeadStatus =
  | "nouveau"
  | "en_qualification"
  | "devis_a_envoyer"
  | "a_recontacter"
  | "devis_envoyé"
  | "a_repondu"
  | "a_relancer"
  | "acquis"
  | "perdu";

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
  leadStatus: LeadStatus;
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
  customFields: Record<string, string | number | boolean | null>;
}

export interface KanbanStage {
  id: LeadStage;
  label: string;
  tone: StageTone;
}

export type ActionCategory =
  | "call"
  | "quote"
  | "follow-up"
  | "response"
  | "appointment"
  | "other";

export type ActionBucket = "overdue" | "now" | "today" | "upcoming";

export type ActionTone =
  | "danger"
  | "warning"
  | "info"
  | "success"
  | "neutral";

export type AppointmentType = "rdv_decouverte" | "rdv" | "rdv_closing";

export type BadgeSource = "system" | "custom";

export interface LeadBadge {
  id: string;
  label: string;
  color: string;
  source: BadgeSource;
  description?: string;
}

export type LeadActivityType =
  | "lead"
  | "call"
  | "message"
  | "quote"
  | "reminder"
  | "appointment"
  | "status"
  | "comment";

export interface LeadActivity {
  id: string;
  type: LeadActivityType;
  title: string;
  description: string;
  createdAt: string;
  metadata?: string[];
}

export type QuickActionKind =
  | "take-lead"
  | "call"
  | "create-quote"
  | "complete-quote"
  | "send-quote"
  | "quote-tracking"
  | "validate-follow-up"
  | "process-response"
  | "fix-phone"
  | "prepare-appointment"
  | "view-history";

export interface CommercialAction {
  id: string;
  leadId: string;
  category: ActionCategory;
  bucket: ActionBucket;
  tone: ActionTone;
  label: string;
  reason: string;
  deadlineLabel: string;
  context: string[];
  primaryLabel: string;
  primaryKind: QuickActionKind;
  secondaryActions: string[];
  priorityRank: number;
  nrpAttempt?: number;
  nrpLimit?: number;
}

export interface PipelineStage {
  status: LeadStatus;
  label: string;
  shortLabel: string;
  tone: ActionTone;
}
