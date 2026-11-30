// =====================================================================
// BRANDS OUTLET · Testes automáticos do site
// Só LEEM o site: não fazem pedidos, não criam contas e não mudam nada no banco.
// Rodar:  npm test            (computador + celular)
//         npm run relatorio   (abre o relatório com prints dos erros)
// =====================================================================
const { test, expect } = require('@playwright/test');

/* abre uma página e junta os erros de JavaScript que aparecerem */
async function abrir(page, hash) {
  const erros = [];
  page.on('pageerror', e => erros.push(e.message));
  await page.goto('index.html' + (hash || ''));
  await page.waitForFunction(() => window.BrandsPedido && window.BrandsPainel, null, { timeout: 20000 });
  return erros;
}

test.describe('Site público', () => {
  test('página inicial abre sem erros e lê o catálogo do banco', async ({ page }) => {
    const erros = await abrir(page, '#home');
    await expect(page.locator('.pill .logo')).toBeVisible();
    const doBanco = await page.evaluate(() => !!window.BRANDS_DO_BANCO);
    expect(doBanco, 'o site deveria ler o catálogo do Supabase (brands_catalogo)').toBeTruthy();
    expect(erros, 'erros de JavaScript na página').toEqual([]);
  });

  test('topo da página inicial funciona (vídeo ou vitrine 3D) e a vitrine troca de peça', async ({ page }) => {
    const erros = await abrir(page, '#home');
    const modo = await page.evaluate(() => document.querySelector('.vhero').classList.contains('vit') ? 'vitrine' : 'video');
    if (modo === 'video') {
      await expect(page.locator('.vhero .hv')).toBeAttached();
      await expect(page.locator('#vt')).toBeHidden();
    } else {
      const total = await page.locator('.vt-slide').count();
      expect(total, 'vitrine ligada, mas sem nenhuma peça').toBeGreaterThan(0);
      await expect(page.locator('#vtNome')).not.toBeEmpty();
      if (total > 1) {
        const antes = await page.locator('#vtCont').innerText();
        await page.locator('#vtNext').click();
        await expect(page.locator('#vtCont')).not.toHaveText(antes, { timeout: 5000 });
      }
    }
    expect(erros, 'erros de JavaScript na página').toEqual([]);
  });

  test('categorias mostram peças e os filtros Masculino e Feminino funcionam', async ({ page }) => {
    await abrir(page, '#categorias');
    const todas = await page.locator('#cat2grid .pd').count();
    expect(todas).toBeGreaterThan(0);
    await page.goto('index.html#masculino');
    await expect(page.locator('#cat2grid .pd').first()).toBeVisible();
    await page.goto('index.html#feminino');
    await expect(page.locator('#cat2grid .pd').first()).toBeVisible();
  });

  test('janela da peça abre com preço, tamanhos e botões de compra', async ({ page }) => {
    await abrir(page, '#categorias');
    await page.locator('#cat2grid .pd .pd-nome').first().click();
    const janela = page.locator('.pj-caixa');
    await expect(janela).toBeVisible();
    await expect(janela.locator('.pj-preco')).toContainText('R$');
    await expect(janela.locator('[data-pj="add"]')).toBeVisible();
    await expect(janela.locator('[data-pj="comprar"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(janela).toBeHidden();
  });

  test('sem login, comprar pede para entrar (não deixa comprar anônimo)', async ({ page }) => {
    await abrir(page, '#categorias');
    await page.locator('#cat2grid .pd .pd-nome').first().click();
    const tam = page.locator('.pj-tams button').first();
    if (await tam.count()) await tam.click();
    await page.locator('[data-pj="comprar"]').click();
    await expect(page).toHaveURL(/#login/);
  });

  test('coleção abre com looks', async ({ page }) => {
    await abrir(page, '#home');
    const link = page.locator('#expgrid a').first();
    await link.click();
    await expect(page).toHaveURL(/#colecao\//);
    await expect(page.locator('#p-colecao .look').first()).toBeVisible();
  });

  test('áreas privadas pedem login (sacola, conta, painel)', async ({ page }) => {
    for (const h of ['#carrinho', '#conta', '#admin', '#finalizar']) {
      await page.goto('index.html' + h);
      await expect(page, 'abrir ' + h + ' sem login').toHaveURL(/#login/, { timeout: 15000 });
    }
  });

  test('páginas de informação abrem', async ({ page }) => {
    for (const h of ['novidades', 'cashback', 'loja', 'bastidores', 'politicas']) {
      await page.goto('index.html#' + h);
      await expect(page.locator('#p-' + h)).toBeVisible();
    }
  });
});

test.describe('Segurança do banco (com a chave pública, como qualquer visitante)', () => {
  /* pega a URL e a chave pública do próprio site (config.js) */
  async function cfg(page) {
    await page.goto('index.html#home');
    return page.evaluate(() => window.BRANDS_CONFIG);
  }
  const chamar = (page, c, caminho, metodo, corpo) => page.evaluate(async ([c, caminho, metodo, corpo]) => {
    const r = await fetch(c.supabaseUrl + caminho, {
      method: metodo, headers: { apikey: c.supabaseAnonKey, 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: corpo ? JSON.stringify(corpo) : undefined
    });
    let dados = null; try { dados = await r.json(); } catch (e) { }
    return { status: r.status, dados };
  }, [c, caminho, metodo, corpo]);

  test('visitante lê o catálogo', async ({ page }) => {
    const c = await cfg(page);
    const r = await chamar(page, c, '/rest/v1/rpc/brands_catalogo', 'POST', {});
    expect(r.status).toBe(200);
    expect(Array.isArray(r.dados.produtos)).toBeTruthy();
  });

  test('visitante NÃO muda preço, NÃO cria pedido, NÃO vê pedidos nem perfis', async ({ page }) => {
    const c = await cfg(page);
    const preco = await chamar(page, c, '/rest/v1/products?price=gte.0', 'PATCH', { price: 0.01 });
    expect(preco.status === 200 ? preco.dados.length : 0, 'mudou preço sem login!').toBe(0);
    const pedido = await chamar(page, c, '/rest/v1/rpc/brands_criar_pedido', 'POST', { p: {} });
    expect(pedido.status, 'criou pedido sem login!').toBeGreaterThanOrEqual(400);
    const pedidos = await chamar(page, c, '/rest/v1/orders?select=id', 'GET');
    expect(pedidos.status === 200 ? pedidos.dados.length : 0, 'viu pedidos sem login!').toBe(0);
    const perfis = await chamar(page, c, '/rest/v1/profiles?select=id', 'GET');
    expect(perfis.status === 200 ? perfis.dados.length : 0, 'viu perfis sem login!').toBe(0);
    const resumo = await chamar(page, c, '/rest/v1/rpc/brands_painel_resumo', 'POST', {});
    expect(resumo.status, 'viu o faturamento sem login!').toBeGreaterThanOrEqual(400);
    const config = await chamar(page, c, '/rest/v1/site_config?id=eq.1', 'PATCH', { whatsapp: '5500000000000' });
    expect(config.status === 200 ? config.dados.length : 0, 'mudou as configurações sem login!').toBe(0);
    const vit = await chamar(page, c, '/rest/v1/hero_slides?id=not.is.null', 'PATCH', { name: 'x' });
    expect(vit.status === 200 ? vit.dados.length : 0, 'mudou a vitrine sem login!').toBe(0);
    const novaVit = await chamar(page, c, '/rest/v1/hero_slides', 'POST', { name: 'x' });
    expect(novaVit.status, 'criou peça da vitrine sem login!').toBeGreaterThanOrEqual(400);
  });
});
