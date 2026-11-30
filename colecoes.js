/* Explorar (home) e página de cada coleção. Lê tudo de collections.js; não mexe em login, carrinho nem Supabase. */
(function () {
  var WA = (window.BRANDS_SITE && window.BRANDS_SITE.whatsapp) || '5547991404861';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var brl = function (n) { return Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
  var lista = function () {
    return (window.BRANDS_COLECOES || []).filter(function (c) { return c.publicado !== false; })
      .sort(function (a, b) { return (a.ordem || 0) - (b.ordem || 0); });
  };

  /* Explorar: carrossel de cartões verticais (linha pequena, título em serifa e "Ver coleção").
     "chamada" é opcional em collections.js; sem ela aparece "Brands Outlet Joinville". */
  function renderExplorar() {
    var box = document.getElementById('expgrid'); if (!box) return;
    box.innerHTML = lista().map(function (c, i) {
      return '<a class="ex-card" href="#colecao/' + esc(c.slug) + '">' +
        '<img src="' + esc(c.capa) + '" alt="" style="object-position:' + esc(c.foco || '50% 50%') + '" ' + (i < 2 ? '' : 'loading="lazy" ') + 'decoding="async">' +
        '<span class="ex-txt"><small>' + esc(c.chamada || 'Brands Outlet Joinville') + '</small><strong>' + esc(c.nome) + '</strong><em>Ver coleção</em></span></a>';
    }).join('');
    ligaExplorar(box);
  }

  function ligaExplorar(tr) {
    var pv = document.getElementById('exprev'), nx = document.getElementById('exnext');
    var passo = function () {
      var c = tr.querySelector('.ex-card');
      return c ? c.getBoundingClientRect().width + (parseFloat(getComputedStyle(tr).columnGap) || 0) : tr.clientWidth;
    };
    var estado = function () {
      if (pv) pv.disabled = tr.scrollLeft <= 2;
      if (nx) nx.disabled = tr.scrollLeft + tr.clientWidth >= tr.scrollWidth - 2;
    };
    if (pv) pv.onclick = function () { tr.scrollBy({ left: -passo(), behavior: 'smooth' }); };
    if (nx) nx.onclick = function () { tr.scrollBy({ left: passo(), behavior: 'smooth' }); };
    tr.addEventListener('scroll', estado, { passive: true });
    addEventListener('resize', estado);
    estado();
  }

  function wa(p, nomeCol) {
    var t = 'Olá! Vim pelo site da Brands Outlet e tenho interesse em: ' + p.nome + ' (' + p.codigo + '), ' + nomeCol + '.';
    return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(t);
  }


  /* Botão flutuante "Veja também: ..." enquanto a pessoa rola os produtos */
  var pillEl = null;
  function pill(prox) {
    if (!pillEl) {
      pillEl = document.createElement('a');
      pillEl.className = 'col-pill';
      document.body.appendChild(pillEl);
      addEventListener('scroll', atualizaPill, { passive: true });
      addEventListener('resize', atualizaPill);
    }
    if (prox) { pillEl.href = '#colecao/' + prox.slug; pillEl.innerHTML = 'Veja também: <b>' + esc(prox.nome) + '</b>'; }
    pillEl.hidden = !prox;
    atualizaPill();
  }
  function atualizaPill() {
    if (!pillEl) return;
    var pg = document.getElementById('p-colecao'), vh = innerHeight, on = false;
    if (pg && !pg.hidden && !pillEl.hidden) {
      var hero = pg.querySelector('.col-hero'), perto = pg.querySelectorAll('.col-car'), vis = false;
      for (var i = 0; i < perto.length; i++) { var r = perto[i].getBoundingClientRect(); if (r.top < vh && r.bottom > 0) vis = true; }
      on = hero && hero.getBoundingClientRect().bottom < vh * 0.4 && !vis;
    }
    pillEl.classList.toggle('on', on);
  }


  function ligaCarrossel(car) {
    if (!car) return;
    var tr = car.querySelector('.car-track'), bars = car.querySelectorAll('.car-bars button'), n = tr.children.length;
    var atual = function () { return Math.round(tr.scrollLeft / tr.clientWidth); };
    var ir = function (i) { tr.scrollTo({ left: ((i % n) + n) % n * tr.clientWidth, behavior: 'smooth' }); };
    var nx = car.querySelector('.car-next'); if (nx) nx.onclick = function () { ir(atual() + 1); };
    for (var i = 0; i < bars.length; i++) (function (k) { bars[k].onclick = function () { ir(k); }; })(i);
    tr.addEventListener('scroll', function () { var a = atual(); for (var j = 0; j < bars.length; j++) bars[j].classList.toggle('on', j === a); }, { passive: true });
  }

  window.renderColecao = function (slug) {
    var el = document.getElementById('p-colecao'); if (!el) return;
    var c = lista().filter(function (x) { return x.slug === slug; })[0];
    if (!c) { location.hash = '#home'; return; }
    var vid = c.video
      ? '<video autoplay muted loop playsinline preload="metadata" poster="' + esc(c.poster || c.capa) + '" aria-hidden="true">' +
      (c.videoMobile ? '<source src="' + esc(c.videoMobile) + '" type="video/mp4" media="(max-width:700px) and (orientation:portrait)">' : '') +
      '<source src="' + esc(c.video) + '" type="video/mp4"></video>'
      : '<img src="' + esc(c.poster || c.capa) + '" alt="">';
    var itens = (c.looks || []).map(function (l) {
      return '<figure class="look"><img src="' + esc(l.foto) + '" alt="' + esc(c.nome) + '" loading="lazy" decoding="async"><figcaption>' +
        l.pecas.map(function (p) {
          return '<div class="peca"><span>' + esc(p.nome) + '<small>Ref. ' + esc(p.codigo) + '</small></span><b>' +
            (p.precoDe ? '<s>' + brl(p.precoDe) + '</s>' : '') + brl(p.preco) + '</b></div>' +
            /* peça do catálogo: abre a janela da peça (tamanho, sacola, comprar agora) */
            (typeof idDoCodigo === 'function' && typeof byId === 'function' && byId(idDoCodigo(p.codigo))
              ? '<button class="wa col-ver" data-ver="' + idDoCodigo(p.codigo) + '">Ver peça e comprar</button>'
              : '<a class="wa" href="' + wa(p, c.nome) + '" target="_blank" rel="noopener">Consultar no WhatsApp</a>');
        }).join('') + '</figcaption></figure>';
    }).concat((c.imagens || []).map(function (src) {
      return '<figure class="look"><img src="' + esc(src) + '" alt="' + esc(c.nome) + '" loading="lazy" decoding="async"></figure>';
    }));

    /* Outras coleções viram um carrossel (uma por vez, com seta e barrinhas) */
    var todas = lista(), idx = todas.indexOf(c);
    var outras = todas.slice(idx + 1).concat(todas.slice(0, idx));   /* a primeira é a "próxima" */
    var prox = outras[0] || null;
    var grade = function (arr) { return arr.length ? '<div class="col-grid">' + arr.join('') + '</div>' : ''; };
    var carrossel = !outras.length ? '' :
      '<section class="col-car" aria-roledescription="carrossel" aria-label="Veja também outras coleções">' +
      '<div class="car-track">' + outras.map(function (o, k) {
        return '<a class="car-slide" href="#colecao/' + esc(o.slug) + '" aria-label="' + esc(o.nome) + ' (' + (k + 1) + ' de ' + outras.length + ')">' +
          '<img src="' + esc(o.capa) + '" alt="" loading="lazy" decoding="async" style="object-position:' + esc(o.foco || '50% 50%') + '">' +
          '<span class="car-txt"><small>Veja também</small><strong>' + esc(o.nome) + '</strong><em>Ver agora</em></span></a>';
      }).join('') + '</div>' +
      (outras.length > 1 ? '<button type="button" class="car-next" aria-label="Próxima coleção"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9 5l7 7-7 7"/></svg></button>' +
        '<div class="car-bars">' + outras.map(function (o, k) { return '<button type="button" class="' + (k ? '' : 'on') + '" aria-label="Ver ' + esc(o.nome) + '"></button>'; }).join('') + '</div>' : '') +
      '</section>';
    var corpo;
    if (!itens.length) corpo = '<div class="wrap"><p class="col-vazio">Em breve.</p></div>' + carrossel;
    else if (itens.length >= 4 && carrossel) {
      var meio = Math.max(3, Math.round(itens.length / 6) * 3);
      corpo = grade(itens.slice(0, meio)) + carrossel + grade(itens.slice(meio));
    } else corpo = grade(itens) + carrossel;

    el.innerHTML = '<div class="col-hero" style="background-image:url(\'' + esc(c.poster || c.capa) + '\')">' + vid + '</div>' +
      '<div class="wrap"><div class="col-head"><h1>' + esc(c.nome) + '</h1>' + (c.descricao ? '<p class="col-d">' + esc(c.descricao) + '</p>' : '') + '</div></div>' +
      '<div class="col-full">' + corpo + '</div>' +
      '<div class="wrap"><p class="col-back"><a href="#home">Voltar</a></p></div>';
    ligaCarrossel(el.querySelector('.col-car'));
    pill(prox);
    var v = el.querySelector('video'); if (v) { v.muted = true; var p = v.play(); if (p && p.catch) p.catch(function () { }); }
  };

  renderExplorar();
})();
