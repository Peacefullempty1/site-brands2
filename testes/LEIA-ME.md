# Testes automáticos da Brands

Ficam fora do site (a Vercel ignora). Só leem o site publicado: não fazem pedidos nem mudam o banco.

## Primeira vez (precisa do Node.js instalado)
```
npm install
npx playwright install chromium
```

## Rodar
```
npm test                 # computador e celular
npm run test:celular     # só celular
npm run relatorio        # abre o relatório com prints do que falhou
```
Para testar outro endereço (PowerShell): `$env:BRANDS_URL="https://seu-site.vercel.app/"; npm test`

## Banco
Cole `supabase/testes/conferir_banco.sql` no SQL Editor da Brands e clique em Run: tudo deve aparecer como "ok".

## Agente de testes (Claude Code)
O arquivo `.claude/agents/testador-brands.md` cria o agente **testador-brands**. No Claude Code, dentro da pasta
do site, peça: "use o testador-brands para testar o site".
