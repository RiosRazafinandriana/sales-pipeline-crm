export const MAIL_TEMPLATE_VARIABLE_TYPES = [
  'text',
  'textarea',
  'url',
  'email',
  'number',
  'date',
] as const;

export type MailTemplateVariableType =
  (typeof MAIL_TEMPLATE_VARIABLE_TYPES)[number];

export type MailTemplateVariableDefinition = {
  key: string;
  label: string;
  type: MailTemplateVariableType;
  required: boolean;
  defaultValue: string;
};

const TEMPLATE_TOKEN_PATTERN = /{{\s*([a-z][a-z0-9_]{1,49})\s*}}/g;

function labelFromKey(key: string): string {
  const words = key.replaceAll('_', ' ');
  return words.charAt(0).toLocaleUpperCase('fr') + words.slice(1);
}

export function extractMailTemplateVariableKeys(
  ...contents: Array<string | null | undefined>
): string[] {
  const keys = new Set<string>();

  for (const content of contents) {
    if (!content) continue;
    for (const match of content.matchAll(TEMPLATE_TOKEN_PATTERN)) {
      keys.add(match[1]);
    }
  }

  return [...keys];
}

export function mergeMailTemplateVariables(
  declared: MailTemplateVariableDefinition[] | undefined,
  ...contents: Array<string | null | undefined>
): MailTemplateVariableDefinition[] {
  const variables = new Map<string, MailTemplateVariableDefinition>();

  for (const variable of declared ?? []) {
    variables.set(variable.key, {
      key: variable.key,
      label: variable.label.trim(),
      type: variable.type,
      required: variable.required,
      defaultValue: variable.defaultValue?.trim() ?? '',
    });
  }

  for (const key of extractMailTemplateVariableKeys(...contents)) {
    if (!variables.has(key)) {
      variables.set(key, {
        key,
        label: labelFromKey(key),
        type: 'text',
        required: true,
        defaultValue: '',
      });
    }
  }

  return [...variables.values()];
}
