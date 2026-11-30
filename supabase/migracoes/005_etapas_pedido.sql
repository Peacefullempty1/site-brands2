-- =====================================================================
-- BRANDS OUTLET · Migração 005 · Etapas do pedido com horário
-- Rode DEPOIS da 004. Pode rodar mais de uma vez. Não apaga dados.
-- Guarda quando o pedido passou por cada etapa (recebido, pagamento aprovado, confirmado,
-- pronto/saiu, concluído, cancelado) para o cliente acompanhar com horário, como na Pão na Chapa.
-- =====================================================================

create table if not exists public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  status text not null,
  created_at timestamptz not null default now()
);
create index if not exists order_events_pedido_idx on public.order_events (order_id, created_at);

alter table public.order_events enable row level security;
drop policy if exists "Cliente vê etapas dos próprios pedidos" on public.order_events;
create policy "Cliente vê etapas dos próprios pedidos" on public.order_events for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
drop policy if exists "Equipe vê etapas dos pedidos" on public.order_events;
create policy "Equipe vê etapas dos pedidos" on public.order_events for select to authenticated
  using (public.brands_eh_equipe());
revoke insert, update, delete on public.order_events from anon, authenticated;

-- registra sozinho a cada mudança (só os pedidos feitos pelo site, que têm "tipo")
create or replace function public.brands_registrar_etapa()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.tipo is null then return new; end if;
  if tg_op = 'INSERT' then
    insert into public.order_events (order_id, status) values (new.id, new.status);
    return new;
  end if;
  if new.pago_em is not null and old.pago_em is null and new.pagamento = 'pix' then
    insert into public.order_events (order_id, status) values (new.id, 'pago');
  end if;
  if new.status is distinct from old.status then
    insert into public.order_events (order_id, status) values (new.id, new.status);
  end if;
  return new;
end;
$$;

drop trigger if exists brands_registrar_etapa on public.orders;
create trigger brands_registrar_etapa after insert or update on public.orders
  for each row execute function public.brands_registrar_etapa();

-- pedidos que já existiam: registra o que dá para saber
insert into public.order_events (order_id, status, created_at)
select o.id, 'pendente', o.created_at from public.orders o
where o.tipo is not null and not exists (select 1 from public.order_events e where e.order_id = o.id);
insert into public.order_events (order_id, status, created_at)
select o.id, o.status, o.atualizado_em from public.orders o
where o.tipo is not null and o.status <> 'pendente'
  and not exists (select 1 from public.order_events e where e.order_id = o.id and e.status = o.status);

notify pgrst, 'reload schema';
