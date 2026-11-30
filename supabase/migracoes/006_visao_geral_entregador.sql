-- =====================================================================
-- BRANDS OUTLET · Migração 006 · Visão geral do painel + Entregador (Etapa 4)
-- Rode DEPOIS da 005. Pode rodar mais de uma vez. Não apaga dados.
--
--   brands_painel_resumo()          : números da Visão geral (o dinheiro só aparece para o admin)
--   Entregador: o admin dá o perfil "Entregador" em Equipe. O entregador vê as entregas
--   confirmadas, pega uma, avisa que saiu e só finaliza com o CÓDIGO DE ENTREGA que o
--   cliente recebe na página do pedido.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. VISÃO GERAL
-- ---------------------------------------------------------------------
create or replace function public.brands_painel_resumo()
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_admin boolean := public.brands_eh_admin();
  r json;
begin
  if not public.brands_eh_equipe() then raise exception 'Acesso restrito à equipe da loja.'; end if;
  with v as (
    select o.*, (o.created_at at time zone 'America/Sao_Paulo')::date as dia
    from public.orders o
    where o.tipo is not null and o.status <> 'cancelado' and o.created_at >= now() - interval '30 days'
  )
  select json_build_object(
    'admin', v_admin,
    'pedidos_hoje', (select count(*) from v where dia = v_hoje),
    'faturamento_hoje', case when v_admin then (select coalesce(sum(total), 0) from v where dia = v_hoje) end,
    'andamento', (select count(*) from public.orders where tipo is not null and status in ('pendente', 'confirmado', 'pronto', 'saiu')),
    'esperando', (select count(*) from public.orders where tipo is not null and status = 'pendente'),
    'faturamento_30', case when v_admin then (select coalesce(sum(total), 0) from v) end,
    'pedidos_30', (select count(*) from v),
    'ticket', case when v_admin then (select coalesce(round(avg(total), 2), 0) from v) end,
    'dias', (select json_agg(json_build_object('dia', d::date, 'valor', case when v_admin then coalesce(x.valor, 0) end, 'pedidos', coalesce(x.n, 0)) order by d)
             from generate_series(v_hoje - 13, v_hoje, interval '1 day') d
             left join (select dia, sum(total) valor, count(*) n from v group by dia) x on x.dia = d::date),
    'top', coalesce((select json_agg(t) from (
              select i.product_name as nome, sum(i.quantity)::int as qtd
              from public.order_items i join v on v.id = i.order_id
              group by i.product_name order by 2 desc, 1 limit 8) t), '[]'::json)
  ) into r;
  return r;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. ENTREGADOR: colunas e regras
-- ---------------------------------------------------------------------
alter table public.orders
  add column if not exists entregador_id uuid references public.profiles (id) on delete set null,
  add column if not exists codigo_entrega text,
  add column if not exists saiu_em timestamptz,
  add column if not exists entregue_em timestamptz;
create index if not exists orders_entregador_idx on public.orders (entregador_id, status);

create or replace function public.brands_eh_entregador()
returns boolean language sql stable security definer set search_path = public
as $$ select public.brands_papel() = 'entregador'; $$;

-- quando o pedido sai para entrega (pela equipe ou pelo entregador), nasce o código de 4 dígitos
create or replace function public.brands_codigo_entrega()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.tipo = 'entrega' and new.status = 'saiu' and old.status is distinct from 'saiu' then
    new.codigo_entrega := coalesce(new.codigo_entrega, lpad((floor(random() * 10000))::int::text, 4, '0'));
    new.saiu_em := now();
  end if;
  if new.status = 'concluido' and old.status is distinct from 'concluido' then
    new.entregue_em := now();
  end if;
  return new;
end;
$$;
drop trigger if exists brands_codigo_entrega on public.orders;
create trigger brands_codigo_entrega before update on public.orders
  for each row execute function public.brands_codigo_entrega();

-- painel do entregador: entregas livres + as dele
create or replace function public.brands_entregador_painel()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not public.brands_eh_entregador() then raise exception 'Acesso restrito a entregadores.'; end if;
  return json_build_object(
    'livres', coalesce((select json_agg(public.brands_json_entrega(o) order by o.created_at)
       from public.orders o where o.tipo = 'entrega' and o.status = 'confirmado' and o.entregador_id is null), '[]'::json),
    'minhas', coalesce((select json_agg(public.brands_json_entrega(o) order by o.created_at)
       from public.orders o where o.entregador_id = v_uid and o.status in ('confirmado', 'saiu')), '[]'::json),
    'feitas_hoje', (select count(*) from public.orders o where o.entregador_id = v_uid and o.status = 'concluido'
       and (o.entregue_em at time zone 'America/Sao_Paulo')::date = v_hoje)
  );
end;
$$;

-- o que o entregador vê de cada pedido (sem o código: quem tem o código é o cliente)
create or replace function public.brands_json_entrega(o public.orders)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'id', o.id, 'numero', o.numero, 'status', o.status, 'cliente_nome', o.cliente_nome, 'cliente_telefone', o.cliente_telefone,
    'bairro', o.bairro, 'endereco', o.endereco, 'observacao', o.observacao, 'total', o.total, 'pagamento', o.pagamento,
    'pago', o.pago_em is not null, 'troco_para', o.troco_para, 'created_at', o.created_at, 'saiu_em', o.saiu_em,
    'pecas', (select coalesce(sum(quantity), 0) from public.order_items where order_id = o.id)
  );
$$;

create or replace function public.brands_entregador_acao(p_pedido uuid, p_acao text, p_codigo text default null)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.orders;
  v_uid uuid := auth.uid();
begin
  if not public.brands_eh_entregador() then raise exception 'Acesso restrito a entregadores.'; end if;
  select * into o from public.orders where id = p_pedido for update;
  if o.id is null or o.tipo <> 'entrega' then raise exception 'Entrega não encontrada.'; end if;

  if p_acao = 'pegar' then
    if o.status <> 'confirmado' then raise exception 'Essa entrega ainda não foi liberada pela loja.'; end if;
    if o.entregador_id is not null then raise exception 'Outra pessoa já pegou essa entrega. Atualize a lista.'; end if;
    if (select count(*) from public.orders where entregador_id = v_uid and status in ('confirmado', 'saiu')) >= 5 then
      raise exception 'Você já está com 5 entregas. Finalize alguma antes de pegar outra.';
    end if;
    update public.orders set entregador_id = v_uid, atualizado_em = now() where id = o.id;
  elsif p_acao = 'soltar' then
    if o.entregador_id is distinct from v_uid or o.status <> 'confirmado' then raise exception 'Só dá para devolver uma entrega que ainda não saiu.'; end if;
    update public.orders set entregador_id = null, atualizado_em = now() where id = o.id;
  elsif p_acao = 'sair' then
    if o.entregador_id is distinct from v_uid or o.status <> 'confirmado' then raise exception 'Essa entrega não está com você.'; end if;
    update public.orders set status = 'saiu', atualizado_em = now() where id = o.id;
  elsif p_acao = 'entregar' then
    if o.entregador_id is distinct from v_uid or o.status <> 'saiu' then raise exception 'Essa entrega não está em rota com você.'; end if;
    if coalesce(regexp_replace(p_codigo, '\D', '', 'g'), '') <> o.codigo_entrega then raise exception 'Código de entrega errado. Peça o código ao cliente (aparece na página do pedido dele).'; end if;
    update public.orders set status = 'concluido', pago_em = coalesce(pago_em, now()), pago_por = coalesce(pago_por, v_uid), atualizado_em = now() where id = o.id;
  else
    raise exception 'Ação inválida.';
  end if;
  return json_build_object('id', o.id, 'acao', p_acao);
end;
$$;

-- equipe escolhe o entregador de um pedido (ou tira)
create or replace function public.brands_pedido_entregador(p_pedido uuid, p_entregador uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.orders;
begin
  if not public.brands_eh_equipe() then raise exception 'Acesso restrito à equipe da loja.'; end if;
  select * into o from public.orders where id = p_pedido for update;
  if o.id is null or o.tipo <> 'entrega' then raise exception 'Pedido de entrega não encontrado.'; end if;
  if o.status not in ('confirmado', 'saiu') then raise exception 'Só dá para escolher o entregador de um pedido confirmado.'; end if;
  if p_entregador is not null and not exists (select 1 from public.profiles where id = p_entregador and role = 'entregador' and ativo) then
    raise exception 'Essa pessoa não é entregadora ativa.';
  end if;
  update public.orders set entregador_id = p_entregador, atualizado_em = now() where id = o.id;
end;
$$;

create or replace function public.brands_lista_entregadores()
returns table (id uuid, nome text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.brands_eh_equipe() then raise exception 'Acesso restrito à equipe da loja.'; end if;
  return query select p.id, coalesce(nullif(p.full_name, ''), 'Entregador') from public.profiles p where p.role = 'entregador' and p.ativo order by 2;
end;
$$;

-- cliente vê quem está levando o pedido dele
create or replace function public.brands_entregador_do_pedido(p_pedido uuid)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object('nome', split_part(coalesce(nullif(p.full_name, ''), 'Entregador'), ' ', 1))
  from public.orders o join public.profiles p on p.id = o.entregador_id
  where o.id = p_pedido and o.user_id = auth.uid();
$$;

-- o painel de pedidos da equipe passa a mostrar o entregador
create or replace function public.brands_painel_pedidos(p_filtro text default 'andamento')
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not public.brands_eh_equipe() then raise exception 'Acesso restrito à equipe da loja.'; end if;
  perform public.brands_expirar_reservas();
  return coalesce((
    select json_agg(json_build_object(
      'id', o.id, 'numero', o.numero, 'status', o.status, 'tipo', o.tipo, 'pagamento', o.pagamento,
      'subtotal', o.subtotal, 'taxa_entrega', o.taxa_entrega, 'total', o.total, 'troco_para', o.troco_para,
      'cliente_nome', o.cliente_nome, 'cliente_telefone', o.cliente_telefone, 'endereco', o.endereco, 'bairro', o.bairro,
      'retirar_em', o.retirar_em, 'reserva_ate', o.reserva_ate, 'observacao', o.observacao, 'pago_em', o.pago_em,
      'cancelado_motivo', o.cancelado_motivo, 'created_at', o.created_at,
      'entregador_id', o.entregador_id, 'entregador', (select full_name from public.profiles where id = o.entregador_id),
      'itens', coalesce((select json_agg(json_build_object('nome', i.product_name, 'ref', i.ref, 'tamanho', i.size, 'qtd', i.quantity, 'preco', i.unit_price)) from public.order_items i where i.order_id = o.id), '[]'::json)
    ) order by o.created_at desc)
    from (select * from public.orders o2
          where o2.tipo is not null and case p_filtro
            when 'andamento' then o2.status in ('pendente', 'confirmado', 'pronto', 'saiu')
            when 'hoje' then (o2.created_at at time zone 'America/Sao_Paulo')::date = v_hoje or o2.retirar_em = v_hoje
            when 'concluidos' then o2.status = 'concluido'
            when 'cancelados' then o2.status = 'cancelado'
            else true end
          order by o2.created_at desc limit 200) o
  ), '[]'::json);
end;
$$;

-- ---------------------------------------------------------------------
-- 3. PERMISSÕES
-- ---------------------------------------------------------------------
revoke all on function public.brands_painel_resumo() from public, anon;
revoke all on function public.brands_entregador_painel() from public, anon;
revoke all on function public.brands_json_entrega(public.orders) from public, anon, authenticated;
revoke all on function public.brands_entregador_acao(uuid, text, text) from public, anon;
revoke all on function public.brands_pedido_entregador(uuid, uuid) from public, anon;
revoke all on function public.brands_lista_entregadores() from public, anon;
revoke all on function public.brands_entregador_do_pedido(uuid) from public, anon;
grant execute on function public.brands_painel_resumo() to authenticated;
grant execute on function public.brands_entregador_painel() to authenticated;
grant execute on function public.brands_entregador_acao(uuid, text, text) to authenticated;
grant execute on function public.brands_pedido_entregador(uuid, uuid) to authenticated;
grant execute on function public.brands_lista_entregadores() to authenticated;
grant execute on function public.brands_entregador_do_pedido(uuid) to authenticated;
grant execute on function public.brands_eh_entregador() to authenticated;

notify pgrst, 'reload schema';
