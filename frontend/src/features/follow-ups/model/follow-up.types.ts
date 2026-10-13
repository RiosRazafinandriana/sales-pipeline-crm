export type FollowUpStatus =
  | "scheduled"
  | "pending_approval"
  | "sending"
  | "sent"
  | "skipped"
  | "cancelled";

export type FollowUpStep = {
  id?: string;
  position: number;
  delayDays: number;
  label: string;
};

export type FollowUpPolicy = {
  id: string | null;
  projectId: string;
  isActive: boolean;
  approvalRequired: true;
  sendTime: string;
  timezone: string;
  steps: FollowUpStep[];
  updatedAt: string | null;
};

export type FollowUpStepInput = Pick<FollowUpStep, "delayDays" | "label">;

export type SaveFollowUpPolicyInput = Pick<
  FollowUpPolicy,
  "isActive" | "sendTime" | "timezone"
> & {
  steps: FollowUpStepInput[];
};

export type FollowUpTask = {
  id: string;
  projectId: string;
  quoteId: string;
  quoteNumber: string;
  leadId: string;
  leadName: string;
  leadEmail: string | null;
  stepLabel: string;
  delayDays: number | null;
  scheduledAt: string;
  status: FollowUpStatus;
  sentAt: string | null;
  skippedAt: string | null;
  skipReason: string | null;
  lastError: string | null;
  attemptCount: number;
};

export type SendFollowUpInput = {
  subject: string;
  body: string;
  htmlBody?: string;
  attachments: File[];
};
