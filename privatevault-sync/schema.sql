-- PassVault dedicated project only. Do not apply to existing business projects.
begin;
create table public.passvault_vaults (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision >= 1 and revision <= 9007199254740991),
  envelope jsonb not null,
  updated_at timestamptz not null default now(),
  constraint passvault_envelope_format check (
    jsonb_typeof(envelope) = 'object'
    and envelope ?& array['format','version','kdf','iterations','salt','iv','ciphertext','updatedAt']
    and (envelope - array['format','version','kdf','iterations','salt','iv','ciphertext','updatedAt']) = '{}'::jsonb
    and envelope->>'format' = 'private-vault'
    and envelope->'version' = '2'::jsonb
    and envelope->>'kdf' = 'PBKDF2-SHA256'
    and envelope->'iterations' = '600000'::jsonb
    and jsonb_typeof(envelope->'salt') = 'string'
    and jsonb_typeof(envelope->'iv') = 'string'
    and jsonb_typeof(envelope->'ciphertext') = 'string'
    and jsonb_typeof(envelope->'updatedAt') = 'string'
    and length(envelope->>'updatedAt') between 20 and 40
    and envelope->>'salt' ~ '^[A-Za-z0-9+/]{22}==$'
    and envelope->>'iv' ~ '^[A-Za-z0-9+/]{16}$'
    and length(envelope->>'ciphertext') between 24 and 2097152
    and length(envelope->>'ciphertext') % 4 = 0
    and envelope->>'ciphertext' ~ '^[A-Za-z0-9+/]+={0,2}$'
  )
);
alter table public.passvault_vaults enable row level security;
revoke all on public.passvault_vaults from public, anon, authenticated;
grant select, insert, update on public.passvault_vaults to authenticated;
create policy passvault_read_own on public.passvault_vaults for select to authenticated
  using ((select auth.uid()) = user_id);
create policy passvault_create_own on public.passvault_vaults for insert to authenticated
  with check ((select auth.uid()) = user_id and revision = 1);
create policy passvault_update_own on public.passvault_vaults for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create function public.passvault_validate_revision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.user_id <> old.user_id or new.revision <> old.revision + 1 then
    raise exception 'invalid vault revision' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.passvault_validate_revision() from public, anon, authenticated;
create trigger passvault_revision_guard before update on public.passvault_vaults
for each row execute function public.passvault_validate_revision();
commit;
