-- 0007: números da tela Vendas, numa passada só.
--
-- Roda com os direitos de quem chama, então a RLS continua valendo. E só responde ao
-- administrador: para o vendedor, o resultado da equipe não existe nem chamando direto.

-- O que fechou num período, e o que chegou num período.
create index if not exists negociacoes_etapa_desde_idx on public.negociacoes (etapa, etapa_desde);
create index if not exists negociacoes_criada_idx on public.negociacoes (criada_em);

create or replace function public.painel_de_vendas(
  p_de date,
  p_ate date,
  p_antes_de date,
  p_antes_ate date,
  p_vendedor uuid default null,
  p_base text default null,
  p_tipo text default null,
  p_origem text default null
)
returns jsonb
language plpgsql
stable
set search_path to ''
as $$
declare
  c_fuso constant text := 'America/Sao_Paulo';
  -- Três dias sem mudança, anotação nem cliente abrindo a proposta.
  v_parada timestamptz := now() - interval '3 days';
  v_de timestamptz := p_de::timestamp at time zone c_fuso;
  v_fim timestamptz := (p_ate + 1)::timestamp at time zone c_fuso;
  v_antes_de timestamptz := p_antes_de::timestamp at time zone c_fuso;
  v_antes_fim timestamptz := (p_antes_ate + 1)::timestamp at time zone c_fuso;
begin
  if not privado.sou_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  if num_nulls(p_de, p_ate, p_antes_de, p_antes_ate) > 0
     or p_ate not between p_de and p_de + 366
     or p_antes_ate not between p_antes_de and p_antes_de + 366 then
    raise exception 'Escolha um período de até um ano.' using errcode = 'P0001';
  end if;

  return (
    with pessoas as (
      select p.id, p.nome, p.whatsapp, p.ativo
        from public.perfis p
       where (p_vendedor is null or p.id = p_vendedor)
         and (p_base is null or p.base_id = p_base)
    ), fechadas as (
      select n.id, n.vendedor_id, p.nome as vendedor, n.cliente_nome, n.marca, n.modelo, n.etapa,
             n.etapa_desde, n.uf, n.motivo_perda, n.venda_plano_id,
             n.venda_mensalidade_centavos as mensalidade, n.venda_adesao_centavos as adesao,
             (n.etapa_desde at time zone c_fuso)::date as dia,
             n.etapa_desde >= v_de and n.etapa_desde < v_fim as agora,
             n.etapa_desde >= v_antes_de and n.etapa_desde < v_antes_fim as antes
        from public.negociacoes n
        join pessoas p on p.id = n.vendedor_id
       where n.etapa in ('venda', 'perdida')
         and n.etapa_desde >= least(v_de, v_antes_de)
         and n.etapa_desde < greatest(v_fim, v_antes_fim)
         and (p_tipo is null or n.tipo = p_tipo)
         and (p_origem is null or n.origem = p_origem)
    ), vendas as (
      select * from fechadas f where f.etapa = 'venda'
    ), chegadas as (
      select n.id, n.etapa, n.origem,
             n.criada_em >= v_de and n.criada_em < v_fim as agora,
             n.criada_em >= v_antes_de and n.criada_em < v_antes_fim as antes
        from public.negociacoes n
        join pessoas p on p.id = n.vendedor_id
       where n.criada_em >= least(v_de, v_antes_de)
         and n.criada_em < greatest(v_fim, v_antes_fim)
         and (p_tipo is null or n.tipo = p_tipo)
         and (p_origem is null or n.origem = p_origem)
    ), caminho as (
      select c.origem, c.etapa = 'venda' as fechou,
             exists (
               select 1 from public.cotacoes q where q.negociacao_id = c.id and q.status = 'ok'
             ) as recebeu,
             exists (
               select 1 from public.cotacoes q
                 join public.proposta_visitas v on v.cotacao_id = q.id
                where q.negociacao_id = c.id
             ) as abriu
        from chegadas c where c.agora
    ), abertas as (
      select n.id, n.vendedor_id, n.etapa, n.cliente_nome, n.marca, n.modelo,
             p.nome as vendedor, p.whatsapp,
             greatest(n.atualizada_em, (
               select max(e.criado_em) from public.negociacao_eventos e
                where e.negociacao_id = n.id and e.tipo <> 'criada'
             )) as mexida_em
        from public.negociacoes n
        join pessoas p on p.id = n.vendedor_id
       where n.etapa in ('novo_lead', 'cotacao', 'em_negociacao')
         and (p_tipo is null or n.tipo = p_tipo)
         and (p_origem is null or n.origem = p_origem)
    ), paradas as (
      select * from abertas a where a.mexida_em < v_parada
    )
    select jsonb_build_object(
      'agora', (
        select jsonb_build_object(
          'vendas', count(*) filter (where f.etapa = 'venda'),
          'perdidas', count(*) filter (where f.etapa = 'perdida'),
          'mensalidades', coalesce(sum(f.mensalidade), 0),
          'adesoes', coalesce(sum(f.adesao), 0))
          from fechadas f where f.agora),
      'antes', (
        select jsonb_build_object(
          'vendas', count(*) filter (where f.etapa = 'venda'),
          'perdidas', count(*) filter (where f.etapa = 'perdida'),
          'mensalidades', coalesce(sum(f.mensalidade), 0),
          'adesoes', coalesce(sum(f.adesao), 0))
          from fechadas f where f.antes),
      'dias', (
        select coalesce(jsonb_agg(to_jsonb(d) order by d.dia), '[]'::jsonb) from (
          select v.dia, count(*) as vendas, sum(v.mensalidade) as mensalidades
            from vendas v where v.agora group by v.dia) d),
      'dias_antes', (
        select coalesce(jsonb_agg(to_jsonb(d) order by d.dia), '[]'::jsonb) from (
          select v.dia, count(*) as vendas, sum(v.mensalidade) as mensalidades
            from vendas v where v.antes group by v.dia) d),
      'caminho', (
        select jsonb_build_object(
          'chegaram', count(*),
          'receberam', count(*) filter (where c.recebeu),
          'abriram', count(*) filter (where c.abriu),
          'fecharam', count(*) filter (where c.fechou),
          'chegaram_antes', (select count(*) from chegadas x where x.antes))
          from caminho c),
      'origens', (
        select coalesce(jsonb_agg(to_jsonb(o) order by o.chegaram desc), '[]'::jsonb) from (
          select c.origem, count(*) as chegaram, count(*) filter (where c.fechou) as fecharam
            from caminho c group by c.origem) o),
      'equipe', (
        select coalesce(jsonb_agg(to_jsonb(e) order by e.mensalidades desc, e.abertas desc, e.nome), '[]'::jsonb)
          from (
            select p.id, p.nome,
                   coalesce(f.vendas, 0) as vendas, coalesce(f.mensalidades, 0) as mensalidades,
                   coalesce(f.perdidas, 0) as perdidas, coalesce(a.abertas, 0) as abertas,
                   coalesce(a.paradas, 0) as paradas
              from pessoas p
              left join (
                select x.vendedor_id, count(*) filter (where x.etapa = 'venda') as vendas,
                       count(*) filter (where x.etapa = 'perdida') as perdidas,
                       sum(x.mensalidade) as mensalidades
                  from fechadas x where x.agora group by x.vendedor_id
              ) f on f.vendedor_id = p.id
              left join (
                select x.vendedor_id, count(*) as abertas,
                       count(*) filter (where x.mexida_em < v_parada) as paradas
                  from abertas x group by x.vendedor_id
              ) a on a.vendedor_id = p.id
             where f.vendedor_id is not null or a.vendedor_id is not null
             order by 4 desc, 6 desc
             limit 50
          ) e),
      -- O plano pode ter sido apagado depois da venda: aí fica o identificador.
      'planos', (
        select coalesce(jsonb_agg(to_jsonb(g) order by g.mensalidades desc), '[]'::jsonb) from (
          select coalesce(pl.nome, v.venda_plano_id) as nome, count(*) as vendas,
                 sum(v.mensalidade) as mensalidades
            from vendas v left join public.planos pl on pl.id = v.venda_plano_id
           where v.agora group by 1) g),
      'estados', (
        select coalesce(jsonb_agg(to_jsonb(g) order by g.mensalidades desc), '[]'::jsonb) from (
          select v.uf, count(*) as vendas, sum(v.mensalidade) as mensalidades
            from vendas v where v.agora group by v.uf) g),
      'motivos', (
        select coalesce(jsonb_agg(to_jsonb(g) order by g.total desc, g.motivo), '[]'::jsonb) from (
          select f.motivo_perda as motivo, count(*) as total
            from fechadas f where f.agora and f.etapa = 'perdida'
           group by f.motivo_perda order by 2 desc, 1 limit 8) g),
      'ultimas', (
        select coalesce(jsonb_agg(to_jsonb(g) order by g.etapa_desde desc), '[]'::jsonb) from (
          select v.id, v.cliente_nome, v.marca, v.modelo, v.vendedor, v.etapa_desde,
                 coalesce(pl.nome, v.venda_plano_id) as plano, v.mensalidade
            from vendas v left join public.planos pl on pl.id = v.venda_plano_id
           where v.agora order by v.etapa_desde desc limit 6) g),
      'abertas', (select count(*) from abertas),
      'paradas', (select count(*) from paradas),
      'mais_paradas', (
        select coalesce(jsonb_agg(to_jsonb(g) order by g.mexida_em), '[]'::jsonb) from (
          select x.id, x.cliente_nome, x.marca, x.modelo, x.etapa, x.vendedor, x.whatsapp, x.mexida_em
            from paradas x order by x.mexida_em limit 6) g)
    )
  );
end;
$$;
revoke all on function public.painel_de_vendas(date, date, date, date, uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.painel_de_vendas(date, date, date, date, uuid, text, text, text)
  to authenticated;
