-- Staging only: verify backup/restore and tenant identity before applying.
-- A trusted, server-side writer inserts one validated snapshot per owner/store.
begin;
create table public.restock_lingxing_snapshots (
 owner_id uuid not null references auth.users(id) on delete cascade,
 store_id text not null check (length(store_id) between 1 and 200),
 revision uuid not null default gen_random_uuid(),
 payload jsonb not null check (jsonb_typeof(payload)='object' and payload->>'source'='lingxing' and payload->>'marketplace'='US' and payload->>'unit'='sales_package'),
 updated_at timestamptz not null default now(),
 primary key(owner_id,store_id)
);
alter table public.restock_lingxing_snapshots enable row level security;
revoke all on public.restock_lingxing_snapshots from public, anon, authenticated;
grant select on public.restock_lingxing_snapshots to authenticated;
grant select, insert, update, delete on public.restock_lingxing_snapshots to service_role;
create policy restock_lingxing_owner_read on public.restock_lingxing_snapshots
 for select to authenticated using ((select auth.uid()) = owner_id);
commit;
