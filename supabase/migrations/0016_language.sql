-- 0016 — Spanish and English.
-- Safe to run more than once (./taximeter update re-applies 0012+).

-- The office's language. Empty: the browser's, until someone chooses in Ajustes.
-- Companies that were already working keep reading Spanish after the update.
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'company' and column_name = 'language') then
    alter table public.company add column language text check (language in ('es', 'en'));
    update public.company set language = 'es';
  end if;
end $$;

notify pgrst, 'reload schema';
