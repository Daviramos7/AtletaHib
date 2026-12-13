-- MIGRATION NECESSÁRIA — NÃO APLICADA. Revisar e aplicar no Supabase ANTES de ativar o modo viagem em produção.
--
-- O quê: cria a tabela public.training_breaks com check de datas, índice por (user_id, start_date)
--   e RLS por user_id (select, insert, update, delete).
-- Por quê:
--   Permitir que o atleta marque períodos de viagem/pausa (em aberto ou agendados) para que esses
--   dias não contem na meta semanal e ativem a semana de retomada (7 dias após o fim) no treino adaptativo.
-- Fora de propósito: não altera tabelas existentes nem popula dados iniciais.
-- Substitui: nada (tabela nova).
-- Roda de novo sem erro?: sim (create table if not exists, create index if not exists, drop/create policy).
-- Compatibilidade:
--   - código antigo + banco novo: o código antigo não lê nem escreve em training_breaks. OK.
--   - código novo + banco antigo: o frontend trata erro de tabela ausente (42P01 / schema cache)
--     desabilitando o card de viagem sem quebrar a tela da Academia. OK.
-- Sem volta: nada destrutivo; nenhum dado existente é apagado ou alterado.
--   Para desfazer: remover a tabela em uma migration futura (após confirmar com o dono).
-- RLS: ligada em public.training_breaks com policies select/insert/update/delete restritas a auth.uid() = user_id.

begin;

create table if not exists public.training_breaks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  start_date date not null,
  end_date date,
  label text,
  created_at timestamptz not null default now(),
  constraint training_breaks_dates_check check (end_date is null or end_date >= start_date),
  constraint training_breaks_label_length_check check (label is null or char_length(label) <= 60)
);

comment on table public.training_breaks is
  'Períodos de viagem ou pausa de treino do usuário. Dias dentro da pausa não contam na meta semanal e os 7 dias após end_date ativam o modo de retorno.';

comment on column public.training_breaks.end_date is
  'Data de término da pausa (inclusive). NULL indica pausa em aberto (ainda viajando).';

create index if not exists idx_training_breaks_user_start_date
  on public.training_breaks(user_id, start_date);

alter table public.training_breaks enable row level security;

drop policy if exists "training_breaks_select_own" on public.training_breaks;
create policy "training_breaks_select_own"
  on public.training_breaks for select
  using (auth.uid() = user_id);

drop policy if exists "training_breaks_insert_own" on public.training_breaks;
create policy "training_breaks_insert_own"
  on public.training_breaks for insert
  with check (auth.uid() = user_id);

drop policy if exists "training_breaks_update_own" on public.training_breaks;
create policy "training_breaks_update_own"
  on public.training_breaks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "training_breaks_delete_own" on public.training_breaks;
create policy "training_breaks_delete_own"
  on public.training_breaks for delete
  using (auth.uid() = user_id);

commit;
