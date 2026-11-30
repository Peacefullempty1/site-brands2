/* Brands Outlet · carrega o catálogo do banco (Supabase) antes de abrir o site.
   - Busca tudo numa chamada só: brands_catalogo() (produtos, coleções, configurações e vitrine).
   - Monta window.BRANDS_COLECOES, BRANDS_CATEGORIAS, BRANDS_AVULSOS e BRANDS_SITE no mesmo formato
     que o collections.js já usava, então o resto do site continua igual.
   - Se o banco não responder em alguns segundos, o site abre com o collections.js (o catálogo fixo).
   Depois disso carrega colecoes.js e app.js. */
(function () {
  var V = '2';
  var CFG = window.BRANDS_CONFIG || {};
  var ESPERA = 5000;
  var feito = false;

  function carregaSite() {
    if (feito) return;
    feito = true;
    ['colecoes.js', 'app.js'].reduce(function (antes, src) {
      return antes.then(function () {
        return new Promise(function (ok) {
          var s = document.createElement('script');
          s.src = src + '?v=' + V;
          s.onload = s.onerror = ok;
          document.body.appendChild(s);
        });
      });
    }, Promise.resolve()).then(function () {
      document.dispatchEvent(new CustomEvent('brands:pronto', { detail: { banco: !!window.BRANDS_DO_BANCO } }));
    });
  }

  function genero(g) {
    g = String(g || '').toLowerCase();
    return g.indexOf('fem') === 0 ? 'f' : g.indexOf('masc') === 0 ? 'm' : '';
  }

  /* produto do banco -> "peça" no formato do collections.js */
  function peca(p) {
    var tam = (p.sizes || []).filter(Boolean);
    if (p.stock) tam = tam.filter(function (t) { return !(t in p.stock) || p.stock[t] > 0; });
    return {
      uuid: p.id,
      codigo: p.ref || String(p.id).slice(0, 8).toUpperCase(),
      nome: p.name,
      preco: Number(p.price) || 0,
      precoDe: p.compare_price ? Number(p.compare_price) : undefined,
      categoria: p.category || undefined,
      genero: genero(p.gender) || undefined,
      /* produtos antigos do painel guardavam só o nome da foto (ex.: "sand" = assets/sand.jpg) */
      foto: !p.photo_url ? '' : /[\/.]/.test(p.photo_url) ? p.photo_url : 'assets/' + p.photo_url + '.jpg',
      video: p.video_url || '',
      tamanhos: tam,
      descricao: p.description || '',
      destaque: !!p.featured,
      esgotado: !!(p.stock && (p.sizes || []).length && !tam.length)
    };
  }

  function aplica(d) {
    var porId = {};
    (d.produtos || []).forEach(function (p) { porId[p.id] = peca(p); });
    var usados = {};

    var cols = (d.colecoes || []).map(function (c) {
      return {
        slug: c.slug, nome: c.nome, descricao: c.descricao, chamada: c.chamada || undefined,
        capa: c.capa, foco: c.foco, video: c.video || undefined, videoMobile: c.videoMobile || undefined,
        poster: c.poster || undefined, imagens: c.imagens || [], ordem: c.ordem, destaque: c.destaque,
        looks: (c.looks || []).map(function (l) {
          return {
            foto: l.foto, genero: l.genero || undefined,
            pecas: (l.pecas || []).map(function (id) { usados[id] = 1; return porId[id]; })
              .filter(function (p) { return p && !p.esgotado; })
          };
        }).filter(function (l) { return l.pecas.length; })
      };
    }).filter(function (c) { return c.looks.length; }); /* coleção sem peças não aparece */

    /* coleções vazias no banco: mantém as do arquivo (evita site sem nada no começo) */
    if (!cols.length && !(d.produtos || []).length) return false;

    window.BRANDS_COLECOES = cols;
    window.BRANDS_AVULSOS = Object.keys(porId)
      .filter(function (id) { return !usados[id] && !porId[id].esgotado; })
      .map(function (id) { return porId[id]; });

    var conf = d.config || {};
    var heroes = conf.category_heroes || {};
    var cats = window.BRANDS_CATEGORIAS || {};
    Object.keys(heroes).forEach(function (k) {
      var h = heroes[k] || {};
      cats[k] = {
        video: h.video || (cats[k] || {}).video, videoMobile: h.videoMobile || (cats[k] || {}).videoMobile,
        poster: h.poster || (cats[k] || {}).poster, foco: h.foco || (cats[k] || {}).foco
      };
    });
    window.BRANDS_CATEGORIAS = cats;
    window.BRANDS_SITE = conf;
    window.BRANDS_VITRINE = d.vitrine || [];
    window.BRANDS_DO_BANCO = true;

    aplicaTela(conf);
    return true;
  }

  /* textos e vídeo do início que estão no HTML */
  function aplicaTela(conf) {
    if (conf.top_strip) {
      var faixa = document.querySelector('.topstrip');
      if (faixa) {
        faixa.textContent = '';
        conf.top_strip.split('✦').map(function (t) { return t.trim(); }).filter(Boolean).forEach(function (t, i) {
          if (i) { var e = document.createElement('i'); e.textContent = '✦'; faixa.append(' ', e, ' '); }
          faixa.append(t);
        });
      }
    }
    var v = document.querySelector('.vhero .hv');
    if (v && conf.hero_video_url) {
      var atual = v.querySelector('source:not([media])');
      var mob = v.querySelector('source[media]');
      var muda = !atual || atual.getAttribute('src') !== conf.hero_video_url ||
        (mob ? mob.getAttribute('src') : '') !== (conf.hero_video_mobile_url || '');
      if (conf.hero_poster_url) v.poster = conf.hero_poster_url;
      if (muda) {
        v.innerHTML = '';
        if (conf.hero_video_mobile_url) {
          var m = document.createElement('source');
          m.src = conf.hero_video_mobile_url; m.type = 'video/mp4';
          m.media = '(max-width:860px) and (orientation:portrait)';
          v.appendChild(m);
        }
        var s = document.createElement('source');
        s.src = conf.hero_video_url; s.type = 'video/mp4';
        v.appendChild(s);
        v.load();
        var pl = v.play(); if (pl && pl.catch) pl.catch(function () { });
      }
    }
    if (conf.whatsapp) {
      document.querySelectorAll('a[href^="https://wa.me/"]').forEach(function (a) {
        a.href = a.href.replace(/wa\.me\/\d+/, 'wa.me/' + conf.whatsapp);
      });
    }
  }

  if (!CFG.supabaseUrl || !CFG.supabaseAnonKey || !window.fetch) return carregaSite();

  var ctrl = window.AbortController ? new AbortController() : null;
  var tempo = setTimeout(function () {
    if (ctrl) ctrl.abort();
    console.warn('Brands: o banco demorou para responder; abrindo com o catálogo do arquivo.');
    carregaSite();
  }, ESPERA);

  fetch(CFG.supabaseUrl.replace(/\/$/, '') + '/rest/v1/rpc/brands_catalogo', {
    method: 'POST',
    headers: { apikey: CFG.supabaseAnonKey, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: '{}',
    signal: ctrl ? ctrl.signal : undefined
  }).then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }).then(function (d) {
    if (feito) return;
    clearTimeout(tempo);
    if (!aplica(d)) console.warn('Brands: banco ainda vazio; usando o collections.js.');
    carregaSite();
  }).catch(function (e) {
    if (feito) return;
    clearTimeout(tempo);
    console.warn('Brands: não deu para ler o catálogo do banco (' + e.message + '); usando o collections.js.');
    carregaSite();
  });
})();
