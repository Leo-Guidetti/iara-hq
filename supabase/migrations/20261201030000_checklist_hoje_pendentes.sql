-- Checklist do dia (pedido do Leo, 01/12): o checklist empilhava a fila inteira dos últimos 6 dias. Tudo o que ficou sem
-- registro voltava todo dia, rotinas repetiam (Trilha do dia 26, 27, 28...) e a trilha do plano da semana aparecia junto com
-- a trilha publicada pela SabIA. Aditiva: só funções novas; nenhum item é alterado.
--
-- Regra nova, montada por public.hub_checklist():
--   hoje       = o que é de hoje (data ou adiado para hoje; janela 'semana' vale a semana toda). Feitos de hoje continuam
--                visíveis, riscados. Itens iguais (mesma origem e título-base) viram uma linha só.
--   pendentes  = tarefas AVULSAS de dias anteriores (até 6 dias, nunca antes do início oficial) que ficaram sem registro.
--                Aparecem separadas, com o dia de origem; se a mesma tarefa também está hoje, entram na linha de hoje.
--   expiradas  = ROTINAS de dias anteriores sem registro: não pedem check, saem da lista (só o número volta, para o rodapé).
-- Rotina (core.item_rotina): recorrência da Casa (rec:), trilha da SabIA (trilha:), alerta renovado da ClaudIA (alerta:) e,
-- do plano da semana, treino (ref treino:), bloco de estudo/prática (área aprender) ou título que se repete em outro dia
-- do mesmo plano (Dieta do dia, Revisão de gastos). O resto é avulso (manual:, contas, "Lista de compras", "Medir cintura").

-- Título sem o complemento: "Dieta do dia (bike)" e "Trilha do dia · 50 min" viram "dieta do dia" e "trilha do dia".
create or replace function core.titulo_base(p text) returns text
language sql immutable set search_path = '' as $$
  select btrim(lower(regexp_replace(p, '\s*[(·].*$', '')))
$$;

create or replace function core.item_rotina(p_id bigint, p_chave text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_chave like 'rec:%' or p_chave like 'trilha:%' or p_chave like 'alerta:%' then true
    when p_chave like 'semana:%' then exists (
      select 1 from core.planos_semana_itens a
       where a.item_id = p_id
         and (a.ref like 'treino:%' or a.area = 'aprender'
              or exists (select 1 from core.planos_semana_itens x
                          where x.plano_id = a.plano_id and x.data <> a.data and x.incluido
                            and core.titulo_base(x.titulo) = core.titulo_base(a.titulo))))
    else false end
$$;
revoke all on function core.item_rotina(bigint, text) from public, anon, authenticated;

-- Cada linha traz `ids`: marcar uma linha marca todos os itens que ela junta (a trilha do plano e a da SabIA, por exemplo).
create or replace function public.hub_checklist() returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (select m.user_id from core.members m where m.user_id = auth.uid()),
  hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
  base as (
    select i.id, i.origem, i.titulo, i.minutos, i.hora, i.status, i.janela, i.chave_origem,
           coalesce(i.adiado_para, i.data) as dia,
           core.titulo_base(i.titulo) as tb,
           core.item_rotina(i.id, i.chave_origem) as rotina
      from core.itens i, me, hoje
     where i.user_id = me.user_id
       and coalesce(i.adiado_para, i.data) between greatest(hoje.d - 6, core.inicio_oficial(me.user_id)) and hoje.d
       and (i.status in ('pendente', 'adiado')
            or (i.status = 'feito' and coalesce(i.adiado_para, i.data) = hoje.d))
  ),
  c1 as (
    select b.*,
           case when b.dia = hoje.d then 'hoje'
                when b.janela = 'semana' and date_trunc('week', b.dia) = date_trunc('week', hoje.d) then 'hoje'
                when b.status = 'feito' then null
                when b.rotina then 'expirada'
                else 'pendente' end as grupo,
           -- a trilha do plano da semana e a trilha publicada pela SabIA são a mesma tarefa
           case when b.chave_origem like 'trilha:%'
                  or (b.origem = 'sabia' and b.chave_origem like 'semana:%' and b.tb ~ '^(trilha|recap|imers)')
                then 'sabia|trilha|' || b.dia
                else b.origem || '|' || b.tb end as chave
      from base b, hoje
  ),
  c2 as (
    -- o que sobrou de outro dia e também está hoje entra no item de hoje (sem duplicar)
    select c1.*, case when c1.grupo = 'pendente' and bool_or(c1.grupo = 'hoje') over (partition by c1.chave) then 'hoje'
                      else c1.grupo end as g
      from c1 where c1.grupo is not null
  ),
  grupos as (
    select g, chave,
           array_agg(id order by (chave_origem like 'trilha:%') desc, dia desc, id) as ids,
           (array_agg(titulo order by (chave_origem like 'trilha:%') desc, dia desc, id))[1] as titulo,
           (array_agg(origem order by (chave_origem like 'trilha:%') desc, dia desc, id))[1] as origem,
           max(minutos) as minutos, min(hora) as hora, min(dia) as desde,
           bool_or(status = 'feito') as feito
      from c2 group by g, chave
  )
  select case when not exists (select 1 from me) then null else jsonb_build_object(
    'hoje', coalesce((select jsonb_agg(jsonb_build_object('id', ids[1], 'ids', to_jsonb(ids), 'origem', origem, 'titulo', titulo,
                                   'minutos', minutos, 'hora', to_char(hora, 'HH24:MI'), 'feito', feito)
                                 order by feito, hora nulls last, ids[1])
                       from grupos where g = 'hoje'), '[]'::jsonb),
    'pendentes', coalesce((select jsonb_agg(jsonb_build_object('id', ids[1], 'ids', to_jsonb(ids), 'origem', origem, 'titulo', titulo,
                                   'minutos', minutos, 'desde', desde)
                                 order by desde, ids[1])
                       from grupos where g = 'pendente' and not feito), '[]'::jsonb),
    'expiradas', (select count(*) from grupos where g = 'expirada')) end;
$$;

revoke all on function public.hub_checklist() from public, anon;
grant execute on function public.hub_checklist() to authenticated;
