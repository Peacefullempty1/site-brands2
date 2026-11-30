-- =====================================================================
-- BRANDS OUTLET · Migração 007 · Tudo editável no painel
-- Rode DEPOIS da 006. Pode rodar mais de uma vez. Não apaga dados.
--   - textos do site (títulos, frases, rodapé...): o admin troca em Painel > Textos e fotos
--   - fotos fixas do site (início, bastidores, novidades...)
--   - campanha da semana (página Novidades) e a faixa que passa na página inicial
-- Em branco = continua o texto/foto que já estava no site.
-- =====================================================================

alter table public.site_config
  add column if not exists textos jsonb not null default '{}',
  add column if not exists fotos jsonb not null default '{}',
  add column if not exists campanha jsonb,
  add column if not exists faixa_rolante text not null default '';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'site_config_textos_ok') then
    alter table public.site_config add constraint site_config_textos_ok
      check (jsonb_typeof(textos) = 'object' and jsonb_typeof(fotos) = 'object' and (campanha is null or jsonb_typeof(campanha) = 'object'));
  end if;
end $$;

-- o catálogo público passa a mandar também os textos, fotos e a campanha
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
        'special_hours', c.special_hours, 'category_heroes', c.category_heroes,
        'textos', c.textos, 'fotos', c.fotos, 'campanha', c.campanha, 'faixa_rolante', c.faixa_rolante)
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


grant execute on function public.brands_catalogo() to anon, authenticated;

notify pgrst, 'reload schema';
