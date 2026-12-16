-- 0002: perfis e catálogo (o que o `dados.json` traz).
--
-- Leitura: quem está logado e ativo. Escrita: só administrador, pela RLS.
-- Dinheiro é sempre inteiro, em centavos.

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------------
-- Regionais e bases
-- ---------------------------------------------------------------------------
create table public.regionais (
  id text primary key check (id ~ '^[a-z0-9_]{2,40}$'),
  nome text not null unique check (length(btrim(nome)) between 2 and 60)
);

-- A chave primária é o estado: um estado pertence a UMA regional (R1).
create table public.regional_ufs (
  uf text primary key check (uf in (
    'AC','AL','AM','AP','BA','CE','DF','ES','GO','MA','MG','MS','MT','PA',
    'PB','PE','PI','PR','RJ','RN','RO','RR','RS','SC','SE','SP','TO')),
  regional_id text not null references public.regionais (id) on delete cascade
);
create index regional_ufs_regional_idx on public.regional_ufs (regional_id);

create table public.bases (
  id text primary key check (id ~ '^[a-z0-9-]{2,60}$'),
  nome text not null unique check (length(btrim(nome)) between 2 and 80),
  publico text not null default 'externo' check (publico in ('interno', 'externo'))
);

create table public.base_regionais (
  base_id text not null references public.bases (id) on delete cascade,
  regional_id text not null references public.regionais (id) on delete cascade,
  primary key (base_id, regional_id)
);
create index base_regionais_regional_idx on public.base_regionais (regional_id);

-- ---------------------------------------------------------------------------
-- Perfis: quem entra, com que papel e em que base
-- ---------------------------------------------------------------------------
create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null check (length(btrim(nome)) between 2 and 80),
  email text not null check (length(email) <= 254),
  whatsapp text check (whatsapp ~ '^[0-9]{10,11}$'),
  papel text not null default 'vendedor' check (papel in ('admin', 'vendedor')),
  base_id text not null references public.bases (id) on delete restrict,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create index perfis_base_idx on public.perfis (base_id);

-- Perguntas das policies. `security definer` para ler o perfil sem recursão na RLS.
-- Não recebem parâmetro: respondem só sobre quem está chamando.
create or replace function privado.sou_ativo()
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (
    select 1 from public.perfis p where p.id = (select auth.uid()) and p.ativo
  );
$$;

create or replace function privado.sou_admin()
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (
    select 1 from public.perfis p
    where p.id = (select auth.uid()) and p.ativo and p.papel = 'admin'
  );
$$;

revoke all on function privado.sou_ativo() from public, anon, authenticated;
revoke all on function privado.sou_admin() from public, anon, authenticated;
grant execute on function privado.sou_ativo() to authenticated, service_role;
grant execute on function privado.sou_admin() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Categorias, serviços e adicionais
-- ---------------------------------------------------------------------------
create table public.categorias (
  id text primary key,
  nome text not null,
  tipo_veiculo text not null check (tipo_veiculo in ('carro', 'moto', 'caminhao')),
  desempate integer not null
);

create table public.servicos (
  id text primary key check (id ~ '^[a-z0-9_]{2,80}$'),
  nome text not null check (length(btrim(nome)) between 2 and 200),
  tipo text not null check (tipo in ('assistencia', 'beneficio')),
  descricao text check (length(descricao) <= 300)
);

create table public.adicionais (
  id text primary key check (id ~ '^[a-z0-9_]{2,80}$'),
  nome text not null check (length(btrim(nome)) between 2 and 120),
  preco_centavos bigint not null check (preco_centavos between 0 and 100000000)
);

-- O par é gravado uma vez só, em ordem. A exclusão vale nos dois sentidos (R21).
create table public.adicional_conflitos (
  adicional_a text not null references public.adicionais (id) on delete cascade,
  adicional_b text not null references public.adicionais (id) on delete cascade,
  primary key (adicional_a, adicional_b),
  check (adicional_a < adicional_b)
);
create index adicional_conflitos_b_idx on public.adicional_conflitos (adicional_b);

-- ---------------------------------------------------------------------------
-- Planos e composição por regional
-- ---------------------------------------------------------------------------
create table public.planos (
  id text primary key check (id ~ '^[a-z0-9_]{2,60}$'),
  nome text not null unique check (length(btrim(nome)) between 2 and 60),
  descricao text not null default '' check (length(descricao) <= 160),
  tipo_veiculo text not null check (tipo_veiculo in ('carro', 'moto', 'caminhao')),
  ordem integer not null default 100
);

create table public.plano_regionais (
  plano_id text not null references public.planos (id) on delete cascade,
  regional_id text not null references public.regionais (id) on delete cascade,
  primary key (plano_id, regional_id)
);
create index plano_regionais_regional_idx on public.plano_regionais (regional_id);

create table public.plano_servicos (
  plano_id text not null references public.planos (id) on delete cascade,
  regional_id text not null references public.regionais (id) on delete cascade,
  servico_id text not null references public.servicos (id) on delete restrict,
  posicao integer not null,
  detalhe text check (length(detalhe) <= 160),
  primary key (plano_id, regional_id, servico_id)
);
create index plano_servicos_servico_idx on public.plano_servicos (servico_id);
create index plano_servicos_regional_idx on public.plano_servicos (regional_id);

create table public.plano_adicionais (
  plano_id text not null references public.planos (id) on delete cascade,
  regional_id text not null references public.regionais (id) on delete cascade,
  adicional_id text not null references public.adicionais (id) on delete restrict,
  posicao integer not null,
  preco_centavos bigint not null check (preco_centavos between 0 and 100000000),
  primary key (plano_id, regional_id, adicional_id)
);
create index plano_adicionais_adicional_idx on public.plano_adicionais (adicional_id);
create index plano_adicionais_regional_idx on public.plano_adicionais (regional_id);

-- ---------------------------------------------------------------------------
-- Listas de veículos (só importadas) e tabelas de preço
-- ---------------------------------------------------------------------------
create table public.listas_veiculos (
  id text primary key
);

-- Uma linha por marca em cada categoria, com os modelos em array: a cotação lê no
-- máximo uma linha por categoria, sem varrer 16 mil modelos.
create table public.lista_marcas (
  lista_id text not null references public.listas_veiculos (id) on delete cascade,
  categoria_id text not null references public.categorias (id) on delete restrict,
  marca_norm text not null check (marca_norm ~ '^[A-Z0-9]+$'),
  marca text not null,
  ano_minimo integer check (ano_minimo between 1900 and 2100),
  familias text[] not null default '{}',
  versoes text[] not null default '{}',
  primary key (lista_id, marca_norm, categoria_id)
);
create index lista_marcas_categoria_idx on public.lista_marcas (categoria_id);

create table public.tabelas_preco (
  id text primary key check (id ~ '^[a-z0-9_-]{2,80}$'),
  regional_id text not null references public.regionais (id) on delete restrict,
  nome text not null check (length(btrim(nome)) between 2 and 80),
  vigente_de date not null,
  vigente_ate date,
  adesao_padrao_centavos bigint not null
    check (adesao_padrao_centavos between 0 and 100000000),
  lista_id text not null references public.listas_veiculos (id) on delete restrict,
  check (vigente_ate is null or vigente_ate >= vigente_de),
  -- Duas tabelas da mesma regional com o mesmo início empatariam na R4.
  unique (regional_id, vigente_de)
);
create index tabelas_preco_lista_idx on public.tabelas_preco (lista_id);

create table public.faixas (
  id bigint generated always as identity primary key,
  tabela_id text not null references public.tabelas_preco (id) on delete cascade,
  categoria_id text not null references public.categorias (id) on delete restrict,
  fipe_de_centavos bigint not null check (fipe_de_centavos >= 0),
  fipe_ate_centavos bigint not null check (fipe_ate_centavos <= 10000000000),
  adesao_centavos bigint check (adesao_centavos between 0 and 100000000),
  participacao_tipo text not null check (participacao_tipo in ('fixa', 'percentual')),
  participacao_centavos bigint check (participacao_centavos between 0 and 10000000000),
  participacao_bps integer check (participacao_bps between 0 and 10000),
  cobra_rastreador boolean not null default false,
  check (fipe_ate_centavos >= fipe_de_centavos),
  check (
    (participacao_tipo = 'fixa'
      and participacao_centavos is not null and participacao_bps is null)
    or (participacao_tipo = 'percentual'
      and participacao_bps is not null and participacao_centavos is null)
  ),
  -- Um valor FIPE cai em uma faixa só (R10).
  constraint faixas_sem_sobreposicao exclude using gist (
    tabela_id with =,
    categoria_id with =,
    int8range(fipe_de_centavos, fipe_ate_centavos, '[]') with &&
  )
);
create index faixas_categoria_idx on public.faixas (categoria_id);

create table public.faixa_mensalidades (
  faixa_id bigint not null references public.faixas (id) on delete cascade,
  plano_id text not null references public.planos (id) on delete restrict,
  centavos bigint not null check (centavos between 0 and 100000000),
  primary key (faixa_id, plano_id)
);
create index faixa_mensalidades_plano_idx on public.faixa_mensalidades (plano_id);

-- Casos com resultado conhecido, para a tela de Conferência rodar no banco de verdade.
create table public.casos_conferencia (
  id text primary key,
  titulo text not null,
  regras text[] not null default '{}',
  entrada jsonb not null,
  esperado jsonb not null
);

-- ---------------------------------------------------------------------------
-- RLS, policies e grants: tabela por tabela
-- ---------------------------------------------------------------------------
alter table public.perfis enable row level security;
revoke all on public.perfis from anon, authenticated;
grant select on public.perfis to authenticated;
-- Papel, base e situação só mudam pelo servidor. A pessoa edita nome e WhatsApp.
grant update (nome, whatsapp) on public.perfis to authenticated;
grant select, insert, update, delete on public.perfis to service_role;

create policy perfis_le on public.perfis for select to authenticated
  using (id = (select auth.uid()) or (select privado.sou_admin()));
create policy perfis_edita_o_proprio on public.perfis for update to authenticated
  using (id = (select auth.uid()) and (select privado.sou_ativo()))
  with check (id = (select auth.uid()));

do $$
declare
  t text;
begin
  -- Editáveis na Configuração: todos leem, só administrador escreve.
  foreach t in array array[
    'regionais', 'regional_ufs', 'bases', 'base_regionais', 'servicos', 'adicionais',
    'adicional_conflitos', 'planos', 'plano_regionais', 'plano_servicos',
    'plano_adicionais', 'tabelas_preco', 'faixas', 'faixa_mensalidades'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format(
      'grant select, insert, update, delete on public.%I to authenticated, service_role', t);
    execute format(
      'create policy %I on public.%I for select to authenticated
         using ((select privado.sou_ativo()))', t || '_le', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated
         with check ((select privado.sou_admin()))', t || '_cria', t);
    execute format(
      'create policy %I on public.%I for update to authenticated
         using ((select privado.sou_admin()))
         with check ((select privado.sou_admin()))', t || '_edita', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated
         using ((select privado.sou_admin()))', t || '_apaga', t);
  end loop;

  -- Só importadas: ninguém escreve pela API.
  foreach t in array array[
    'categorias', 'listas_veiculos', 'lista_marcas', 'casos_conferencia'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    execute format(
      'create policy %I on public.%I for select to authenticated
         using ((select privado.sou_ativo()))', t || '_le', t);
  end loop;
end
$$;
