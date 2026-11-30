-- =====================================================================
-- Brands Outlet · 008 · Vitrine 3D do início
-- Rode no SQL Editor do Supabase (Run). Pode rodar de novo sem problema.
--
-- O admin escolhe no painel (Início do site) se o topo da página inicial
-- mostra o VÍDEO ou a VITRINE 3D (peças em tela cheia com seta e transição).
-- Esta migração:
--  1. limita o tamanho dos endereços de foto da vitrine;
--  2. manda o produto ligado a cada peça da vitrine para o site (botão
--     "Ver a peça" abre a mesma janela de compra das outras peças);
--  3. cadastra as 4 jaquetas do protótipo como ponto de partida
--     (sem preço: o preço vem do produto ligado, ou você escreve no painel).
--     O site continua no VÍDEO até você trocar no painel.
-- =====================================================================

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'hero_slides_urls_curtas') then
    alter table public.hero_slides add constraint hero_slides_urls_curtas
      check (length(media_url) <= 600 and length(thumb_url) <= 600 and length(description) <= 300 and length(name) <= 120);
  end if;
end $$;

-- o catálogo público passa a mandar o produto ligado a cada peça da vitrine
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
        'id', s.id, 'product_id', p.id, 'name', s.name, 'description', s.description,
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

-- peças iniciais (só se a vitrine ainda estiver vazia)
insert into public.hero_slides (name, description, media_url, thumb_url, color_from, color_to, theme, sort, active)
select v.name, '', v.media, v.thumb, v.cf, v.ct, v.tema, v.ord, true
from (values
  ('Jaqueta Pelúcia Bege',   'assets/vitrine/peca-1-pelo-bege.jpg',      'assets/vitrine/thumb-1-pelo-bege.png',      '#ddcbad', '#968060', 'claro',  1),
  ('Jaqueta Couro Preta',    'assets/vitrine/peca-2-couro-preto.jpg',    'assets/vitrine/thumb-2-couro-preto.png',    '#6a6a70', '#232326', 'escuro', 2),
  ('Jaqueta Camurça Marrom', 'assets/vitrine/peca-3-camurca-marrom.jpg', 'assets/vitrine/thumb-3-camurca-marrom.png', '#93664a', '#3b2418', 'escuro', 3),
  ('Jaqueta Pelúcia Branca', 'assets/vitrine/peca-4-pelo-branco.jpg',    'assets/vitrine/thumb-4-pelo-branco.png',    '#eceef2', '#a9b0bb', 'claro',  4)
) as v(name, media, thumb, cf, ct, tema, ord)
where not exists (select 1 from public.hero_slides);
