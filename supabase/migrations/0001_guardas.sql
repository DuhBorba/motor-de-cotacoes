-- 0001: redes de segurança, antes da primeira tabela.
--
-- São redes, não o procedimento: toda tabela nova continua nascendo com RLS, policy
-- e grant na própria migration, e toda função com o seu revoke/grant.

create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated, service_role;
comment on schema privado is
  'Funções de apoio das policies e controles internos. Fora da API do Supabase.';

-- Tabela, sequência e função novas não nascem abertas para a chave pública.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;

-- Tabela criada sem `enable row level security`: o banco liga sozinho.
create or replace function privado.ligar_rls()
returns event_trigger
language plpgsql
security definer
set search_path to 'pg_catalog'
as $$
declare
  obj record;
begin
  for obj in
    select object_identity
    from pg_event_trigger_ddl_commands()
    where command_tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      and object_type in ('table', 'partitioned table')
      and schema_name in ('public', 'privado')
  loop
    execute format('alter table if exists %s enable row level security', obj.object_identity);
  end loop;
end;
$$;

-- O Postgres dá EXECUTE a PUBLIC em toda função nova, e `alter default privileges`
-- não desliga isso. Só um event trigger alcança.
create or replace function privado.trancar_funcao_nova()
returns event_trigger
language plpgsql
security definer
set search_path to 'pg_catalog'
as $$
declare
  obj record;
begin
  for obj in
    select object_identity
    from pg_event_trigger_ddl_commands()
    where object_type = 'function'
      and schema_name in ('public', 'privado')
  loop
    begin
      execute format('revoke execute on function %s from public', obj.object_identity);
    exception when others then
      raise warning 'não consegui revogar PUBLIC de % (%)', obj.object_identity, sqlerrm;
    end;
  end loop;
end;
$$;

revoke all on function privado.ligar_rls() from public, anon, authenticated;
revoke all on function privado.trancar_funcao_nova() from public, anon, authenticated;

drop event trigger if exists ligar_rls_trg;
create event trigger ligar_rls_trg
  on ddl_command_end
  when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  execute function privado.ligar_rls();

drop event trigger if exists trancar_funcao_nova_trg;
create event trigger trancar_funcao_nova_trg
  on ddl_command_end
  when tag in ('CREATE FUNCTION')
  execute function privado.trancar_funcao_nova();
