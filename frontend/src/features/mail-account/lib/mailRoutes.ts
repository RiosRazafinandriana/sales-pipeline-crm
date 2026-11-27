type MailComposeParams = {
  to?: string | null;
  name?: string | null;
  leadId?: string | number | null;
  treatmentMode?: "manual" | "action" | null;
  treatmentAction?: string | null;
};

export function buildMailComposePath({
  to,
  name,
  leadId,
  treatmentMode,
  treatmentAction,
}: MailComposeParams): string {
  const params = new URLSearchParams();

  if (to) params.set("to", to);
  if (name) params.set("name", name);
  if (leadId != null) params.set("leadId", String(leadId));
  if (treatmentMode) params.set("treatmentMode", treatmentMode);
  if (treatmentAction) params.set("treatmentAction", treatmentAction);

  const query = params.toString();
  return query ? `/commercial/mail/new?${query}` : "/commercial/mail/new";
}
