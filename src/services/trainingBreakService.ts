import { requireSupabase } from '../lib/supabaseClient';
import { normalizeDateKey } from '../utils/dates';
import { TRAINING_BREAK_LABEL_MAX_LENGTH, type TrainingBreak } from '../domain/trainingBreaks';

export interface CreateTrainingBreakInput {
  start_date: string;
  end_date?: string | null;
  label?: string | null;
}

export interface TrainingBreaksLoadResult {
  breaks: TrainingBreak[];
  unavailable: boolean;
}

export function isMissingTrainingBreaksTableError(error: unknown): boolean {
  const err = error as { code?: unknown; message?: unknown; details?: unknown } | null | undefined;
  const code = String(err?.code ?? '');
  const message = `${String(err?.message ?? '')} ${String(err?.details ?? '')}`.toLowerCase();

  if (code === '42P01' || code === 'PGRST205') return true;
  return message.includes('training_breaks') && (
    message.includes('does not exist')
    || message.includes('schema cache')
    || message.includes('could not find the table')
  );
}

export function normalizeTrainingBreakPayload(payload: CreateTrainingBreakInput) {
  const startDate = normalizeDateKey(payload.start_date);
  if (!startDate) {
    throw new Error('Informe uma data de início válida para a viagem.');
  }

  const hasEndDate = payload.end_date !== undefined && payload.end_date !== null && String(payload.end_date).trim() !== '';
  const endDate = hasEndDate ? normalizeDateKey(payload.end_date) : null;
  if (hasEndDate && !endDate) {
    throw new Error('Informe uma data de fim válida.');
  }
  if (endDate && endDate < startDate) {
    throw new Error('A data de fim deve ser igual ou posterior à data de início.');
  }

  const rawLabel = String(payload.label ?? '').trim();
  if (rawLabel.length > TRAINING_BREAK_LABEL_MAX_LENGTH) {
    throw new Error(`O rótulo deve ter no máximo ${TRAINING_BREAK_LABEL_MAX_LENGTH} caracteres.`);
  }

  return {
    start_date: startDate,
    end_date: endDate,
    label: rawLabel || null,
  };
}

export async function listTrainingBreaks(userId: string): Promise<TrainingBreak[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('training_breaks')
    .select('*')
    .eq('user_id', userId)
    .order('start_date', { ascending: true });

  if (error) throw error;
  return (data ?? []) as TrainingBreak[];
}

export async function loadTrainingBreaksSafe(userId: string): Promise<TrainingBreaksLoadResult> {
  try {
    const breaks = await listTrainingBreaks(userId);
    return { breaks, unavailable: false };
  } catch (error) {
    if (isMissingTrainingBreaksTableError(error)) {
      return { breaks: [], unavailable: true };
    }
    throw error;
  }
}

export async function createTrainingBreak(
  userId: string,
  payload: CreateTrainingBreakInput,
): Promise<TrainingBreak> {
  const client = requireSupabase();
  const normalized = normalizeTrainingBreakPayload(payload);

  const { data, error } = await client
    .from('training_breaks')
    .insert({
      user_id: userId,
      ...normalized,
    })
    .select('*')
    .single();

  if (error) throw normalizeTrainingBreakError(error);
  return data as TrainingBreak;
}

export async function endTrainingBreak(
  userId: string,
  breakId: string,
  endDate: string,
): Promise<TrainingBreak> {
  const normalizedEnd = normalizeDateKey(endDate);
  if (!normalizedEnd) {
    throw new Error('Informe uma data válida para encerrar a viagem.');
  }

  const client = requireSupabase();
  const { data, error } = await client
    .from('training_breaks')
    .update({ end_date: normalizedEnd })
    .eq('id', breakId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) throw normalizeTrainingBreakError(error);
  return data as TrainingBreak;
}

export async function deleteTrainingBreak(userId: string, breakId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('training_breaks')
    .delete()
    .eq('id', breakId)
    .eq('user_id', userId);

  if (error) throw normalizeTrainingBreakError(error);
}

function normalizeTrainingBreakError(error: unknown): Error {
  if (isMissingTrainingBreaksTableError(error)) {
    return new Error('O modo viagem ainda não está disponível no Supabase. Aplique a migration de training_breaks.');
  }
  const err = error as { message?: unknown } | null | undefined;
  const message = String(err?.message ?? error ?? 'Erro ao salvar período de viagem.');
  if (message.toLowerCase().includes('training_breaks_dates_check')) {
    return new Error('A data de fim deve ser igual ou posterior à data de início.');
  }
  if (message.toLowerCase().includes('row-level security')) {
    return new Error('O Supabase bloqueou a operação por RLS. Faça login novamente.');
  }
  return error instanceof Error ? error : new Error(message);
}
