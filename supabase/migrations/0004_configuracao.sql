-- 0004: importação do catálogo e gravações da Configuração.
--
-- As funções `salvar_*` rodam com os direitos de quem chama, então a RLS continua
-- valendo. A conferência explícita de administrador existe porque `update` e `delete`
-- barrados pela RLS não dão erro: afetam zero linhas em silêncio.

create or replace function privado.exigir_admin()
returns void
language plpgsql
stable
set search_path to ''
as $$
begin
  if not privado.sou_admin() then
    raise exception 'Só administrador muda a Configuração.' using errcode = '42501';
  end if;
end;
$$;
revoke all on function privado.exigir_admin() from public, anon, authenticated;
grant execute on function privado.exigir_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Importação do dados.json: tudo ou nada, e só em catálogo vazio
-- ---------------------------------------------------------------------------
create or replace function public.importar_catalogo(p jsonb)
returns jsonb
language plpgsql
set search_path to ''
as $$
declare
  v_tabela jsonb;
  v_faixa jsonb;
  v_faixa_id bigint;
begin
  if exists (select 1 from public.regionais) then
    raise exception 'O catálogo já tem dados. A importação só roda em banco vazio.'
      using errcode = 'P0001';
  end if;

  insert into public.regionais (id, nome)
  select r ->> 'id', r ->> 'nome' from jsonb_array_elements(p -> 'regionais') r;
  insert into public.regional_ufs (uf, regional_id)
  select uf, r ->> 'id'
    from jsonb_array_elements(p -> 'regionais') r, jsonb_array_elements_text(r -> 'ufs') uf;

  insert into public.bases (id, nome, publico)
  select b ->> 'id', b ->> 'nome', b ->> 'publico' from jsonb_array_elements(p -> 'bases') b;
  insert into public.base_regionais (base_id, regional_id)
  select b ->> 'id', r
    from jsonb_array_elements(p -> 'bases') b, jsonb_array_elements_text(b -> 'regionais') r;

  insert into public.categorias (id, nome, tipo_veiculo, desempate)
  select c ->> 'id', c ->> 'nome', c ->> 'tipo_veiculo', (c ->> 'desempate')::integer
    from jsonb_array_elements(p -> 'categorias') c;

  insert into public.servicos (id, nome, tipo, descricao)
  select s ->> 'id', s ->> 'nome', s ->> 'tipo', s ->> 'descricao'
    from jsonb_array_elements(p -> 'servicos') s;

  insert into public.adicionais (id, nome, preco_centavos)
  select a ->> 'id', a ->> 'nome', (a ->> 'preco_centavos')::bigint
    from jsonb_array_elements(p -> 'adicionais') a;
  insert into public.adicional_conflitos (adicional_a, adicional_b)
  select distinct least(a ->> 'id', outro), greatest(a ->> 'id', outro)
    from jsonb_array_elements(p -> 'adicionais') a,
         jsonb_array_elements_text(a -> 'conflita_com') outro;

  insert into public.planos (id, nome, descricao, tipo_veiculo, ordem)
  select x ->> 'id', x ->> 'nome', x ->> 'descricao', x ->> 'tipo_veiculo', (x ->> 'ordem')::integer
    from jsonb_array_elements(p -> 'planos') x;
  insert into public.plano_regionais (plano_id, regional_id)
  select x ->> 'id', r
    from jsonb_array_elements(p -> 'planos') x, jsonb_array_elements_text(x -> 'regionais') r;
  insert into public.plano_servicos (plano_id, regional_id, servico_id, posicao, detalhe)
  select x ->> 'id', c.key, s.item ->> 'servico', s.posicao, s.item ->> 'detalhe'
    from jsonb_array_elements(p -> 'planos') x,
         jsonb_each(x -> 'composicao') c,
         jsonb_array_elements(c.value -> 'servicos') with ordinality s (item, posicao);
  insert into public.plano_adicionais (plano_id, regional_id, adicional_id, posicao, preco_centavos)
  select x ->> 'id', c.key, a.item ->> 'adicional', a.posicao, (a.item ->> 'preco_centavos')::bigint
    from jsonb_array_elements(p -> 'planos') x,
         jsonb_each(x -> 'composicao') c,
         jsonb_array_elements(c.value -> 'adicionais') with ordinality a (item, posicao);

  insert into public.listas_veiculos (id)
  select jsonb_object_keys(p -> 'listas_de_veiculos');
  -- `marca_norm` chega pronta: quem normaliza é a mesma função que cota.
  insert into public.lista_marcas
    (lista_id, categoria_id, marca_norm, marca, ano_minimo, familias, versoes)
  select l.key, c.key, m ->> 'marca_norm', m ->> 'marca', (m ->> 'ano_minimo')::integer,
         array(select jsonb_array_elements_text(m -> 'familias')),
         array(select jsonb_array_elements_text(m -> 'versoes'))
    from jsonb_each(p -> 'listas_de_veiculos') l,
         jsonb_each(l.value) c,
         jsonb_array_elements(c.value) m;

  for v_tabela in select * from jsonb_array_elements(p -> 'tabelas') loop
    insert into public.tabelas_preco
      (id, regional_id, nome, vigente_de, vigente_ate, adesao_padrao_centavos, lista_id)
    values (
      v_tabela ->> 'id', v_tabela ->> 'regional', v_tabela ->> 'nome',
      (v_tabela ->> 'vigente_de')::date, (v_tabela ->> 'vigente_ate')::date,
      (v_tabela ->> 'adesao_padrao_centavos')::bigint, v_tabela ->> 'lista_de_veiculos'
    );
    for v_faixa in select * from jsonb_array_elements(v_tabela -> 'faixas') loop
      insert into public.faixas
        (tabela_id, categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos,
         participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador)
      values (
        v_tabela ->> 'id', v_faixa ->> 'categoria',
        (v_faixa ->> 'fipe_de_centavos')::bigint, (v_faixa ->> 'fipe_ate_centavos')::bigint,
        (v_faixa ->> 'adesao_centavos')::bigint,
        v_faixa -> 'participacao' ->> 'tipo',
        (v_faixa -> 'participacao' ->> 'centavos')::bigint,
        (v_faixa -> 'participacao' ->> 'bps')::integer,
        (v_faixa ->> 'cobra_rastreador')::boolean
      ) returning id into v_faixa_id;
      insert into public.faixa_mensalidades (faixa_id, plano_id, centavos)
      select v_faixa_id, m.key, m.value::bigint
        from jsonb_each_text(v_faixa -> 'mensalidades') m;
    end loop;
  end loop;

  insert into public.casos_conferencia (id, titulo, regras, entrada, esperado)
  select c ->> 'id', c ->> 'titulo',
         array(select jsonb_array_elements_text(c -> 'regras')), c -> 'entrada', c -> 'esperado'
    from jsonb_array_elements(p -> 'casos_de_conferencia' -> 'casos') c;

  return jsonb_build_object(
    'regionais', (select count(*) from public.regionais),
    'bases', (select count(*) from public.bases),
    'planos', (select count(*) from public.planos),
    'servicos', (select count(*) from public.servicos),
    'adicionais', (select count(*) from public.adicionais),
    'tabelas', (select count(*) from public.tabelas_preco),
    'faixas', (select count(*) from public.faixas),
    'modelos', (select sum(cardinality(familias) + cardinality(versoes)) from public.lista_marcas),
    'casos', (select count(*) from public.casos_conferencia)
  );
end;
$$;
revoke all on function public.importar_catalogo(jsonb) from public, anon, authenticated;
grant execute on function public.importar_catalogo(jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- Configuração
-- ---------------------------------------------------------------------------
create or replace function public.salvar_regional(p_id text, p_nome text, p_ufs text[])
returns void
language plpgsql
set search_path to ''
as $$
begin
  perform privado.exigir_admin();
  insert into public.regionais (id, nome) values (p_id, btrim(p_nome))
  on conflict (id) do update set nome = excluded.nome;
  delete from public.regional_ufs u
   where u.regional_id = p_id and not (u.uf = any (p_ufs));
  -- Estado que estava em outra regional muda para esta.
  insert into public.regional_ufs (uf, regional_id)
  select distinct x, p_id from unnest(p_ufs) x
  on conflict (uf) do update set regional_id = excluded.regional_id;
end;
$$;

create or replace function public.salvar_base(
  p_id text, p_nome text, p_publico text, p_regionais text[]
)
returns void
language plpgsql
set search_path to ''
as $$
begin
  perform privado.exigir_admin();
  insert into public.bases (id, nome, publico) values (p_id, btrim(p_nome), p_publico)
  on conflict (id) do update set nome = excluded.nome, publico = excluded.publico;
  delete from public.base_regionais b
   where b.base_id = p_id and not (b.regional_id = any (p_regionais));
  insert into public.base_regionais (base_id, regional_id)
  select distinct p_id, x from unnest(p_regionais) x
  on conflict do nothing;
end;
$$;

-- O preço que vale na cotação é o da composição do plano (R19). Por isso a tela
-- oferece levar o preço novo para todos os planos que já oferecem o adicional.
create or replace function public.salvar_adicional(
  p_id text, p_nome text, p_preco_centavos bigint, p_conflitos text[], p_aplicar_nos_planos boolean
)
returns void
language plpgsql
set search_path to ''
as $$
begin
  perform privado.exigir_admin();
  insert into public.adicionais (id, nome, preco_centavos)
  values (p_id, btrim(p_nome), p_preco_centavos)
  on conflict (id) do update
    set nome = excluded.nome, preco_centavos = excluded.preco_centavos;
  delete from public.adicional_conflitos c where p_id in (c.adicional_a, c.adicional_b);
  insert into public.adicional_conflitos (adicional_a, adicional_b)
  select distinct least(p_id, x), greatest(p_id, x)
    from unnest(p_conflitos) x where x <> p_id;
  if p_aplicar_nos_planos then
    update public.plano_adicionais a set preco_centavos = p_preco_centavos
     where a.adicional_id = p_id;
  end if;
end;
$$;

create or replace function public.salvar_plano(
  p_id text, p_nome text, p_descricao text, p_tipo_veiculo text, p_ordem integer,
  p_regionais text[]
)
returns void
language plpgsql
set search_path to ''
as $$
begin
  perform privado.exigir_admin();
  insert into public.planos (id, nome, descricao, tipo_veiculo, ordem)
  values (p_id, btrim(p_nome), btrim(p_descricao), p_tipo_veiculo, p_ordem)
  on conflict (id) do update set
    nome = excluded.nome, descricao = excluded.descricao,
    tipo_veiculo = excluded.tipo_veiculo, ordem = excluded.ordem;
  delete from public.plano_regionais r
   where r.plano_id = p_id and not (r.regional_id = any (p_regionais));
  insert into public.plano_regionais (plano_id, regional_id)
  select distinct p_id, x from unnest(p_regionais) x
  on conflict do nothing;
end;
$$;

-- Troca a composição inteira nas regionais informadas (uma, ou várias ao copiar).
-- p_servicos: [{"servico","detalhe"}]; p_adicionais: [{"adicional","preco_centavos"}].
create or replace function public.salvar_composicao(
  p_plano text, p_regionais text[], p_servicos jsonb, p_adicionais jsonb
)
returns void
language plpgsql
set search_path to ''
as $$
begin
  perform privado.exigir_admin();
  if not exists (select 1 from public.planos x where x.id = p_plano) then
    raise exception 'Plano não encontrado.' using errcode = 'P0002';
  end if;
  delete from public.plano_servicos s
   where s.plano_id = p_plano and s.regional_id = any (p_regionais);
  delete from public.plano_adicionais a
   where a.plano_id = p_plano and a.regional_id = any (p_regionais);
  insert into public.plano_servicos (plano_id, regional_id, servico_id, posicao, detalhe)
  select p_plano, r, s.item ->> 'servico', s.posicao, nullif(btrim(s.item ->> 'detalhe'), '')
    from unnest(p_regionais) r,
         jsonb_array_elements(p_servicos) with ordinality s (item, posicao);
  insert into public.plano_adicionais (plano_id, regional_id, adicional_id, posicao, preco_centavos)
  select p_plano, r, a.item ->> 'adicional', a.posicao, (a.item ->> 'preco_centavos')::bigint
    from unnest(p_regionais) r,
         jsonb_array_elements(p_adicionais) with ordinality a (item, posicao);
end;
$$;

create or replace function public.salvar_tabela(
  p_id text, p_nome text, p_vigente_de date, p_vigente_ate date, p_adesao_padrao_centavos bigint
)
returns void
language plpgsql
set search_path to ''
as $$
begin
  perform privado.exigir_admin();
  update public.tabelas_preco t set
    nome = btrim(p_nome), vigente_de = p_vigente_de, vigente_ate = p_vigente_ate,
    adesao_padrao_centavos = p_adesao_padrao_centavos
  where t.id = p_id;
  if not found then
    raise exception 'Tabela não encontrada.' using errcode = 'P0002';
  end if;
end;
$$;

-- Troca todas as faixas de uma categoria. Sobreposição é recusada pela constraint.
create or replace function public.salvar_faixas(
  p_tabela text, p_categoria text, p_faixas jsonb
)
returns void
language plpgsql
set search_path to ''
as $$
declare
  v_faixa jsonb;
  v_id bigint;
begin
  perform privado.exigir_admin();
  if not exists (select 1 from public.tabelas_preco t where t.id = p_tabela) then
    raise exception 'Tabela não encontrada.' using errcode = 'P0002';
  end if;
  delete from public.faixas f where f.tabela_id = p_tabela and f.categoria_id = p_categoria;
  for v_faixa in select * from jsonb_array_elements(p_faixas) loop
    insert into public.faixas
      (tabela_id, categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos,
       participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador)
    values (
      p_tabela, p_categoria,
      (v_faixa ->> 'fipe_de_centavos')::bigint, (v_faixa ->> 'fipe_ate_centavos')::bigint,
      (v_faixa ->> 'adesao_centavos')::bigint,
      v_faixa -> 'participacao' ->> 'tipo',
      (v_faixa -> 'participacao' ->> 'centavos')::bigint,
      (v_faixa -> 'participacao' ->> 'bps')::integer,
      (v_faixa ->> 'cobra_rastreador')::boolean
    ) returning id into v_id;
    insert into public.faixa_mensalidades (faixa_id, plano_id, centavos)
    select v_id, m.key, m.value::bigint
      from jsonb_each_text(v_faixa -> 'mensalidades') m
     where m.value is not null;
  end loop;
end;
$$;

-- Mudança de preço é tabela nova, com início próprio: a antiga continua respondendo
-- pelas datas dela (R4). Copiar para outra regional é como uma regional nova ganha
-- preço e lista de veículos.
create or replace function public.duplicar_tabela(
  p_origem text, p_id text, p_regional text, p_nome text, p_vigente_de date,
  p_encerrar_origem boolean
)
returns void
language plpgsql
set search_path to ''
as $$
declare
  v_origem public.tabelas_preco%rowtype;
  v_faixa public.faixas%rowtype;
  v_id bigint;
begin
  perform privado.exigir_admin();
  select * into v_origem from public.tabelas_preco t where t.id = p_origem;
  if not found then
    raise exception 'Tabela não encontrada.' using errcode = 'P0002';
  end if;
  if p_regional = v_origem.regional_id and p_vigente_de <= v_origem.vigente_de then
    raise exception 'A tabela nova precisa começar depois da tabela copiada.'
      using errcode = 'P0001';
  end if;

  insert into public.tabelas_preco
    (id, regional_id, nome, vigente_de, vigente_ate, adesao_padrao_centavos, lista_id)
  values (p_id, p_regional, btrim(p_nome), p_vigente_de, null,
          v_origem.adesao_padrao_centavos, v_origem.lista_id);

  for v_faixa in select * from public.faixas f where f.tabela_id = p_origem loop
    insert into public.faixas
      (tabela_id, categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos,
       participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador)
    values (p_id, v_faixa.categoria_id, v_faixa.fipe_de_centavos, v_faixa.fipe_ate_centavos,
            v_faixa.adesao_centavos, v_faixa.participacao_tipo, v_faixa.participacao_centavos,
            v_faixa.participacao_bps, v_faixa.cobra_rastreador)
    returning id into v_id;
    insert into public.faixa_mensalidades (faixa_id, plano_id, centavos)
    select v_id, m.plano_id, m.centavos
      from public.faixa_mensalidades m where m.faixa_id = v_faixa.id;
  end loop;

  if p_encerrar_origem and p_regional = v_origem.regional_id
     and (v_origem.vigente_ate is null or v_origem.vigente_ate >= p_vigente_de) then
    update public.tabelas_preco t set vigente_ate = p_vigente_de - 1 where t.id = p_origem;
  end if;
end;
$$;

revoke all on function public.salvar_regional(text, text, text[]) from public, anon, authenticated;
revoke all on function public.salvar_base(text, text, text, text[]) from public, anon, authenticated;
revoke all on function public.salvar_adicional(text, text, bigint, text[], boolean) from public, anon, authenticated;
revoke all on function public.salvar_plano(text, text, text, text, integer, text[]) from public, anon, authenticated;
revoke all on function public.salvar_composicao(text, text[], jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.salvar_tabela(text, text, date, date, bigint) from public, anon, authenticated;
revoke all on function public.salvar_faixas(text, text, jsonb) from public, anon, authenticated;
revoke all on function public.duplicar_tabela(text, text, text, text, date, boolean) from public, anon, authenticated;

grant execute on function public.salvar_regional(text, text, text[]) to authenticated;
grant execute on function public.salvar_base(text, text, text, text[]) to authenticated;
grant execute on function public.salvar_adicional(text, text, bigint, text[], boolean) to authenticated;
grant execute on function public.salvar_plano(text, text, text, text, integer, text[]) to authenticated;
grant execute on function public.salvar_composicao(text, text[], jsonb, jsonb) to authenticated;
grant execute on function public.salvar_tabela(text, text, date, date, bigint) to authenticated;
grant execute on function public.salvar_faixas(text, text, jsonb) to authenticated;
grant execute on function public.duplicar_tabela(text, text, text, text, date, boolean) to authenticated;
