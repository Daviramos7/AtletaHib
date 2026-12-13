import { normalizeDateKey, todayLocalKey } from '../utils/dates';

export interface TrainingBreak {
  id: string;
  user_id?: string;
  start_date: string;
  end_date: string | null;
  label?: string | null;
  created_at?: string | null;
}

export const RETURN_WINDOW_DAYS = 7;
export const TRAINING_BREAK_LABEL_MAX_LENGTH = 60;

/**
 * Verdadeiro quando `dateKey` cai em alguma pausa de treino.
 * Período em aberto (`end_date === null`) vale de `start_date` até `todayKey`.
 */
export function isDateInBreak(
  dateKey: string,
  breaks: TrainingBreak[] = [],
  todayKey: string = todayLocalKey(),
): boolean {
  const target = normalizeDateKey(dateKey);
  if (!target || !breaks.length) return false;
  const normalizedToday = normalizeDateKey(todayKey);

  for (const item of breaks) {
    const start = normalizeDateKey(item.start_date);
    if (!start) continue;
    const effectiveEnd = item.end_date ? normalizeDateKey(item.end_date) : normalizedToday;
    if (!effectiveEnd || effectiveEnd < start) continue;
    if (target >= start && target <= effectiveEnd) return true;
  }
  return false;
}

/**
 * Retorna a data final (YYYY-MM-DD) da janela de retomada se `todayKey` estiver
 * nos 7 dias seguintes ao término (`end_date + 1` até `end_date + 7`) de uma pausa
 * encerrada e não estiver dentro de outra pausa ativa hoje.
 */
export function returnWindowEndDate(
  breaks: TrainingBreak[] = [],
  todayKey: string = todayLocalKey(),
): string | null {
  const today = normalizeDateKey(todayKey);
  if (!today || !breaks.length) return null;
  if (isDateInBreak(today, breaks, today)) return null;

  let latestUntil: string | null = null;
  for (const item of breaks) {
    if (!item.end_date) continue;
    const end = normalizeDateKey(item.end_date);
    if (!end) continue;
    const windowStart = shiftUtcDateKey(end, 1);
    const windowEnd = shiftUtcDateKey(end, RETURN_WINDOW_DAYS);
    if (today >= windowStart && today <= windowEnd) {
      if (!latestUntil || windowEnd > latestUntil) latestUntil = windowEnd;
    }
  }
  return latestUntil;
}

/**
 * Verdadeiro nos 7 dias seguintes a um `end_date` (dia do fim + 1 até + 7).
 */
export function returnWindowFor(
  breaks: TrainingBreak[] = [],
  todayKey: string = todayLocalKey(),
): boolean {
  return returnWindowEndDate(breaks, todayKey) !== null;
}

/**
 * Retorna a pausa ativa em `todayKey` (se houver), priorizando pausas em aberto.
 */
export function activeBreakFor(
  breaks: TrainingBreak[] = [],
  todayKey: string = todayLocalKey(),
): TrainingBreak | null {
  const today = normalizeDateKey(todayKey);
  if (!today || !breaks.length) return null;
  const active = breaks.filter((item) => isDateInBreak(today, [item], today));
  if (!active.length) return null;
  return active.find((item) => !item.end_date) ?? active[0];
}

/**
 * Lista pausas em aberto, ativas hoje ou agendadas no futuro, ordenadas por `start_date`.
 */
export function listActiveAndUpcomingBreaks(
  breaks: TrainingBreak[] = [],
  todayKey: string = todayLocalKey(),
): TrainingBreak[] {
  const today = normalizeDateKey(todayKey);
  return breaks
    .filter((item) => {
      if (!item.end_date) return true;
      const end = normalizeDateKey(item.end_date);
      return Boolean(end && (!today || end >= today));
    })
    .sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)));
}

export function formatBreakDayMonth(dateKey: string | null | undefined): string {
  const safe = normalizeDateKey(dateKey);
  if (!safe) return '—';
  const [, month, day] = safe.split('-');
  return `${day}/${month}`;
}

function shiftUtcDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days, 12));
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
