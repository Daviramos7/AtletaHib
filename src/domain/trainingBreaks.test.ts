import { describe, expect, it } from 'vitest';
import {
  activeBreakFor,
  formatBreakDayMonth,
  isDateInBreak,
  listActiveAndUpcomingBreaks,
  returnWindowEndDate,
  returnWindowFor,
  type TrainingBreak,
} from './trainingBreaks';

const closedBreak: TrainingBreak = {
  id: 'b-1',
  start_date: '2026-12-23',
  end_date: '2026-12-29',
  label: 'Natal em Petrolina',
};

const openBreak: TrainingBreak = {
  id: 'b-2',
  start_date: '2026-12-30',
  end_date: null,
  label: 'Ano Novo em Catuama',
};

describe('domínio de pausas de viagem (trainingBreaks)', () => {
  it('identifica data dentro e fora de uma pausa fechada', () => {
    expect(isDateInBreak('2026-12-22', [closedBreak], '2026-12-25')).toBe(false);
    expect(isDateInBreak('2026-12-23', [closedBreak], '2026-12-25')).toBe(true);
    expect(isDateInBreak('2026-12-26', [closedBreak], '2026-12-25')).toBe(true);
    expect(isDateInBreak('2026-12-29', [closedBreak], '2026-12-25')).toBe(true);
    expect(isDateInBreak('2026-12-30', [closedBreak], '2026-12-25')).toBe(false);
  });

  it('pausa em aberto vale de start_date até hoje (inclusive), não no futuro nem antes do início', () => {
    const today = '2027-01-02';
    expect(isDateInBreak('2026-12-29', [openBreak], today)).toBe(false);
    expect(isDateInBreak('2026-12-30', [openBreak], today)).toBe(true);
    expect(isDateInBreak('2027-01-02', [openBreak], today)).toBe(true);
    expect(isDateInBreak('2027-01-03', [openBreak], today)).toBe(false);
  });

  it('janela de retomada: dia do fim não, dia 1 e dia 7 sim, dia 8 não', () => {
    // end_date = 2026-12-29 → retomada de 2026-12-30 (dia 1) até 2027-01-05 (dia 7)
    expect(returnWindowFor([closedBreak], '2026-12-29')).toBe(false);
    expect(returnWindowFor([closedBreak], '2026-12-30')).toBe(true);
    expect(returnWindowFor([closedBreak], '2027-01-05')).toBe(true);
    expect(returnWindowFor([closedBreak], '2027-01-06')).toBe(false);
    expect(returnWindowEndDate([closedBreak], '2026-12-30')).toBe('2027-01-05');
    expect(returnWindowEndDate([closedBreak], '2027-01-06')).toBeNull();
  });

  it('não ativa janela de retomada enquanto houver outra pausa ativa hoje', () => {
    expect(returnWindowFor([closedBreak, openBreak], '2026-12-30')).toBe(false);
    expect(activeBreakFor([closedBreak, openBreak], '2026-12-30')?.id).toBe('b-2');
  });

  it('lista períodos ativos e futuros ordenados por start_date e exclui passados', () => {
    const futureBreak: TrainingBreak = { id: 'b-3', start_date: '2027-01-08', end_date: '2027-01-10', label: 'João Pessoa' };
    const result = listActiveAndUpcomingBreaks([futureBreak, closedBreak, openBreak], '2027-01-02');
    expect(result.map((item) => item.id)).toEqual(['b-2', 'b-3']);
  });

  it('formata dia/mês e usa travessão "—" para data ausente', () => {
    expect(formatBreakDayMonth('2027-01-08')).toBe('08/01');
    expect(formatBreakDayMonth(null)).toBe('—');
  });
});
