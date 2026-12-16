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

-- O site guarda o contato antes do veículo: quem desiste no meio já está na lista de alguém.
-- Só lead do site pode ficar assim, e sem veículo ele não passa de Novo lead.
alter table public.negociacoes
  alter column tipo drop not null,
  alter column marca drop not null,
  alter column modelo drop not null,
  alter column valor_fipe_centavos drop not null;
alter table public.negociacoes
  add constraint negociacoes_veiculo_inteiro check (
    num_nonnulls(tipo, marca, modelo, valor_fipe_centavos) = 4
    or (origem = 'site' and etapa in ('novo_lead', 'perdida')
        and num_nonnulls(tipo, marca, modelo, valor_fipe_centavos, ano_modelo) = 0)
  );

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

-- Recebe o cliente do site em dois tempos: primeiro o contato, depois o mesmo contato com o
-- veículo. Devolve a negociação e quem atende. Só o servidor chama, com o veículo e o valor
-- FIPE que ele mesmo consultou.
create or replace function public.receber_do_site(
  p_id uuid, p_codigo text, p_contato jsonb, p_veiculo jsonb default null
)
returns table (negociacao uuid, vendedor uuid)
language plpgsql
set search_path to ''
as $$
declare
  v_celular text := p_contato ->> 'cliente_celular';
  v_uf text := p_contato ->> 'uf';
  v_neg public.negociacoes%rowtype;
  v_quem uuid;
begin
  -- Um de cada vez: dois clientes no mesmo segundo não caem no mesmo vendedor.
  perform pg_advisory_xact_lock(hashtext('receber_do_site'));

  -- 1. Quem já ficou com este pedido no passo anterior.
  select n.vendedor_id into v_quem
    from public.negociacoes n where n.id = p_id and n.origem = 'site';

  -- 2. O dono do link que o cliente abriu.
  if v_quem is null then
    select p.id into v_quem from public.perfis p
     where p.codigo_do_link = p_codigo and p.ativo;
  end if;

  -- 3. Entre os que atendem o estado: quem já cuida desse celular, para dois vendedores não
  --    ligarem para o mesmo cliente, e depois quem está há mais tempo sem receber.
  if v_quem is null then
    select p.id into v_quem
      from public.perfis p
     where p.ativo
     order by
       exists (
         select 1 from public.base_regionais b
           join public.regional_ufs u on u.regional_id = b.regional_id
          where b.base_id = p.base_id and u.uf = v_uf
       ) desc,
       (select max(n.criada_em) from public.negociacoes n
         where n.vendedor_id = p.id and n.cliente_celular = v_celular) desc nulls last,
       (p.papel = 'vendedor') desc,
       (select max(n.criada_em) from public.negociacoes n
         where n.vendedor_id = p.id and n.origem = 'site') asc nulls first,
       p.criado_em, p.id
     limit 1;
  end if;
  if v_quem is null then
    raise exception 'Ninguém disponível para atender agora.' using errcode = 'P0001';
  end if;

  -- O contato que parou antes do veículo continua de onde estava. Com o veículo igual, é o
  -- segundo clique no mesmo botão.
  select * into v_neg from public.negociacoes n
   where n.vendedor_id = v_quem and n.origem = 'site' and n.etapa in ('novo_lead', 'cotacao')
     and (
       (n.marca is null and (n.id = p_id or n.cliente_celular = v_celular))
       or (n.cliente_celular = v_celular and n.uf = v_uf
           and n.tipo = p_veiculo ->> 'tipo' and n.marca = p_veiculo ->> 'marca'
           and n.modelo = p_veiculo ->> 'modelo'
           and n.ano_modelo = (p_veiculo ->> 'ano_modelo')::integer)
     )
   order by n.marca nulls first, (n.id = p_id) desc, n.criada_em desc
   limit 1;

  if not found then
    insert into public.negociacoes (
      id, vendedor_id, origem, aceite_em, cliente_nome, cliente_celular, uf
    ) values (
      -- Id que já existe é de outro pedido: este ganha um novo e não encosta naquele.
      case when exists (select 1 from public.negociacoes n where n.id = p_id)
           then gen_random_uuid() else p_id end,
      v_quem, 'site', now(), p_contato ->> 'cliente_nome', v_celular, v_uf
    ) returning * into v_neg;
  elsif v_neg.marca is null then
    update public.negociacoes n
       set cliente_nome = p_contato ->> 'cliente_nome', cliente_celular = v_celular,
           uf = v_uf, aceite_em = now()
     where n.id = v_neg.id;
  end if;

  if p_veiculo is not null and v_neg.marca is null then
    update public.negociacoes n
       set tipo = p_veiculo ->> 'tipo', marca = p_veiculo ->> 'marca',
           modelo = p_veiculo ->> 'modelo',
           ano_modelo = (p_veiculo ->> 'ano_modelo')::integer,
           valor_fipe_centavos = (p_veiculo ->> 'valor_fipe_centavos')::bigint
     where n.id = v_neg.id;
    if (p_veiculo ->> 'digitado')::boolean then
      insert into public.negociacao_eventos (negociacao_id, tipo, texto)
      values (v_neg.id, 'nota',
        'A FIPE não respondeu e o cliente digitou o veículo. Confira o modelo e o valor antes de cotar.');
    end if;
  end if;
  return query select v_neg.id, v_quem;
end;
$$;
revoke all on function public.receber_do_site(uuid, text, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.receber_do_site(uuid, text, jsonb, jsonb) to service_role;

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
