export type MailTemplateKind = "quote" | "followup";

export type MailTemplateVariableType =
  | "text"
  | "textarea"
  | "url"
  | "email"
  | "number"
  | "date";

export type MailTemplateVariable = {
  key: string;
  label: string;
  type: MailTemplateVariableType;
  required: boolean;
  defaultValue: string;
};

export type MailTemplate = {
  id: string;
  projectId: string;
  kind: MailTemplateKind;
  name: string;
  subject: string;
  htmlContent: string;
  textContent: string | null;
  variables: MailTemplateVariable[];
  updatedAt: string;
};

export type SaveMailTemplateInput = {
  name: string;
  subject: string;
  htmlContent: string;
  textContent?: string;
  variables?: MailTemplateVariable[];
};
