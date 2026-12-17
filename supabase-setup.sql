-- OUALID PARA : table des commandes + sécurité (à coller dans Supabase > SQL Editor > Run)

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_name text not null,
  phone text not null,
  address text not null default '',
  notes text not null default '',
  items jsonb not null,
  total numeric(10,2) not null,
  currency text not null default 'EUR',
  lang text not null default 'fr',
  status text not null default 'new',
  constraint orders_status_chk check (status in ('new','confirmed','delivered','cancelled')),
  constraint orders_len_chk check (
    char_length(customer_name) between 1 and 100
    and char_length(phone) between 1 and 30
    and char_length(address) <= 300
    and char_length(notes) <= 500),
  constraint orders_items_chk check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 50),
  constraint orders_total_chk check (total >= 0 and total < 100000)
);

alter table public.orders enable row level security;

-- Les visiteurs du site peuvent SEULEMENT créer une commande (jamais la lire).
create policy "visitors can place orders" on public.orders
  for insert to anon with check (status = 'new');

-- Seul le propriétaire connecté peut lire, modifier, supprimer.
create policy "owner reads orders" on public.orders
  for select to authenticated using (true);
create policy "owner updates orders" on public.orders
  for update to authenticated using (true) with check (true);
create policy "owner deletes orders" on public.orders
  for delete to authenticated using (true);

grant insert on public.orders to anon;
grant select, update, delete on public.orders to authenticated;
