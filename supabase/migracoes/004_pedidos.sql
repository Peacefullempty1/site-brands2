-- =====================================================================
-- BRANDS OUTLET · Migração 004 · Sacola e pedidos (Etapa 3)
-- Rode DEPOIS da 001, 002 e 003. Pode rodar mais de uma vez. Não apaga dados.
--
--   - Entrega com taxa por bairro (o admin cadastra os bairros e valores no painel)
--   - Reserva para buscar na loja: o cliente escolhe o dia; o admin define quantos dias no máximo
--   - Pagamento: PIX (comprovante pelo WhatsApp e a equipe aprova), cartão ou dinheiro na loja/entrega
--   - A peça sai do estoque quando o pedido é feito e volta se o pedido for cancelado
--   - Preços, taxa e total são calculados AQUI no banco (o site só envia o que o cliente escolheu)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. CONFIGURAÇÕES DE ENTREGA, RESERVA E PIX (o admin preenche no painel)
-- ---------------------------------------------------------------------
alter table public.site_config
  add column if not exists entrega_ativa boolean not null default false,
  add column if not exists retirada_ativa boolean not null default true,
  add column if not exists reserva_dias int not null default 2,
  add column if not exists pix_chave text not null default '',
  add column if not exists pix_nome text not null default '',
  add column if not exists pedido_minimo numeric(10, 2) not null default 0;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'site_config_reserva_ok') then
    alter table public.site_config add constraint site_config_reserva_ok check (reserva_dias between 0 and 30);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'site_config_minimo_ok') then
    alter table public.site_config add constraint site_config_minimo_ok check (pedido_minimo >= 0);
  end if;
end $$;

create table if not exists public.delivery_areas (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 60),
  fee numeric(10, 2) not null check (fee >= 0 and fee <= 1000),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists delivery_areas_nome on public.delivery_areas (lower(name));
alter table public.delivery_areas enable row level security;
drop policy if exists "Bairros são públicos" on public.delivery_areas;
create policy "Bairros são públicos" on public.delivery_areas for select using (active or public.brands_eh_admin());
drop policy if exists "Admin gerencia bairros" on public.delivery_areas;
create policy "Admin gerencia bairros" on public.delivery_areas for all to authenticated
  using (public.brands_eh_admin()) with check (public.brands_eh_admin());
revoke insert, update, delete on public.delivery_areas from anon;

-- ---------------------------------------------------------------------
-- 2. PEDIDOS: colunas novas (as antigas continuam)
-- ---------------------------------------------------------------------
create sequence if not exists public.orders_numero_seq start 1001;
alter table public.orders
  add column if not exists numero bigint,
  add column if not exists tipo text,
  add column if not exists pagamento text,
  add column if not exists subtotal numeric(10, 2),
  add column if not exists taxa_entrega numeric(10, 2) not null default 0,
  add column if not exists troco_para numeric(10, 2),
  add column if not exists cliente_nome text,
  add column if not exists cliente_telefone text,
  add column if not exists endereco jsonb,
  add column if not exists bairro text,
  add column if not exists retirar_em date,
  add column if not exists reserva_ate timestamptz,
  add column if not exists observacao text,
  add column if not exists pago_em timestamptz,
  add column if not exists pago_por uuid,
  add column if not exists cancelado_motivo text,
  add column if not exists atualizado_em timestamptz not null default now();
alter table public.orders alter column numero set default nextval('public.orders_numero_seq');
update public.orders set numero = nextval('public.orders_numero_seq') where numero is null;
create unique index if not exists orders_numero_unico on public.orders (numero);
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);
create index if not exists orders_status_idx on public.orders (status, created_at desc);

alter table public.order_items add column if not exists ref text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'orders_tipo_ok') then
    alter table public.orders add constraint orders_tipo_ok check (tipo is null or tipo in ('retirada', 'entrega')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_pagamento_ok') then
    alter table public.orders add constraint orders_pagamento_ok check (pagamento is null or pagamento in ('pix', 'cartao', 'dinheiro')) not valid;
  end if;
end $$;

-- a equipe vê os pedidos e os itens (mudanças só pelas funções abaixo)
drop policy if exists "Equipe vê pedidos" on public.orders;
create policy "Equipe vê pedidos" on public.orders for select to authenticated using (public.brands_eh_equipe());
drop policy if exists "Equipe vê itens dos pedidos" on public.order_items;
create policy "Equipe vê itens dos pedidos" on public.order_items for select to authenticated using (public.brands_eh_equipe());
drop policy if exists "Cliente vê os próprios pedidos" on public.orders;
create policy "Cliente vê os próprios pedidos" on public.orders for select to authenticated using (user_id = auth.uid());
drop policy if exists "Cliente vê itens dos próprios pedidos" on public.order_items;
create policy "Cliente vê itens dos próprios pedidos" on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

-- ---------------------------------------------------------------------
-- 3. AUXILIARES
-- ---------------------------------------------------------------------
-- a loja abre neste dia? (horário semanal + datas especiais do painel)
create or replace function public.brands_horario_do_dia(p_dia date)
returns table (abre time, fecha time)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  c public.site_config;
  e jsonb;
  h jsonb;
begin
  select * into c from public.site_config where id = 1;
  select x into e from jsonb_array_elements(coalesce(c.special_hours, '[]')) x where x->>'data' = to_char(p_dia, 'YYYY-MM-DD') limit 1;
  if e is not null then
    if coalesce((e->>'fechado')::boolean, false) then return; end if;
    abre := (e->>'abre')::time; fecha := (e->>'fecha')::time; return next; return;
  end if;
  select x into h from jsonb_array_elements(coalesce(c.hours, '[]')) x
   where (x->>'dia')::int = extract(dow from p_dia)::int and not coalesce((x->>'fechado')::boolean, false) limit 1;
  if h is null then return; end if;
  abre := (h->>'abre')::time; fecha := (h->>'fecha')::time; return next;
end;
$$;

-- devolve ao estoque as peças de um pedido (só tamanhos com estoque controlado)
create or replace function public.brands_devolver_estoque(p_pedido uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.inventory i set quantity = i.quantity + x.q, updated_at = now()
  from (select product_id, size, sum(quantity) q from public.order_items where order_id = p_pedido group by 1, 2) x
  where i.product_id = x.product_id and i.size = x.size;
$$;

-- reservas que passaram do prazo são canceladas e as peças voltam ao estoque
create or replace function public.brands_expirar_reservas()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  n int := 0;
begin
  for r in select id from public.orders
           where tipo = 'retirada' and status in ('pendente', 'confirmado', 'pronto')
             and reserva_ate is not null and reserva_ate < now()
           for update skip locked
  loop
    perform public.brands_devolver_estoque(r.id);
    update public.orders set status = 'cancelado', cancelado_motivo = 'Reserva não retirada no prazo', atualizado_em = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. CLIENTE FAZ O PEDIDO
-- p = {"tipo":"retirada|entrega","pagamento":"pix|cartao|dinheiro","troco_para":100,
--      "retirar_em":"2026-12-02","bairro_id":"...","endereco":{"rua":"","numero":"","complemento":"","referencia":""},
--      "nome":"","telefone":"","observacao":"","itens":[{"produto":"uuid","tamanho":"M","qtd":1}]}
-- ---------------------------------------------------------------------
create or replace function public.brands_criar_pedido(p jsonb)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  c public.site_config;
  v_tipo text := p->>'tipo';
  v_pag text := p->>'pagamento';
  v_nome text := trim(coalesce(p->>'nome', ''));
  v_tel text := regexp_replace(coalesce(p->>'telefone', ''), '\D', '', 'g');
  v_obs text := left(trim(coalesce(p->>'observacao', '')), 300);
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_agora time := (now() at time zone 'America/Sao_Paulo')::time;
  v_dia date;
  v_fecha time;
  v_abre time;
  v_area public.delivery_areas;
  v_end jsonb;
  v_sub numeric := 0;
  v_taxa numeric := 0;
  v_total numeric;
  v_troco numeric;
  v_id uuid;
  v_num bigint;
  it record;
  v_prod public.products;
  v_est public.inventory;
  v_qtd_total int := 0;
begin
  if v_uid is null then raise exception 'Entre na sua conta para fazer o pedido.'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and ativo) then raise exception 'Conta suspensa.'; end if;
  select * into c from public.site_config where id = 1;

  perform public.brands_expirar_reservas();

  if (select count(*) from public.orders where user_id = v_uid and status = 'pendente') >= 3 then
    raise exception 'Você já tem 3 pedidos esperando confirmação. Aguarde a loja ou cancele algum em Minha conta.';
  end if;
  if v_tipo not in ('retirada', 'entrega') then raise exception 'Escolha retirar na loja ou entrega.'; end if;
  if v_tipo = 'retirada' and not c.retirada_ativa then raise exception 'A retirada na loja está desativada no momento.'; end if;
  if v_tipo = 'entrega' and not c.entrega_ativa then raise exception 'A entrega está desativada no momento.'; end if;
  if v_pag not in ('pix', 'cartao', 'dinheiro') then raise exception 'Escolha a forma de pagamento.'; end if;
  if v_pag = 'pix' and c.pix_chave = '' then raise exception 'O PIX ainda não está disponível. Escolha outra forma de pagamento.'; end if;
  if length(v_nome) < 2 or length(v_nome) > 80 then raise exception 'Informe seu nome.'; end if;
  if length(v_tel) < 10 or length(v_tel) > 13 then raise exception 'Informe um WhatsApp válido com DDD.'; end if;

  -- itens: preço e nome vêm do banco, nunca do site
  create temp table if not exists _itens (produto uuid, tamanho text, qtd int) on commit drop;
  truncate _itens;
  insert into _itens
  select (x->>'produto')::uuid, upper(trim(x->>'tamanho')), (x->>'qtd')::int
  from jsonb_array_elements(coalesce(p->'itens', '[]')) x;
  if not exists (select 1 from _itens) then raise exception 'Sua sacola está vazia.'; end if;
  if (select count(*) from _itens) > 30 then raise exception 'Itens demais no pedido.'; end if;

  for it in select produto, tamanho, sum(qtd)::int qtd from _itens group by 1, 2 loop
    if it.qtd is null or it.qtd < 1 or it.qtd > 10 then raise exception 'Quantidade inválida.'; end if;
    select * into v_prod from public.products where id = it.produto and active;
    if v_prod.id is null then raise exception 'Uma das peças não está mais à venda. Atualize a sacola.'; end if;
    if coalesce(array_length(v_prod.sizes, 1), 0) > 0 and not (it.tamanho = any (v_prod.sizes)) then
      raise exception 'Tamanho % indisponível para %.', it.tamanho, v_prod.name;
    end if;
    select * into v_est from public.inventory where product_id = v_prod.id and size = it.tamanho for update;
    if v_est.id is not null and v_est.quantity < it.qtd then
      raise exception 'Só temos % unidade(s) de % no tamanho %.', greatest(v_est.quantity, 0), v_prod.name, it.tamanho;
    end if;
    v_sub := v_sub + v_prod.price * it.qtd;
    v_qtd_total := v_qtd_total + it.qtd;
  end loop;

  if v_sub < c.pedido_minimo then raise exception 'O pedido mínimo é de R$ %.', to_char(c.pedido_minimo, 'FM999G990D00'); end if;

  if v_tipo = 'retirada' then
    v_dia := nullif(p->>'retirar_em', '')::date;
    if v_dia is null or v_dia < v_hoje or v_dia > v_hoje + c.reserva_dias then
      raise exception 'Escolha um dia para buscar entre hoje e daqui a % dia(s).', c.reserva_dias;
    end if;
    select h.abre, h.fecha into v_abre, v_fecha from public.brands_horario_do_dia(v_dia) h;
    if v_fecha is null then raise exception 'A loja está fechada nesse dia. Escolha outro.'; end if;
    if v_dia = v_hoje and v_agora > v_fecha - interval '30 minutes' then raise exception 'Hoje não dá mais tempo de buscar. Escolha outro dia.'; end if;
  else
    select * into v_area from public.delivery_areas where id = nullif(p->>'bairro_id', '')::uuid and active;
    if v_area.id is null then raise exception 'Escolha o bairro da entrega.'; end if;
    v_end := p->'endereco';
    if length(trim(coalesce(v_end->>'rua', ''))) < 3 or length(trim(coalesce(v_end->>'numero', ''))) < 1 then
      raise exception 'Informe a rua e o número para a entrega.';
    end if;
    v_end := jsonb_build_object('rua', left(trim(v_end->>'rua'), 120), 'numero', left(trim(v_end->>'numero'), 20),
      'complemento', left(trim(coalesce(v_end->>'complemento', '')), 80), 'referencia', left(trim(coalesce(v_end->>'referencia', '')), 120));
    v_taxa := v_area.fee;
  end if;

  v_total := v_sub + v_taxa;
  if v_pag = 'dinheiro' and nullif(p->>'troco_para', '') is not null then
    v_troco := (p->>'troco_para')::numeric;
    if v_troco < v_total then raise exception 'O valor para troco precisa ser maior que o total.'; end if;
  end if;

  insert into public.orders (user_id, total, status, tipo, pagamento, subtotal, taxa_entrega, troco_para, cliente_nome, cliente_telefone,
    endereco, bairro, retirar_em, reserva_ate, observacao)
  values (v_uid, v_total, 'pendente', v_tipo, v_pag, v_sub, v_taxa, v_troco, v_nome, v_tel,
    v_end, v_area.name, v_dia,
    case when v_tipo = 'retirada' then ((v_dia + v_fecha) at time zone 'America/Sao_Paulo') end,
    nullif(v_obs, ''))
  returning id, numero into v_id, v_num;

  insert into public.order_items (order_id, product_id, product_name, ref, quantity, size, unit_price)
  select v_id, pr.id, pr.name, pr.ref, x.qtd, x.tamanho, pr.price
  from (select produto, tamanho, sum(qtd)::int qtd from _itens group by 1, 2) x
  join public.products pr on pr.id = x.produto;

  -- baixa no estoque (tamanhos sem controle de estoque ficam como estão)
  update public.inventory i set quantity = i.quantity - x.qtd, updated_at = now()
  from (select produto, tamanho, sum(qtd)::int qtd from _itens group by 1, 2) x
  where i.product_id = x.produto and i.size = x.tamanho;

  -- guarda nome e WhatsApp no perfil se estiverem vazios
  update public.profiles set full_name = coalesce(nullif(full_name, ''), v_nome), phone = coalesce(nullif(phone, ''), v_tel) where id = v_uid;

  return json_build_object('id', v_id, 'numero', v_num, 'total', v_total, 'pagamento', v_pag, 'tipo', v_tipo,
    'pix_chave', case when v_pag = 'pix' then c.pix_chave end, 'pix_nome', case when v_pag = 'pix' then c.pix_nome end,
    'retirar_em', v_dia, 'whatsapp', c.whatsapp);
end;
$$;

-- cliente cancela o próprio pedido enquanto a loja ainda não confirmou
create or replace function public.brands_cancelar_meu_pedido(p_pedido uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.orders;
begin
  select * into o from public.orders where id = p_pedido and user_id = auth.uid() for update;
  if o.id is null then raise exception 'Pedido não encontrado.'; end if;
  if o.status = 'cancelado' then raise exception 'Este pedido já foi cancelado.'; end if;
  if o.status <> 'pendente' then raise exception 'A loja já confirmou este pedido. Para cancelar, fale com a loja pelo WhatsApp.'; end if;
  perform public.brands_devolver_estoque(o.id);
  update public.orders set status = 'cancelado', cancelado_motivo = 'Cancelado pelo cliente', atualizado_em = now() where id = o.id;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. EQUIPE ANDA COM O PEDIDO
--   pendente -> confirmado (PIX: "pagamento aprovado") -> pronto (retirada) / saiu (entrega) -> concluido
--   qualquer etapa antes de concluído -> cancelado (as peças voltam ao estoque)
-- ---------------------------------------------------------------------
create or replace function public.brands_pedido_status(p_pedido uuid, p_status text, p_motivo text default null)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.orders;
  ok boolean;
begin
  if not public.brands_eh_equipe() then raise exception 'Acesso restrito à equipe da loja.'; end if;
  select * into o from public.orders where id = p_pedido for update;
  if o.id is null then raise exception 'Pedido não encontrado.'; end if;

  ok := case
    when p_status = 'confirmado' then o.status = 'pendente'
    when p_status = 'pronto' then o.status = 'confirmado' and o.tipo = 'retirada'
    when p_status = 'saiu' then o.status = 'confirmado' and o.tipo = 'entrega'
    when p_status = 'concluido' then o.status in ('pronto', 'saiu')
    when p_status = 'cancelado' then o.status in ('pendente', 'confirmado', 'pronto', 'saiu')
    else false end;
  if not ok then raise exception 'Esse pedido não pode passar de "%" para "%". Atualize a lista.', o.status, p_status; end if;

  if p_status = 'cancelado' then
    perform public.brands_devolver_estoque(o.id);
    update public.orders set status = 'cancelado', cancelado_motivo = coalesce(nullif(left(trim(p_motivo), 200), ''), 'Cancelado pela loja'), atualizado_em = now() where id = o.id;
  elsif p_status = 'confirmado' and o.pagamento = 'pix' then
    update public.orders set status = 'confirmado', pago_em = now(), pago_por = auth.uid(), atualizado_em = now() where id = o.id;
  elsif p_status = 'concluido' then
    update public.orders set status = 'concluido', pago_em = coalesce(pago_em, now()), pago_por = coalesce(pago_por, auth.uid()), atualizado_em = now() where id = o.id;
  else
    update public.orders set status = p_status, atualizado_em = now() where id = o.id;
  end if;
  return json_build_object('id', o.id, 'status', p_status);
end;
$$;

-- lista de pedidos para o painel (já cancela reservas vencidas antes)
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
-- 6. CATÁLOGO: inclui as opções de entrega/retirada/pagamento
-- ---------------------------------------------------------------------
create or replace function public.brands_checkout_config()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'entrega_ativa', c.entrega_ativa, 'retirada_ativa', c.retirada_ativa, 'reserva_dias', c.reserva_dias,
    'pix', c.pix_chave <> '', 'pix_chave', c.pix_chave, 'pix_nome', c.pix_nome, 'pedido_minimo', c.pedido_minimo, 'whatsapp', c.whatsapp,
    'bairros', coalesce((select json_agg(json_build_object('id', a.id, 'nome', a.name, 'taxa', a.fee) order by a.name) from public.delivery_areas a where a.active), '[]'::json),
    'dias', coalesce((select json_agg(json_build_object('data', d::date, 'abre', h.abre, 'fecha', h.fecha) order by d)
       from generate_series((now() at time zone 'America/Sao_Paulo')::date, (now() at time zone 'America/Sao_Paulo')::date + c.reserva_dias, interval '1 day') d
       cross join lateral public.brands_horario_do_dia(d::date) h
       where not (d::date = (now() at time zone 'America/Sao_Paulo')::date and (now() at time zone 'America/Sao_Paulo')::time > h.fecha - interval '30 minutes')), '[]'::json)
  ) from public.site_config c where c.id = 1;
$$;

-- ---------------------------------------------------------------------
-- 7. PERMISSÕES
-- ---------------------------------------------------------------------
revoke all on function public.brands_horario_do_dia(date) from public, anon, authenticated;
revoke all on function public.brands_devolver_estoque(uuid) from public, anon, authenticated;
revoke all on function public.brands_expirar_reservas() from public, anon, authenticated;
revoke all on function public.brands_criar_pedido(jsonb) from public, anon;
revoke all on function public.brands_cancelar_meu_pedido(uuid) from public, anon;
revoke all on function public.brands_pedido_status(uuid, text, text) from public, anon;
revoke all on function public.brands_painel_pedidos(text) from public, anon;
grant execute on function public.brands_criar_pedido(jsonb) to authenticated;
grant execute on function public.brands_cancelar_meu_pedido(uuid) to authenticated;
grant execute on function public.brands_pedido_status(uuid, text, text) to authenticated;
grant execute on function public.brands_painel_pedidos(text) to authenticated;
grant execute on function public.brands_checkout_config() to anon, authenticated;

notify pgrst, 'reload schema';
