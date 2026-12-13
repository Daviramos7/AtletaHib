import { describe, expect, it } from 'vitest';
import migrationSql from '../../database/migrations/20261213004500_five_session_plan.sql?raw';

const sql = migrationSql
  .split('\n')
  .filter((line) => !line.trim().startsWith('--'))
  .join('\n');

describe('migration do plano de 5 treinos', () => {
  it('não apaga tabela/coluna, não reescreve dado e não mexe em policy', () => {
    expect(sql).not.toMatch(/\bdrop\s+(table|column)\b/i);
    expect(sql).not.toMatch(/\b(update|delete\s+from|truncate)\b/i);
    expect(sql).not.toMatch(/\bpolicy\b/i);
    expect(sql).not.toMatch(/\bdisable\s+row\s+level\s+security\b/i);
  });

  it('amplia target_minutes de 20..90 para 20..120 em transação', () => {
    expect(sql).toMatch(/^\s*begin;/m);
    expect(sql).toMatch(/^\s*commit;/m);
    expect(sql).toContain('drop constraint if exists training_days_target_minutes_check');
    expect(sql).toContain('target_minutes between 20 and 120');
  });
});
