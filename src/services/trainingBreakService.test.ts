import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockState = vi.hoisted(() => ({
  selectError: null as any,
  selectData: [] as any[],
  inserted: null as any,
  updated: null as any,
  deletedId: null as string | null,
  filters: [] as string[],
}));

vi.mock('../lib/supabaseClient', () => ({
  requireSupabase: () => ({
    from(table: string) {
      if (table !== 'training_breaks') throw new Error(`Tabela inesperada: ${table}`);
      const state: any = { op: 'select', payload: null, filters: [] as string[] };
      const query: any = {
        select() { return query; },
        insert(payload: any) { state.op = 'insert'; state.payload = payload; return query; },
        update(payload: any) { state.op = 'update'; state.payload = payload; return query; },
        delete() { state.op = 'delete'; return query; },
        eq(col: string, val: unknown) { state.filters.push(`${col}=${val}`); return query; },
        order() { return query; },
        async single() { return run(); },
        then(resolve: (value: unknown) => void, reject: (reason: unknown) => void) {
          return Promise.resolve(run()).then(resolve, reject);
        },
      };

      function run() {
        mockState.filters = state.filters;
        if (state.op === 'select') {
          if (mockState.selectError) return { data: null, error: mockState.selectError };
          return { data: mockState.selectData, error: null };
        }
        if (state.op === 'insert') {
          mockState.inserted = state.payload;
          return { data: { id: 'brk-new', ...state.payload }, error: null };
        }
        if (state.op === 'update') {
          mockState.updated = state.payload;
          return { data: { id: 'brk-1', start_date: '2026-12-23', ...state.payload }, error: null };
        }
        if (state.op === 'delete') {
          const idFilter = state.filters.find((f: string) => f.startsWith('id='));
          mockState.deletedId = idFilter ? idFilter.slice(3) : null;
          return { data: null, error: null };
        }
        return { data: null, error: null };
      }

      return query;
    },
  }),
}));

import {
  createTrainingBreak,
  deleteTrainingBreak,
  endTrainingBreak,
  isMissingTrainingBreaksTableError,
  loadTrainingBreaksSafe,
  normalizeTrainingBreakPayload,
} from './trainingBreakService';

describe('trainingBreakService', () => {
  beforeEach(() => {
    mockState.selectError = null;
    mockState.selectData = [];
    mockState.inserted = null;
    mockState.updated = null;
    mockState.deletedId = null;
    mockState.filters = [];
  });

  it('falha "relation training_breaks does not exist" não quebra a Academia e marca indisponível', async () => {
    mockState.selectError = {
      code: '42P01',
      message: 'relation "public.training_breaks" does not exist',
    };

    const result = await loadTrainingBreaksSafe('user-1');
    expect(result).toEqual({ breaks: [], unavailable: true });
    expect(isMissingTrainingBreaksTableError(mockState.selectError)).toBe(true);
  });

  it('também trata erro PGRST205 / schema cache sem quebrar a Academia', async () => {
    mockState.selectError = {
      code: 'PGRST205',
      message: "Could not find the table 'public.training_breaks' in the schema cache",
    };

    const result = await loadTrainingBreaksSafe('user-1');
    expect(result).toEqual({ breaks: [], unavailable: true });
  });

  it('não mascara erro de rede como tabela ausente', async () => {
    mockState.selectError = new Error('Falha de rede');
    await expect(loadTrainingBreaksSafe('user-1')).rejects.toThrow('Falha de rede');
  });

  it('valida datas e tamanho do rótulo no app', () => {
    expect(() => normalizeTrainingBreakPayload({ start_date: '2027-01-10', end_date: '2027-01-08' }))
      .toThrow('data de fim');
    expect(() => normalizeTrainingBreakPayload({ start_date: '', end_date: null }))
      .toThrow('data de início');
    expect(() => normalizeTrainingBreakPayload({ start_date: '2027-01-08', label: 'a'.repeat(61) }))
      .toThrow('60');
  });

  it('cria, encerra e apaga períodos filtrando por user_id', async () => {
    const created = await createTrainingBreak('user-1', {
      start_date: '2027-01-08',
      end_date: '2027-01-10',
      label: 'João Pessoa',
    });
    expect(created.id).toBe('brk-new');
    expect(mockState.inserted).toEqual({
      user_id: 'user-1',
      start_date: '2027-01-08',
      end_date: '2027-01-10',
      label: 'João Pessoa',
    });

    const ended = await endTrainingBreak('user-1', 'brk-1', '2026-12-29');
    expect(ended.end_date).toBe('2026-12-29');
    expect(mockState.filters).toEqual(['id=brk-1', 'user_id=user-1']);

    await deleteTrainingBreak('user-1', 'brk-1');
    expect(mockState.deletedId).toBe('brk-1');
    expect(mockState.filters).toEqual(['id=brk-1', 'user_id=user-1']);
  });
});
