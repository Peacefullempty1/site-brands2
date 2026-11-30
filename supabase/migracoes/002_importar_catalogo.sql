-- =====================================================================
-- BRANDS OUTLET · Migração 002 · Importa o catálogo do collections.js para o banco
-- Rode DEPOIS da 001. Pode rodar mais de uma vez: o que já existe não é duplicado
-- (produto = mesmo código; coleção = mesmo slug). Os preços e códigos são os que já
-- estavam no collections.js (lidos das fotos): confira no painel depois.
-- =====================================================================
begin;

-- categorias (só cria as que ainda não existem com o mesmo nome)
insert into public.categories (name, slug, active) select 'Bermudas', 'bermudas', true where not exists (select 1 from public.categories where lower(name) = lower('Bermudas'));
insert into public.categories (name, slug, active) select 'Blusas', 'blusas', true where not exists (select 1 from public.categories where lower(name) = lower('Blusas'));
insert into public.categories (name, slug, active) select 'Calças', 'calcas', true where not exists (select 1 from public.categories where lower(name) = lower('Calças'));
insert into public.categories (name, slug, active) select 'Camisas', 'camisas', true where not exists (select 1 from public.categories where lower(name) = lower('Camisas'));
insert into public.categories (name, slug, active) select 'Camisetas', 'camisetas', true where not exists (select 1 from public.categories where lower(name) = lower('Camisetas'));
insert into public.categories (name, slug, active) select 'Jaquetas', 'jaquetas', true where not exists (select 1 from public.categories where lower(name) = lower('Jaquetas'));
insert into public.categories (name, slug, active) select 'Macaquinhos', 'macaquinhos', true where not exists (select 1 from public.categories where lower(name) = lower('Macaquinhos'));
insert into public.categories (name, slug, active) select 'Polos', 'polos', true where not exists (select 1 from public.categories where lower(name) = lower('Polos'));
insert into public.categories (name, slug, active) select 'Shorts', 'shorts', true where not exists (select 1 from public.categories where lower(name) = lower('Shorts'));
insert into public.categories (name, slug, active) select 'Tops', 'tops', true where not exists (select 1 from public.categories where lower(name) = lower('Tops'));
insert into public.categories (name, slug, active) select 'Vestidos', 'vestidos', true where not exists (select 1 from public.categories where lower(name) = lower('Vestidos'));

-- produtos
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('SM201981', 'Camisa', 'Masculino', (select id from public.categories where lower(name) = lower('Camisas') limit 1), 119.99, null, '{}', 'assets/looks/pv-01.jpg', true, 0) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('31040', 'Bermuda', 'Masculino', (select id from public.categories where lower(name) = lower('Bermudas') limit 1), 129.99, null, '{}', 'assets/looks/pv-01.jpg', true, 1) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('31036', 'Camisa', 'Masculino', (select id from public.categories where lower(name) = lower('Camisas') limit 1), 119.99, null, '{}', 'assets/looks/pv-02.jpg', true, 2) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('SH1', 'Shorts', 'Masculino', (select id from public.categories where lower(name) = lower('Shorts') limit 1), 109.99, null, '{}', 'assets/looks/pv-02.jpg', true, 3) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('TRT-HF102529', 'Blusa', 'Feminino', (select id from public.categories where lower(name) = lower('Blusas') limit 1), 79.99, null, '{}', 'assets/looks/pv-03.jpg', true, 4) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('SH-YGZJ1690Y', 'Shorts', 'Feminino', (select id from public.categories where lower(name) = lower('Shorts') limit 1), 129.99, null, '{}', 'assets/looks/pv-03.jpg', true, 5) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('F1248', 'Blusa', 'Feminino', (select id from public.categories where lower(name) = lower('Blusas') limit 1), 109.99, null, '{}', 'assets/looks/pv-04.jpg', true, 6) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('X2603568', 'Calça', 'Feminino', (select id from public.categories where lower(name) = lower('Calças') limit 1), 229.99, null, '{}', 'assets/looks/pv-04.jpg', true, 7) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('VES13089', 'Vestido', 'Feminino', (select id from public.categories where lower(name) = lower('Vestidos') limit 1), 219.99, null, '{}', 'assets/looks/pv-05.jpg', true, 8) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('BA-QX3422A', 'Camisa', 'Masculino', (select id from public.categories where lower(name) = lower('Camisas') limit 1), 179.99, null, '{}', 'assets/looks/pv-06.jpg', true, 9) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('CA-BS1627Y', 'Calça', 'Masculino', (select id from public.categories where lower(name) = lower('Calças') limit 1), 159.99, null, '{}', 'assets/looks/pv-06.jpg', true, 10) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('50696', 'Camiseta', 'Masculino', (select id from public.categories where lower(name) = lower('Camisetas') limit 1), 119.99, null, '{}', 'assets/looks/co-01.jpg', true, 11) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('DTB2526040', 'Camiseta', 'Masculino', (select id from public.categories where lower(name) = lower('Camisetas') limit 1), 79.99, null, '{}', 'assets/looks/co-02.jpg', true, 12) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('MPL-QL3759', 'Polo', 'Masculino', (select id from public.categories where lower(name) = lower('Polos') limit 1), 199.99, null, '{}', 'assets/looks/co-03.jpg', true, 13) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('28M13', 'Jaqueta Old Money', 'Masculino', (select id from public.categories where lower(name) = lower('Jaquetas') limit 1), 244.99, 349.99, '{}', 'assets/looks/co-04.jpg', true, 14) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('1612', 'Polo', 'Masculino', (select id from public.categories where lower(name) = lower('Polos') limit 1), 139.99, null, '{}', 'assets/looks/fi-01.jpg', true, 15) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('TG2034', 'Calça', 'Masculino', (select id from public.categories where lower(name) = lower('Calças') limit 1), 209.99, null, '{}', 'assets/looks/fi-01.jpg', true, 16) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('SC1473', 'Camiseta', 'Masculino', (select id from public.categories where lower(name) = lower('Camisetas') limit 1), 119.99, null, '{}', 'assets/looks/fi-02.jpg', true, 17) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('31009', 'Bermuda', 'Masculino', (select id from public.categories where lower(name) = lower('Bermudas') limit 1), 119.99, null, '{}', 'assets/looks/fi-02.jpg', true, 18) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('12359', 'Polo', 'Masculino', (select id from public.categories where lower(name) = lower('Polos') limit 1), 159.99, null, '{}', 'assets/looks/fi-03.jpg', true, 19) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('YU0005', 'Macaquinho', 'Feminino', (select id from public.categories where lower(name) = lower('Macaquinhos') limit 1), 159.99, null, '{}', 'assets/looks/fi-04.jpg', true, 20) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('YU7005', 'Macaquinho', 'Feminino', (select id from public.categories where lower(name) = lower('Macaquinhos') limit 1), 219.99, null, '{}', 'assets/looks/fi-05.jpg', true, 21) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('SHYU0050', 'Top', 'Feminino', (select id from public.categories where lower(name) = lower('Tops') limit 1), 89.99, null, '{}', 'assets/looks/fi-06.jpg', true, 22) on conflict (ref) where ref is not null do nothing;
insert into public.products (ref, name, gender, category_id, price, compare_price, sizes, photo_url, active, sort) values ('TPYU0050', 'Shorts', 'Feminino', (select id from public.categories where lower(name) = lower('Shorts') limit 1), 109.99, null, '{}', 'assets/looks/fi-06.jpg', true, 23) on conflict (ref) where ref is not null do nothing;

-- coleções, looks e peças de cada look
insert into public.collections (slug, name, description, tagline, cover_url, focus, video_url, video_mobile_url, poster_url, extra_images, sort, published, featured) values ('primavera-verao', 'Coleção Brands Primavera / Verão', '', '', 'assets/colecoes/primavera-verao.jpg', '50% 30%', 'assets/colecoes/primavera-verao.mp4', '', 'assets/colecoes/primavera-verao.jpg', '{"assets/looks/pv-07.jpg"}', 1, true, true) on conflict (slug) do nothing;
do $$ declare v_col uuid; v_look uuid; begin
  select id into v_col from public.collections where slug = 'primavera-verao';
  if exists (select 1 from public.looks where collection_id = v_col) then return; end if;
  insert into public.looks (collection_id, photo_url, gender, sort) values (v_col, 'assets/looks/pv-01.jpg', 'm', 0) returning id into v_look;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 0 from public.products where ref = 'SM201981' on conflict do nothing;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 1 from public.products where ref = '31040' on conflict do nothing;
  insert into public.looks (collection_id, photo_url, gender, sort) values (v_col, 'assets/looks/pv-02.jpg', 'm', 1) returning id into v_look;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 0 from public.products where ref = '31036' on conflict do nothing;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 1 from public.products where ref = 'SH1' on conflict do nothing;
  insert into public.looks (collection_id, photo_url, gender, sort) values (v_col, 'assets/looks/pv-03.jpg', 'f', 2) returning id into v_look;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 0 from public.products where ref = 'TRT-HF102529' on conflict do nothing;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 1 from public.products where ref = 'SH-YGZJ1690Y' on conflict do nothing;
  insert into public.looks (collection_id, photo_url, gender, sort) values (v_col, 'assets/looks/pv-04.jpg', 'f', 3) returning id into v_look;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 0 from public.products where ref = 'F1248' on conflict do nothing;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 1 from public.products where ref = 'X2603568' on conflict do nothing;
  insert into public.looks (collection_id, photo_url, gender, sort) values (v_col, 'assets/looks/pv-05.jpg', 'f', 4) returning id into v_look;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 0 from public.products where ref = 'VES13089' on conflict do nothing;
  insert into public.looks (collection_id, photo_url, gender, sort) values (v_col, 'assets/looks/pv-06.jpg', 'm', 5) returning id into v_look;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 0 from public.products where ref = 'BA-QX3422A' on conflict do nothing;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 1 from public.products where ref = 'CA-BS1627Y' on conflict do nothing;
end $$;
insert into public.collections (slug, name, description, tagline, cover_url, focus, video_url, video_mobile_url, poster_url, extra_images, sort, published, featured) values ('conforto', 'Coleção Conforto', '', '', 'assets/colecoes/conforto.jpg', '50% 30%', 'assets/colecoes/conforto.mp4', '', 'assets/colecoes/conforto.jpg', '{}', 2, true, false) on conflict (slug) do nothing;
do $$ declare v_col uuid; v_look uuid; begin
  select id into v_col from public.collections where slug = 'conforto';
  if exists (select 1 from public.looks where collection_id = v_col) then return; end if;
  insert into public.looks (collection_id, photo_url, gender, sort) values (v_col, 'assets/looks/co-01.jpg', 'm', 0) returning id into v_look;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 0 from public.products where ref = '50696' on conflict do nothing;
  insert into public.looks (collection_id, photo_url, gender, sort) values (v_col, 'assets/looks/co-02.jpg', 'm', 1) returning id into v_look;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 0 from public.products where ref = 'DTB2526040' on conflict do nothing;
  insert into public.looks (collection_id, photo_url, gender, sort) values (v_col, 'assets/looks/co-03.jpg', 'm', 2) returning id into v_look;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 0 from public.products where ref = 'MPL-QL3759' on conflict do nothing;
  insert into public.looks (collection_id, photo_url, gender, sort) values (v_col, 'assets/looks/co-04.jpg', 'm', 3) returning id into v_look;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 0 from public.products where ref = '28M13' on conflict do nothing;
end $$;
insert into public.collections (slug, name, description, tagline, cover_url, focus, video_url, video_mobile_url, poster_url, extra_images, sort, published, featured) values ('fitness', 'Coleção Fitness', '', '', 'assets/colecoes/fitness.jpg', '45% 40%', 'assets/colecoes/fitness.mp4', '', 'assets/colecoes/fitness.jpg', '{}', 3, true, false) on conflict (slug) do nothing;
do $$ declare v_col uuid; v_look uuid; begin
  select id into v_col from public.collections where slug = 'fitness';
  if exists (select 1 from public.looks where collection_id = v_col) then return; end if;
  insert into public.looks (collection_id, photo_url, gender, sort) values (v_col, 'assets/looks/fi-01.jpg', 'm', 0) returning id into v_look;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 0 from public.products where ref = '1612' on conflict do nothing;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 1 from public.products where ref = 'TG2034' on conflict do nothing;
  insert into public.looks (collection_id, photo_url, gender, sort) values (v_col, 'assets/looks/fi-02.jpg', 'm', 1) returning id into v_look;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 0 from public.products where ref = 'SC1473' on conflict do nothing;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 1 from public.products where ref = '31009' on conflict do nothing;
  insert into public.looks (collection_id, photo_url, gender, sort) values (v_col, 'assets/looks/fi-03.jpg', 'm', 2) returning id into v_look;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 0 from public.products where ref = '12359' on conflict do nothing;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 1 from public.products where ref = '31009' on conflict do nothing;
  insert into public.looks (collection_id, photo_url, gender, sort) values (v_col, 'assets/looks/fi-04.jpg', 'f', 3) returning id into v_look;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 0 from public.products where ref = 'YU0005' on conflict do nothing;
  insert into public.looks (collection_id, photo_url, gender, sort) values (v_col, 'assets/looks/fi-05.jpg', 'f', 4) returning id into v_look;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 0 from public.products where ref = 'YU7005' on conflict do nothing;
  insert into public.looks (collection_id, photo_url, gender, sort) values (v_col, 'assets/looks/fi-06.jpg', 'f', 5) returning id into v_look;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 0 from public.products where ref = 'SHYU0050' on conflict do nothing;
  insert into public.look_items (look_id, product_id, sort) select v_look, id, 1 from public.products where ref = 'TPYU0050' on conflict do nothing;
end $$;
insert into public.collections (slug, name, description, tagline, cover_url, focus, video_url, video_mobile_url, poster_url, extra_images, sort, published, featured) values ('acessorios', 'Acessórios', '', '', 'assets/colecoes/acessorios.jpg', '45% 30%', 'assets/colecoes/acessorios.mp4', '', 'assets/colecoes/acessorios.jpg', '{}', 4, true, false) on conflict (slug) do nothing;
do $$ declare v_col uuid; v_look uuid; begin
  select id into v_col from public.collections where slug = 'acessorios';
  if exists (select 1 from public.looks where collection_id = v_col) then return; end if;
end $$;

-- configurações iniciais (as mesmas que estavam escritas no site). Só preenche o que está vazio.
update public.site_config set
  hero_video_url = case when hero_video_url = '' then 'assets/hero.mp4' else hero_video_url end,
  hero_video_mobile_url = case when hero_video_mobile_url = '' then 'assets/hero-mobile.mp4' else hero_video_mobile_url end,
  hero_poster_url = case when hero_poster_url = '' then 'assets/hero-poster.jpg' else hero_poster_url end,
  whatsapp = case when whatsapp = '' then '5547991404861' else whatsapp end,
  top_strip = case when top_strip = '' then 'Novidades toda semana ✦ Cashback de 15% na próxima compra ✦ Seg a Sáb, 9h30 às 18h30' else top_strip end,
  address = case when address = '' then 'R. Mário Lobo, 131, Loja 3, Centro, Joinville, SC, 89201-330' else address end,
  instagram = case when instagram = '' then 'brandsoutletjv' else instagram end,
  tiktok = case when tiktok = '' then 'brandsoutletje' else tiktok end,
  hours = case when hours = '[]'::jsonb then '[{"dia":1,"abre":"09:30","fecha":"18:30"},{"dia":2,"abre":"09:30","fecha":"18:30"},{"dia":3,"abre":"09:30","fecha":"18:30"},{"dia":4,"abre":"09:30","fecha":"18:30"},{"dia":5,"abre":"09:30","fecha":"18:30"},{"dia":6,"abre":"09:30","fecha":"18:30"}]'::jsonb else hours end,
  special_hours = case when special_hours = '[]'::jsonb then '[{"data":"2026-11-27","abre":"09:00","fecha":"19:00"},{"data":"2026-11-28","abre":"09:00","fecha":"19:00"},{"data":"2026-11-29","abre":"12:00","fecha":"18:00"}]'::jsonb else special_hours end,
  category_heroes = case when category_heroes = '{}'::jsonb then '{"todos":{"video":"assets/hero.mp4","videoMobile":"","poster":"assets/hero-poster.jpg","foco":"50% 40%"},"masculino":{"video":"assets/categorias/masculino.mp4","videoMobile":"","poster":"assets/categorias/masculino.jpg","foco":"50% 8%"},"feminino":{"video":"assets/categorias/feminino.mp4","videoMobile":"","poster":"assets/categorias/feminino.jpg","foco":"58% 6%"}}'::jsonb else category_heroes end,
  updated_at = now()
where id = 1;

commit;
