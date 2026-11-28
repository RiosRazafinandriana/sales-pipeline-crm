import type { QuoteAttachment } from "@/features/quotes/model/quote.types";
import type { LeadStatus } from "@/entities/lead/model/lead-status";

export type LeadPriority = "Basse" | "Moyenne" | "Haute";

export type { LeadStatus } from "@/entities/lead/model/lead-status";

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
  expiresAt: string;
  mode: "manual" | "action";
  actionId?: string;
}

export type CallCommunicationStatus =
  "a_repondu" | "nrp" | "messagerie" | "non_attribué";

export interface LeadInteraction {
  id: string;
  type: string;
  authorType: string;
  authorId?: string;
  authorName?: string;
  channel?: string;
  quoteId?: string;
  appointmentId?: string;
  content?: string;
  plannedAt?: string;
  durationSeconds?: number;
  communicationStatus?: string;
  recordingUrl?: string;
  createdAt: string;
}

export interface LeadInteractionCounts {
  nrp: number;
  messagerie: number;
}

export interface CommercialLead {
  id: string;
  version: number;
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
  reminderAt?: string;
  hasCallSummary: boolean;
  hasCallRecording: boolean;
  isPriority: boolean;
  priority: LeadPriority;
  comments: LeadComment[];
  interactions: LeadInteraction[];
  treatment?: LeadTreatment;
  responseLabel?: string;
  overdue?: boolean;
  dueToday?: boolean;
  noRecentActivity?: boolean;
  quote?: QuoteAttachment;
  customFields: Record<string, string | number | boolean | null>;
}

export type ActionCategory =
  | "call"
  | "reminder"
  | "quote"
  | "follow-up"
  | "response"
  | "appointment"
  | "other";

export type ActionBucket = "overdue" | "now" | "today" | "upcoming";

export type ActionTone = "danger" | "warning" | "info" | "success" | "neutral";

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
  | "consultation"
  | "payment"
  | "reminder"
  | "appointment"
  | "milestone"
  | "comment";

export interface LeadActivity {
  id: string;
  type: LeadActivityType;
  title: string;
  description: string;
  createdAt: string;
  metadata?: string[];
  recordingUrl?: string;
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
  | "record-payment"
  | "mark-lost"
  | "fix-phone"
  | "prepare-reminder"
  | "prepare-appointment"
  | "view-history";

export interface CommercialAction {
  id: string;
  leadId: string;
  category: ActionCategory;
  bucket: ActionBucket;
  tone: ActionTone;
  statusLabel: string;
  contextLabel: string;
  reason: string;
  deadlineLabel: string;
  primaryLabel: string;
  primaryKind: QuickActionKind;
  secondaryActions: string[];
  priorityRank: number;
  nrpAttempt?: number;
  nrpLimit?: number;
  followUpId?: string;
}

export interface PipelineStage {
  status: LeadStatus;
  label: string;
  shortLabel: string;
  tone: ActionTone;
}
