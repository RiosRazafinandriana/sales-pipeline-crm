type MailComposeParams = {
  to?: string | null;
  name?: string | null;
  leadId?: string | number | null;
};

export function buildMailComposePath({
  to,
  name,
  leadId,
}: MailComposeParams): string {
  const params = new URLSearchParams();

  if (to) params.set("to", to);
  if (name) params.set("name", name);
  if (leadId != null) params.set("leadId", String(leadId));

  const query = params.toString();
  return query ? `/commercial/mail/new?${query}` : "/commercial/mail/new";
}
