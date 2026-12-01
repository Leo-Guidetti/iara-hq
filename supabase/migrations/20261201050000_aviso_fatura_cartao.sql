-- Fatura do cartão no lugar das parcelas (pedido do Leo, 01/12). Aditivo e idempotente. Sem IA (custo US$ 0).
-- Antes: core.avisos_enfileirar perguntava "Conta vencendo: <compra> (3/4) ... Já está separado?" para cada parcela de
-- cartão (airton.month_plan -> upcoming, kind 'parcela'). O Leo paga tudo numa fatura mensal, então:
--   * parcelas saem dos avisos (e as que estavam na fila ou abertas no hub expiram);
--   * entra um aviso por fatura de cartão que vence em até 3 dias, com o valor e se o saldo das contas correntes cobre;
--   * outras contas (eventos de saída planejados) continuam como antes.
-- Fonte da fatura, em ordem: settings 'fatura:<conta>' gravado pelo airton-pluggy (vencimento e total do Open Finance);
-- senão, estimativa pelos lançamentos do cartão no ciclo (dia de fechamento/vencimento da conta, ou o dia em que as
-- últimas faturas foram pagas). Valores em reais no texto: o hub esconde no modo privado e o push troca por "R$ ••••".

-- Real no formato do hub (R$ 1.234,56), que o modo privado reconhece.
create or replace function core.brl(p numeric) returns text
language sql immutable set search_path = '' as $$
  select case when p < 0 then '−' else '' end || 'R$ '
      || translate(to_char(abs(round(p, 2)), 'FM999,999,999,990.00'), ',.', '.,')
$$;
grant execute on function core.brl(numeric) to authenticated, service_role;

-- Faturas de cartão a vencer (próximos 35 dias), uma por cartão ativo, com o saldo das contas correntes atualizadas.
-- [{account_id, account, due_date, close_date, total, estimada, fonte, saldo, outras, falta}] em ordem de vencimento.
-- saldo: soma das contas correntes ativas com saldo de até 3 dias (Open Finance); null se nenhuma.
-- outras: faturas de outros cartões que vencem antes ou no mesmo dia; falta = total + outras - saldo (>= 0).
create or replace function airton.faturas(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  a record; s jsonb; v_due date; v_close date; v_total numeric; v_est boolean; v_fonte text; v_dd int; v_cd int;
  v_list jsonb := '[]'::jsonb; v_saldo numeric; v_out jsonb := '[]'::jsonb; x jsonb; v_outras numeric;
begin
  for a in
    select c.id, c.name, c.closing_day, c.due_day from airton.accounts c
     where c.user_id = p_user and c.type = 'credit' and not c.archived
       -- cartão sem lançamento há 45 dias não entra (dado parado não vira alerta)
       and exists (select 1 from airton.transactions t where t.account_id = c.id and t.date > v_hoje - 45)
  loop
    v_due := null; v_close := null; v_total := null; v_est := true; v_fonte := 'estimativa';
    select st.value into s from airton.settings st where st.user_id = p_user and st.key = 'fatura:' || a.id;
    if s is not null and (s ->> 'due_date')::date >= v_hoje then
      v_due := (s ->> 'due_date')::date;
      v_close := (s ->> 'close_date')::date;
      if s ->> 'total' is not null then v_total := (s ->> 'total')::numeric; v_est := false; v_fonte := 'open_finance'; end if;
    end if;

    if v_due is null then
      v_dd := a.due_day;
      if v_dd is null then -- dia em que a última fatura foi paga (pagamento recebido no cartão)
        select extract(day from max(t.date))::int into v_dd from airton.transactions t
         where t.account_id = a.id and t.amount > 0 and t.description ilike 'pagamento%' and t.date > v_hoje - 120;
      end if;
      continue when v_dd is null;
      v_due := make_date(extract(year from v_hoje)::int, extract(month from v_hoje)::int,
                         least(v_dd, extract(day from (date_trunc('month', v_hoje) + interval '1 month - 1 day'))::int));
      if v_due < v_hoje then
        v_due := (date_trunc('month', v_hoje) + interval '1 month')::date;
        v_due := make_date(extract(year from v_due)::int, extract(month from v_due)::int,
                           least(v_dd, extract(day from (v_due + interval '1 month - 1 day'))::int));
      end if;
    end if;

    if v_total is null then
      if v_close is null then
        v_cd := a.closing_day;
        v_close := case when v_cd is null then v_due - 7
                        else (select max(d)::date from generate_series(v_due - 40, v_due - 1, interval '1 day') d
                               where extract(day from d) = v_cd) end;
        v_close := coalesce(v_close, v_due - 7);
      end if;
      -- lançamentos do ciclo, sem os pagamentos da fatura anterior
      select round(-sum(coalesce(t.amount_brl, t.amount)), 2) into v_total from airton.transactions t
       where t.account_id = a.id and t.date > (v_close - interval '1 month')::date and t.date <= v_close
         and not (t.amount > 0 and t.description ilike 'pagamento%');
      if v_total is not null and v_total <= 0 then v_total := null; end if;
    end if;

    v_list := v_list || jsonb_build_object('account_id', a.id, 'account', a.name, 'due_date', v_due, 'close_date', v_close,
      'total', v_total, 'estimada', v_est, 'fonte', v_fonte);
  end loop;

  select sum(c.balance) into v_saldo from airton.accounts c
   where c.user_id = p_user and c.type = 'checking' and not c.archived and c.balance_at > now() - interval '3 days';

  for x in select e from jsonb_array_elements(v_list) e order by (e ->> 'due_date')::date loop
    select coalesce(sum((o ->> 'total')::numeric), 0) into v_outras from jsonb_array_elements(v_list) o
     where o ->> 'account_id' <> x ->> 'account_id' and (o ->> 'due_date')::date <= (x ->> 'due_date')::date;
    v_out := v_out || (x || jsonb_build_object('saldo', round(v_saldo, 2), 'outras', v_outras,
      'falta', case when v_saldo is null or x ->> 'total' is null then null
                    else greatest(0, round((x ->> 'total')::numeric + v_outras - v_saldo, 2)) end));
  end loop;
  return v_out;
end $$;
revoke all on function airton.faturas(uuid) from public, anon, authenticated;
grant execute on function airton.faturas(uuid) to service_role;

create or replace function core.avisos_enfileirar(p_user uuid default null) returns int
language plpgsql security definer set search_path = '' as $$
declare
  u uuid; n int := 0; r record; v_mes date := date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date; v_up jsonb; x jsonb;
begin
  -- 0) o que não vale mais sai da fila (por marcação): fonte resolvida ou espera de mais de 3 dias
  update core.avisos a set status = 'expirado'
   where a.status = 'fila' and (p_user is null or a.user_id = p_user)
     and (a.enviar_apos < now() - interval '3 days'
          or (a.origem = 'decisao' and not exists (select 1 from core.decisoes d where d.id = split_part(a.chave, ':', 2)::bigint and d.status in ('aberta', 'painel')))
          or (a.origem = 'proposta' and not exists (select 1 from core.plano_propostas p where p.id = split_part(a.chave, ':', 2)::bigint and p.status = 'aberta'))
          or (a.origem = 'habito' and not exists (select 1 from core.itens i where i.id = split_part(a.chave, ':', 2)::bigint and i.status in ('pendente', 'adiado'))));
  -- parcelas de cartão não viram mais pergunta (01/12): as que estavam na fila ou abertas no hub saem por marcação
  update core.avisos a set status = 'expirado'
   where a.status in ('fila', 'enviado') and (p_user is null or a.user_id = p_user)
     and a.origem = 'conta' and a.chave ~ ' \(\d+/\d+\)$';

  for u in select m.user_id from core.members m where p_user is null or m.user_id = p_user loop
    -- 1) gatilhos de plano (UX-14), últimos 3 dias; chave = a do gatilho (um aviso por gatilho e usuário)
    for r in
      select e.id, e.dados, e.at from core.plano_eventos e join core.planos pl on pl.id = e.plano_id
       where pl.user_id = u and e.tipo = 'gatilho' and e.at > now() - interval '3 days'
         and e.dados ->> 'gatilho' in ('meta_atrasada', 'sem_registro', 'renda_prevista', 'fixo_novo')
       order by e.id
    loop
      n := n + case r.dados ->> 'gatilho'
        when 'meta_atrasada' then core.aviso_gravar(u, 'plano', 'gatilho:' || coalesce(r.dados ->> 'chave', r.id::text), 90,
          'Meta atrasada: ' || coalesce(r.dados ->> 'meta', 'sua meta'),
          'Ela está abaixo do ritmo há ' || coalesce(r.dados ->> 'checagens', '2') || ' checagens seguidas.',
          'Quer rever o plano dessa meta?', '["rever","depois"]', null, '{}', '/planos')
        when 'sem_registro' then core.aviso_gravar(u, 'plano', 'gatilho:' || coalesce(r.dados ->> 'chave', r.id::text), 90,
          'Sem registro há ' || coalesce(r.dados ->> 'dias', '14') || ' dias: ' || coalesce(r.dados ->> 'meta', 'sua meta'),
          'O progresso dessa meta não muda faz tempo.',
          'Quer atualizar o progresso agora?', '["atualizar","depois"]', null, '{}', '/planos')
        when 'renda_prevista' then core.aviso_gravar(u, 'plano', 'gatilho:' || coalesce(r.dados ->> 'chave', r.id::text), 90,
          'A renda prevista do mês mudou',
          'Variação de ' || coalesce(r.dados ->> 'variacao_pct', '?') || '% sobre o mês anterior.',
          'Quer rever os planos que dependem de dinheiro?', '["rever","depois"]', null, '{}', '/planos')
        else core.aviso_gravar(u, 'plano', 'gatilho:' || coalesce(r.dados ->> 'chave', r.id::text), 90,
          'Seu tempo livre na semana caiu',
          'Perdeu ' || coalesce(r.dados ->> 'perda_min', '?') || ' min livres por semana.',
          'Quer rever os planos que dependem de tempo?', '["rever","depois"]', null, '{}', '/planos') end;
    end loop;

    -- 2) decisões abertas (UX-13)
    for r in select d.id, d.pergunta from core.decisoes d where d.user_id = u and d.status in ('aberta', 'painel') order by d.id loop
      n := n + core.aviso_gravar(u, 'decisao', 'decisao:' || r.id, 80, 'Uma decisão espera por você', r.pergunta,
        'Quer ver as opções agora?', '["ver","depois"]', null, '{}', '/planos');
    end loop;

    -- 3) propostas de ajuste abertas (UX-14)
    for r in select p.id, p.motivo from core.plano_propostas p where p.user_id = u and p.status = 'aberta' order by p.id loop
      n := n + core.aviso_gravar(u, 'proposta', 'proposta:' || r.id, 75, 'A IARA propôs um ajuste no plano', r.motivo,
        'Quer ver a proposta?', '["ver","depois"]', null, '{}', '/planos');
    end loop;

    -- 4a) fatura do cartão vencendo em até 3 dias, com o saldo em conta (pedido do Leo, 01/12: ele paga uma fatura por mês)
    begin
      for x in select e from jsonb_array_elements(airton.faturas(u)) e loop
        if (x ->> 'due_date')::date between v_hoje and v_hoje + 3 then
          n := n + core.aviso_gravar(u, 'conta', 'fatura:' || (x ->> 'account_id') || ':' || (x ->> 'due_date'), 72,
            'Fatura do ' || (x ->> 'account') || ' vence em ' || to_char((x ->> 'due_date')::date, 'DD/MM'),
            case when x ->> 'total' is null then 'Ainda não tenho o valor dessa fatura.'
                 else case when (x ->> 'estimada')::boolean then 'Cerca de ' else '' end || core.brl((x ->> 'total')::numeric) || '. ' end
            || case when x ->> 'total' is null then ''
                    when x ->> 'saldo' is null then 'Não tenho o saldo da conta atualizado.'
                    when (x ->> 'falta')::numeric > 0 then 'Saldo em conta: ' || core.brl((x ->> 'saldo')::numeric) || ', faltam '
                         || core.brl((x ->> 'falta')::numeric) || case when (x ->> 'outras')::numeric > 0 then ' (contando outras faturas até essa data).' else '.' end
                    else 'Saldo em conta: ' || core.brl((x ->> 'saldo')::numeric) || ', cobre'
                         || case when (x ->> 'outras')::numeric > 0 then ' junto com as outras faturas até essa data.' else '.' end end,
            case when coalesce((x ->> 'falta')::numeric, 0) > 0 then 'Vai cobrir a diferença até o vencimento?' else 'O pagamento já está programado?' end,
            '["ok","depois"]', null, '{}', '/financas');
        end if;
      end loop;
    exception when others then null; end;

    -- 4b) outras contas vencendo em até 2 dias (eventos de saída do mês). Parcelas ficam de fora: estão dentro da fatura.
    begin
      v_up := airton.month_plan(v_mes, u) -> 'upcoming';
      for x in select e from jsonb_array_elements(coalesce(v_up, '[]'::jsonb)) e loop
        if x ->> 'kind' <> 'parcela' and (x ->> 'amount')::numeric < 0 and (x ->> 'date')::date between v_hoje and v_hoje + 2 then
          n := n + core.aviso_gravar(u, 'conta', 'conta:' || (x ->> 'date') || ':' || (x ->> 'label'), 70,
            'Conta vencendo: ' || (x ->> 'label'),
            core.brl(-(x ->> 'amount')::numeric) || ' em ' || to_char((x ->> 'date')::date, 'DD/MM') || '.',
            'Já está separado?', '["ok","depois"]', null, '{}', '/financas');
        end if;
      end loop;
    exception when others then null; end;

    -- 5) hábitos: alertas da ClaudIA pendentes da semana (UX-06); a resposta afirmativa marca o item como feito (risco baixo)
    for r in
      select i.id, i.titulo, i.detalhe, i.prioridade from core.itens i
       where i.user_id = u and i.origem = 'claudia' and i.tipo = 'alerta' and i.status = 'pendente'
         and i.data >= date_trunc('week', v_hoje)::date
       order by i.id
    loop
      n := n + core.aviso_gravar(u, 'habito', 'habito:' || r.id, case when r.prioridade = 'alta' then 50 else 40 end,
        r.titulo, r.detalhe, 'Já resolveu isso?', '["feito","depois"]', 'casa.item_status',
        jsonb_build_object('p_id', r.id, 'p_status', 'feito'), '/saude');
    end loop;
  end loop;
  return n;
end $$;
revoke all on function core.avisos_enfileirar(uuid) from public, anon, authenticated;
grant execute on function core.avisos_enfileirar(uuid) to service_role;
