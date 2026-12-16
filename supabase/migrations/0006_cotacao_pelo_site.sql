-- 0006: o cliente cota sozinho no site e a negociação cai na lista de um vendedor.

-- Link pessoal de quem vende: /cote/<código>. Aleatório, para não expor o id da pessoa.
alter table public.perfis
  add column if not exists codigo_do_link text not null
    default substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)
    check (codigo_do_link ~ '^[0-9a-f]{8}$');
create unique index if not exists perfis_codigo_do_link_idx on public.perfis (codigo_do_link);

-- As duas colunas ficam fora do grant de quem está logado: só o servidor escreve.
alter table public.negociacoes
  add column if not exists origem text not null default 'vendedor'
    check (origem in ('vendedor', 'site')),
  add column if not exists aceite_em timestamptz;
alter table public.negociacoes
  add constraint negociacoes_site_tem_aceite check (origem <> 'site' or aceite_em is not null);

-- A fila procura o último lead do site de cada vendedor, e se o celular já tem dono.
create index if not exists negociacoes_do_site_idx
  on public.negociacoes (vendedor_id, criada_em desc) where origem = 'site';
create index if not exists negociacoes_celular_idx
  on public.negociacoes (cliente_celular, criada_em desc);

create or replace function privado.ao_criar_negociacao()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if new.origem = 'site' then
    insert into public.negociacao_eventos (negociacao_id, tipo, texto)
    values (new.id, 'criada', 'O cliente chegou pelo site');
  else
    insert into public.negociacao_eventos (negociacao_id, autor_id, tipo, texto)
    values (new.id, new.vendedor_id, 'criada', 'Negociação criada');
  end if;
  return new;
end;
$$;
revoke all on function privado.ao_criar_negociacao() from public, anon, authenticated;

-- Grava o cliente do site e devolve quem vai atender. Só o servidor chama, com o veículo e
-- o valor FIPE que ele mesmo consultou.
create or replace function public.receber_do_site(p_id uuid, p_codigo text, p_dados jsonb)
returns uuid
language plpgsql
set search_path to ''
as $$
declare
  v_celular text := p_dados ->> 'cliente_celular';
  v_uf text := p_dados ->> 'uf';
  v_quem uuid;
begin
  -- Um de cada vez: dois clientes no mesmo segundo não caem no mesmo vendedor.
  perform pg_advisory_xact_lock(hashtext('receber_do_site'));

  -- Segundo envio do mesmo formulário.
  select n.vendedor_id into v_quem from public.negociacoes n
   where n.id = p_id and n.origem = 'site' and n.cliente_celular = v_celular;
  if found then
    return v_quem;
  end if;

  -- 1. O dono do link que o cliente abriu.
  select p.id into v_quem from public.perfis p
   where p.codigo_do_link = p_codigo and p.ativo;

  -- 2. Quem já atende esse celular: dois vendedores não ligam para o mesmo cliente.
  if v_quem is null then
    select n.vendedor_id into v_quem
      from public.negociacoes n
      join public.perfis p on p.id = n.vendedor_id and p.ativo
     where n.cliente_celular = v_celular
     order by n.criada_em desc
     limit 1;
  end if;

  -- 3. A fila: entre os que atendem o estado, quem está há mais tempo sem receber.
  if v_quem is null then
    select p.id into v_quem
      from public.perfis p
     where p.ativo
     order by
       (p.papel = 'vendedor') desc,
       exists (
         select 1 from public.base_regionais b
           join public.regional_ufs u on u.regional_id = b.regional_id
          where b.base_id = p.base_id and u.uf = v_uf
       ) desc,
       (select max(n.criada_em) from public.negociacoes n
         where n.vendedor_id = p.id and n.origem = 'site') asc nulls first,
       p.criado_em, p.id
     limit 1;
  end if;
  if v_quem is null then
    raise exception 'Ninguém disponível para atender agora.' using errcode = 'P0001';
  end if;

  insert into public.negociacoes (
    id, vendedor_id, origem, aceite_em, cliente_nome, cliente_celular, tipo, marca, modelo,
    ano_modelo, valor_fipe_centavos, uf
  ) values (
    p_id, v_quem, 'site', now(), p_dados ->> 'cliente_nome', v_celular, p_dados ->> 'tipo',
    p_dados ->> 'marca', p_dados ->> 'modelo', (p_dados ->> 'ano_modelo')::integer,
    (p_dados ->> 'valor_fipe_centavos')::bigint, v_uf
  );
  if (p_dados ->> 'digitado')::boolean then
    insert into public.negociacao_eventos (negociacao_id, tipo, texto)
    values (p_id, 'nota',
      'A FIPE não respondeu e o cliente digitou o veículo. Confira o modelo e o valor antes de cotar.');
  end if;
  return v_quem;
end;
$$;
revoke all on function public.receber_do_site(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.receber_do_site(uuid, text, jsonb) to service_role;

-- Os planos da página pública: o menor preço em vigor e os serviços que valem em toda
-- regional do plano. Nada é escrito à mão na página.
create or replace function public.vitrine_do_site()
returns jsonb
language sql
stable
set search_path to ''
as $$
  with precos as (
    select m.plano_id, min(m.centavos) as desde
      from public.faixa_mensalidades m
      join public.faixas f on f.id = m.faixa_id
      join public.tabelas_preco t on t.id = f.tabela_id
      join public.plano_regionais pr
        on pr.plano_id = m.plano_id and pr.regional_id = t.regional_id
     where t.vigente_de <= (now() at time zone 'America/Sao_Paulo')::date
       and (t.vigente_ate is null
            or t.vigente_ate >= (now() at time zone 'America/Sao_Paulo')::date)
     group by m.plano_id
  ), comuns as (
    select s.plano_id, s.servico_id, min(s.posicao) as posicao
      from public.plano_servicos s
      join public.plano_regionais pr
        on pr.plano_id = s.plano_id and pr.regional_id = s.regional_id
     group by s.plano_id, s.servico_id
    having count(*) = (
      select count(*) from public.plano_regionais r where r.plano_id = s.plano_id
    )
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p.id, 'nome', p.nome, 'descricao', p.descricao, 'tipo', p.tipo_veiculo,
           'desde_centavos', precos.desde,
           'servicos', (
             select coalesce(jsonb_agg(x.nome order by x.posicao), '[]'::jsonb)
               from (select s.nome, c.posicao from comuns c
                       join public.servicos s on s.id = c.servico_id
                      where c.plano_id = p.id order by c.posicao limit 5) x
           )
         ) order by p.ordem), '[]'::jsonb)
    from public.planos p
    join precos on precos.plano_id = p.id;
$$;
revoke all on function public.vitrine_do_site() from public, anon, authenticated;
grant execute on function public.vitrine_do_site() to service_role;
