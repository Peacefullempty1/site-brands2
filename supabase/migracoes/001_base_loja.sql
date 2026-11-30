-- =====================================================================
-- BRANDS OUTLET · Migração 001 · Base da loja (Etapa 1)
-- Rode no SQL Editor do projeto Supabase da BRANDS. Pode rodar mais de uma vez.
-- NÃO apaga nada do que já existe: só acrescenta colunas, tabelas, regras e funções.
--
--   1. Papéis: cliente (customer), vendedor e admin. Ninguém muda o próprio papel;
--      só o admin muda o dos outros (e não dá para tirar o último admin).
--   2. Produtos: código (ref), preço "de", foto, vídeo, destaque e ordem.
--      O vendedor passa a cuidar de produtos, preços, estoque, categorias e coleções.
--   3. Coleções e looks (o que hoje está no collections.js).
--   4. Configurações do site e topo do início (vídeo MP4 ou vitrine): só o admin.
--   5. Bucket "midia" para fotos e vídeos enviados pelo painel.
--   6. brands_catalogo(): tudo o que o site precisa numa chamada só (pública).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. PAPÉIS
-- ---------------------------------------------------------------------
-- quem não tem papel vira cliente
update public.profiles set role = 'customer' where role is null;
alter table public.profiles alter column role set default 'customer';
alter table public.profiles add column if not exists ativo boolean not null default true;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_role_brands') then
    -- NOT VALID: não quebra se houver algum valor antigo diferente (só vale para mudanças novas)
    alter table public.profiles add constraint profiles_role_brands
      check (role in ('customer', 'vendedor', 'entregador', 'admin')) not valid;
  end if;
end $$;

-- papel de quem está logado ('' se não tiver conta ou estiver suspenso)
create or replace function public.brands_papel()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select case when ativo then role else '' end from public.profiles where id = auth.uid()), '');
$$;

create or replace function public.brands_eh_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select public.brands_papel() = 'admin'; $$;

-- a função antiga is_admin() (usada pelas regras que já existiam) passa a seguir a mesma regra:
-- admin ATIVO. Assim uma conta de admin suspensa perde o acesso também nas regras antigas.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select public.brands_papel() = 'admin'; $$;

-- vendedor ou admin
create or replace function public.brands_eh_equipe()
returns boolean language sql stable security definer set search_path = public
as $$ select public.brands_papel() in ('vendedor', 'admin'); $$;

-- proteção do papel: pelo site ninguém muda papel direto na tabela.
-- (Pelo SQL Editor do Supabase continua dando, para emergências.)
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null and coalesce(current_setting('brands.papel_ok', true), '') <> '1' then
      new.role := 'customer';
      new.ativo := true;
    end if;
    return new;
  end if;
  if (new.role is distinct from old.role or new.ativo is distinct from old.ativo)
     and auth.uid() is not null
     and coalesce(current_setting('brands.papel_ok', true), '') <> '1' then
    raise exception 'Não é permitido alterar o perfil de acesso por aqui.';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
  before insert or update on public.profiles
  for each row execute function public.protect_profile_role();

-- admin muda o papel de outra pessoa
create or replace function public.brands_admin_definir_papel(p_usuario uuid, p_papel text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_alvo public.profiles;
begin
  if not public.brands_eh_admin() then
    raise exception 'Acesso restrito a administradores.';
  end if;
  if p_papel not in ('customer', 'vendedor', 'entregador', 'admin') then
    raise exception 'Perfil inválido.';
  end if;
  if p_usuario = auth.uid() then
    raise exception 'Você não pode mudar o seu próprio perfil.';
  end if;
  select * into v_alvo from public.profiles where id = p_usuario for update;
  if v_alvo.id is null then
    raise exception 'Usuário não encontrado.';
  end if;
  if v_alvo.role = 'admin' and p_papel <> 'admin'
     and (select count(*) from public.profiles where role = 'admin' and ativo) <= 1 then
    raise exception 'A loja precisa de pelo menos um administrador.';
  end if;
  perform set_config('brands.papel_ok', '1', true);
  update public.profiles set role = p_papel where id = p_usuario;
  perform set_config('brands.papel_ok', '', true);
  return json_build_object('id', p_usuario, 'role', p_papel);
end;
$$;

-- admin suspende ou reativa uma conta
create or replace function public.brands_admin_ativar_conta(p_usuario uuid, p_ativo boolean)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_alvo public.profiles;
begin
  if not public.brands_eh_admin() then
    raise exception 'Acesso restrito a administradores.';
  end if;
  if p_usuario = auth.uid() then
    raise exception 'Você não pode suspender a sua própria conta.';
  end if;
  select * into v_alvo from public.profiles where id = p_usuario for update;
  if v_alvo.id is null then
    raise exception 'Usuário não encontrado.';
  end if;
  if v_alvo.role = 'admin' and not coalesce(p_ativo, false)
     and (select count(*) from public.profiles where role = 'admin' and ativo) <= 1 then
    raise exception 'A loja precisa de pelo menos um administrador ativo.';
  end if;
  perform set_config('brands.papel_ok', '1', true);
  update public.profiles set ativo = coalesce(p_ativo, false) where id = p_usuario;
  perform set_config('brands.papel_ok', '', true);
  return json_build_object('id', p_usuario, 'ativo', coalesce(p_ativo, false));
end;
$$;

-- vendedor também vê os perfis (para atender pedidos)
drop policy if exists "Equipe visualiza perfis" on public.profiles;
create policy "Equipe visualiza perfis" on public.profiles for select to authenticated
  using (public.brands_eh_equipe());

-- ---------------------------------------------------------------------
-- 2. PRODUTOS, CATEGORIAS E ESTOQUE: vendedor e admin
-- ---------------------------------------------------------------------
alter table public.products
  add column if not exists ref text,
  add column if not exists compare_price numeric(10, 2),
  add column if not exists photo_url text,
  add column if not exists video_url text,
  add column if not exists featured boolean not null default false,
  add column if not exists sort int not null default 0;

create unique index if not exists products_ref_unico on public.products (ref) where ref is not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_precos_ok') then
    alter table public.products add constraint products_precos_ok
      check (price >= 0 and (compare_price is null or compare_price >= 0)) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'inventory_qtd_ok') then
    alter table public.inventory add constraint inventory_qtd_ok check (quantity >= 0) not valid;
  end if;
end $$;

drop policy if exists "Equipe gerencia produtos" on public.products;
create policy "Equipe gerencia produtos" on public.products for all to authenticated
  using (public.brands_eh_equipe()) with check (public.brands_eh_equipe());
drop policy if exists "Equipe gerencia categorias" on public.categories;
create policy "Equipe gerencia categorias" on public.categories for all to authenticated
  using (public.brands_eh_equipe()) with check (public.brands_eh_equipe());
drop policy if exists "Equipe gerencia estoque" on public.inventory;
create policy "Equipe gerencia estoque" on public.inventory for all to authenticated
  using (public.brands_eh_equipe()) with check (public.brands_eh_equipe());

-- ---------------------------------------------------------------------
-- 3. COLEÇÕES E LOOKS
-- ---------------------------------------------------------------------
create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  tagline text not null default '',          -- "chamada" (linha pequena no Explorar)
  cover_url text not null default '',
  focus text not null default '50% 50%',
  video_url text not null default '',
  video_mobile_url text not null default '',
  poster_url text not null default '',
  extra_images text[] not null default '{}',
  sort int not null default 0,
  published boolean not null default true,
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.looks (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections (id) on delete cascade,
  photo_url text not null default '',
  gender text check (gender in ('m', 'f')),
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists looks_colecao_idx on public.looks (collection_id, sort);

create table if not exists public.look_items (
  look_id uuid not null references public.looks (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  sort int not null default 0,
  primary key (look_id, product_id)
);

alter table public.collections enable row level security;
alter table public.looks enable row level security;
alter table public.look_items enable row level security;

drop policy if exists "Coleções publicadas são públicas" on public.collections;
create policy "Coleções publicadas são públicas" on public.collections for select using (published or public.brands_eh_equipe());
drop policy if exists "Equipe gerencia coleções" on public.collections;
create policy "Equipe gerencia coleções" on public.collections for all to authenticated
  using (public.brands_eh_equipe()) with check (public.brands_eh_equipe());

drop policy if exists "Looks são públicos" on public.looks;
create policy "Looks são públicos" on public.looks for select using (true);
drop policy if exists "Equipe gerencia looks" on public.looks;
create policy "Equipe gerencia looks" on public.looks for all to authenticated
  using (public.brands_eh_equipe()) with check (public.brands_eh_equipe());

drop policy if exists "Peças dos looks são públicas" on public.look_items;
create policy "Peças dos looks são públicas" on public.look_items for select using (true);
drop policy if exists "Equipe gerencia peças dos looks" on public.look_items;
create policy "Equipe gerencia peças dos looks" on public.look_items for all to authenticated
  using (public.brands_eh_equipe()) with check (public.brands_eh_equipe());

-- ---------------------------------------------------------------------
-- 4. CONFIGURAÇÕES E TOPO DO INÍCIO: só o admin
-- ---------------------------------------------------------------------
create table if not exists public.site_config (
  id int primary key default 1 check (id = 1),
  hero_mode text not null default 'video' check (hero_mode in ('video', 'vitrine')),
  hero_video_url text not null default '',
  hero_video_mobile_url text not null default '',
  hero_poster_url text not null default '',
  whatsapp text not null default '' check (whatsapp = '' or whatsapp ~ '^[0-9]{12,13}$'),
  top_strip text not null default '',
  address text not null default '',
  instagram text not null default '',
  tiktok text not null default '',
  -- [{"dia":1,"abre":"09:30","fecha":"18:30"}, ...] (0 = domingo)
  hours jsonb not null default '[]' check (jsonb_typeof(hours) = 'array'),
  -- [{"data":"2026-11-27","abre":"09:00","fecha":"19:00"} ou {"data":"...","fechado":true}]
  special_hours jsonb not null default '[]' check (jsonb_typeof(special_hours) = 'array'),
  -- vídeos do topo de Categorias: {"todos":{...},"masculino":{...},"feminino":{...}}
  category_heroes jsonb not null default '{}' check (jsonb_typeof(category_heroes) = 'object'),
  updated_at timestamptz not null default now()
);
insert into public.site_config (id) values (1) on conflict do nothing;

-- vitrine do início (peças em tela cheia com a transição 3D)
create table if not exists public.hero_slides (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products (id) on delete set null,
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  price numeric(10, 2) check (price is null or price >= 0),
  compare_price numeric(10, 2) check (compare_price is null or compare_price >= 0),
  media_url text not null default '',
  media_type text not null default 'foto' check (media_type in ('foto', 'video')),
  thumb_url text not null default '',
  color_from text not null default '#93664a' check (color_from ~ '^#[0-9a-fA-F]{6}$'),
  color_to text not null default '#3b2418' check (color_to ~ '^#[0-9a-fA-F]{6}$'),
  theme text not null default 'escuro' check (theme in ('claro', 'escuro')),
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.site_config enable row level security;
alter table public.hero_slides enable row level security;

drop policy if exists "Configurações são públicas" on public.site_config;
create policy "Configurações são públicas" on public.site_config for select using (true);
drop policy if exists "Admin altera configurações" on public.site_config;
create policy "Admin altera configurações" on public.site_config for update to authenticated
  using (public.brands_eh_admin()) with check (public.brands_eh_admin());

drop policy if exists "Vitrine é pública" on public.hero_slides;
create policy "Vitrine é pública" on public.hero_slides for select using (active or public.brands_eh_admin());
drop policy if exists "Admin gerencia vitrine" on public.hero_slides;
create policy "Admin gerencia vitrine" on public.hero_slides for all to authenticated
  using (public.brands_eh_admin()) with check (public.brands_eh_admin());

-- só o admin cria ou apaga a linha de configurações (é uma linha só)
revoke insert, delete on public.site_config from anon, authenticated;
revoke insert, update, delete on public.collections, public.looks, public.look_items, public.hero_slides from anon;

-- ---------------------------------------------------------------------
-- 5. FOTOS E VÍDEOS (Storage)
--    midia/produtos/... e midia/colecoes/... : vendedor e admin
--    midia/site/...                           : só admin (vídeo do início, vitrine)
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('midia', 'midia', true, 52428800,
            array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'])
    on conflict (id) do update set public = true, file_size_limit = 52428800,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'];

    drop policy if exists "midia: leitura pública" on storage.objects;
    create policy "midia: leitura pública" on storage.objects for select
      using (bucket_id = 'midia');

    drop policy if exists "midia: equipe envia" on storage.objects;
    create policy "midia: equipe envia" on storage.objects for insert to authenticated
      with check (bucket_id = 'midia' and (
        ((storage.foldername(name))[1] in ('produtos', 'colecoes') and public.brands_eh_equipe())
        or ((storage.foldername(name))[1] = 'site' and public.brands_eh_admin())
      ));

    drop policy if exists "midia: equipe atualiza" on storage.objects;
    create policy "midia: equipe atualiza" on storage.objects for update to authenticated
      using (bucket_id = 'midia' and (
        ((storage.foldername(name))[1] in ('produtos', 'colecoes') and public.brands_eh_equipe())
        or ((storage.foldername(name))[1] = 'site' and public.brands_eh_admin())
      ));

    drop policy if exists "midia: equipe apaga" on storage.objects;
    create policy "midia: equipe apaga" on storage.objects for delete to authenticated
      using (bucket_id = 'midia' and (
        ((storage.foldername(name))[1] in ('produtos', 'colecoes') and public.brands_eh_equipe())
        or ((storage.foldername(name))[1] = 'site' and public.brands_eh_admin())
      ));
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 6. CATÁLOGO PÚBLICO (uma chamada só para o site montar tudo)
-- ---------------------------------------------------------------------
create or replace function public.brands_catalogo()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'config', (select json_build_object(
        'hero_mode', c.hero_mode, 'hero_video_url', c.hero_video_url,
        'hero_video_mobile_url', c.hero_video_mobile_url, 'hero_poster_url', c.hero_poster_url,
        'whatsapp', c.whatsapp, 'top_strip', c.top_strip, 'address', c.address,
        'instagram', c.instagram, 'tiktok', c.tiktok, 'hours', c.hours,
        'special_hours', c.special_hours, 'category_heroes', c.category_heroes)
      from public.site_config c where c.id = 1),
    'vitrine', coalesce((select json_agg(json_build_object(
        'id', s.id, 'name', s.name, 'description', s.description,
        'price', coalesce(s.price, p.price), 'compare_price', coalesce(s.compare_price, p.compare_price),
        'media_url', s.media_url, 'media_type', s.media_type, 'thumb_url', s.thumb_url,
        'color_from', s.color_from, 'color_to', s.color_to, 'theme', s.theme,
        'product_ref', p.ref, 'sizes', p.sizes) order by s.sort, s.created_at)
      from public.hero_slides s left join public.products p on p.id = s.product_id and p.active
      where s.active), '[]'::json),
    'categorias', coalesce((select json_agg(json_build_object('id', k.id, 'name', k.name, 'slug', k.slug) order by k.name)
      from public.categories k where k.active), '[]'::json),
    'produtos', coalesce((select json_agg(json_build_object(
        'id', p.id, 'ref', p.ref, 'name', p.name, 'description', p.description, 'gender', p.gender,
        'category', (select k.name from public.categories k where k.id = p.category_id and k.active),
        'price', p.price, 'compare_price', p.compare_price, 'sizes', p.sizes,
        'photo_url', coalesce(nullif(p.photo_url, ''), p.image_key), 'video_url', p.video_url,
        'featured', p.featured,
        -- estoque por tamanho (sem linha de estoque = não controlado)
        'stock', (select json_object_agg(i.size, i.quantity) from public.inventory i where i.product_id = p.id))
        order by p.sort, p.created_at desc)
      from public.products p where p.active), '[]'::json),
    'colecoes', coalesce((select json_agg(json_build_object(
        'slug', c.slug, 'nome', c.name, 'descricao', c.description, 'chamada', c.tagline,
        'capa', c.cover_url, 'foco', c.focus, 'video', c.video_url, 'videoMobile', c.video_mobile_url,
        'poster', c.poster_url, 'imagens', c.extra_images, 'ordem', c.sort, 'destaque', c.featured,
        'looks', coalesce((select json_agg(json_build_object(
            'foto', l.photo_url, 'genero', l.gender,
            'pecas', coalesce((select json_agg(p.id order by li.sort)
              from public.look_items li join public.products p on p.id = li.product_id and p.active
              where li.look_id = l.id), '[]'::json)) order by l.sort)
          from public.looks l where l.collection_id = c.id), '[]'::json)) order by c.sort, c.name)
      from public.collections c where c.published), '[]'::json)
  );
$$;

-- ---------------------------------------------------------------------
-- 7. PERMISSÕES DAS FUNÇÕES
-- ---------------------------------------------------------------------
revoke all on function public.brands_admin_definir_papel(uuid, text) from public, anon;
revoke all on function public.brands_admin_ativar_conta(uuid, boolean) from public, anon;
grant execute on function public.brands_admin_definir_papel(uuid, text) to authenticated;
grant execute on function public.brands_admin_ativar_conta(uuid, boolean) to authenticated;
grant execute on function public.brands_catalogo() to anon, authenticated;
grant execute on function public.brands_papel() to anon, authenticated;
grant execute on function public.brands_eh_admin() to anon, authenticated;
grant execute on function public.brands_eh_equipe() to anon, authenticated;

notify pgrst, 'reload schema';
