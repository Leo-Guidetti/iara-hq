# Progresso do IARA HQ (fila de trabalho do executor autônomo)

Atualize este arquivo ao fim de cada etapa e antes de parar. Formato: marque `[x]`, anote a data,
o PR e o que foi conferido em produção. "Próximo passo" sempre preenchido.

**Próximo passo (23/11, noite):** UX-23 (#61), UX-24 (#62) e UX-25 (#63) no ar. Conferido em produção: 7 RPCs e 10 intenções
da UX-24 ativas (`meta.salvar_plano` e `plano.salvar` inativas); origem `resposta` em `core.avisos` e as 4 funções da UX-25;
`iara-comando` v10 e `airton-ai` v16 publicados pelo CI. Onda 4 segue com UX-26 e UX-21, que esperam as chaves do Leo.
Teste do Leo: guia, seções UX-23, UX-24 e UX-25 (o Atalho "IARA" tem o passo a passo no Perfil).

**Superapp (23/11, pedido do Leo):** crítica, sitemap e plano hub × AIrton no Claude Doc "Crítica de usabilidade do hub"
(https://claude.ai/artifact/SvApdLXaygv951gBZm5UCm). Protótipo aprovado pelo Leo ("pode implementar tudo"), identidade
**minimalista** (a "HUD de bordo" neon foi recusada): https://claude.ai/artifact/65cYHubNY2f3FM48Fdg1Ww — iPhone (todas as
abas e subabas), iPad (hub da casa com o sol do dia, folhas por cartão, troca Hub/Gestão) e desktop (edição completa).
Regras do Leo: nome da página na cor do app com o agente embaixo (Hoje, Planos, Saúde, Finanças, Conhecimento, Casa);
dentro das telas, app = só o logo colorido, agente no tooltip; iPhone/iPad = dia a dia e follow-up, desktop = editar tudo;
wake word do iPad é só "IARA". Perf (#65) no ar. Fila de PRs: (1) identidade e navegação; (2) Finanças (Resumo com
patrimônio, Gastos com gasto por mês, Revisar, Metas, atalhos para o AIrton completo); (3) Hoje e Planos; (4) Saúde;
(5) Conhecimento/livros; (6) Casa e Perfil; (7) orbe de voz; (8) iPad; (9) desktop.

**Começo oficial (23/11, pedido do Leo):** IARA e SabIA começam do zero em 23/11/2026. O que veio antes foi
catalogado e arquivado (migration `20261123090000_inicio_oficial_arquivo`): cópia no schema `arquivo` (catálogo em
`arquivo.catalogo`), marca `arquivado_em` em `core.planos_semana` e `sabia.livros`, fila antiga da IARA/SabIA como
`ignorado` (com `retorno.arquivado`), e as telas filtram por `core.inicio_oficial()` (perfil `config.inicio_oficial`).
Nada foi apagado. ClaudIA e AIrton seguem como estão. Rascunho da semana arquivado volta sozinho se a IARA refizer a
sugestão (o `iara-semana` reaproveita a linha e põe `created_at = now()`).

**Antes (23/11):** onda 4 do plano de UX registrada (voz em todo lugar: UX-23 microfone no hub, UX-24 edição
100% por voz, UX-25 Atalho "IARA" + push, UX-26 iPad com "Ei IARA" via Picovoice, UX-21 protótipo Gemini Live × OpenAI
Realtime). Guia de testes de todos os itens em `docs/ux-audit/guia-testes.md`. Produção 18–22/11: crons sem falha,
briefing com fala todo dia, 1 aparelho com push, 1 token da Siri, 0 comandos pela barra/Siri, 0 planos, US$ 1,25 no mês.
Esperando o Leo: `.ppn` e `PICOVOICE_ACCESS_KEY` (UX-26), chaves `IARA_GEMINI_KEY_VOZ`/`IARA_OPENAI_KEY_VOZ` e teto de voz (UX-21).

**Anterior (17/11, 19:20 UTC):** plano de UX (`docs/ux-audit/plano.md`) executado: 21 de 22 itens no ar
(PRs #37 a #57), UX-21 pulado. Diário: `docs/ux-audit/execucao.md`.
1. Esperando o Leo: instalar o hub e **ativar as notificações** (UX-04/UX-20 dependem disso); montar o Atalho
   "Falar com a IARA" (Perfil → Falar com a IARA pela Siri, UX-19); cadastrar o livro atual e a meta do ano (UX-02);
   criar a primeira meta ou plano ("Novo plano" em `/planos`); preencher expediente e lugares; link iCal em `IARA_AGENDA_ICS_URLS`.
2. Conferir em produção (primeiras execuções): `claudia-alertas` 18/11 09:50 UTC (itens em `core.itens` origem `claudia`);
   `iara-planos-progresso` 18/11 09:00 UTC (progresso/ritmo e avisos); briefing de 18/11 com `fala`; domingo 22/11: trilha
   `hobby` (se houver habilidade ativa) e `iara-semana` com `fala` + até 3 decisões (custo extra ≤ US$ 0,005);
   06/12 (1º domingo): `iara-planos-revisao` com até 5 propostas (≤ US$ 0,08).
3. Primeiros usos de IA nova para medir em `core.ai_usage`/`core.agent_runs`: `plano`, `painel`, `revisao`, `comando-rota`,
   `trilha-hobby`, `plano-semana`; rodar a bateria do `iara-comando` (precisa do JWT do Leo; ~US$ 0,25).
4. Pendências técnicas pequenas: o 409 "decisão já tomada" do painel aparece como "Erro 409" na tela; `core.comando_contexto`
   pode listar itens da trilha `hobby` como candidatos de `sabia.item`; peso por voz não tem desfazer.

**Execução (09/11):** sessões de Claude Code na nuvem com o repo `Leo-Guidetti/iara-hq` (push, PR e
auto-merge funcionam). A fonte da verdade é o GitHub. Secrets do Actions e proteção da `main` com checks
obrigatórios já estão configurados (o PR fica `blocked` até o CI ficar verde).
**CLI do Supabase:** fixo na 3.0.0 nos workflows (PR #4). Na v3 todo comando de banco precisa de
`--remote` (sem ele, mira o banco local) e mudança em projeto hospedado exige `--yes`.

## Pendências abertas (23/11/2026)

Lista única do que está parado. Ao resolver um item, risque aqui e registre no diário.

**Do Leo — configuração e uso (guia: `docs/ux-audit/guia-testes.md`, seção 2)**
- [ ] Usar a IARA pela barra "Peça à IARA" ou pela Siri (0 comandos registrados até 22/11). Na ação Dictate Text do Atalho, Language = Portuguese (Brazil).
- [ ] Criar o primeiro plano em `/planos` → "Novo plano" (0 planos: progresso, conflitos, decisões, propostas e avisos de plano dependem disso).
- [ ] Cadastrar uma habilidade em `/aprender` → Prática (trilha hobby de domingo).
- [ ] Preencher expediente, lugares e compromissos fixos em `/semana`; link iCal no secret `IARA_AGENDA_ICS_URLS` (opcional).
- [ ] Rodar os testes do guia e marcar o status na tabela de acompanhamento (seções 8 e 10).

**Do Leo — voz natural (01/12)**
- [ ] Criar a chave da ElevenLabs (com limite de gasto) e cadastrar `IARA_ELEVENLABS_KEY_VOZ` nos secrets do Supabase. Opcional: `IARA_ELEVENLABS_VOZ_ID` (voz brasileira da biblioteca) e `IARA_AI_BUDGET_USD_VOZ` (padrão 15).

**Do Leo — onda 4 de voz (`docs/ux-audit/plano.md`, onda 4)**
- [ ] UX-26: conta no Picovoice, treinar "Ei IARA" (Portuguese, Web/WASM), enviar o `.ppn` e cadastrar `PICOVOICE_ACCESS_KEY` no Supabase. Conferir limites do plano Free e suporte a português/Safari.
- [ ] UX-21: chave comum do Gemini `IARA_GEMINI_KEY_VOZ` (resolve também o 403 das buscas Gemini) e chave da OpenAI `IARA_OPENAI_KEY_VOZ` com limite de gasto.
- [ ] UX-21: confirmar o teto de voz de US$ 15/mês (D4 revista; antes US$ 5).
- [x] Dar o sinal para UX-23, UX-24 e UX-25 (23/11). UX-23 no ar pelo #61, UX-24 pelo #62; UX-25 no #63.
- [ ] UX-25: renomear o Atalho para **IARA**, ligar *Show on Apple Watch* e *Announce Notifications* (passo a passo no Perfil) e testar a pergunta de dinheiro pela Siri (resposta chega por push).

**Do Leo — fora do plano de UX**
- [ ] Autorizar apagar o bucket público `airton-deploy` (8 arquivos antigos de 02–03/11).
- [ ] ClaudIA v2: secrets da Strava, merge do PR #2, virada de domínio e limpeza uma semana depois (ver "Pendências conhecidas" no CLAUDE.md).

**Técnicas (agente, pequenas, sem bloqueio)**
- [ ] Painel de decisão: decidir algo já decidido mostra só "Erro 409"; trocar por mensagem clara.
- [ ] `core.comando_contexto` oferece itens da trilha `hobby` como candidatos de `sabia.item`.
- [ ] Peso sem Desfazer (falta coluna de anulação segura).
- [ ] Bateria de 20 frases do `iara-comando` em produção (precisa do JWT do Leo; ~US$ 0,25). Mais 20 de edição (UX-24): `BATERIA_ARQUIVO=bateria-edicao.json`, meta ≥ 90%.
- [ ] Plano da semana de 22/11 saiu com fala e 0 decisões: conferir no domingo 29/11 se o `iara-semana` está gerando decisões quando há o que decidir.
- [ ] Atualizar `docs/ux-audit/guia-testes.md` quando o Claude Doc do guia mudar (o arquivo é uma cópia de 23/11).

**Conferências com data**
- [ ] 01/12: limite da `ANTHROPIC_API_KEY` zera; refazer os testes marcados "Pendente: chave".
- [ ] 02/12 06:30 SP: trilha com resumo pocket (`sabia.itens.resumo`; quantos com `resumo_fonte = 'chamada'`) e custo da feature `trilha-resumo` (~US$ 0,005/dia). Primeiro "Não entendi": linha em `sabia.duvidas` respondida e custo `trilha-duvida`.
- [ ] Dom 29/11 18:00 SP: `iara-semana` (fala e decisões) e trilha hobby, se houver habilidade.
- [ ] Dom 06/12 10:00 SP: primeira `iara-planos-revisao` (até 5 propostas, ≤ US$ 0,08), se houver plano ativo.

## Como trabalhar cada entrega
1. Branch `<tipo>/<tema>` → commits pequenos.
2. PR com descrição curta → `gh pr merge --auto --squash` (ou o equivalente no conector do GitHub).
3. Esperar o CI e o merge. CI vermelho: corrigir na mesma branch. Nunca desligar um check.
4. Depois do merge: conferir o deploy (GitHub Actions), os logs das funções tocadas e uma chamada real
   quando houver; custo em `<schema>.v_ai_cost_month` quando houver IA.
5. Marcar aqui e seguir para o próximo item, sem esperar o Leo.

## Quando chamar o Leo (e só nesses casos)
Junte tudo o que precisa dele numa única mensagem, com passo a passo e links, e continue com o que
não depende disso enquanto espera.
- Criar ou revogar chave de API, ou cadastrar valor de secret (Anthropic, Google, OpenAI, Strava,
  GitHub, Supabase).
- Configuração em site de terceiro (app da Strava, Google Cloud, ajustes do GitHub que exigem dono).
- Ação irreversível: apagar projeto, chave, bucket ou dados.
- Custo de IA projetado acima do teto do app.
- Algo que exige quebrar um guardrail.

## Etapa 0 — Base (uma vez)
- [x] 0. **09/11, PR #3.** PR `chore/base-ci`: CLAUDE.md, docs/, `.gitattributes` (LF; o checkout
      no Windows deixava 46 arquivos "modificados" só por CRLF), workflows `ci`, `deploy-supabase` e
      `sincroniza-producao`, script `check:functions` e `supabase/functions/deno.json` (iguais aos do PR #2,
      para o merge dele não conflitar). Validado na nuvem em 09/11: `pnpm install --frozen-lockfile`,
      `turbo typecheck build` e `check:functions` verdes na main e na claudia-v2.
- [x] 1. **09/11, PR #5.** O merge aplicou a `20261109120000_claudia_is_member` (sem efeito, igual à do ar).
      Sincronizar produção → repo: baixar todas as Edge Functions no ar (airton-*, sabia-trilha,
      iara-briefing, claudia-*) e o schema; produção vence nas divergências; migration de baseline
      que não altera nada. PR `chore/sincroniza-producao`.
      **Como (decidido em 09/11):** pelo workflow `sincroniza-producao` (workflow_dispatch, só leitura), que
      precisa do item 0 na main e dos secrets do item 3. Ele baixa as 15 funções (`supabase functions download`),
      o histórico das 48 migrations (`supabase migration fetch`), um dump do schema sem dados
      (`supabase/schema/producao.sql`) e grava `supabase/SINCRONIZACAO.md`; empurra a branch e o agente abre
      o PR. Motivo: baixar ~275 mil caracteres de migrations e 15 funções pelo conector custaria muitos
      tokens e arriscaria truncar. O CI ignora o check destrutivo para versões ≤ 20261109031226
      (histórico já aplicado). Conferido pelo conector em 09/11: as migrations antigas não têm segredo
      literal (o `cron_secret` é gerado com `gen_random_bytes`). Depois do merge, conferir as 9
      `claudia-*` contra o PR #2 (a `claudia-food-parse` v2 do ar já bate com a claudia-v2) e rebasear o PR #2.
      Atenção: `20261109120000_claudia_is_member` (repo) e `20261109150000_claudia_ai_cost` (PR #2) são as
      mesmas de produção (`20261109012945` e `20261109031226`) com outra versão; são `create or replace`,
      então o `db push` reaplica sem efeito.
- [ ] 2. CI (`.github/workflows/ci.yml`): ajustar à estrutura real (scripts do pnpm, nomes dos
      pacotes) até ficar verde numa branch de teste. **09/11:** verde nos PRs #3 e #4. O fonte baixado
      da produção vem sem tipos (o Supabase guarda transpilado) e dava 646 erros no `deno check` estrito;
      os 35 arquivos levam `// @ts-nocheck` na 1ª linha. Falta: tipar e tirar a marca, função por função
      (tarefa própria; correção pequena numa função não precisa esperar por isso). As 9 `claudia-*` têm a versão tipada no PR #2 (claudia-v2): no rebase
      dele, ficar com a tipada se for equivalente à do ar.
- [x] 3. **09/11, PRs #4, #6 e #7.** Deploy (`deploy-supabase.yml`) conferido contra `supabase/` real e validado com um deploy de verdade:
      o merge do #7 publicou só a `sabia-trilha` (v7 → v8) e a chamada real deu `ok`.
      **09/11:** secrets do Actions, auto-merge e proteção da `main` (checks obrigatórios, sem revisão) já
      existem: o `link` passou no run do merge do #3. O `db push` falhou só pela mudança da v3 do CLI, sem
      aplicar nada; corrigido no PR #4. Falta o deploy real: o merge da 0.1 é esse teste.
- [x] 4. **09/11: apagado pelo Leo (conferido: nenhum dos dois buckets existe).** Bucket `airton-deploy` (público): listar o conteúdo e pedir ao Leo para torná-lo privado
      ou apagar. **09/11:** listado (8 .tgz de 02–03/11: `airton-web-v24/25/26` e 5 `bundle-*`); pedido ao
      Leo para apagar os arquivos e o bucket (e o `deploy-bundles`, privado e vazio). Falta ele confirmar.
- [x] 5. **09/11, PR #8.** Migration aplicada; `airton.ai_cost_report(7)` responde pelo conector (sem
      execute para anon/authenticated); `airton-notify` v9. Falta só ver o 1º envio (domingo 15/11). Tarefa semanal de custo (domingo 20:00): cron no Supabase que soma os `ai_usage` e manda
      push (via migration + Edge Function, pelo fluxo normal).
      **Notas de 09/11:** fontes de custo: `airton.ai_usage`, `claudia.ai_usage`, `core.ai_usage` e a view
      `core.v_ai_cost_all`. O push existe só no AIrton (`airton.push_subscriptions` + `airton.notify_log`,
      job `airton-notify-tick` a cada 15 min chamando `airton_private.call_function('airton-notify')`).
      Fazer depois do item 1, lendo o `airton-notify` já no repo para reaproveitar o envio, em vez de
      adivinhar a API dele. Domingo 20:00 SP = `0 23 * * 0` UTC.
      **Feito assim:** sem cron novo. O `airton-notify` (tick de 15 min) ganhou o tipo `custo`
      (domingo 20:00 SP; `costEnabled/costDow/costTime` em `airton.settings` → `notify`), com dados de
      `airton.ai_cost_report(p_dias)` (security definer, só service role) sobre a view nova
      `core.v_ai_usage_all` (airton + claudia + core). O push traz semana, mês, projeção, custo por app, a
      maior funcionalidade e um alerta quando a projeção passa do teto (`AIRTON_`, `CLAUDIA_`, `IARA_AI_BUDGET_USD`).
      Prévia pelo app: `airton-notify` com `{action:'preview', kind:'custo'}`.

## Etapa 1 — Fechar a ClaudIA v2 (Fase 1 do ROADMAP)
- [x] 1. Conferir as 9 `claudia-*` contra o repo (feito na etapa 0) e testar cada uma.
      **09/11:** esbuild (sem tipos) nos dois lados: 12 de 13 arquivos idênticos entre o ar e o PR #2; a
      `claudia-strava` só muda o `redirect_uri` para `/saude/treino/strava` (rota do hub, intencional). A `main`
      foi mergeada na `claudia-v2` (merge, sem rebase), ficando as versões tipadas; build, typecheck e
      `check:functions` verdes. Logs de 24 h: nenhum 5xx; cada `claudia-*` com 200 e 401 só sem login.
      Testar com usuário logado fica na 1.3 (precisa do login do Leo).
- [ ] 2. **Adiado pelo Leo em 09/11.** Pedir ao Leo: STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET (secrets) e a URL de callback no app da Strava.
- [ ] 3. Testar todas as telas de `/saude` no preview; uma linha por função de IA em `claudia.v_ai_cost_month`.
- [x] 4. Merge do PR #2 (claudia-v2) e virada do domínio para o projeto `hub` (reversível).
      **09/11:** o conteúdo do #2 entrou pelo #17 (o #2 foi fechado como incorporado). O hub publica da `main` em
      `iara-agents-hq.vercel.app` (login com senha, só o Leo). As 9 `claudia-*` foram republicadas a partir do repo:
      7 pelo deploy do #17 e `claudia-photo-review`/`claudia-strava` pelo disparo manual com `funcoes` (#18).
- [ ] 5. Sete dias depois: pedir ao Leo a limpeza (apagar Vercel `claudia` e `claudia-v2`,
      `ANTHROPIC_API_KEY` antiga, chave `claudia-provisoria`).

## Etapa 2 — Núcleo de itens (Fase 2)
- [ ] `core.itens` + `core.publicar_item()`; AIrton, SabIA, ClaudIA e briefing da IARA publicando.
      **09/11:** migration `20261109140000_core_itens` em PR (`feat/core-itens`): tabela `core.itens`
      (origem, tipo, titulo, detalhe, data/hora/janela, prioridade, minutos, acao, status, adiado_para,
      retorno, chave_origem; único por user+origem+chave), RLS (dono lê; muda só status/adiado_para/retorno)
      e `core.publicar_item(jsonb)` (service role; idempotente e nunca desfaz o status escolhido pelo Leo).
      Testada em PGlite. Ordem dos publicadores: SabIA (trilha) → IARA (briefing) → AIrton → ClaudIA.

## Etapa 3 — Tela Hoje (Fase 3)
- [ ] Linha do tempo, caixa, ações rápidas, push único com limite diário, PWA.

## Etapa 4 — Fontes externas (Fase 4)
- [ ] Google Calendar e digest do Gmail como itens.

## Etapa 5 — Planejamento da semana (domingo à noite) e orquestração da IARA (Fase 5)
- [ ] **10/11, `feat/iara-semana`:** migration `20261110110000_core_planos_semana` (`core.planos_semana` + itens, `core.coletar_semana`,
      `public.hub_semana`/`hub_semana_hoje`/`hub_semana_item`/`hub_semana_confirmar`, `airton.semana_push`, cron `iara-semana` dom 21:00 UTC),
      função `iara-semana` (Sonnet, `effort: low`), tela `/semana` (link "Semana →" na Hoje), push `semana` (dom 19:30 SP) no `airton-notify`,
      briefing lendo o plano do dia. Pedido do Leo (10/11): planejar **tudo junto** — carga de treino adaptada à semana (mover/encurtar;
      completar com o padrão recente se o plano da ClaudIA acabar), dieta de cada dia casada com a carga (calibrada por `food_logs` e peso),
      compras derivadas do cardápio. Ao confirmar, as adaptações de treino vão para `public.plan_sessions` (mover dia/duração; sessão nova
      no plano ativo). Testada em PGlite.
- [ ] **10/11, `feat/semana-input-agenda` (pedido do Leo):** o planejamento parte dele. Migration `20261110130000_semana_input_agenda`:
      `core.compromissos` (jantares, bares, dates...; cancelar = flag), `core.agenda_eventos`, `core.fixos()` (expediente +
      compromissos + agenda), expediente e lugares em `core.perfil.config` (`expediente`, `lugares` com minutos de casa),
      `planos_semana.critica`, RPCs `hub_semana_painel`, `hub_compromisso_salvar/cancelar`, `hub_expediente_salvar`,
      `hub_lugares_salvar`, `hub_semana_item_editar`; `hub_semana_hoje` com os fixos do dia; token do feed; cron `iara-agenda-sync` (:07).
      Função `iara-agenda`: lê a agenda pelo link iCal secreto (secret `IARA_AGENDA_ICS_URLS`, Google e/ou iCloud; recorrência,
      exceções e fusos pelo ical.js) e serve o feed iCal (`GET ?t=`) com compromissos do hub + plano confirmado para assinar no
      iPhone/Google. `iara-semana`: fixos nunca são sobrepostos, deslocamento reservado (minutos informados ou Google Routes se houver
      `IARA_GOOGLE_MAPS_KEY` e endereço de casa) e saída com **crítica**. Tela /semana: entrada do Leo + sugestão + crítica, mover/tirar.
- [x] Planejamento semanal aos domingos à noite (pedido do Leo, 09/11; #26, #28), ver ROADMAP Fase 5:
      1. Migration `core.planos_semana` (semana, status rascunho/confirmado, insumos, texto) + itens do plano (dia, área, título, minutos, valor).
      2. Função `iara-semana` (Sonnet, `effort: low`): junta ClaudIA (plano de treino da semana, metas de dieta), SabIA (temas, imersão,
         livro), AIrton (`month_plan.upcoming` da semana, livre por semana), Casa (quando migrar) e agenda (Fase 4). Cron domingo 21:00 UTC (18:00 SP).
      3. Hub `/semana`: revisar, mover e confirmar; confirmar publica em `core.itens` por dia (`chave_origem` = `semana:<data>:<n>`).
      4. Push "Plano da semana pronto" pelo `airton-notify` (tipo novo `semana`).
      5. Briefing diário passa a ler o plano da semana.
- [x] Briefing único da manhã (09/11, #21) com linha do tempo "Seu dia" (`hub_dia`) e insumo real do AIrton (`briefing_airton` lendo `month_plan`).

## Etapa 6 — Módulos no hub (Fase 6)
- [ ] `/financas`, `/aprender`, `/casa`; IARA migrada; aposentar Vercel `airton`, `iara`, `shyrlai`
      **09/11 (pedido do Leo: "tudo em um site único"):** primeira versão de `/financas` (plano do mês, semana,
      próximos lançamentos, últimos gastos, revisão pendente) e `/casa` (fila de `core.itens` com Feito/Amanhã/Ignorar
      e os briefings). Falta trazer: Open Finance/Pluggy, chat e investimentos do AIrton; casa/compras da IARA (dados no
      Supabase antigo, inacessível); `/aprender` da SabIA. Os apps antigos seguem linkados no fim de cada módulo.
      (apagar = pedir ao Leo).

## Etapa 7 — Voz (Fase 7)
- [ ] Protótipo gpt-realtime-2.1-mini vs. Gemini 3.8 Live; implementação no hub.

## Registro
| Data | Etapa | PR | Conferido em produção | Observações |
| --- | --- | --- | --- | --- |
| 09/11 | 0.0–0.4 | — (sem push) | ANTHROPIC_API_KEY voltou: `briefing_noite` de 08/11 00:30 UTC ok (US$ 0,0111) | Branch local `chore/base-ci`; pedido único ao Leo: acesso de push, secrets do Actions, auto-merge, ruleset, bucket, Strava |
| 09/11 | 0.0 | #3 | CI verde; deploy do merge falhou no `db push` (flag da v3), nada aplicado | Secrets do Actions e ruleset da `main` confirmados |
| 09/11 | 0.3 | #4 | só `.github/`, sem deploy | CLI fixo na 3.0.0, `--remote`/`--yes` |
| 09/11 | 0.1 | #5 | `list_migrations` com `20261109120000`; funções não publicadas (faltava `--yes`, nada mudou) | 15 funções, 48 migrations de histórico, `schema/producao.sql`; sem conflitos em `_shared` |
| 09/11 | 0.3 | #6 | só `.github/`, sem deploy | `--yes` no `functions deploy` |
| 09/11 | extra | #7 | `sabia-trilha` v8 publicada pelo CI; chamada real (como o cron): run 5 `ok`, 5 itens, US$ 0,0232 (orquestrador 1.322 tokens de saída) | Trilha de 09/11 falhou ("Resposta sem <trilha>"): orquestrador Sonnet sem `effort` esgotava os 2.500 tokens pensando. `effort: low` e teto maior no orquestrador e no recap |
| 09/11 | 0.5 | #8 | migration `20261109130000` aplicada; `ai_cost_report(7)` = semana US$ 0,37; `airton-notify` v9 | Custo do mês até 09/11: US$ 0,35 (AIrton 0,30; SabIA 0,03; IARA 0,02) |
| 09/11 | 1.1 | merge da `main` na `claudia-v2` (PR #2) | logs 24 h sem 5xx | 12/13 idênticos ao ar; `claudia-strava` só muda a rota do callback |
| 09/11 | 2 | #10, #11 | `core.itens` com RLS e 2 policies; `publicar_item` sem execute p/ anon/authenticated; `sabia-trilha` v9 | 1º cartão real sai no cron de 10/11 09:30 UTC |
| 09/11 | UX (pedido do Leo) | `feat/hub-menu-temas` | — (conferir após o merge) | `/hoje` vira menu com blocos ClaudIA/AIrton/IARA House; paleta por app (`data-app`) + modo claro/escuro (Perfil → Aparência); `/saude/treino` corrigido (patch nulo na revisão de 26/10) |
| 09/11 | 1.4 | #17 (inclui o #2, fechado como incorporado), #16 | hub em produção pela `main` (`iara-agents-hq.vercel.app`, tema novo); migrations `20261109150000` e `20261109190000` aplicadas; 7 `claudia-*` republicadas, `claudia-photo-review` e `claudia-strava` pendentes (502 da API do Supabase) | Republicar pelo disparo manual do `deploy-supabase` com `funcoes` (PR `ci/deploy-funcoes`) |
| 09/11 | 1.4 | #18 + disparo manual | `claudia-photo-review` v4 e `claudia-strava` v4 publicadas do repo; hub em produção com o tema novo | GitHub teve "Partial System Outage" ~18:15 UTC e a API do Supabase deu 502 ~18:53 UTC: reruns resolveram |
| 09/11 | 6 (início) | `feat/hub-site-unico` | — (conferir após o merge) | Site único: `/financas`, `/casa`, barra com 5 ícones (Hoje, ClaudIA, AIrton, Casa, Perfil); Hoje lúdica com órbita; camada futurista (vidro/brilho); migration `20261109200000_hub_casa` |
| 09/11 | 6 (superapp) | `feat/hub-superapp` | — (conferir após o merge) | Pedido do Leo: briefing único do dia na Hoje (sai o job `iara-noite`; manhã cobre o dia, `effort: low`); SabIA na órbita (vermelho) e `/aprender`; IARA House só com a casa; barra fixa + abas por módulo. Para trazer casa/compras: precisa do Supabase antigo da IARA reativado (pedido ao Leo) |
| 09/11 | 6 (superapp) | #21 + `feat/hub-orbe-cerebro` | deploy do #21 ok | Centro da órbita: orbe de vidro neutro com ícone de cérebro (IARA HQ centralizando), sem contador nem cor (pedido do Leo) |
| 09/11 | SabIA (pedido do Leo) | `feat/sabia-pilulas` | — (conferir após o merge e na trilha de 10/11) | Trilha diária ~40 min (5–7 itens; migration ajusta `core.perfil.config.minutos_trilha`), pílula de 120–180 palavras por item + "Para ir além" com até 2 links extras (URLs só dos workers), workers devolvem 3–5 candidatos; sábado vira imersão de ~60 min no tema mais quente da semana, com síntese de 250–400 palavras. Conferir custo em `core.ai_usage` (feature `trilha-orquestrador`) |
| 09/11 | 5 (início) | `feat/hub-dia-semana` | — (conferir após o merge e no briefing de 10/11) | Linha do tempo "Seu dia" no topo do briefing (rotina + treino + contas do dia); `core.briefing_airton` lê `month_plan` (antes vinha vazio); rotina: sem fechamento da noite, trilha 40 min, imersão 60 min, "Planejamento da semana (IARA)" dom 20:00; prompt da IARA não repete a agenda. Planejamento semanal desenhado no ROADMAP Fase 5 |
| 10/11 | 2 + SabIA | `fix/sabia-cartao-40min` | — (conferir na trilha de 11/11) | Cron de 10/11: trilha ok (7 itens com pílula e "Para ir além", US$ 0,052), mas (a) o cartão não entrou em `core.itens` (`erro_item`: o postgres.js mandou `JSON.stringify(...)::jsonb` como string JSON escalar; agora `sql.json`) e (b) deu 28 min em vez de 40 (fontes curtas). Agora o tempo da pílula conta no item e o prompt exige a soma entre 35 e 45 min (até 8 itens, prefere peças longas) |
| 10/11 | Conferência | — | trilha 09:30 ok; briefing 07:00 ok | Trilha: 7 itens com pílula, US$ 0,052 (cartão falhou, corrigido no #25). Briefing único: estrutura nova ok, US$ 0,0095; valores saíam "-252.55" (ajustado para R$ no `feat/iara-semana`) |
| 10/11 | 5 | #26 | deploy ok: migration `20261110110000`, cron `iara-semana` dom 21:00 UTC, `coletar_semana` com dados reais | Planejamento da semana integrado (treino → dieta → compras, estudo, contas), `/semana` para revisar e confirmar, confirmação aplica as adaptações de treino na ClaudIA |
| 10/11 | 6 (pedido do Leo) | #27 | deploy do Vercel ok, sem erros de runtime | Desktop e iPad em paisagem (≥ 900 px): barra vira trilho à esquerda (com nomes a partir de 1280 px), Hoje em colunas (briefing à esquerda; órbita e blocos à direita), semana em quadro de dias; botão de claro/escuro no topo; modo claro com sombra real nos cartões |
| 10/11 | 5 | `fix/semana-de-hoje` | — (conferir após o merge) | Pedido "monte a semana agora" (terça): no meio da semana a `iara-semana` planeja só de hoje até domingo. Disparo pelo botão de /semana (o conector do Supabase é só leitura) |
| 10/11 | 5 | #28 | deploy ok | Semana atual planejada de hoje até domingo |
| 10/11 | 5 (pedido do Leo) | `feat/semana-input-agenda` | — (conferir após o merge) | Planejamento como input do Leo: expediente, compromissos pessoais, lugares com deslocamento, agenda Google/iPhone por iCal (leitura de hora em hora + feed para assinar), sugestão inicial + crítica, mover itens. Depende do Leo: link iCal no secret `IARA_AGENDA_ICS_URLS`; opcional `IARA_GOOGLE_MAPS_KEY` |
| 11/11 | Conferência + SabIA | `fix/json-estruturado` | — (conferir na trilha de 12/11) | Trilha de 11/11 falhou: o orquestrador devolveu JSON livre inválido (aspas sem escape numa pílula; US$ 0,069 perdidos, sem trilha). Agora a orquestradora e o recap da SabIA e o plano da semana usam structured outputs (`output_config.format` com JSON Schema; se a API recusar o schema, repete uma vez sem ele); corte por `max_tokens`/recusa vira erro claro. Botão "Gerar a trilha de hoje" no /aprender quando a do dia não saiu. Vercel sem erros em 24h; agenda/compromissos ainda vazios (aguardando o Leo) |
| 15/11 | 5 + SabIA | `fix/sabia-workers` | — (conferir na trilha de 16/11) | 1º plano automático (dom 21:00 UTC) ok: 40 itens (saúde 14, aprender 14, finanças 9, casa 3), crítica útil (0/8 treinos na semana passada, sem registro de comida, Airbnb R$ 1.074,60 na sexta, sem fixos), US$ 0,056. Trilhas de 12–15/11 ok com cartão em `core.itens` (fix #25 confirmado; 36 min nos dias úteis); structured outputs ok. Problemas: workers com busca na web caíam com "Resposta sem <candidatos>" (1–2 temas por dia) → leitura tolerante + `max_tokens` 3000; imersão de sábado deu 30 min (alvo 60) → soma exigida no prompt. Pushes `daily`/`weekly`/`semana` registrados com `sent = 0`: nenhum aparelho inscrito. Mês: US$ 1,06 |
| 15/11 | 3 (push) | `feat/hub-push` | — (conferir após o merge) | Hub vira PWA (manifest, ícones com o cérebro, `sw.js` só para push) e ganha "Ativar notificações" no Perfil e um cartão na Hoje enquanto não estiver ligado: grava a inscrição em `airton.push_subscriptions` (RLS do dono) com a chave VAPID do `airton-notify`, que já manda daily/weekly/semana/custo. No iPhone exige o app instalado na tela inicial (iOS 16.4+). Botão "Enviar teste" |
| 16/11 | Conferência | — | trilha ok, briefing às 10:00 UTC | Trilha de 16/11: `falhas_workers` vazio (fix #34 ok), 8 itens, 47 min (um pouco acima de 45), cartão em `core.itens`, US$ 0,063. Vercel sem erros em 24h. Nenhum aparelho inscrito para push; plano de 16/11 em rascunho; agenda, expediente, lugares e compromissos vazios. Mês: US$ 1,13 |
| 17/11 | UX (plano de UX, ondas 1–3) | #37–#57 | deploy de cada PR ok; briefing de 17/11 com `fala` (62 palavras, US$ 0,0121); crons novos em `cron.job`; tokens de peso antigos com escopo `peso` | Execução autônoma de `docs/ux-audit/plano.md`: 21 itens no ar, UX-21 pulado (chave de provedor de voz, D4). Diário em `docs/ux-audit/execucao.md` |
| 23/11 | Superapp 1 | #66 | no ar (deploy READY, sem erros de runtime) | Identidade minimalista em `packages/ui` (grafite #0B0D10, cartões chapados raio 20, Inter, sem vidro/brilho/mono), barra de 6 áreas só com ícones (Planos entra), topo com logo + nome da página na cor do app + agente (tooltip no logo), subabas como controle segmentado, avatar com gradiente, órbita fora da /hoje e blocos com logo no lugar do nome (`lib/apps.ts`, `components/Logo.tsx`) |
| 23/11 | Superapp 2 | #67 | no ar | Finanças com subabas Resumo, Revisar, Metas e Gastos (`/financas/*`, `lib/airton.ts`). Resumo: gasto do mês (`month_plan.spentTotal`) com o saldo projetado, patrimônio com variação de 12 meses e mini linha (`v_inv_month`) e Próximos. Gastos: gasto por mês dos últimos 6 meses (`year_series`) com a média, o mês por categoria contra o teto e os últimos lançamentos. Atalhos para o AIrton completo: `/patrimonio`, `/ano`, `/lancamentos`, `/?revisar=1`. Hoje aponta para `/financas/revisar` |
| 23/11 | Superapp 3 | #68 | no ar | Hoje com subabas Dia e Semana. Dia: data e saudação, avisos e decisões, Agenda (linha do tempo), Expediente padrão editável, Checklist diário (fila de hoje de `hub_casa`, marcar = `hub_item_status`), briefing do dia e a linha de logos dos apps com o número de pendências (saem os blocos por app e a fila de alertas, que mora em Saúde). Semana: gasto da semana (`week_summary`) e plano feito/total no topo do planejamento |
| 23/11 | Superapp 3b | #69 | no ar | Planos com subabas Semanas (esta semana dia a dia com pontos por área, próximas 3 semanas com o próximo marco, meta fora do ritmo, atalhos para decisões e novo plano), Meses (prazos das metas e datas-alvo dos planos deste mês e dos dois próximos) e Metas (a tela antiga de planos, com o logo do agente no lugar do nome). Tipos em `planos/tipos.ts`. Eventos da agenda nos Meses esperam o secret `IARA_AGENDA_ICS_URLS` |
| 23/11 | Superapp 4 | #70 | no ar | Nota de adesão da semana ao vivo (`lib/adesao.ts`, mesma fórmula do `claudia-checkin`: pesagens 20, proteína 25, treinos 35, registro 10, corpo 10; parcial compara com os dias já passados e não conta o treino de hoje ainda não feito). Saúde·Resumo no novo visual: anel da adesão, proteína com barra, peso 7 dias, treino de hoje com passos/sono/FC, alertas e check-in da semana passada. Hoje·Semana ganha a adesão com barras |
| 23/11 | Superapp 5 | #71 | no ar (conferir migration) | Conhecimento com subabas Trilha, Livros e Prática (`/aprender`, `/aprender/livros`, `/aprender/pratica`). Livros: lendo agora com capa, formato e %, "Li até" em % para Kindle/áudio (o banco guarda a página equivalente), busca no Google Books pelo navegador sem chave com Open Library de reserva quando a cota anônima acaba, escolha de formato, fila com capas e meta do ano. Migration aditiva `superapp5_livros_capa_formato`: colunas `capa_url` e `google_id` em `sabia.livros`, `hub_livros` e `hub_livro_salvar` com formato/capa, intenção `livro.salvar` aceita formato |
| 23/11 | Superapp review | #72 | no ar | Pedidos do Leo na review: sai o card "Peça à IARA" do alto das telas e da Hoje; entra o botão de falar no topo (ao lado do avatar), que abre uma folha com o mesmo canal de texto e voz (`components/Falar.tsx`). Hoje·Semana fica só com o resumo (adesão, gasto, plano da semana); o planejamento da semana muda para Planos (`/planos/semana`) |
| 23/11 | Superapp enxuto | #74 | no ar | Pedido do Leo: menos texto e scroll. Componente `Mais` (recolhido) para histórico, explicações e painéis da IA: Peso (pesagens), Corpo (gráfico, histórico, fotos por dia), Treino (coach, revisão, check-in, Strava, perfil), Dieta (plano alimentar e medicação), Perfil (avisos, dados, atalhos, custo de IA), Planos·Semana (novo compromisso, lugares e agenda) e trilha da SabIA (por que ler, fio condutor). Títulos repetidos saem (o topo já tem o nome). iPhone: fonte base 14,5px, cartões e espaços menores; campos em 16px para o Safari não dar zoom |
| 23/11 | Superapp 6 | #75 | no ar (funções `hub_casa_tarefas` e `hub_tarefa_criar` conferidas no banco) | Casa: tarefas da semana em checklist ("hoje", "amanhã", dia da semana, atrasada) e "Nova tarefa"; migration aditiva `superapp6_casa_tarefas` com `public.hub_casa_tarefas()` (origem iara, até 7 dias, mais as feitas hoje), `public.hub_tarefa_criar()` e a intenção de voz `tarefa.criar`. Perfil: cabeçalho com avatar e nome, aparência em uma linha, conexões (Strava, banco no AIrton, agenda em Planos) |
| 23/11 | Orbe de voz | #76 | no ar | A folha "Falar com a IARA" (microfone do topo) vira voz primeiro, como no protótipo: orbe lilás que respira parado, solta ondas ouvindo, gira um anel pensando e pulsa falando; toque no orbe fala, para de ouvir ou interrompe a fala. Mostra só o último pedido e a resposta (sem histórico); "Digitar" abre o campo de texto. Sem reconhecimento de voz, o campo aparece direto. A palavra "IARA" continua na UX-26 (espera a chave do Picovoice) |
| 23/11 | iPad: Hub da casa | #77 | no ar | Rota `/central` (fora do AppShell): relógio grande sobre o arco do sol (nascer e pôr calculados para São Paulo, sem rede; o sol anda com a hora), próximos da agenda, o orbe da IARA em espera (toque abre a folha Falar), checklist do dia e um cartão por app (plano da semana, adesão, saldo projetado, trilha, tarefas da casa). Sem rolar no iPad em paisagem; no iPhone empilha. Alternância só de ícones Hub da casa / Gestão no canto superior direito (iPad e desktop; some no iPhone). A linha do tempo do dia saiu da Hoje para `lib/dia.ts` (mesma regra nas duas telas) |
| 23/11 | Desktop: barra lateral | #78 | no ar | Desktop largo (≥1280 px), como no protótipo: barra lateral com a marca IARA HQ, o logo de cada app na cor dele, o nome da página e o agente, e "Ajustes e conexões" no pé. No topo, campo "Peça à IARA… ⌘K" (⌘K/Ctrl+K abre a conversa já no texto). Hoje em duas colunas (agenda e checklist | expediente, briefing e apps) e "Adicionar ao checklist…" só no desktop (`hub_tarefa_criar` com a data de hoje). Saíram regras antigas que espalhavam a Hoje em três colunas. iPad e celular sem mudança |
| 23/11 | Finanças·Revisar: categoria em dois menus | #80 | no ar | Pedido do Leo: "Trocar" mostra dois menus lado a lado. O da esquerda tem só as categorias macro; o da direita (subcategoria) fica bloqueado até escolher a macro e então lista "Só <macro>" e as subs dela. Escolher a sub salva (`airton.set_category`, com aprendizado). Macro sem sub (ex.: Outros) salva direto |
| 23/11 | Jogos do Corinthians na agenda | #83 | no ar após o merge | Pedido do Leo: todos os jogos do Corinthians sempre na agenda e no plano da semana. `iara-agenda` lê também agendas públicas fixas (`FEEDS_PUBLICOS`, sem segredo; calendário público da FotMob, time 9808) mesmo sem `IARA_AGENDA_ICS_URLS`. Os jogos (prefixo ⚽) entram em `core.agenda_eventos` (fonte `corinthians`), viram blocos fixos do `core.fixos` e saem no feed iCal do hub |
| 23/11 | Saúde·Treino: três acordeões | #81 | no ar após o merge | Pedido do Leo: o acordeão único "Plano do coach, revisão e check-in" virou três: Plano do coach (com Strava e Perfil de treino), Revisão da última semana e Check-in |
| 23/11 | SabIA: mais veículos de política | #84 | no ar após o merge | Pedido do Leo: priorizar outros veículos além de Poder360, Gazeta do Povo e Nexo (os únicos com feed, que dominavam a trilha). Feeds novos: JOTA, CartaCapital e g1 Política, e feeds para BBC Brasil, Folha (Poder) e Estadão (Política). Os três antigos viram `sabia.fontes.secundaria`: o worker lê no máximo 2 itens de cada (5 das outras), lista por último e pede ao Haiku variar os veículos. Conferir na trilha de 24/11 quais fontes apareceram (BBC, Folha, g1 e Estadão não puderam ser testados daqui; feed fora do ar só é ignorado) |
| 23/11 | Livros: Minha biblioteca | #85 | no ar após o merge | Pedido do Leo: livro terminado sumia da tela (o `lidos` vinha do banco mas não era mostrado). Nova seção Minha biblioteca em capas (estilo Apple Books) com todos os lidos de qualquer ano (`hub_livros` devolve `biblioteca`, migration `20261123150000`); toque abre a edição. Na busca, botão "Já li" adiciona direto como lido |
| 23/11 | Briefing: texto mais natural e voz melhor no Ouvir | #86 | no ar após o merge | Pedido do Leo: texto do briefing "muito ruim em português" e voz robótica. Prompt do `iara-briefing` com regras de estilo (frases curtas, sem metáfora nem decalque do inglês, sem repetir fatos, exemplos ruim/bom), área Aprender vira Conhecimento, effort medium (1 chamada/dia). `Ouvir` escolhe a melhor voz pt-BR do aparelho (neural/online, Premium/Enhanced) em vez da primeira da lista. Vale a partir do briefing de 24/11 |
| 23/11 | Barra de baixo fixa e opaca; jogos sem bola duplicada | #87 | no ar após o merge | Pedido do Leo: a barra flutuante deixava o conteúdo aparecer atrás dela. No celular e no iPad em pé a barra agora é colada na borda, com fundo opaco e linha no topo; o conteúdo termina acima dela. `iara-agenda`: o feed da FotMob já traz ⚽ no título, então o prefixo só entra quando falta |
| 23/11 | Deploy do Supabase destravado | #87 | no ar após o merge | Os deploys de #82, #85 e #86 falharam: a migration `20261123130000` chegou depois da `140000` (PRs em paralelo) e o `db push` recusa fora de ordem. `deploy-supabase.yml`: `--include-all` e funções alteradas contadas desde o último deploy que deu certo (o `iara-briefing` de #86 entra neste) |
| 23/11 | Barra do plano da semana enche aos poucos | #88 | no ar após o merge | Pedido do Leo: a barra de 7 dias em Hoje › Semana só acendia com o dia 100% feito e parecia quebrada (2 de 33 feitos, tudo vazio). Agora cada dia enche na proporção do que foi feito, hoje tem contorno e dia passado incompleto fica em âmbar |
| 23/11 | Expediente: home office ou presencial por dia | #82 | no ar após o merge | Pedido do Leo: no Expediente (Hoje e Semana), depois de escolher os dias de trabalho, um toque em cada dia alterna casa/presencial. `config.expediente.casa` guarda os dias de home office (migration `20261123130000`); `core.fixos` vira "Trabalho (home office)" em Casa (deslocamento zero) nesses dias e presencial no local nos outros. Comando de voz antigo mantém os dias de casa |
| 23/11 | Casa: tarefas recorrentes, lembretes e lista de mercado | #89 | no ar após o merge | Pedido do Leo. Casa ganha subabas Tarefas e Mercado. **Recorrentes**: Nova tarefa com Repetir (todo dia, dias da semana, todo mês, a cada N dias); `core.casa_recorrencias` + `core.casa_gerar` criam as ocorrências 7 dias à frente (cron `iara-casa-recorrencias` 00:05 SP e a cada tick); a lista mostra só a próxima de cada uma; "Repetem" lista e para (próximas viram ignorado). **Lembretes**: hora na tarefa (sino em cada linha ou no formulário) vira `core.avisos` origem `lembrete`, enviado pelo tick de 15 min do `airton-notify` fora do teto e do silêncio e sem contar no teto; feito/adiado descarta. **Mercado**: `core.mercado` (lista única, soma item repetido, carrinho, limpar comprados = arquivar) e `core.mercado_precos` (memória; preço corrigido pelo Leo vale nas próximas). Estimativa: `iara-mercado` (Haiku, só itens sem preço conhecido, feature `mercado-estimar`). Voz: intenção `mercado.adicionar`. Migration `20261123160000` testada num Postgres local |
| 23/11 | Casa: recorrência por dias e semanas; mercado com corredores e total estimado | #90 | no ar após o merge | Pedido do Leo. **Recorrência**: Nova tarefa tem Não repete/Repete; ao repetir, escolhe os dias da semana e "a cada N semanas" (1 a 12). `core.casa_rec_cai` respeita o intervalo semanal (semanas contadas a partir da semana de início); `hub_tarefa_salvar` aceita `repetir.semanas`. **Mercado**: texto livre ("2 kg de arroz, leite, 1 dúzia de ovos") lido pela `iara-mercado` (ação `adicionar`, Haiku: nome, quantidade, unidade, corredor, preço médio e faixa); lista agrupada por corredor na ordem do mercado, com subtotal; topo "Você gastaria ≈ R$ X, entre A e B"; sugestões do que ele compra com frequência (2+ vezes em 120 dias). Colunas aditivas `categoria`, `preco_min`, `preco_max`; `core.mercado_incluir` centraliza a inclusão (memória de preço vence a IA). Migration `20261123170000` testada num Postgres local |
| 01/12 | Voz: conversa contínua, chamar pelo nome e orbe de partículas | (este PR) | no ar após o merge | Pedido do Leo ("comandos de voz não funcionam bem"). **Diagnóstico**: em 23–25/11, 2 de 3 comandos falharam com "Resposta cortada no max_tokens" (roteador Haiku com `max_tokens` 400; o pensamento do 5.5 conta), incluindo a resposta a uma pergunta da própria IARA, então nenhuma conversa de mais de um turno fechava. **Correções**: `iara-comando` com `max_tokens` 2000 no roteador; o hub manda canal `voz` quando o pedido é falado (fala curta e AIrton em modo voz); o ditado usa o último parcial quando o Safari encerra sem resultado final; a fala tem teto de tempo para o Safari que não dispara `onend`. **Conversa**: depois de responder, a IARA volta a ouvir sozinha até silêncio, "obrigado/só isso/tchau" ou toque no orbe; a folha mostra os últimos 6 turnos. **Chamar pelo nome** (ponte até a UX-26): no Hub da casa, o chip "Chamar pelo nome" liga a escuta contínua do reconhecimento do navegador (`lib/useEscutaIara.ts`), que procura "IARA" (e variações) e manda o pedido dito junto ou a próxima frase; salvo por aparelho, só com a tela visível. **Visual**: `components/Cerebro.tsx`, esfera de 3.600 pontos em canvas que se deforma como tecido, azul-claro a lilás (referência do Leo), e solta uma onda a cada palavra ouvida ou dita. Teste com microfone e voz simulados no Playwright (multi-turno, encerrar por voz, chamada pelo nome) |
| 01/12 | Voz natural (ElevenLabs) e orbe pulsando com a voz | (este PR) | no ar após o merge; voz neural só depois da chave | Pedido do Leo: "voz zero natural, use o melhor modelo do mercado" e "quando fala, não pulsa". Comparação no ranking de ouvintes às cegas da Artificial Analysis (28/11): Eleven v4 Turbo em 2º, empatado no topo, US$ 40/milhão de caracteres (~US$ 12/mês no uso estimado). Nova função `iara-voz` (usuário logado; `IARA_ELEVENLABS_KEY_VOZ`, modelo `eleven_v4_turbo` com reserva `eleven_flash_v2_5`, voz por `IARA_ELEVENLABS_VOZ_ID`): devolve mp3 ou `{fallback}` (sem chave, teto, erro). Teto próprio `IARA_AI_BUDGET_USD_VOZ` (padrão 15) e custo em `core.ai_usage` feature `voz`; o teto geral de IA (US$ 10) passa a ignorar a feature `voz` nas 6 cópias de `_shared/ai.ts` do HQ. No app, `falar()` tenta a voz neural (8 s de limite) e cai na voz do aparelho; o orbe pulsa pelo volume real do áudio (AnalyserNode) e, na voz do aparelho, por um ritmo de sílabas simulado (o iOS não manda onboundary) |
| 01/12 | SabIA: resumo pocket e "Não entendi" | `feat/sabia-resumo-pocket` | no ar após o merge | Pedido do Leo: entender as notícias sem abrir os links. Crítica (dados de 24–30/11): só 1 de 6 trilhas de dia útil marcada; a pílula era escrita só das 1–2 linhas do RSS (a SabIA nunca lia a matéria); feed falho caía em busca paga com fonte fraca; 30/11 deu 70 min. Agora a `sabia-trilha` baixa o texto de cada item escolhido e um Haiku por item (paralelo, feature `trilha-resumo`) devolve 3–4 tópicos + até 3 termos explicados (`sabia.itens.resumo`, aberto no cartão) e uma ficha de fatos (`fatos`); paywall/bloqueio resume a chamada (`resumo_fonte = 'chamada'`). "Não entendi" em cada item (texto opcional) grava `sabia.duvidas` e a `sabia-trilha` (ação `duvida`, Sonnet effort low, feature `trilha-duvida`) responde na hora por escrito; falha fica aberta e o cron seguinte responde; dúvidas dos últimos 14 dias entram no prompt da orquestradora. Podcast diário (roteiro em blocos + Chirp 3 HD/Gemini TTS + feed para o app Podcasts) ficou pronto e foi **adiado pelo Leo para economizar**: guardado na branch `wip/sabia-podcast` (não mergear sem novo OK). Migration `20261201020000` testada num Postgres 16 local (2x, idempotente) |
| 01/12 | Modo privado: valores em reais ocultos | `feat/modo-privado-valores` | — (conferir após o merge) | Pedido do Leo (mostra o app para amigos). Olho no topo de toda área e no Hub da casa (`components/Olho.tsx`). O `<html>` nasce com `data-oculto` (sempre oculto ao abrir ou recarregar); revelar dura até o app ir para segundo plano ou 2 min. `lib/din.tsx`: `<Din v>` para valores e `oculta(texto)` para texto livre (fala da IARA no ⌘K/voz, briefing e pílulas via `Md`, "Seu dia", propostas e metas). CSS troca por "R$ ••••" de tamanho fixo (não entrega o número de dígitos); tooltip do gasto por mês sem valor. Cobre Finanças (Resumo, Gastos, Revisar, Metas), Hoje/Semana, Planos e /central. Fora: lista do Mercado (preço estimado de compras) e a fala em áudio da IARA |
| 01/12 | Checklist do dia: hoje separado do que ficou de antes | (este PR) | conferir após o merge: `select public.hub_checklist()` logado e a tela Hoje | Pedido do Leo: o checklist empilhava a fila dos últimos 6 dias (em 30/11, ~20 linhas, só 3 de hoje; Trilha do dia de 26 a 30; a trilha do plano e a da SabIA duplicadas). Nova RPC `public.hub_checklist()` (migration `20261201030000`, só funções novas, nenhum item alterado): **Hoje** só com o de hoje, sem repetição, feitos riscados até virar o dia; **Ficou de antes** com tarefas avulsas sem registro (até 6 dias), com o dia de origem e Feito/Hoje/Deixar; **rotina** de dia anterior (`rec:`, `trilha:`, `alerta:` e, do plano da semana, treino, bloco de estudo/prática ou título repetido em outro dia) expira sem pedir check e vira só uma linha de rodapé. Cada linha leva `ids` e marca todos os itens que junta. Hoje, Hub da casa (`/central`) e contagem da Casa passam a usar a RPC. Validado contra os dados reais de 30/11: 3 de hoje, 2 de antes (Lista de compras, Medir cintura), 10 rotinas expiradas |
| 01/12 | Fatura do cartão no lugar das parcelas | `feat/aviso-fatura-cartao` | conferir após o merge: `select airton.faturas('<uid>')` (service role) e a fila em `core.avisos` | Pedido do Leo ("vem tudo no cartão, pago uma fatura por mês"). O publicador de avisos (`core.avisos_enfileirar`) perguntava "Conta vencendo: <compra> (3/4)… Já está separado?" por parcela (`month_plan.upcoming` kind `parcela`). Migration `20261201050000`: parcelas saem dos avisos (as da fila/abertas expiram); entra um aviso por fatura que vence em até 3 dias (prioridade 72) com valor e se o saldo das contas correntes atualizadas (≤3 dias) cobre, somando outras faturas até a mesma data; outras contas planejadas seguem iguais. Nova `airton.faturas(uid)` (só service role). Fonte: `airton-pluggy` grava `closing_day`/`due_day` (creditData) e `settings 'fatura:<conta>'` (vencimento e total via `bills` do Pluggy); sem isso, estimativa pelos lançamentos do ciclo (dia de pagamento das últimas faturas, fechamento = vencimento − 7). Privacidade: `core.brl` formata R$ como o hub; o cartão da pergunta usa `oculta()` e o push troca valores por "R$ ••••". Testado num Postgres 16 local (2x, idempotente) |
| 01/12 | SabIA: cartões de notícia enxutos e seção Lidas | `feat/sabia-cartoes-enxutos` | no ar após o merge | Pedido do Leo (print do iPhone): cartão fechado mostra só título, fonte/tempo e botões; o chevron abre o resumo, o glossário (agora em negrito: o Md não lia `*termo*`), "Ler na fonte", "Aprofundar" e as respostas do "Não entendi" (cartão abre sozinho quando chega resposta nova). Itens lidos ou pulados descem para "Lidas · N" no fim da página. Só `Trilha.tsx`, sem banco |
| 01/12 | Modo privado só no dinheiro do Leo | `fix/modo-privado-noticias` | — (conferir após o merge) | Pedido do Leo: o #91 mascarava R$ em todo `Md`, inclusive notícias e pílulas da SabIA. Agora `Md` só mascara com `privado` (briefing de Hoje e plano da semana); Conhecimento mostra os valores das notícias |
