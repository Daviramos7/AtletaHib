import { describe, expect, it } from 'vitest';
import migrationSql from '../../database/migrations/20261213012000_training_breaks.sql?raw';

const sql = migrationSql
  .split('\n')
  .filter((line) => !line.trim().startsWith('--'))
  .join('\n');

describe('migration de modo viagem (training_breaks)', () => {
  it('não executa comandos destrutivos nem desabilita RLS', () => {
    expect(sql).not.toMatch(/\bdrop\s+(table|column)\b/i);
    expect(sql).not.toMatch(/^\s*(update\s+|delete\s+from\s+|truncate\s+)/im);
    expect(sql).not.toMatch(/\bdisable\s+row\s+level\s+security\b/i);
  });

  it('cria tabela public.training_breaks com check de datas, índice e RLS completo em transação', () => {
    expect(sql).toMatch(/^\s*begin;/m);
    expect(sql).toMatch(/^\s*commit;/m);
    expect(sql).toContain('create table if not exists public.training_breaks');
    expect(sql).toContain('end_date is null or end_date >= start_date');
    expect(sql).toContain('on public.training_breaks(user_id, start_date)');
    expect(sql).toContain('alter table public.training_breaks enable row level security');
    expect(sql).toContain('for select');
    expect(sql).toContain('for insert');
    expect(sql).toContain('for update');
    expect(sql).toContain('for delete');
    expect(sql).toContain('auth.uid() = user_id');
  });
});
