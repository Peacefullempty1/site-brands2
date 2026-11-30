/* Brands Outlet · carrega o catálogo do banco (Supabase) antes de abrir o site.
   - Busca tudo numa chamada só: brands_catalogo() (produtos, coleções, configurações e vitrine).
   - Monta window.BRANDS_COLECOES, BRANDS_CATEGORIAS, BRANDS_AVULSOS e BRANDS_SITE no mesmo formato
     que o collections.js já usava, então o resto do site continua igual.
   - Se o banco não responder em alguns segundos, o site abre com o collections.js (o catálogo fixo).
   Depois disso carrega colecoes.js e app.js. */
(function () {
  var V = '9';
  var CFG = window.BRANDS_CONFIG || {};
  var ESPERA = 5000;
  var feito = false;

  function carregaSite() {
    if (feito) return;
    feito = true;
    ['colecoes.js', 'app.js', 'pedido.js', 'painel.js', 'vitrine.js'].reduce(function (antes, src) {
      return antes.then(function () {
        return new Promise(function (ok) {
          var s = document.createElement('script');
          s.src = src + '?v=' + V;
          s.onload = s.onerror = ok;
          document.body.appendChild(s);
        });
      });
    }, Promise.resolve()).then(function () {
      /* a vitrine 3D não carregou: volta para o vídeo */
      if (!window.BrandsVitrine) { var hv = document.querySelector('.vhero'); if (hv) hv.classList.remove('vit'); }
      document.dispatchEvent(new CustomEvent('brands:pronto', { detail: { banco: !!window.BRANDS_DO_BANCO } }));
    });
  }

  function genero(g) {
    g = String(g || '').toLowerCase();
    return g.indexOf('fem') === 0 ? 'f' : g.indexOf('masc') === 0 ? 'm' : g.indexOf('uni') === 0 ? 'u' : '';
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

  /* textos originais do site (o painel mostra como sugestão e usa quando o campo fica vazio) */
  var PADRAO = window.BRANDS_TEXTOS_PADRAO = {};
  document.querySelectorAll('[data-txt]').forEach(function (e) {
    PADRAO[e.dataset.txt] = { texto: e.textContent.replace(/\s+/g, ' ').trim(), pagina: e.dataset.txtRot || '' };
  });

  /* textos e vídeo do início que estão no HTML */
  function aplicaTela(conf) {
    /* textos trocados no painel (Textos e fotos) */
    var tx = conf.textos || {};
    Object.keys(tx).forEach(function (k) {
      var v = String(tx[k] || '').trim();
      if (!v) return;
      document.querySelectorAll('[data-txt="' + k + '"]').forEach(function (e) { e.textContent = v; });
    });
    /* faixa que passa na página inicial */
    if (conf.faixa_rolante) {
      var fr = conf.faixa_rolante.split('✦').map(function (t) { return t.trim(); }).filter(Boolean);
      var mq = document.querySelector('.mq > div');
      if (mq && fr.length) {
        mq.textContent = '';
        for (var r = 0; r < Math.max(2, Math.ceil(12 / fr.length)); r++) fr.forEach(function (t) {
          var sp = document.createElement('span'); sp.textContent = t; mq.appendChild(sp);
          var i = document.createElement('i'); i.textContent = '✦'; mq.appendChild(i);
        });
      }
    }
    /* Instagram e TikTok */
    if (conf.instagram) document.querySelectorAll('a[href*="instagram.com/"]').forEach(function (a) { a.href = 'https://www.instagram.com/' + conf.instagram.replace(/^@/, '') + '/'; });
    if (conf.tiktok) document.querySelectorAll('a[href*="tiktok.com/"]').forEach(function (a) { a.href = 'https://www.tiktok.com/@' + conf.tiktok.replace(/^@/, ''); });
    /* vídeos de Masculino e Feminino da página inicial seguem os do painel (Início do site) */
    var ch = conf.category_heroes || {};
    document.querySelectorAll('.duo-t').forEach(function (a) {
      var k = (a.getAttribute('href') || '').slice(1), h = ch[k];
      if (!h) return;
      var img = a.querySelector('img'), v = a.querySelector('video'), so = v && v.querySelector('source');
      if (h.poster && img) img.src = h.poster;
      if (h.poster && v) v.poster = h.poster;
      if (h.video && so && so.getAttribute('src') !== h.video) { so.src = h.video; v.load(); }
    });
    /* faixa do topo: vazia no painel = some (como o aviso da Pão na Chapa) */
    var faixaTopo = document.querySelector('.topstrip');
    if (faixaTopo && 'top_strip' in conf && !String(conf.top_strip || '').trim()) { faixaTopo.hidden = true; document.documentElement.classList.add('sem-faixa'); }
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
    /* topo do início: vídeo ou vitrine 3D (o vitrine.js monta as peças) */
    var hv = document.querySelector('.vhero');
    var vit = conf.hero_mode === 'vitrine' && (window.BRANDS_VITRINE || []).some(function (s) { return s && s.media_url; });
    if (hv) hv.classList.toggle('vit', !!vit);
    var v = vit ? null : document.querySelector('.vhero .hv');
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
    if (Array.isArray(conf.hours) && conf.hours.length) horarios(conf);
    if (conf.whatsapp) {
      var w = conf.whatsapp.replace(/^55/, '');
      var fone = '(' + w.slice(0, 2) + ') ' + w.slice(2, w.length - 4) + '-' + w.slice(-4);
      document.querySelectorAll('[data-fone]').forEach(function (e) { e.textContent = fone; });
    }
    if (conf.whatsapp) {
      document.querySelectorAll('a[href^="https://wa.me/"]').forEach(function (a) {
        a.href = a.href.replace(/wa\.me\/\d+/, 'wa.me/' + conf.whatsapp);
      });
    }
  }

  /* textos de horário do site, montados a partir dos horários do painel */
  var NOMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  var CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  function hora(t) { var p = String(t || '').split(':'); return +p[0] + 'h' + (p[1] && p[1] !== '00' ? p[1] : ''); }
  function horarios(conf) {
    var porDia = {};
    conf.hours.forEach(function (h) { if (h && !h.fechado && h.abre && h.fecha) porDia[+h.dia] = h; });
    var ordem = [1, 2, 3, 4, 5, 6, 0], grupos = [], fechados = [];
    ordem.forEach(function (d) {
      var h = porDia[d];
      if (!h) { fechados.push(d); return; }
      var g = grupos[grupos.length - 1];
      if (g && g.abre === h.abre && g.fecha === h.fecha && ordem.indexOf(g.fim) === ordem.indexOf(d) - 1) g.fim = d;
      else grupos.push({ ini: d, fim: d, abre: h.abre, fecha: h.fecha });
    });
    var dias = function (g, n) { return g.ini === g.fim ? n[g.ini] : n[g.ini] + ' a ' + n[g.fim].toLowerCase(); };
    var faixa = function (g) { return hora(g.abre) + ' às ' + hora(g.fecha); };
    var curto = grupos.map(function (g) { return (g.ini === g.fim ? CURTO[g.ini] : CURTO[g.ini] + ' a ' + CURTO[g.fim]) + ', ' + faixa(g); }).join(' · ');
    var longoAbre = grupos.map(function (g) { return dias(g, NOMES) + ', das ' + faixa(g); }).join('; ');
    var nomesFechados = fechados.map(function (d) { return NOMES[d]; });
    var txtFechado = nomesFechados.length ? nomesFechados.join(', ').replace(/, ([^,]*)$/, ' e $1') + (nomesFechados.length > 1 ? ' fechados' : ' fechado') : '';
    var put = function (sel, t) { document.querySelectorAll(sel).forEach(function (e) { e.textContent = t; e.hidden = !t; }); };
    put('[data-horario="curto"]', curto);
    put('[data-horario="longo"]', longoAbre + '.' + (txtFechado ? ' ' + txtFechado + '.' : ''));
    put('[data-horario="rodape"]', grupos.map(function (g) { return dias(g, NOMES) + ', ' + faixa(g); }).join('; '));
    put('[data-horario="rodape-fechado"]', txtFechado);

    /* datas especiais: só as de hoje em diante */
    var hoje = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
    var hojeTxt = hoje.getFullYear() + '-' + String(hoje.getMonth() + 1).padStart(2, '0') + '-' + String(hoje.getDate()).padStart(2, '0');
    var esp = (conf.special_hours || []).filter(function (x) { return x && x.data >= hojeTxt; })
      .sort(function (a, b) { return a.data < b.data ? -1 : 1; });
    document.querySelectorAll('[data-especiais]').forEach(function (box) {
      box.hidden = !esp.length;
      var tit = box.querySelector('h2,h3'), tab = box.querySelector('table');
      if (tit) tit.textContent = 'Horários especiais';
      if (!tab) return;
      tab.textContent = '';
      esp.forEach(function (x) {
        var tr = document.createElement('tr'), a = document.createElement('td'), b = document.createElement('td');
        var p = x.data.split('-');
        a.textContent = p[2] + '/' + p[1];
        b.textContent = x.fechado ? 'Fechado' : hora(x.abre) + ' às ' + hora(x.fecha);
        tr.append(a, b); tab.appendChild(tr);
      });
    });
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
