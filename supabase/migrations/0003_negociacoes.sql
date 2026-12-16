-- 0003: negociações, cotações, proposta e as regras do funil.

create table public.negociacoes (
  id uuid primary key default gen_random_uuid(),
  vendedor_id uuid not null default auth.uid()
    references public.perfis (id) on delete restrict,
  -- cliente
  cliente_nome text not null check (length(btrim(cliente_nome)) between 2 and 120),
  cliente_celular text not null check (cliente_celular ~ '^[0-9]{10,11}$'),
  cliente_email text
    check (cliente_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(cliente_email) <= 254),
  -- veículo
  placa text check (placa ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$'),
  tipo text not null check (tipo in ('carro', 'moto', 'caminhao')),
  marca text not null check (length(btrim(marca)) between 1 and 80),
  modelo text not null check (length(btrim(modelo)) between 1 and 160),
  -- 32000 é como a FIPE representa zero km.
  ano_modelo integer check (ano_modelo between 1900 and 2100 or ano_modelo = 32000),
  valor_fipe_centavos bigint not null check (valor_fipe_centavos between 1 and 10000000000),
  uf text check (uf ~ '^[A-Z]{2}$'),
  -- funil: só mover_negociacao e gravar_cotacao mexem daqui para baixo
  etapa text not null default 'novo_lead'
    check (etapa in ('novo_lead', 'cotacao', 'em_negociacao', 'venda', 'perdida')),
  etapa_desde timestamptz not null default now(),
  motivo_perda text check (length(motivo_perda) <= 200),
  venda_cotacao_id uuid,
  venda_plano_id text,
  venda_mensalidade_centavos bigint,
  venda_adesao_centavos bigint,
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now(),
  check ((etapa = 'perdida') = (motivo_perda is not null)),
  check ((etapa = 'venda') = (venda_cotacao_id is not null)),
  check ((venda_cotacao_id is null) = (venda_plano_id is null)),
  check ((venda_cotacao_id is null) = (venda_mensalidade_centavos is null)),
  check ((venda_cotacao_id is null) = (venda_adesao_centavos is null))
);
create index negociacoes_vendedor_etapa_idx
  on public.negociacoes (vendedor_id, etapa, atualizada_em desc);
create index negociacoes_etapa_idx on public.negociacoes (etapa, atualizada_em desc);

-- O retrato (R26). Os ids do catálogo são TEXTO copiado, sem chave estrangeira: a
-- cotação velha continua inteira mesmo que a tabela ou o plano sejam apagados.
create table public.cotacoes (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  negociacao_id uuid not null references public.negociacoes (id) on delete restrict,
  vendedor_id uuid not null references public.perfis (id) on delete restrict,
  -- Link público: aleatório, sem relação com o número.
  token uuid not null default gen_random_uuid() unique,
  -- Gerada pela tela: o segundo clique no mesmo botão não cria outra cotação.
  chave_envio uuid not null unique,
  criada_em timestamptz not null default now(),
  data date not null,
  valida_ate date not null,
  status text not null check (status in ('ok', 'fora_da_tabela')),
  motivo text,
  regional_id text not null,
  tabela_id text not null,
  categoria_id text,
  plano_escolhido text,
  -- Cópia do retrato, para listar e somar sem abrir o jsonb.
  mensalidade_centavos bigint,
  retrato jsonb not null,
  check ((status = 'fora_da_tabela') = (motivo is not null)),
  check (valida_ate = data + 7)
);
create index cotacoes_negociacao_idx on public.cotacoes (negociacao_id, numero desc);
create index cotacoes_vendedor_idx on public.cotacoes (vendedor_id, numero desc);

alter table public.negociacoes
  add constraint negociacoes_venda_cotacao_fk
  foreign key (venda_cotacao_id) references public.cotacoes (id) on delete restrict;
create index negociacoes_venda_cotacao_idx on public.negociacoes (venda_cotacao_id);

-- Nem a chave de serviço altera um retrato.
create or replace function privado.recusar_mudanca_no_retrato()
returns trigger
language plpgsql
set search_path to ''
as $$
begin
  raise exception 'Cotação gerada não muda. Faça uma nova.' using errcode = 'P0001';
end;
$$;
revoke all on function privado.recusar_mudanca_no_retrato() from public, anon, authenticated;

create trigger cotacoes_imutaveis
  before update or delete on public.cotacoes
  for each row execute function privado.recusar_mudanca_no_retrato();
create trigger cotacoes_sem_truncate
  before truncate on public.cotacoes
  for each statement execute function privado.recusar_mudanca_no_retrato();

-- Histórico da negociação: etapas, cotações e anotações.
create table public.negociacao_eventos (
  id bigint generated always as identity primary key,
  negociacao_id uuid not null references public.negociacoes (id) on delete cascade,
  autor_id uuid references public.perfis (id) on delete set null,
  tipo text not null check (tipo in ('criada', 'etapa', 'cotacao', 'nota', 'proposta_vista')),
  texto text not null check (length(btrim(texto)) between 1 and 500),
  criado_em timestamptz not null default now()
);
create index negociacao_eventos_negociacao_idx
  on public.negociacao_eventos (negociacao_id, id desc);
create index negociacao_eventos_autor_idx on public.negociacao_eventos (autor_id);

-- Quando o cliente abriu a proposta. Fora de `cotacoes`, que não muda nunca.
create table public.proposta_visitas (
  cotacao_id uuid primary key references public.cotacoes (id) on delete cascade,
  primeira_em timestamptz not null default now(),
  ultima_em timestamptz not null default now(),
  total integer not null default 1
);

-- ---------------------------------------------------------------------------
-- RLS e grants
-- ---------------------------------------------------------------------------
alter table public.negociacoes enable row level security;
revoke all on public.negociacoes from anon, authenticated;
grant select on public.negociacoes to authenticated;
-- Fora da lista, de propósito: vendedor_id, etapa, motivo_perda e venda_*.
grant insert (id, cliente_nome, cliente_celular, cliente_email, placa, tipo, marca, modelo,
              ano_modelo, valor_fipe_centavos, uf)
  on public.negociacoes to authenticated;
grant update (cliente_nome, cliente_celular, cliente_email, placa, tipo, marca, modelo,
              ano_modelo, valor_fipe_centavos, uf)
  on public.negociacoes to authenticated;
grant select, insert, update, delete on public.negociacoes to service_role;

create policy negociacoes_le on public.negociacoes for select to authenticated
  using (
    (vendedor_id = (select auth.uid()) and (select privado.sou_ativo()))
    or (select privado.sou_admin())
  );
create policy negociacoes_cria on public.negociacoes for insert to authenticated
  with check (vendedor_id = (select auth.uid()) and (select privado.sou_ativo()));
create policy negociacoes_edita on public.negociacoes for update to authenticated
  using (
    (vendedor_id = (select auth.uid()) and (select privado.sou_ativo()))
    or (select privado.sou_admin())
  )
  with check (
    (vendedor_id = (select auth.uid()) and (select privado.sou_ativo()))
    or (select privado.sou_admin())
  );

-- Cotação: quem vende só lê. Quem grava é o servidor, depois de calcular.
alter table public.cotacoes enable row level security;
revoke all on public.cotacoes from anon, authenticated;
grant select on public.cotacoes to authenticated;
grant select, insert on public.cotacoes to service_role;
create policy cotacoes_le on public.cotacoes for select to authenticated
  using (
    (vendedor_id = (select auth.uid()) and (select privado.sou_ativo()))
    or (select privado.sou_admin())
  );

alter table public.negociacao_eventos enable row level security;
revoke all on public.negociacao_eventos from anon, authenticated;
grant select on public.negociacao_eventos to authenticated;
grant select, insert on public.negociacao_eventos to service_role;
create policy negociacao_eventos_le on public.negociacao_eventos for select to authenticated
  using (exists (select 1 from public.negociacoes n where n.id = negociacao_id));

alter table public.proposta_visitas enable row level security;
revoke all on public.proposta_visitas from anon, authenticated;
grant select on public.proposta_visitas to authenticated;
grant select, insert, update on public.proposta_visitas to service_role;
create policy proposta_visitas_le on public.proposta_visitas for select to authenticated
  using (exists (select 1 from public.cotacoes c where c.id = cotacao_id));

-- ---------------------------------------------------------------------------
-- Regras do funil
-- ---------------------------------------------------------------------------
create or replace function privado.nome_da_etapa(p_etapa text)
returns text
language sql
immutable
set search_path to ''
as $$
  select case p_etapa
    when 'novo_lead' then 'Novo lead'
    when 'cotacao' then 'Cotação'
    when 'em_negociacao' then 'Em negociação'
    when 'venda' then 'Venda'
    when 'perdida' then 'Perdida'
  end;
$$;
revoke all on function privado.nome_da_etapa(text) from public, anon, authenticated;
grant execute on function privado.nome_da_etapa(text) to service_role;

create or replace function privado.ao_criar_negociacao()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  insert into public.negociacao_eventos (negociacao_id, autor_id, tipo, texto)
  values (new.id, new.vendedor_id, 'criada', 'Negociação criada');
  return new;
end;
$$;
revoke all on function privado.ao_criar_negociacao() from public, anon, authenticated;
create trigger negociacoes_ao_criar
  after insert on public.negociacoes
  for each row execute function privado.ao_criar_negociacao();

create or replace function privado.marcar_atualizacao()
returns trigger
language plpgsql
set search_path to ''
as $$
begin
  new.atualizada_em := now();
  return new;
end;
$$;
revoke all on function privado.marcar_atualizacao() from public, anon, authenticated;
create trigger negociacoes_atualizacao
  before update on public.negociacoes
  for each row execute function privado.marcar_atualizacao();

-- Única porta para mudar de etapa. `security definer` porque `etapa` não tem grant:
-- por isso confere aqui dentro quem chama e de quem é a negociação.
create or replace function public.mover_negociacao(
  p_negociacao uuid,
  p_etapa text,
  p_motivo text default null,
  p_cotacao uuid default null,
  p_plano text default null
)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_eu uuid := auth.uid();
  v_neg public.negociacoes%rowtype;
  v_cot public.cotacoes%rowtype;
  v_plano jsonb;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_motivo text := nullif(btrim(p_motivo), '');
  v_complemento text := '';
begin
  if not privado.sou_ativo() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;

  select * into v_neg from public.negociacoes n
   where n.id = p_negociacao
     and (n.vendedor_id = v_eu or privado.sou_admin())
   for update;
  if not found then
    raise exception 'Negociação não encontrada.' using errcode = 'P0002';
  end if;

  if p_etapa is null or privado.nome_da_etapa(p_etapa) is null then
    raise exception 'Etapa inválida.' using errcode = 'P0001';
  end if;
  if p_etapa = v_neg.etapa then
    return;
  end if;

  if p_etapa = 'novo_lead' and exists (
    select 1 from public.cotacoes c where c.negociacao_id = v_neg.id
  ) then
    raise exception 'Essa negociação já tem cotação e não volta para Novo lead.'
      using errcode = 'P0001';
  end if;

  if p_etapa = 'cotacao' and not exists (
    select 1 from public.cotacoes c where c.negociacao_id = v_neg.id
  ) then
    raise exception 'Gere uma cotação para avançar.' using errcode = 'P0001';
  end if;

  if p_etapa = 'em_negociacao' and not exists (
    select 1 from public.cotacoes c where c.negociacao_id = v_neg.id and c.status = 'ok'
  ) then
    raise exception 'Gere uma cotação com plano para avançar.' using errcode = 'P0001';
  end if;

  if p_etapa = 'perdida' then
    if v_motivo is null or length(v_motivo) > 200 then
      raise exception 'Conte por que a negociação foi perdida.' using errcode = 'P0001';
    end if;
    v_complemento := ': ' || v_motivo;
  end if;

  if p_etapa = 'venda' then
    select * into v_cot from public.cotacoes c
     where c.id = p_cotacao and c.negociacao_id = v_neg.id and c.status = 'ok';
    if not found then
      raise exception 'Escolha a cotação que o cliente fechou.' using errcode = 'P0001';
    end if;
    if v_cot.valida_ate < v_hoje then
      raise exception 'Essa proposta venceu. Gere uma nova cotação para fechar a venda.'
        using errcode = 'P0001';
    end if;
    select p into v_plano
      from jsonb_array_elements(v_cot.retrato -> 'resultado' -> 'planos') p
     where p ->> 'plano' = p_plano;
    if v_plano is null then
      raise exception 'Escolha o plano que o cliente fechou.' using errcode = 'P0001';
    end if;
    v_complemento := ': plano ' || (v_plano ->> 'nome');
  end if;

  -- O valor da venda sai do retrato, nunca de quem chama.
  update public.negociacoes n set
    etapa = p_etapa,
    etapa_desde = now(),
    motivo_perda = case when p_etapa = 'perdida' then v_motivo end,
    venda_cotacao_id = case when p_etapa = 'venda' then v_cot.id end,
    venda_plano_id = case when p_etapa = 'venda' then p_plano end,
    venda_mensalidade_centavos =
      case when p_etapa = 'venda' then (v_plano ->> 'mensalidade_final_centavos')::bigint end,
    venda_adesao_centavos =
      case when p_etapa = 'venda' then (v_plano ->> 'adesao_final_centavos')::bigint end
  where n.id = v_neg.id;

  insert into public.negociacao_eventos (negociacao_id, autor_id, tipo, texto)
  values (v_neg.id, v_eu, 'etapa',
    'De ' || privado.nome_da_etapa(v_neg.etapa)
    || ' para ' || privado.nome_da_etapa(p_etapa) || v_complemento);
end;
$$;
revoke all on function public.mover_negociacao(uuid, text, text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.mover_negociacao(uuid, text, text, uuid, text)
  to authenticated;

create or replace function public.anotar_negociacao(p_negociacao uuid, p_texto text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if not privado.sou_ativo() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.negociacoes n
    where n.id = p_negociacao and (n.vendedor_id = auth.uid() or privado.sou_admin())
  ) then
    raise exception 'Negociação não encontrada.' using errcode = 'P0002';
  end if;
  if coalesce(length(btrim(p_texto)), 0) not between 1 and 500 then
    raise exception 'A anotação precisa ter de 1 a 500 letras.' using errcode = 'P0001';
  end if;
  insert into public.negociacao_eventos (negociacao_id, autor_id, tipo, texto)
  values (p_negociacao, auth.uid(), 'nota', btrim(p_texto));
end;
$$;
revoke all on function public.anotar_negociacao(uuid, text) from public, anon, authenticated;
grant execute on function public.anotar_negociacao(uuid, text) to authenticated;

-- Grava o retrato e avança o funil na mesma transação. Só o servidor chama, e já com
-- o resultado calculado a partir do banco.
create or replace function public.gravar_cotacao(
  p_negociacao uuid,
  p_autor uuid,
  p_chave_envio uuid,
  p_data date,
  p_retrato jsonb
)
returns table (id uuid, numero bigint, token uuid)
language plpgsql
set search_path to ''
as $$
declare
  v_neg public.negociacoes%rowtype;
  v_resultado jsonb := p_retrato -> 'resultado';
  v_escolhido jsonb;
  v_cot public.cotacoes%rowtype;
begin
  -- A trava na negociação enfileira dois cliques simultâneos.
  select * into v_neg from public.negociacoes n where n.id = p_negociacao for update;
  if not found then
    raise exception 'Negociação não encontrada.' using errcode = 'P0002';
  end if;

  select * into v_cot from public.cotacoes c where c.chave_envio = p_chave_envio;
  if found then
    if v_cot.negociacao_id <> p_negociacao then
      raise exception 'Envio repetido.' using errcode = 'P0001';
    end if;
    return query select v_cot.id, v_cot.numero, v_cot.token;
    return;
  end if;

  if v_neg.etapa = 'venda' then
    raise exception 'Essa negociação já virou venda. Mude a etapa para cotar de novo.'
      using errcode = 'P0001';
  end if;

  select p into v_escolhido
    from jsonb_array_elements(coalesce(v_resultado -> 'planos', '[]'::jsonb)) p
   where (p ->> 'selecionado')::boolean
   limit 1;

  insert into public.cotacoes (
    negociacao_id, vendedor_id, chave_envio, data, valida_ate, status, motivo,
    regional_id, tabela_id, categoria_id, plano_escolhido, mensalidade_centavos, retrato
  ) values (
    p_negociacao, v_neg.vendedor_id, p_chave_envio, p_data,
    (v_resultado ->> 'valida_ate')::date,
    v_resultado ->> 'status', v_resultado ->> 'motivo',
    v_resultado ->> 'regional', v_resultado ->> 'tabela', v_resultado ->> 'categoria',
    v_escolhido ->> 'plano', (v_escolhido ->> 'mensalidade_final_centavos')::bigint,
    p_retrato
  ) returning * into v_cot;

  insert into public.negociacao_eventos (negociacao_id, autor_id, tipo, texto)
  values (p_negociacao, p_autor, 'cotacao',
    'Cotação nº ' || lpad(v_cot.numero::text, 6, '0')
    || case when v_cot.status = 'ok' then ' gerada' else ' gravada fora da tabela' end);

  -- Cotar de novo um lead ou uma perdida traz a negociação de volta ao jogo.
  if v_neg.etapa in ('novo_lead', 'perdida') then
    update public.negociacoes n
       set etapa = 'cotacao', etapa_desde = now(), motivo_perda = null
     where n.id = p_negociacao;
    insert into public.negociacao_eventos (negociacao_id, autor_id, tipo, texto)
    values (p_negociacao, p_autor, 'etapa',
      'De ' || privado.nome_da_etapa(v_neg.etapa) || ' para Cotação');
  else
    update public.negociacoes n set atualizada_em = now() where n.id = p_negociacao;
  end if;

  return query select v_cot.id, v_cot.numero, v_cot.token;
end;
$$;
revoke all on function public.gravar_cotacao(uuid, uuid, uuid, date, jsonb)
  from public, anon, authenticated;
grant execute on function public.gravar_cotacao(uuid, uuid, uuid, date, jsonb)
  to service_role;

-- O cliente abriu a proposta: avisa quem vende na primeira vez.
create or replace function public.registrar_visita(p_token uuid)
returns void
language plpgsql
set search_path to ''
as $$
declare
  v_cot record;
  v_total integer;
begin
  select c.id, c.negociacao_id, c.numero into v_cot
    from public.cotacoes c where c.token = p_token and c.status = 'ok';
  if not found then
    return;
  end if;
  insert into public.proposta_visitas as v (cotacao_id) values (v_cot.id)
  on conflict (cotacao_id) do update set ultima_em = now(), total = v.total + 1
  returning v.total into v_total;
  if v_total = 1 then
    insert into public.negociacao_eventos (negociacao_id, tipo, texto)
    values (v_cot.negociacao_id, 'proposta_vista',
      'O cliente abriu a proposta nº ' || lpad(v_cot.numero::text, 6, '0'));
  end if;
end;
$$;
revoke all on function public.registrar_visita(uuid) from public, anon, authenticated;
grant execute on function public.registrar_visita(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Limite de uso das rotas públicas
-- ---------------------------------------------------------------------------
create table public.limites_de_uso (
  chave text primary key check (length(chave) <= 200),
  janela_inicio timestamptz not null default now(),
  total integer not null default 1
);
alter table public.limites_de_uso enable row level security;
revoke all on public.limites_de_uso from anon, authenticated;
grant select, insert, update, delete on public.limites_de_uso to service_role;

-- Devolve true enquanto houver saldo na janela.
create or replace function public.consumir_limite(
  p_chave text, p_maximo integer, p_janela_segundos integer
)
returns boolean
language plpgsql
set search_path to ''
as $$
declare
  v_corte timestamptz := now() - make_interval(secs => p_janela_segundos);
  v_total integer;
begin
  insert into public.limites_de_uso as l (chave) values (p_chave)
  on conflict (chave) do update set
    total = case when l.janela_inicio < v_corte then 1 else l.total + 1 end,
    janela_inicio = case when l.janela_inicio < v_corte then now() else l.janela_inicio end
  returning l.total into v_total;
  return v_total <= p_maximo;
end;
$$;
revoke all on function public.consumir_limite(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consumir_limite(text, integer, integer) to service_role;
