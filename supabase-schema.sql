-- Execute no SQL Editor do Supabase. Autenticação fica em auth.users; não armazene senhas nesta tabela.
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade, full_name text not null, phone text, created_at timestamptz default now());
create table public.categories (id bigint generated always as identity primary key, name text not null unique);
create table public.brands (id bigint generated always as identity primary key, name text not null unique);
create table public.products (id bigint generated always as identity primary key, name text not null, description text, price numeric(10,2) not null check(price>=0), category_id bigint references public.categories(id), brand_id bigint references public.brands(id), image_url text, active boolean not null default true, created_at timestamptz default now());
create table public.inventory (id bigint generated always as identity primary key, product_id bigint not null references public.products(id) on delete cascade, size text, color text, quantity integer not null default 0 check(quantity>=0), unique(product_id,size,color));
create table public.favorites (user_id uuid references auth.users(id) on delete cascade, product_id bigint references public.products(id) on delete cascade, created_at timestamptz default now(), primary key(user_id,product_id));
create table public.orders (id bigint generated always as identity primary key, user_id uuid references auth.users(id), status text not null default 'pending', total numeric(10,2) not null check(total>=0), created_at timestamptz default now());
create table public.order_items (id bigint generated always as identity primary key, order_id bigint references public.orders(id) on delete cascade, product_id bigint references public.products(id), quantity integer not null check(quantity>0), unit_price numeric(10,2) not null check(unit_price>=0));
create table public.cashback_ledger (id bigint generated always as identity primary key, user_id uuid not null references auth.users(id) on delete cascade, order_id bigint references public.orders(id), amount numeric(10,2) not null, expires_at timestamptz, status text not null default 'pending', created_at timestamptz default now());
alter table public.profiles enable row level security; alter table public.favorites enable row level security; alter table public.orders enable row level security; alter table public.order_items enable row level security; alter table public.cashback_ledger enable row level security;
create policy "profile owner read" on public.profiles for select to authenticated using (auth.uid()=id);
create policy "profile owner update" on public.profiles for update to authenticated using (auth.uid()=id) with check (auth.uid()=id);
create policy "profile owner insert" on public.profiles for insert to authenticated with check (auth.uid()=id);
create policy "favorite owner all" on public.favorites for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "orders owner read" on public.orders for select to authenticated using (auth.uid()=user_id);
create policy "order items owner read" on public.order_items for select to authenticated using (exists(select 1 from public.orders o where o.id=order_id and o.user_id=auth.uid()));
create policy "cashback owner read" on public.cashback_ledger for select to authenticated using (auth.uid()=user_id);
-- Antes de produção: políticas de catálogo público, papéis administrativos, criação segura de pedidos e cashback via função/servidor.
