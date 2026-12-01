-- SabIA: resumo pocket e "Não entendi" (pedido do Leo, 01/12/2026). Só aditiva.
--  1. sabia.itens ganha resumo (tópicos para a tela), resumo_fonte ('texto' | 'chamada') e fatos (ficha do texto da
--     matéria, usada para responder dúvidas e, no futuro, por um roteiro em áudio).
--  2. sabia.duvidas: o que o Leo não entendeu num item. A sabia-trilha responde na hora por escrito (ação 'duvida') e a
--     trilha seguinte leva os temas das dúvidas em conta.
--  3. hub_sabia() devolve resumo e dúvidas; RPCs para marcar e desistir de uma dúvida.

-- 1) Resumo pocket
alter table sabia.itens add column if not exists resumo text;
alter table sabia.itens add column if not exists resumo_fonte text;
alter table sabia.itens add column if not exists fatos text;

-- 2) Dúvidas
create table if not exists sabia.duvidas (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  texto text,                    -- vazio = "explique melhor este assunto"
  contexto text,                 -- título do item, gravado na hora
  item_id bigint references sabia.itens(id) on delete set null,
  status text not null default 'aberta' check (status in ('aberta', 'respondida', 'cancelada')),
  resposta text,
  respondida_at timestamptz,
  run_id bigint,
  created_at timestamptz not null default now()
);
create index if not exists duvidas_user on sabia.duvidas (user_id, created_at desc);
alter table sabia.duvidas enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'sabia' and tablename = 'duvidas' and policyname = 'duvidas_dono') then
    create policy duvidas_dono on sabia.duvidas for select to authenticated using (user_id = auth.uid());
  end if;
end $$;
revoke all on sabia.duvidas from anon;

-- 3) RPCs do hub
create or replace function public.hub_sabia() returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (select m.user_id from core.members m where m.user_id = auth.uid()),
  hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
  t as (
    select t.* from sabia.trilhas t, me, hoje
     where t.user_id = me.user_id and t.data <= hoje.d and t.tipo <> 'hobby'
       and t.data >= core.inicio_oficial(me.user_id)
     order by t.data desc, t.id desc limit 1
  )
  select case when not exists (select 1 from me) then null else jsonb_build_object(
    'trilha', (select jsonb_build_object('id', t.id, 'data', t.data, 'tipo', t.tipo, 'minutos', t.minutos_total,
                                         'resumo', t.resumo, 'status', t.status, 'hoje', t.data = (select d from hoje)) from t),
    'itens', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'ordem', i.ordem, 'tema', i.tema, 'titulo', i.titulo, 'fonte', i.fonte,
                                          'url', i.url, 'formato', i.formato, 'minutos', i.minutos, 'por_que', i.por_que,
                                          'takeaway', i.takeaway, 'corpo', i.corpo, 'status', i.status, 'reacao', i.reacao,
                                          'resumo', i.resumo, 'resumo_fonte', i.resumo_fonte)
                       order by i.ordem)
        from sabia.itens i, t where i.trilha_id = t.id
    ), '[]'::jsonb),
    'duvidas', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'item_id', d.item_id, 'texto', d.texto, 'contexto', d.contexto,
                                          'status', d.status, 'resposta', d.resposta, 'created_at', d.created_at)
                       order by d.created_at desc)
        from (select d.* from sabia.duvidas d, me where d.user_id = me.user_id and d.status <> 'cancelada'
               order by d.created_at desc limit 12) d
    ), '[]'::jsonb)
  ) end;
$$;
revoke all on function public.hub_sabia() from public, anon;
grant execute on function public.hub_sabia() to authenticated;

-- Marca uma dúvida sobre um item (texto opcional) ou uma pergunta solta (texto obrigatório). Devolve o id.
create or replace function public.hub_sabia_duvida(p_texto text, p_item bigint default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_ctx text; v_id bigint; v_texto text := left(nullif(btrim(coalesce(p_texto, '')), ''), 600);
begin
  if not exists (select 1 from core.members m where m.user_id = auth.uid()) then raise exception 'sem acesso'; end if;
  if p_item is not null then
    select i.titulo into v_ctx from sabia.itens i where i.id = p_item and i.user_id = auth.uid();
    if v_ctx is null then raise exception 'item não encontrado'; end if;
  elsif v_texto is null then
    raise exception 'escreva a dúvida';
  end if;
  insert into sabia.duvidas (user_id, texto, contexto, item_id)
  values (auth.uid(), v_texto, v_ctx, p_item) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.hub_sabia_duvida(text, bigint) from public, anon;
grant execute on function public.hub_sabia_duvida(text, bigint) to authenticated;

-- Desiste de uma dúvida (não apaga: marca cancelada).
create or replace function public.hub_sabia_duvida_cancelar(p_id bigint) returns boolean
language sql security definer set search_path = '' as $$
  with u as (
    update sabia.duvidas d set status = 'cancelada'
     where d.id = p_id and d.user_id = auth.uid() and d.status <> 'cancelada' returning 1)
  select exists (select 1 from u);
$$;
revoke all on function public.hub_sabia_duvida_cancelar(bigint) from public, anon;
grant execute on function public.hub_sabia_duvida_cancelar(bigint) to authenticated;
