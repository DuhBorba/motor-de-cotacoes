-- 0005: números da tela de Início, numa passada só.
--
-- Roda com os direitos de quem chama: o vendedor soma as dele, o administrador soma
-- as de todos. Quem decide é a RLS, não um parâmetro.

create or replace function public.resumo_do_inicio()
returns jsonb
language sql
stable
set search_path to ''
as $$
  with hoje as (
    select (now() at time zone 'America/Sao_Paulo')::date as dia
  ), inicio as (
    select date_trunc('month', dia)::timestamp at time zone 'America/Sao_Paulo' as mes,
           dia::timestamp at time zone 'America/Sao_Paulo' as dia
      from hoje
  ), n as (
    select
      count(*) filter (where etapa in ('novo_lead', 'cotacao', 'em_negociacao')) as abertas,
      count(*) filter (where etapa = 'novo_lead') as sem_cotacao,
      count(*) filter (where etapa = 'venda' and etapa_desde >= inicio.mes) as vendas_mes,
      count(*) filter (where etapa = 'venda' and etapa_desde >= inicio.dia) as vendas_hoje,
      count(*) filter (where etapa = 'perdida' and etapa_desde >= inicio.mes) as perdidas_mes,
      coalesce(sum(venda_mensalidade_centavos)
        filter (where etapa = 'venda' and etapa_desde >= inicio.mes), 0) as mensalidades_mes
    from public.negociacoes, inicio
    group by ()
  ), c as (
    select
      count(*) filter (where criada_em >= inicio.dia) as propostas_hoje,
      count(*) filter (where criada_em >= inicio.mes) as propostas_mes
    from public.cotacoes, inicio
    where status = 'ok'
    group by ()
  )
  select to_jsonb(n) || to_jsonb(c) from n, c;
$$;
revoke all on function public.resumo_do_inicio() from public, anon, authenticated;
grant execute on function public.resumo_do_inicio() to authenticated;
