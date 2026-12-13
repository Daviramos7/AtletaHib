export const IMPORT_CONFIDENCE_VALUES = ['low', 'medium', 'high', 'manual_review'] as const;
export type ImportConfidence = (typeof IMPORT_CONFIDENCE_VALUES)[number];

export const CARDIO_DISTANCE_SOURCES = ['wearable', 'treadmill', 'manual'] as const;
export type CardioDistanceSource = (typeof CARDIO_DISTANCE_SOURCES)[number];

export const CARDIO_ACTIVITY_TYPES = [
  'treadmill',
  'outdoor_run',
  'walk',
  'stairs',
  'bike',
  'elliptical',
  'other',
] as const;
export type CardioActivityType = (typeof CARDIO_ACTIVITY_TYPES)[number];

export const CARDIO_IMPORT_METHODS = [
  'manual',
  'screenshot_json',
  'health_connect_inferred',
  'other',
] as const;
export type CardioImportMethod = (typeof CARDIO_IMPORT_METHODS)[number];

export const SLEEP_IMPORT_METHODS = [
  'manual',
  'screenshot_json',
  'health_connect_corrected',
  'other',
] as const;
export type SleepImportMethod = (typeof SLEEP_IMPORT_METHODS)[number];

export const MEAL_TYPES = ['cafe', 'lanche1', 'almoco', 'lanche2', 'jantar', 'extra'] as const;
export type MealType = (typeof MEAL_TYPES)[number];

function formatAllowedValues(allowed: readonly string[]): string {
  if (allowed.length <= 1) return allowed[0] ?? '';
  return `${allowed.slice(0, -1).join(', ')} ou ${allowed[allowed.length - 1]}`;
}

export function normalizeEnumField<T extends string>(
  value: unknown,
  field: string,
  allowed: readonly T[],
  defaultValue: T,
): T;
export function normalizeEnumField<T extends string>(
  value: unknown,
  field: string,
  allowed: readonly T[],
  defaultValue: T | null,
): T | null;
export function normalizeEnumField<T extends string>(
  value: unknown,
  field: string,
  allowed: readonly T[],
  defaultValue: T | null,
): T | null {
  if (value === null || value === undefined) return defaultValue;
  if (typeof value !== 'string') {
    throw new Error(`${field}: "${String(value)}" não é aceito; use ${formatAllowedValues(allowed)}.`);
  }

  const trimmed = value.trim();
  if (!trimmed) return defaultValue;

  const normalized = trimmed.toLowerCase();
  if ((allowed as readonly string[]).includes(normalized)) {
    return normalized as T;
  }

  throw new Error(`${field}: "${trimmed}" não é aceito; use ${formatAllowedValues(allowed)}.`);
}
