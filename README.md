# Brands Outlet Joinville - site

## Como abrir
1. Extraia a pasta. 2. Abra `index.html` no navegador (ou use Live Server no VS Code). Não precisa instalar nada.

## Estrutura
- `index.html`: estrutura, menu, barra inferior do celular, carrinho lateral.
- `style.css`: identidade visual (jeans marrom, serifa Bodoni, estrela amarela, vermelho queimado) e responsividade.
- `app.js`: páginas, produtos, filtros, carrinho, favoritos, conta, login demonstrativo e painel (prévia).
- `config.js`: ponto de ligação opcional com o Supabase.
- `supabase-schema.sql`: estrutura inicial do banco (do seu projeto).
- `manifest.webmanifest` + `assets/icon-*.png`: permitem "Adicionar à tela inicial" no celular.
- `assets/`: fotos e logo.

## Celular
- Barra inferior fixa (Início, Categorias, Novidades, Sacola, Perfil) com os ícones no estilo de aplicativo, visível até 860 px de largura.
- Respeita as áreas seguras do iPhone e funciona com o dedo (carrossel, filtros, sacola lateral).
- Para instalar: abra no celular, menu do navegador, "Adicionar à tela inicial".

## Onde editar
- Produtos, preços, tamanhos e fotos: lista `PR` no começo da parte "loja" do `app.js` (hoje são exemplos).
- Campanha da semana e preços: objeto `CAMP`. Horários especiais: função `hrs`.
- WhatsApp: constante `WA`.

## Importante: modo demonstração
Cadastro, login, favoritos, sacola, endereços e pedidos usam o `localStorage` do navegador: ficam só no aparelho de cada pessoa e não sincronizam. As senhas não são guardadas em texto, mas esta versão não substitui um login real: não use senhas reais. Não há pagamento online; a compra fecha pelo WhatsApp.
Para produção: crie um projeto Supabase, rode `supabase-schema.sql`, configure Auth, Storage e as políticas RLS, preencha `config.js` com a URL e a chave anon/public (nunca a `service_role`) e troque as funções de demonstração do `app.js` pelas chamadas do Supabase.

## A confirmar com a loja
Catálogo real e estoque, regras do cashback de 15%, políticas de troca/pagamento/retirada, @ do Instagram e marcas que podem ser citadas.
