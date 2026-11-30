-- =====================================================================
-- BRANDS OUTLET · Conferência do banco (só LÊ, não muda nada)
-- Cole no SQL Editor e clique em Run. Tudo deve aparecer como "ok".
-- =====================================================================
with esperado(tipo, nome) as (values
  ('tabela', 'products'), ('tabela', 'categories'), ('tabela', 'inventory'), ('tabela', 'collections'), ('tabela', 'looks'),
  ('tabela', 'look_items'), ('tabela', 'site_config'), ('tabela', 'hero_slides'), ('tabela', 'delivery_areas'),
  ('tabela', 'orders'), ('tabela', 'order_items'), ('tabela', 'order_events'), ('tabela', 'profiles'),
  ('funcao', 'brands_catalogo'), ('funcao', 'brands_papel'), ('funcao', 'brands_eh_equipe'), ('funcao', 'brands_eh_admin'),
  ('funcao', 'brands_admin_definir_papel'), ('funcao', 'brands_admin_ativar_conta'), ('funcao', 'brands_salvar_produto'),
  ('funcao', 'brands_salvar_colecao'), ('funcao', 'brands_painel_equipe'), ('funcao', 'brands_criar_pedido'),
  ('funcao', 'brands_cancelar_meu_pedido'), ('funcao', 'brands_pedido_status'), ('funcao', 'brands_painel_pedidos'),
  ('funcao', 'brands_checkout_config'), ('funcao', 'brands_painel_resumo'), ('funcao', 'brands_entregador_painel'),
  ('funcao', 'brands_entregador_acao'), ('funcao', 'brands_pedido_entregador'), ('funcao', 'brands_lista_entregadores'),
  ('coluna', 'site_config.textos'), ('coluna', 'site_config.pix_chave'), ('coluna', 'orders.codigo_entrega'), ('coluna', 'products.ref'),
  ('coluna', 'hero_slides.theme'), ('coluna', 'site_config.hero_mode')
)
select e.tipo, e.nome,
  case
    when e.tipo = 'tabela' and exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = e.nome)
      then case when (select relrowsecurity from pg_class where oid = ('public.' || e.nome)::regclass) then 'ok' else 'FALTA LIGAR O RLS' end
    when e.tipo = 'funcao' and exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = e.nome) then 'ok'
    when e.tipo = 'coluna' and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = split_part(e.nome, '.', 1) and column_name = split_part(e.nome, '.', 2)) then 'ok'
    else 'FALTA (rode as migrações em ordem)'
  end as situacao
from esperado e
union all
select 'bucket', 'midia', case when exists (select 1 from storage.buckets where id = 'midia' and public) then 'ok' else 'FALTA (rode a 001)' end
union all
select 'vitrine', '008 rodada (limite de tamanho + produto ligado)', case when exists (select 1 from pg_constraint where conname = 'hero_slides_urls_curtas') and pg_get_functiondef('public.brands_catalogo()'::regprocedure) like '%''product_id'', p.id%' then 'ok' else 'FALTA (rode a 008)' end
union all
select 'admin', 'contas de administrador ativas', case when (select count(*) from public.profiles where role = 'admin' and ativo) > 0 then 'ok' else 'NENHUM ADMIN!' end
order by 3 desc, 1, 2;
