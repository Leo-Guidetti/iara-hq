-- SabIA: resumo pocket, podcast do dia e "não entendi" (pedido do Leo, 01/12/2026). Só aditiva.
--  1. sabia.itens ganha resumo (tópicos para a tela), resumo_fonte ('texto' | 'chamada') e fatos (ficha para o roteiro).
--  2. sabia.episodios: roteiro em capítulos e falas, áudio no bucket privado sabia-podcast, capítulos com o segundo de início.
--  3. sabia.duvidas: o que o Leo não entendeu (de um capítulo ou de um item). O próximo episódio responde no bloco
--     "Você perguntou" e a resposta fica em texto também.
--  4. Feed privado do podcast (token em core.perfil.config.podcast_token), para assinar no app Podcasts do iPhone.
--  5. RPCs do hub e cron de segurança do podcast (o normal é a sabia-trilha chamar o podcast logo depois da trilha).

-- 1) Resumo pocket
alter table sabia.itens add column if not exists resumo text;
alter table sabia.itens add column if not exists resumo_fonte text;
alter table sabia.itens add column if not exists fatos text;

-- 2) Episódios
create table if not exists sabia.episodios (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  data date not null,
  trilha_id bigint references sabia.trilhas(id) on delete set null,
  status text not null default 'roteiro' check (status in ('roteiro', 'audio', 'pronto', 'erro')),
  titulo text,
  roteiro jsonb not null default '[]'::jsonb,   -- [{titulo, tipo, item_ids, falas: [{voz: 'A'|'B', texto}]}]
  capitulos jsonb not null default '[]'::jsonb, -- [{titulo, tipo, inicio_s}]
  voz text,                                     -- 'chirp' | 'gemini' (provedor do áudio gravado)
  audio_path text,
  bytes int,
  duracao_s int,
  caracteres int,
  custo_usd numeric(10, 4) not null default 0,
  run_id bigint,
  erro text,
  ouvido_s int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, data)
);
alter table sabia.episodios enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'sabia' and tablename = 'episodios' and policyname = 'episodios_dono') then
    create policy episodios_dono on sabia.episodios for select to authenticated using (user_id = auth.uid());
  end if;
end $$;
revoke all on sabia.episodios from anon;

-- 3) Dúvidas
create table if not exists sabia.duvidas (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  texto text,                    -- vazio = "explique melhor este trecho"
  contexto text,                 -- título do capítulo ou do item, gravado na hora
  item_id bigint references sabia.itens(id) on delete set null,
  episodio_id bigint references sabia.episodios(id) on delete set null,
  capitulo int,
  status text not null default 'aberta' check (status in ('aberta', 'respondida', 'cancelada')),
  resposta text,
  respondida_episodio bigint references sabia.episodios(id) on delete set null,
  respondida_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists duvidas_abertas on sabia.duvidas (user_id) where status = 'aberta';
alter table sabia.duvidas enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'sabia' and tablename = 'duvidas' and policyname = 'duvidas_dono') then
    create policy duvidas_dono on sabia.duvidas for select to authenticated using (user_id = auth.uid());
  end if;
end $$;
revoke all on sabia.duvidas from anon;

-- 4) Áudio: bucket privado; o dono lê pela URL assinada. Só a função (service role) grava.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sabia-podcast', 'sabia-podcast', false, 62914560, array['audio/mpeg'])
on conflict (id) do nothing;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'sabia-podcast: dono lê') then
    create policy "sabia-podcast: dono lê" on storage.objects for select to authenticated
      using (bucket_id = 'sabia-podcast' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
end $$;

update core.perfil
   set config = coalesce(config, '{}'::jsonb) || jsonb_build_object('podcast_token',
         replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
 where not coalesce(config, '{}'::jsonb) ? 'podcast_token';

-- 5) RPCs do hub
create or replace function public.hub_sabia() returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (select m.user_id from core.members m where m.user_id = auth.uid()),
  hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
  t as (
    select t.* from sabia.trilhas t, me, hoje
     where t.user_id = me.user_id and t.data <= hoje.d and t.tipo <> 'hobby'
       and t.data >= core.inicio_oficial(me.user_id)
     order by t.data desc, t.id desc limit 1
  ),
  ep as (
    select e.* from sabia.episodios e, me, hoje
     where e.user_id = me.user_id and e.data <= hoje.d and e.data >= hoje.d - 3
     order by e.data desc limit 1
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
    'episodio', (select jsonb_build_object('id', ep.id, 'data', ep.data, 'status', ep.status, 'titulo', ep.titulo,
                                           'capitulos', ep.capitulos, 'audio_path', ep.audio_path, 'duracao_s', ep.duracao_s,
                                           'voz', ep.voz, 'erro', ep.erro, 'hoje', ep.data = (select d from hoje),
                                           'roteiro', case when ep.audio_path is null then ep.roteiro end) from ep),
    'duvidas', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'texto', d.texto, 'contexto', d.contexto, 'status', d.status,
                                          'resposta', d.resposta, 'created_at', d.created_at) order by d.created_at desc)
        from (select d.* from sabia.duvidas d, me where d.user_id = me.user_id and d.status <> 'cancelada'
               order by d.created_at desc limit 12) d
    ), '[]'::jsonb),
    'podcast', (select jsonb_build_object('voz', coalesce(p.config #>> '{podcast,voz}', 'chirp'), 'token', p.config ->> 'podcast_token')
                  from core.perfil p, me where p.user_id = me.user_id)
  ) end;
$$;
revoke all on function public.hub_sabia() from public, anon;
grant execute on function public.hub_sabia() to authenticated;

-- Marca uma dúvida. Contexto = título do item ou do capítulo, para a SabIA saber do que se trata.
create or replace function public.hub_sabia_duvida(p_texto text, p_item bigint default null, p_episodio bigint default null,
                                                   p_capitulo int default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_ctx text; v_id bigint; v_texto text := nullif(btrim(coalesce(p_texto, '')), '');
begin
  if not exists (select 1 from core.members m where m.user_id = auth.uid()) then raise exception 'sem acesso'; end if;
  if v_texto is not null and length(v_texto) > 600 then v_texto := left(v_texto, 600); end if;
  if p_item is not null then
    select i.titulo into v_ctx from sabia.itens i where i.id = p_item and i.user_id = auth.uid();
    if v_ctx is null then raise exception 'item não encontrado'; end if;
  elsif p_episodio is not null then
    select coalesce(e.capitulos -> p_capitulo ->> 'titulo', e.titulo) into v_ctx
      from sabia.episodios e where e.id = p_episodio and e.user_id = auth.uid();
    if not found then raise exception 'episódio não encontrado'; end if;
  elsif v_texto is null then
    raise exception 'escreva a dúvida';
  end if;
  insert into sabia.duvidas (user_id, texto, contexto, item_id, episodio_id, capitulo)
  values (auth.uid(), v_texto, v_ctx, p_item, p_episodio, p_capitulo) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.hub_sabia_duvida(text, bigint, bigint, int) from public, anon;
grant execute on function public.hub_sabia_duvida(text, bigint, bigint, int) to authenticated;

-- Desiste de uma dúvida ainda aberta (não apaga: marca cancelada).
create or replace function public.hub_sabia_duvida_cancelar(p_id bigint) returns boolean
language sql security definer set search_path = '' as $$
  with u as (
    update sabia.duvidas d set status = 'cancelada'
     where d.id = p_id and d.user_id = auth.uid() and d.status = 'aberta' returning 1)
  select exists (select 1 from u);
$$;
revoke all on function public.hub_sabia_duvida_cancelar(bigint) from public, anon;
grant execute on function public.hub_sabia_duvida_cancelar(bigint) to authenticated;

-- Escolhe a voz do podcast ('chirp' grátis ou 'gemini' conversa) para comparar no piloto.
create or replace function public.hub_sabia_podcast_voz(p_voz text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_voz not in ('chirp', 'gemini') then raise exception 'voz inválida: %', p_voz; end if;
  if not exists (select 1 from core.members m where m.user_id = auth.uid()) then raise exception 'sem acesso'; end if;
  update core.perfil p
     set config = jsonb_set(coalesce(p.config, '{}'::jsonb), '{podcast}',
                            coalesce(p.config -> 'podcast', '{}'::jsonb) || jsonb_build_object('voz', p_voz))
   where p.user_id = auth.uid();
  return found;
end $$;
revoke all on function public.hub_sabia_podcast_voz(text) from public, anon;
grant execute on function public.hub_sabia_podcast_voz(text) to authenticated;

-- Quanto do episódio ele ouviu (o maior ponto alcançado), para a SabIA saber se o formato funciona.
create or replace function public.hub_sabia_ouvido(p_episodio bigint, p_segundos int) returns boolean
language sql security definer set search_path = '' as $$
  with u as (
    update sabia.episodios e set ouvido_s = greatest(e.ouvido_s, least(coalesce(p_segundos, 0), coalesce(e.duracao_s, 0)))
     where e.id = p_episodio and e.user_id = auth.uid() returning 1)
  select exists (select 1 from u);
$$;
revoke all on function public.hub_sabia_ouvido(bigint, int) from public, anon;
grant execute on function public.hub_sabia_ouvido(bigint, int) to authenticated;

-- 6) Rede de segurança: o podcast sai logo depois da trilha (a sabia-trilha chama a sabia-podcast); este job
-- refaz só o que faltou (idempotente: episódio pronto é pulado; roteiro sem áudio tenta o áudio de novo).
do $$
begin
  if exists (select 1 from cron.job where jobname = 'sabia-podcast') then perform cron.unschedule('sabia-podcast'); end if;
  perform cron.schedule('sabia-podcast', '15 10 * * *', $c$ select core_private.call_function('sabia-podcast', '{"action":"gerar"}'::jsonb) $c$);
end $$;
