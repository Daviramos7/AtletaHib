-- MIGRATION NECESSÁRIA — NÃO APLICADA. Revisar e aplicar no Supabase ANTES de publicar o frontend.
--
-- O quê: amplia a check constraint training_days_target_minutes_check de 20..90 para 20..120 min
--   e atualiza o comentário da coluna target_minutes em public.training_days.
-- Por quê:
--   O plano de 5 treinos (Push/Pull/Legs + Upper/Lower) tem sessões de até 120 min
--   (~75 min de musculação + 30–45 min de cardio fixo). A constraint antiga (20..90)
--   recusaria o insert de training_days com target_minutes = 120.
-- Substitui: a check constraint training_days_target_minutes_check criada em
--   20261107120000_three_session_plan.sql (que limitava target_minutes a 90 min).
-- Compatibilidade:
--   - código antigo + banco novo: planos de 3 dias continuam gravando target_minutes = 90
--     (dentro de 20..120) e planos antigos gravam null. OK.
--   - código novo + banco antigo: gerar o plano de 5 dias falharia no insert de
--     target_minutes = 120. Por isso o banco sobe primeiro.
-- Sem volta: nada destrutivo; nenhum dado é apagado ou alterado.
--   Para desfazer: garantir que não haja linhas com target_minutes > 90 (ou ajustá-las)
--   e recriar training_days_target_minutes_check com "between 20 and 90".
-- RLS: training_days já tem RLS por user_id; nenhuma policy é criada ou alterada.

begin;

alter table public.training_days
  drop constraint if exists training_days_target_minutes_check;

alter table public.training_days
  add constraint training_days_target_minutes_check
  check (target_minutes is null or target_minutes between 20 and 120);

comment on column public.training_days.target_minutes is
  'Duração-alvo da sessão inteira (força + cardio), até 120 min.';

commit;
