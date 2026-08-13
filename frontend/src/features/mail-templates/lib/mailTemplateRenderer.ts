import type {
  MailTemplate,
  MailTemplateVariable,
} from "../model/mailTemplate.types";

const TOKEN_PATTERN = /{{\s*([a-z][a-z0-9_]{1,49})\s*}}/g;

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function variableLabel(key: string): string {
  const words = key.replaceAll("_", " ");
  return words.charAt(0).toLocaleUpperCase("fr") + words.slice(1);
}

export function extractMailTemplateTokens(
  ...contents: Array<string | null | undefined>
): string[] {
  const keys = new Set<string>();
  for (const content of contents) {
    if (!content) continue;
    for (const match of content.matchAll(TOKEN_PATTERN)) keys.add(match[1]);
  }
  return [...keys];
}

export function getUsedMailTemplateVariables(
  template: MailTemplate,
): MailTemplateVariable[] {
  const usedKeys = extractMailTemplateTokens(
    template.subject,
    template.htmlContent,
    template.textContent,
  );
  const declared = new Map(
    (template.variables ?? []).map((variable) => [variable.key, variable]),
  );

  return usedKeys.map(
    (key) =>
      declared.get(key) ?? {
        key,
        label: variableLabel(key),
        type: "text",
        required: true,
        defaultValue: "",
      },
  );
}

function replaceTokens(
  content: string,
  values: Record<string, string>,
  html: boolean,
): string {
  return content.replace(TOKEN_PATTERN, (token, key: string) => {
    if (!(key in values)) return token;
    return html ? escapeHtml(values[key]) : values[key];
  });
}

function htmlToPlainText(html: string): string {
  if (typeof DOMParser === "undefined") return "";
  const document = new DOMParser().parseFromString(html, "text/html");
  return (document.body.textContent ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

export type RenderedMailTemplate = {
  subject: string;
  htmlBody: string;
  textBody: string;
  missingVariables: MailTemplateVariable[];
  unresolvedKeys: string[];
};

export function renderMailTemplate(
  template: MailTemplate,
  inputValues: Record<string, string>,
): RenderedMailTemplate {
  const variables = getUsedMailTemplateVariables(template);
  const resolvedValues = Object.fromEntries(
    variables.map((variable) => [
      variable.key,
      inputValues[variable.key] ?? variable.defaultValue ?? "",
    ]),
  );
  const missingVariables = variables.filter(
    (variable) =>
      variable.required && !resolvedValues[variable.key]?.trim(),
  );
  const subject = replaceTokens(template.subject, resolvedValues, false);
  const htmlBody = replaceTokens(template.htmlContent, resolvedValues, true);
  const textBody = template.textContent?.trim()
    ? replaceTokens(template.textContent, resolvedValues, false)
    : htmlToPlainText(htmlBody);
  const unresolvedKeys = extractMailTemplateTokens(subject, htmlBody, textBody);

  return {
    subject,
    htmlBody,
    textBody,
    missingVariables,
    unresolvedKeys,
  };
}
