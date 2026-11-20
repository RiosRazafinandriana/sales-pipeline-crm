export const PROJECT_CUSTOM_FIELD_TYPES = [
  'text',
  'number',
  'boolean',
  'date',
] as const;

export type ProjectCustomFieldType =
  (typeof PROJECT_CUSTOM_FIELD_TYPES)[number];

export type ProjectCustomFieldConfig = {
  label: string;
  type: ProjectCustomFieldType;
  required: boolean;
  position: number;
};

export type ProjectCustomFields = Record<string, ProjectCustomFieldConfig>;

export function isPlainRecord(
  value: unknown,
): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;

  const prototype = Reflect.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function isProjectCustomFieldConfig(
  value: unknown,
): value is ProjectCustomFieldConfig {
  if (!isPlainRecord(value)) return false;

  return (
    typeof value.label === 'string' &&
    value.label.trim().length > 0 &&
    value.label.length <= 80 &&
    PROJECT_CUSTOM_FIELD_TYPES.includes(value.type as ProjectCustomFieldType) &&
    typeof value.required === 'boolean' &&
    typeof value.position === 'number' &&
    Number.isInteger(value.position) &&
    value.position >= 0
  );
}
