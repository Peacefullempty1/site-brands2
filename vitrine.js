/* Brands · Vitrine 3D do início.
   Monta as peças que o admin cadastrou em Início do site (window.BRANDS_VITRINE) dentro do #vt.
   Só roda quando o .vhero tem a classe "vit" (o brands-dados.js liga quando hero_mode = 'vitrine').
   Tudo é montado com textContent (nada de HTML vindo do banco). */
(function () {
  'use strict';
  var hero = document.querySelector('.vhero');
  var box = document.getElementById('vt');
  if (!hero || !box || !hero.classList.contains('vit')) return;

  var lista = (window.BRANDS_VITRINE || []).filter(function (s) { return s && s.media_url && s.name; });
  if (!lista.length) { hero.classList.remove('vit'); return; }

  var $ = function (id) { return document.getElementById(id); };
  var stage = $('vtStage'), ui = $('vtUi');
  var TEMAS = {
    claro: { ink: '#1e1a16', soft: 'rgba(30,26,22,.7)', chip: '#1e1a16', chipInk: '#ffffff' },
    escuro: { ink: '#ffffff', soft: 'rgba(255,255,255,.78)', chip: '#ffffff', chipInk: '#241d19' }
  };
  var COR = /^#[0-9a-fA-F]{6}$/;
  var reais = function (v) { return 'R$ ' + Number(v).toFixed(2).replace('.', ','); };
  /* peça do catálogo ligada a esta tela (só existe se estiver à venda) */
  var peca = function (s) {
    if (!s.product_id || typeof PR === 'undefined') return null;
    return PR.find(function (p) { return p.uuid === s.product_id; }) || null;
  };

  var cena = lista.map(function (s, i) {
    var el = document.createElement('div');
    el.className = 'vt-slide';
    var cf = COR.test(s.color_from) ? s.color_from : '#93664a', ct = COR.test(s.color_to) ? s.color_to : '#3b2418';
    el.style.background = 'linear-gradient(160deg,' + cf + ',' + ct + ')';
    var im = document.createElement('img');
    im.alt = s.name; im.decoding = 'async'; im.draggable = false;
    if (i) im.loading = 'lazy';
    im.src = s.media_url;
    el.appendChild(im);
    stage.appendChild(el);
    return el;
  });

  /* pré-carrega as miniaturas */
  lista.forEach(function (s) { if (s.thumb_url) { var t = new Image(); t.src = s.thumb_url; } });

  var atual = 0, ocupado = false;

  function aplicar(i) {
    var s = lista[i], t = TEMAS[s.theme] || TEMAS.escuro, st = box.style;
    st.setProperty('--vt-ink', t.ink); st.setProperty('--vt-soft', t.soft);
    st.setProperty('--vt-chip', t.chip); st.setProperty('--vt-chip-ink', t.chipInk);
    /* o cabeçalho transparente muda de cor junto: texto escuro sobre fundo claro */
    var cab = document.querySelector('.pill-wrap'); if (cab) cab.classList.toggle('sobre-claro', s.theme === 'claro');
    $('vtNome').textContent = s.name;
    $('vtDesc').textContent = s.description || '';
    $('vtDesc').hidden = !s.description;
    var p = peca(s);
    var preco = s.price != null ? Number(s.price) : null, antigo = s.compare_price != null ? Number(s.compare_price) : null;
    $('vtPreco').textContent = preco != null ? reais(preco) : '';
    $('vtAntigo').textContent = antigo && preco != null && antigo > preco ? reais(antigo) : '';
    var tams = $('vtTams'); tams.textContent = '';
    var lista_t = p ? (p.s || []).filter(function (x) { return x !== SEM_TAM; }) : [];
    lista_t.forEach(function (x) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = x; b.dataset.tam = x;
      b.setAttribute('aria-label', 'Tamanho ' + x + ': abrir a peça');
      tams.appendChild(b);
    });
    $('vtTamRot').hidden = !lista_t.length;
    $('vtBuy').hidden = preco == null && !lista_t.length;
    $('vtCta').hidden = !p;
    $('vtCont').textContent = String(i + 1).padStart(2, '0') + ' / ' + String(lista.length).padStart(2, '0');
    /* miniatura da próxima peça */
    var prox = lista[(i + 1) % lista.length], th = $('vtThumb');
    th.textContent = '';
    var im = document.createElement('img');
    im.alt = ''; im.src = prox.thumb_url || prox.media_url;
    if (!prox.thumb_url) im.className = 'capa';
    th.appendChild(im);
    th.setAttribute('aria-label', 'Ver próxima peça: ' + prox.name);
  }

  function ir(dir) {
    if (ocupado || lista.length < 2) return;
    ocupado = true;
    var de = cena[atual];
    atual = (atual + dir + lista.length) % lista.length;
    var para = cena[atual];
    stage.style.background = lista[atual].color_to && COR.test(lista[atual].color_to) ? lista[atual].color_to : '#241d19';
    /* o círculo nasce da miniatura (avançar) ou da seta (voltar), contado a partir do palco */
    var ref = (dir > 0 ? $('vtThumb') : $('vtPrev')).getBoundingClientRect(), pal = stage.getBoundingClientRect();
    para.style.setProperty('--ox', (ref.left + ref.width / 2 - pal.left) + 'px');
    para.style.setProperty('--oy', (ref.top + ref.height / 2 - pal.top) + 'px');
    para.classList.toggle('from-left', dir < 0);

    ui.classList.add('is-switching');
    setTimeout(function () { aplicar(atual); ui.classList.remove('is-switching'); }, 450);

    de.classList.remove('is-active'); de.classList.add('is-leaving');
    para.classList.add('is-entering');
    var fim = function () {
      de.classList.remove('is-leaving');
      para.classList.remove('is-entering', 'from-left'); para.classList.add('is-active');
      ocupado = false;
    };
    var feito = false, uma = function () { if (feito) return; feito = true; fim(); };
    para.addEventListener('animationend', uma, { once: true });
    setTimeout(uma, 1400); /* garantia: se o navegador não disparar o fim da animação */
  }

  $('vtNext').addEventListener('click', function () { ir(1); });
  $('vtThumb').addEventListener('click', function () { ir(1); });
  $('vtPrev').addEventListener('click', function () { ir(-1); });
  if (lista.length < 2) { ['vtNext', 'vtPrev', 'vtThumb'].forEach(function (id) { $(id).hidden = true; }); }

  /* abrir a janela da peça (a mesma das outras peças do site) */
  function abrir(tam) {
    var p = peca(lista[atual]);
    if (!p || typeof abrirPeca !== 'function') return;
    abrirPeca(p.id);
    if (tam) {
      var b = document.querySelector('.pj [data-pj="tam"][data-v="' + String(tam).replace(/"/g, '') + '"]');
      if (b) b.click();
    }
  }
  $('vtCta').addEventListener('click', function () { abrir(); });
  $('vtTams').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) abrir(b.dataset.tam); });

  /* teclado: só quando a vitrine está na tela e a pessoa não está digitando */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    var a = document.activeElement;
    if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
    var home = document.getElementById('p-home');
    if (!home || home.hidden || document.body.classList.contains('pnl-aberto')) return;
    var pj = document.querySelector('.pj'); if (pj && !pj.hidden) return;
    var r = hero.getBoundingClientRect();
    if (r.bottom < 80 || r.top > innerHeight - 80) return;
    ir(e.key === 'ArrowRight' ? 1 : -1);
  });

  /* arrastar no celular */
  var x0 = null, y0 = null;
  stage.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  ui.addEventListener('touchstart', function (e) { if (!e.target.closest('button,a')) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } }, { passive: true });
  var fimToque = function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) ir(dx < 0 ? 1 : -1);
  };
  stage.addEventListener('touchend', fimToque);
  ui.addEventListener('touchend', fimToque);

  cena[0].classList.add('is-active');
  stage.style.background = COR.test(lista[0].color_to) ? lista[0].color_to : '#241d19';
  aplicar(0);
  window.BrandsVitrine = { ir: ir, total: lista.length };
})();
