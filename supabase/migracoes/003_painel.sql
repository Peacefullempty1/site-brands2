-- =====================================================================
-- BRANDS OUTLET · Migração 003 · Painel do vendedor e do admin (Etapa 2)
-- Rode DEPOIS da 001 e da 002. Pode rodar mais de uma vez. Não apaga dados.
--
--   brands_salvar_produto(json)  : cria/edita produto + estoque por tamanho (vendedor e admin)
--   brands_salvar_colecao(json)  : cria/edita coleção + looks e peças de cada look (vendedor e admin)
--   brands_painel_equipe()       : lista de contas com papel (só admin)
-- Tudo é conferido no banco: quem não é da equipe recebe erro, e os valores são validados aqui.
-- =====================================================================

create or replace function public.brands_salvar_produto(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid := nullif(p->>'id', '')::uuid;
  v_ref text := upper(trim(coalesce(p->>'ref', '')));
  v_nome text := trim(coalesce(p->>'name', ''));
  v_preco numeric := (p->>'price')::numeric;
  v_de numeric := nullif(p->>'compare_price', '')::numeric;
  v_gen text := coalesce(nullif(trim(p->>'gender'), ''), 'Unissex');
  v_tams text[];
  v_tam text;
  v_qtd int;
begin
  if not public.brands_eh_equipe() then
    raise exception 'Acesso restrito à equipe da loja.';
  end if;
  if length(v_nome) < 2 or length(v_nome) > 120 then
    raise exception 'Informe o nome do produto (2 a 120 letras).';
  end if;
  if v_preco is null or v_preco < 0 or v_preco > 100000 then
    raise exception 'Preço inválido.';
  end if;
  v_preco := round(v_preco, 2);
  if v_de is not null and (v_de < 0 or v_de > 100000) then
    raise exception 'Preço "de" inválido.';
  end if;
  if v_de is not null and v_de <= v_preco then
    v_de := null; -- "de" só faz sentido se for maior que o preço
  end if;
  if v_gen not in ('Masculino', 'Feminino', 'Unissex') then
    raise exception 'Gênero inválido.';
  end if;
  if v_ref = '' then
    v_ref := 'BR' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
  end if;
  if v_ref !~ '^[A-Z0-9][A-Z0-9._/-]{0,29}$' then
    raise exception 'Código inválido: use letras, números, ponto, barra ou traço (até 30).';
  end if;
  if exists (select 1 from public.products where ref = v_ref and id is distinct from v_id) then
    raise exception 'Já existe outro produto com o código %.', v_ref;
  end if;

  -- tamanhos na ordem em que foram digitados, sem repetir
  select coalesce(array_agg(t order by o), '{}') into v_tams
  from (select distinct on (upper(trim(x))) upper(trim(x)) as t, o
        from jsonb_array_elements_text(coalesce(p->'sizes', '[]')) with ordinality a(x, o)
        where trim(x) <> '' order by upper(trim(x)), o) s;
  if array_length(v_tams, 1) > 20 then
    raise exception 'Tamanhos demais.';
  end if;

  if v_id is null then
    insert into public.products (ref, name, description, gender, category_id, origin, price, compare_price,
      sizes, photo_url, video_url, featured, active, sort)
    values (v_ref, v_nome, nullif(trim(p->>'description'), ''), v_gen, nullif(p->>'category_id', '')::uuid,
      nullif(trim(p->>'origin'), ''), v_preco, v_de, v_tams, coalesce(p->>'photo_url', ''), coalesce(p->>'video_url', ''),
      coalesce((p->>'featured')::boolean, false), coalesce((p->>'active')::boolean, true), coalesce((p->>'sort')::int, 0))
    returning id into v_id;
  else
    update public.products set
      ref = v_ref, name = v_nome, description = nullif(trim(p->>'description'), ''), gender = v_gen,
      category_id = nullif(p->>'category_id', '')::uuid, origin = nullif(trim(p->>'origin'), ''),
      price = v_preco, compare_price = v_de, sizes = v_tams,
      photo_url = coalesce(p->>'photo_url', ''), video_url = coalesce(p->>'video_url', ''),
      featured = coalesce((p->>'featured')::boolean, false), active = coalesce((p->>'active')::boolean, true),
      sort = coalesce((p->>'sort')::int, sort), updated_at = now()
    where id = v_id;
    if not found then
      raise exception 'Produto não encontrado.';
    end if;
  end if;

  -- estoque: só os tamanhos informados em "estoque" ficam controlados
  if p ? 'estoque' then
    delete from public.inventory where product_id = v_id;
    for v_tam, v_qtd in
      select upper(trim(key)), (value #>> '{}')::int from jsonb_each(coalesce(p->'estoque', '{}'))
    loop
      continue when v_qtd is null or not (v_tam = any (v_tams));
      if v_qtd < 0 or v_qtd > 100000 then
        raise exception 'Quantidade inválida no tamanho %.', v_tam;
      end if;
      insert into public.inventory (product_id, size, quantity, updated_at) values (v_id, v_tam, v_qtd, now());
    end loop;
  end if;

  return v_id;
end;
$$;

create or replace function public.brands_salvar_colecao(c jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid := nullif(c->>'id', '')::uuid;
  v_slug text := lower(trim(coalesce(c->>'slug', '')));
  v_nome text := trim(coalesce(c->>'name', ''));
  v_look jsonb;
  v_look_id uuid;
  v_i int := 0;
  v_j int;
  v_prod text;
begin
  if not public.brands_eh_equipe() then
    raise exception 'Acesso restrito à equipe da loja.';
  end if;
  if length(v_nome) < 2 or length(v_nome) > 80 then
    raise exception 'Informe o nome da coleção (2 a 80 letras).';
  end if;
  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(v_slug) > 60 then
    raise exception 'Endereço da coleção inválido: use letras minúsculas, números e traço.';
  end if;
  if exists (select 1 from public.collections where slug = v_slug and id is distinct from v_id) then
    raise exception 'Já existe outra coleção com o endereço %.', v_slug;
  end if;

  if v_id is null then
    insert into public.collections (slug, name) values (v_slug, v_nome) returning id into v_id;
  end if;
  update public.collections set
    slug = v_slug, name = v_nome,
    description = coalesce(c->>'description', ''), tagline = coalesce(c->>'tagline', ''),
    cover_url = coalesce(c->>'cover_url', ''), focus = coalesce(nullif(c->>'focus', ''), '50% 50%'),
    video_url = coalesce(c->>'video_url', ''), video_mobile_url = coalesce(c->>'video_mobile_url', ''),
    poster_url = coalesce(c->>'poster_url', ''),
    extra_images = coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(c->'extra_images', '[]')) x), '{}'),
    sort = coalesce((c->>'sort')::int, 0), published = coalesce((c->>'published')::boolean, true),
    featured = coalesce((c->>'featured')::boolean, false), updated_at = now()
  where id = v_id;
  if not found then
    raise exception 'Coleção não encontrada.';
  end if;

  if c ? 'looks' then
    delete from public.looks where collection_id = v_id;
    for v_look in select value from jsonb_array_elements(coalesce(c->'looks', '[]')) loop
      insert into public.looks (collection_id, photo_url, gender, sort)
      values (v_id, coalesce(v_look->>'photo_url', ''),
              case when v_look->>'gender' in ('m', 'f') then v_look->>'gender' end, v_i)
      returning id into v_look_id;
      v_i := v_i + 1;
      v_j := 0;
      for v_prod in select x from jsonb_array_elements_text(coalesce(v_look->'products', '[]')) x loop
        insert into public.look_items (look_id, product_id, sort)
        select v_look_id, id, v_j from public.products where id = v_prod::uuid
        on conflict do nothing;
        v_j := v_j + 1;
      end loop;
    end loop;
  end if;

  return v_id;
end;
$$;

-- lista de contas para o admin dar papéis (e-mail vem do auth.users)
create or replace function public.brands_painel_equipe()
returns table (id uuid, full_name text, email text, phone text, role text, ativo boolean, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.brands_eh_admin() then
    raise exception 'Acesso restrito a administradores.';
  end if;
  return query
    select p.id, p.full_name, u.email::text, p.phone, coalesce(p.role, 'customer'), p.ativo, p.created_at
    from public.profiles p left join auth.users u on u.id = p.id
    order by case coalesce(p.role, 'customer') when 'admin' then 0 when 'vendedor' then 1 when 'entregador' then 2 else 3 end,
             p.created_at desc;
end;
$$;

revoke all on function public.brands_salvar_produto(jsonb) from public, anon;
revoke all on function public.brands_salvar_colecao(jsonb) from public, anon;
revoke all on function public.brands_painel_equipe() from public, anon;
grant execute on function public.brands_salvar_produto(jsonb) to authenticated;
grant execute on function public.brands_salvar_colecao(jsonb) to authenticated;
grant execute on function public.brands_painel_equipe() to authenticated;

notify pgrst, 'reload schema';
