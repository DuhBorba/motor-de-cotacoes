-- O contador de uso guarda o endereço de rede de quem visita a página pública, e nada o
-- apagava: a tabela só crescia. A maior janela é de um dia, então depois de dois a linha não
-- serve para mais nada. Cada contagem leva junto até cinco vencidas.
create index if not exists limites_de_uso_janela on public.limites_de_uso (janela_inicio);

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

  -- `skip locked`: duas contagens ao mesmo tempo não esperam uma pela outra.
  delete from public.limites_de_uso v where v.chave in (
    select x.chave from public.limites_de_uso x
     where x.janela_inicio < now() - interval '2 days'
     order by x.janela_inicio limit 5
       for update skip locked
  );
  return v_total <= p_maximo;
end;
$$;
revoke all on function public.consumir_limite(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consumir_limite(text, integer, integer) to service_role;
