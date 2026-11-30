/* Brands Outlet · Painel da loja (vendedor e admin)
   Vendedor: produtos, preços, estoque, fotos, coleções e categorias.
   Admin: tudo isso + vídeos do início, WhatsApp, faixa do topo, horários e equipe.
   Quem decide o que cada um pode fazer é o banco (regras do Supabase); aqui só escondemos o que não é da pessoa. */
(function () {
  'use strict';

  var S = { sb: null, uid: null, papel: '', nome: '', aoFechar: null, root: null, sec: 'resumo', d: null, edit: null, q: '', st: 'ativos', equipe: null, qe: '', confirma: null };

  var SECOES = [
    ['resumo', 'Visão geral'], ['pedidos', 'Pedidos'], ['produtos', 'Produtos'], ['colecoes', 'Coleções'], ['categorias', 'Categorias']
  ];
  /* linha pequena acima do título de cada seção */
  var CHAMADA = {
    resumo: 'Últimos 30 dias', entregas: 'Atualiza sozinho', pedidos: 'Atualiza sozinho', entrega: 'Bairros, reserva e PIX', produtos: 'Preços, tamanhos e estoque', colecoes: 'Explorar da página inicial',
    categorias: 'Tipos de peça', textos: 'Tudo o que está escrito no site', inicio: 'Vídeo ou vitrine do topo', loja: 'Contato e funcionamento', equipe: 'Quem acessa o painel'
  };
  var SECOES_ADMIN = [['inicio', 'Início do site'], ['textos', 'Textos e fotos'], ['loja', 'Loja e horários'], ['entrega', 'Entrega e pagamento'], ['equipe', 'Equipe']];
  var PAPEIS = { customer: 'Cliente', vendedor: 'Vendedor', entregador: 'Entregador', admin: 'Administrador' };
  var DIAS = [[1, 'Segunda'], [2, 'Terça'], [3, 'Quarta'], [4, 'Quinta'], [5, 'Sexta'], [6, 'Sábado'], [0, 'Domingo']];
  var FOCOS = [['50% 15%', 'Topo'], ['50% 50%', 'Centro'], ['50% 85%', 'Base']];
  var IMG_OK = ['image/jpeg', 'image/png', 'image/webp'], VID_OK = ['video/mp4', 'video/webm'];

  var admin = function () { return S.papel === 'admin'; };
  var entregador = function () { return S.papel === 'entregador'; };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var brl = function (n) { return Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
  var num = function (v) { var t = String(v == null ? '' : v).trim().replace(/\s/g, ''); if (!t) return null; if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.'); var n = Number(t); return isFinite(n) ? n : NaN; };
  var slugify = function (t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60); };
  var $ = function (s) { return S.root ? S.root.querySelector(s) : null; };
  var erroTxt = function (e) { return (e && (e.message || e.error_description)) || 'erro desconhecido'; };

  /* ---------- carregar ---------- */
  /* o painel abre em tela cheia, por cima do site (como no painel da Pão na Chapa) */
  function abrir(el, o) {
    S.sb = o.sb; S.uid = o.uid; S.papel = o.papel; S.nome = o.nome || ''; S.aoFechar = o.aoFechar || null;
    if (!admin() && SECOES_ADMIN.some(function (s) { return s[0] === S.sec; })) S.sec = 'resumo';
    if (entregador()) S.sec = 'entregas'; else if (S.sec === 'entregas') S.sec = 'resumo';
    S.edit = null; S.equipe = null;
    var app = document.getElementById('pnl-app');
    if (!app) {
      app = document.createElement('div');
      app.id = 'pnl-app';
      app.setAttribute('role', 'dialog');
      app.setAttribute('aria-label', 'Painel da loja');
      document.body.appendChild(app);
      ligar(app);
    }
    S.root = app;
    document.body.classList.add('pnl-aberto');
    clearInterval(S.timer);
    S.timer = setInterval(vigiarPedidos, 20000);
    if (el) el.innerHTML = '<p class="sm">O painel está aberto.</p>';
    app.innerHTML = '<div class="pnl"><aside class="pnl-side"><p class="pnl-eye">Painel</p></aside><main class="pnl-main"><p class="sm">Carregando o painel...</p></main></div>';
    return carregar().then(vigiarPedidos);
  }

  function fechar() {
    var app = document.getElementById('pnl-app');
    if (!app) return;
    app.remove();
    S.root = null;
    clearInterval(S.timer); S.timer = null;
    document.body.classList.remove('pnl-aberto');
    if (S.aoFechar) S.aoFechar();
  }
  /* qualquer navegação do site (Ver o site, voltar do navegador, menu) fecha o painel */
  addEventListener('hashchange', function () { if (location.hash !== '#admin') fechar(); });

  function montado(el, uid) { return !!(document.getElementById('pnl-app') && S.uid === uid); }


  async function carregar() {
    S.trocou = true;
    var sb = S.sb;
    S.resumo = null;
    /* entregador só precisa das entregas */
    if (entregador()) { S.d = { prod: [], cat: [], est: [], col: [], looks: [], li: [], conf: {}, bairros: [], slides: [] }; S.ent = null; render(); return; }
    var q = [
      sb.from('products').select('*').order('sort').order('created_at', { ascending: false }),
      sb.from('categories').select('*').order('name'),
      sb.from('inventory').select('product_id, size, quantity'),
      sb.from('collections').select('*').order('sort').order('name'),
      sb.from('looks').select('*').order('sort'),
      sb.from('look_items').select('*').order('sort'),
      sb.from('site_config').select('*').eq('id', 1).maybeSingle(),
      sb.from('delivery_areas').select('*').order('name'),
      sb.from('hero_slides').select('*').order('sort').order('created_at')
    ];
    try {
      var r = await Promise.all(q);
      var falha = r.find(function (x) { return x.error; });
      if (falha) throw falha.error;
      if (!S.root) return;
      S.d = { prod: r[0].data || [], cat: r[1].data || [], est: r[2].data || [], col: r[3].data || [], looks: r[4].data || [], li: r[5].data || [], conf: r[6].data || {}, bairros: r[7].data || [], slides: r[8].data || [] };
      if (S.sec === 'pedidos') S.ped = null;
      render();
    } catch (e) {
      console.error('Painel:', e);
      if (!S.root) return;
      S.root.innerHTML = '<div class="pnl"><aside class="pnl-side"><p class="pnl-eye">Painel</p><a class="pnl-site" href="#home">← Ver o site</a></aside><main class="pnl-main"><p class="em">Não foi possível carregar o painel (' + esc(erroTxt(e)) + '). Confira se as migrações 001, 002 e 003 foram rodadas no Supabase.</p><button type="button" class="btn ghost" data-pn="recarregar">Tentar de novo</button></main></div>';
    }
  }

  /* ---------- casca ---------- */
  function render() {
    if (!S.root) return;
    var secs = entregador() ? [['entregas', 'Minhas entregas']] : SECOES.concat(admin() ? SECOES_ADMIN : []);
    var nomeSec = (secs.find(function (x) { return x[0] === S.sec; }) || secs[0])[1];
    var titulo = S.edit && S.edit.tipo === 'produto' ? (S.edit.obj.id ? 'Editar produto' : 'Novo produto')
      : S.edit && S.edit.tipo === 'colecao' ? (S.edit.obj.id ? 'Editar coleção' : 'Nova coleção') : nomeSec;
    var main = S.root.querySelector('.pnl-main'), rolagem = main && !S.trocou ? main.scrollTop : 0;
    S.root.innerHTML =
      '<div class="pnl">' +
      '<aside class="pnl-side"><p class="pnl-eye">Painel</p><a class="pnl-marca" href="#home" title="Ir para a página inicial">BRANDS</a>' +
      '<nav class="pnl-nav" aria-label="Seções do painel">' + secs.map(function (x) {
        var n = x[0] === 'pedidos' && S.pend ? '<i>' + S.pend + '</i>' : '';
        return '<button type="button" class="' + (S.sec === x[0] ? 'on' : '') + '" data-pn-sec="' + x[0] + '"' + (S.sec === x[0] ? ' aria-current="page"' : '') + '>' + x[1] + n + '</button>';
      }).join('') + '</nav>' +
      '<div class="pnl-pe"><p class="pnl-quem">' + esc(S.nome || 'Equipe') + '<small>' + (PAPEIS[S.papel] || 'Equipe') + '</small></p>' +
      '<a class="pnl-site" href="#home">← Ver o site</a></div></aside>' +
      '<main class="pnl-main"><header class="pnl-cab"><div><p class="pnl-eye">' + esc(CHAMADA[S.sec] || '') + '</p><h1>' + esc(titulo) + '</h1></div>' +
      (S.sec === 'pedidos' && !S.edit ? '<div class="pnl-filtros">' + FILTROS.map(function (f) {
        return '<button type="button" class="chip' + (S.pf === f[0] ? ' on' : '') + '" data-pn-pf="' + f[0] + '">' + f[1] + '</button>';
      }).join('') + '</div>' : '<button type="button" class="chip" data-pn="recarregar">Atualizar dados</button>') + '</header>' +
      '<p class="pn-msg" id="pn-msg" role="status" aria-live="polite"></p>' +
      '<div class="pn-corpo">' + corpo() + '</div></main></div>';
    var m2 = S.root.querySelector('.pnl-main');
    if (m2) m2.scrollTop = rolagem;
    S.trocou = false;
  }

  function corpo() {
    if (S.edit && S.edit.tipo === 'produto') return formProduto();
    if (S.edit && S.edit.tipo === 'colecao') return formColecao();
    switch (S.sec) {
      case 'pedidos': return pedidos();
      case 'entregas': return entregador() ? entregas() : '';
      case 'entrega': return admin() ? entrega() : '';
      case 'produtos': return listaProdutos();
      case 'colecoes': return listaColecoes();
      case 'categorias': return categorias();
      case 'inicio': return admin() ? inicio() : '';
      case 'loja': return admin() ? loja() : '';
      case 'textos': return admin() ? textos() : '';
      case 'equipe': return admin() ? equipe() : '';
      default: return resumo();
    }
  }

  function aviso(t, erro) {
    var m = $('#pn-msg');
    if (!m) return;
    m.textContent = t || '';
    m.classList.toggle('erro', !!erro);
    m.classList.toggle('ok', !!t && !erro);
    if (t) m.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    /* aviso rápido no rodapé, como no resto do site (não para "Salvando..." e afins) */
    if (t && window.toast && !/\.\.\.$/.test(t)) window.toast(t, null, !!erro);
  }

  /* ---------- auxiliares de dados ---------- */
  var estoqueDe = function (id) { var o = {}; S.d.est.forEach(function (e) { if (e.product_id === id) o[e.size] = e.quantity; }); return o; };
  var totalEst = function (id) { var t = null; S.d.est.forEach(function (e) { if (e.product_id === id) t = (t || 0) + Number(e.quantity || 0); }); return t; };
  var catNome = function (id) { var c = S.d.cat.find(function (x) { return x.id === id; }); return c ? c.name : ''; };
  var foto = function (u) { return !u ? '' : /[\/.]/.test(u) ? u : 'assets/' + u + '.jpg'; };
  var prodPorId = function (id) { return S.d.prod.find(function (p) { return p.id === id; }); };

  /* ---------- envio de fotos e vídeos ---------- */
  async function enviar(file, pasta, tipo) {
    var img = IMG_OK.indexOf(file.type) >= 0, vid = VID_OK.indexOf(file.type) >= 0;
    if (tipo === 'video' && !vid) throw new Error('Esse campo é de vídeo: envie um arquivo MP4.');
    if (tipo !== 'video' && !img) throw new Error('Esse campo é de foto: envie JPG, PNG ou WEBP.');
    if (img && file.size > 8 * 1024 * 1024) throw new Error('Foto muito grande (máximo 8 MB).');
    if (vid && file.size > 50 * 1024 * 1024) throw new Error('Vídeo muito grande (máximo 50 MB).');
    var ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm' }[file.type];
    var caminho = pasta + '/' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
    var r = await S.sb.storage.from('midia').upload(caminho, file, { contentType: file.type, upsert: false, cacheControl: '31536000' });
    if (r.error) throw r.error;
    return S.sb.storage.from('midia').getPublicUrl(caminho).data.publicUrl;
  }

  function campoMidia(chave, valor, rotulo, pasta, tipo, opcional) {
    var v = tipo === 'video';
    var prev = valor ? (v ? '<video src="' + esc(valor) + '" muted playsinline preload="metadata"></video>' : '<img src="' + esc(foto(valor)) + '" alt="">') : '<span>' + (v ? 'Sem vídeo' : 'Sem foto') + '</span>';
    return '<div class="pn-midia" data-midia="' + chave + '"><div class="pn-prev' + (v ? ' vid' : '') + '">' + prev + '</div><div class="pn-midia-txt">' +
      '<b>' + rotulo + '</b>' +
      '<label class="btn ghost pn-up">' + (valor ? 'Trocar' : 'Enviar') + ' ' + (v ? 'vídeo' : 'foto') +
      '<input type="file" accept="' + (v ? VID_OK : IMG_OK).join(',') + '" data-pn-up="' + chave + '" data-pasta="' + pasta + '" data-tipo="' + (v ? 'video' : 'foto') + '"></label>' +
      (valor && opcional ? '<button type="button" class="pn-link" data-pn-tira="' + chave + '">Remover</button>' : '') +
      '<small>' + (v ? 'MP4 até 50 MB' : 'JPG, PNG ou WEBP até 8 MB') + '</small></div></div>';
  }

  /* lê e grava valores no objeto em edição (data-k="campo" ou "looks.0.gender") */
  function setK(obj, k, v) {
    var p = k.split('.'), o = obj;
    for (var i = 0; i < p.length - 1; i++) o = o[p[i]];
    o[p[p.length - 1]] = v;
  }
  function getK(obj, k) { return k.split('.').reduce(function (o, x) { return o == null ? o : o[x]; }, obj); }

  /* ---------- RESUMO ---------- */
  /* Visão geral no formato da Pão na Chapa: números, faturamento por dia e mais vendidos.
     O dinheiro só aparece para o admin (o banco não manda para o vendedor). */
  async function carregarResumo() {
    var r = await S.sb.rpc('brands_painel_resumo');
    S.resumo = r.error ? { erro: erroTxt(r.error) } : r.data;
    if (S.sec === 'resumo' && !S.edit && S.root) { var c = S.root.querySelector('.pn-corpo'); if (c) c.innerHTML = corpo(); }
  }

  function resumo() {
    var ativos = S.d.prod.filter(function (p) { return p.active; });
    var semEst = ativos.filter(function (p) { var t = totalEst(p.id); return t !== null && t <= 0; });
    var baixo = ativos.filter(function (p) { var t = totalEst(p.id); return t !== null && t > 0 && t <= 2; });
    var semFoto = ativos.filter(function (p) { return !p.photo_url && !p.image_key; });
    var lista = function (tit, arr, dica) {
      if (!arr.length) return '';
      return '<div class="pn-cartao"><h3>' + tit + '</h3><p class="sm">' + dica + '</p>' + arr.slice(0, 6).map(function (p) {
        return '<button type="button" class="pn-linha" data-pn-edita="' + p.id + '"><span>' + esc(p.name) + '<small>' + esc(p.ref || '') + '</small></span><em>Editar</em></button>';
      }).join('') + '</div>';
    };
    var R = S.resumo;
    if (!R) { carregarResumo(); return '<p class="sm">Carregando a visão geral...</p>'; }
    if (R.erro) return '<p class="em">Não foi possível carregar a visão geral (' + esc(R.erro) + '). Confira se a migração 006 foi rodada.</p>';
    var kpi = function (rot, v, sec) { return '<button type="button" class="pn-kpi"' + (sec ? ' data-pn-sec="' + sec + '"' : ' disabled') + '><small>' + rot + '</small><strong>' + v + '</strong></button>'; };
    var kpis = R.admin
      ? kpi('Pedidos hoje', R.pedidos_hoje, 'pedidos') + kpi('Faturamento hoje', brl(R.faturamento_hoje)) + kpi('Em andamento agora', R.andamento, 'pedidos') +
        kpi('Faturamento 30 dias', brl(R.faturamento_30)) + kpi('Pedidos 30 dias', R.pedidos_30) + kpi('Ticket médio', brl(R.ticket))
      : kpi('Pedidos hoje', R.pedidos_hoje, 'pedidos') + kpi('Esperando confirmação', R.esperando, 'pedidos') + kpi('Em andamento agora', R.andamento, 'pedidos') +
        kpi('Pedidos 30 dias', R.pedidos_30) + kpi('Peças à venda', ativos.length, 'produtos') + kpi('Peças esgotadas', semEst.length, 'produtos');
    /* gráfico: uma série, barras finas com topo arredondado, valor ao passar o mouse */
    var dias = R.dias || [], campo = R.admin ? 'valor' : 'pedidos';
    var max = Math.max.apply(null, [1].concat(dias.map(function (d) { return Number(d[campo]) || 0; })));
    var barras = '<div class="pn-barras" role="img" aria-label="' + (R.admin ? 'Faturamento' : 'Pedidos') + ' por dia nos últimos 14 dias">' + dias.map(function (d) {
      var v = Number(d[campo]) || 0, p = d.dia.split('-');
      var dica = p[2] + '/' + p[1] + ': ' + (R.admin ? brl(v) + ' · ' : '') + d.pedidos + (d.pedidos === 1 ? ' pedido' : ' pedidos');
      return '<div class="pn-barra" tabindex="0" title="' + dica + '" aria-label="' + dica + '"><span class="pn-dica">' + dica + '</span><span class="pn-haste"><i style="height:' + Math.max(v ? 3 : 0, Math.round(v / max * 100)) + '%"></i></span><small>' + p[2] + '</small></div>';
    }).join('') + '</div>';
    var top = (R.top || []).length ? '<ol class="pn-top">' + R.top.map(function (t) { return '<li><span>' + esc(t.nome) + '</span><b>' + t.qtd + ' un.</b></li>'; }).join('') + '</ol>' : '<p class="sm">Ainda não há vendas no período.</p>';
    return '<div class="pn-kpis">' + kpis + '</div>' +
      '<div class="pn-duas"><div class="pn-cartao"><h3>' + (R.admin ? 'Faturamento por dia' : 'Pedidos por dia') + ' (14 dias)</h3>' + barras + '</div>' +
      '<div class="pn-cartao"><h3>Mais vendidos</h3>' + top + '</div></div>' +
      '<p class="sm">Pedidos cancelados não entram nos valores.</p>' +
      ((semEst.length || baixo.length || semFoto.length) ? '<div class="pn-duas pn-alertas">' + lista('Esgotados', semEst, 'Não aparecem no site até ter estoque.') + lista('Estoque baixo', baixo, 'Com 1 ou 2 unidades no total.') + lista('Sem foto', semFoto, 'Peças à venda sem foto.') + '</div>' : '');
  }

  /* ---------- ENTREGAS (perfil Entregador) ---------- */
  async function carregarEntregas() {
    var r = await S.sb.rpc('brands_entregador_painel');
    if (r.error) { S.ent = { erro: erroTxt(r.error) }; } else S.ent = r.data;
    if (S.sec === 'entregas' && S.root) { var c = S.root.querySelector('.pn-corpo'); if (c) { var foco = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.pnCod : null, val = foco ? document.activeElement.value : ''; c.innerHTML = corpo(); if (foco) { var n = S.root.querySelector('[data-pn-cod="' + foco + '"]'); if (n) { n.value = val; n.focus(); } } } }
  }

  function entregas() {
    var E = S.ent;
    if (!E) { carregarEntregas(); return '<p class="sm">Carregando entregas...</p>'; }
    if (E.erro) return '<p class="em">' + esc(E.erro) + '</p>';
    var card = function (o, minha) {
      var tel = String(o.cliente_telefone || '').replace(/\D/g, ''), telWa = tel.length <= 11 ? '55' + tel : tel;
      var end = o.endereco ? o.endereco.rua + ', ' + o.endereco.numero : '';
      var mapa = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(end + ', ' + (o.bairro || '') + ', Joinville - SC');
      var acoes = !minha ? '<button type="button" class="btn red" data-pn-ent="pegar" data-id="' + o.id + '">Pegar entrega</button>'
        : o.status === 'confirmado' ? '<button type="button" class="btn red" data-pn-ent="sair" data-id="' + o.id + '">Saí para entrega</button><button type="button" class="pn-link perigo" data-pn-ent="soltar" data-id="' + o.id + '">Devolver</button>'
        : '<div class="pn-cod"><input class="in" inputmode="numeric" maxlength="4" placeholder="0000" aria-label="Código de entrega do pedido ' + o.numero + '" data-pn-cod="' + o.id + '"><button type="button" class="btn red" data-pn-ent="entregar" data-id="' + o.id + '">Confirmar entrega</button></div><p class="sm">Peça ao cliente o código de 4 números que aparece no pedido dele.</p>';
      return '<article class="pd-card st-' + (minha && o.status === 'saiu' ? 'saiu' : 'confirmado') + '"><header><div><b>#' + esc(o.numero) + '</b><small>' + o.pecas + (o.pecas === 1 ? ' peça' : ' peças') + '</small></div><span class="pd-st">' + (minha ? (o.status === 'saiu' ? 'Em rota' : 'Separado para você') : 'Disponível') + '</span></header>' +
        '<p class="pd-onde"><b>' + esc(o.bairro || '') + '</b><small>' + esc([end, o.endereco && o.endereco.complemento, o.endereco && o.endereco.referencia].filter(Boolean).join(' · ')) + '</small></p>' +
        '<p class="pd-cli">' + esc(o.cliente_nome || '') + (tel ? ' · <a href="https://wa.me/' + telWa + '" target="_blank" rel="noopener">' + esc(tel.replace(/^(\d{2})(\d+)(\d{4})$/, '($1) $2-$3')) + '</a>' : '') + '</p>' +
        (o.observacao ? '<p class="pd-obs">“' + esc(o.observacao) + '”</p>' : '') +
        '<footer><span>' + (o.pago ? 'Já pago' : 'Cobrar na entrega: ' + PAG[o.pagamento]) + (o.troco_para && !o.pago ? ' · troco para ' + brl(o.troco_para) : '') + '</span><b>' + (o.pago ? '' : brl(o.total)) + '</b></footer>' +
        '<div class="pd-acoes">' + acoes + (minha ? '<a class="pn-link" href="' + mapa + '" target="_blank" rel="noopener">Abrir no mapa</a>' : '') + '</div></article>';
    };
    return '<div class="pn-kpis"><div class="pn-kpi"><small>Com você</small><strong>' + E.minhas.length + '</strong></div><div class="pn-kpi"><small>Disponíveis</small><strong>' + E.livres.length + '</strong></div><div class="pn-kpi"><small>Entregues hoje</small><strong>' + E.feitas_hoje + '</strong></div></div>' +
      '<h3 class="pn-sub">Com você</h3>' + (E.minhas.length ? '<div class="pd-grade">' + E.minhas.map(function (o) { return card(o, true); }).join('') + '</div>' : '<p class="em">Nenhuma entrega com você agora.</p>') +
      '<h3 class="pn-sub">Disponíveis para pegar</h3>' + (E.livres.length ? '<div class="pd-grade">' + E.livres.map(function (o) { return card(o, false); }).join('') + '</div>' : '<p class="em">Nenhuma entrega esperando. A lista atualiza sozinha.</p>');
  }

  async function acaoEntrega(acao, id, btn) {
    var cod = null;
    if (acao === 'entregar') {
      var c = S.root.querySelector('[data-pn-cod="' + id + '"]');
      cod = (c && c.value || '').replace(/\D/g, '');
      if (cod.length !== 4) return aviso('Digite o código de 4 números que o cliente tem.', true);
    }
    btn.disabled = true;
    var r = await S.sb.rpc('brands_entregador_acao', { p_pedido: id, p_acao: acao, p_codigo: cod });
    btn.disabled = false;
    if (r.error) { aviso(erroTxt(r.error), true); return carregarEntregas(); }
    aviso({ pegar: 'Entrega separada para você.', soltar: 'Entrega devolvida para a lista.', sair: 'Boa entrega! O cliente vê que o pedido saiu.', entregar: 'Entrega confirmada.' }[acao]);
    carregarEntregas();
  }

  /* ---------- PEDIDOS ---------- */
  var FILTROS = [['andamento', 'Em andamento'], ['hoje', 'Hoje'], ['concluidos', 'Concluídos'], ['cancelados', 'Cancelados'], ['todos', 'Todos']];
  var PAG = { pix: 'PIX', cartao: 'Cartão', dinheiro: 'Dinheiro' };
  S.pf = 'andamento'; S.ped = null; S.pend = 0;
  var dataBR = function (d) { var p = String(d || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] : ''; };
  var horaBR = function (iso) { var d = new Date(iso); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
  var rotulo = function (o) {
    return { pendente: o.pagamento === 'pix' ? 'Aguardando PIX' : 'Novo pedido', confirmado: o.tipo === 'retirada' ? 'Separando' : 'Preparando entrega', pronto: 'Pronto para retirar', saiu: 'Saiu para entrega', concluido: o.tipo === 'retirada' ? 'Retirado' : 'Entregue', cancelado: 'Cancelado' }[o.status] || o.status;
  };

  async function vigiarPedidos() {
    if (!S.root || !S.sb) return;
    if (entregador()) { if (!S.edit) carregarEntregas(); return; }
    var r = await S.sb.rpc('brands_painel_pedidos', { p_filtro: 'andamento' });
    if (r.error || !S.root) return;
    var pend = (r.data || []).filter(function (o) { return o.status === 'pendente'; }).length;
    var mudou = pend !== S.pend;
    if (pend > S.pend && S.pend !== null && S.vigiado) aviso(pend - S.pend === 1 ? 'Chegou um pedido novo.' : 'Chegaram ' + (pend - S.pend) + ' pedidos novos.');
    S.pend = pend; S.vigiado = true;
    if (S.sec === 'pedidos' && !S.edit) {
      if (S.pf === 'andamento') S.ped = r.data || [];
      else { var r2 = await S.sb.rpc('brands_painel_pedidos', { p_filtro: S.pf }); if (!r2.error) S.ped = r2.data || []; }
      var c = S.root && S.root.querySelector('.pn-corpo'); if (c) c.innerHTML = corpo();
    }
    if (mudou && S.root) {
      var b = S.root.querySelector('[data-pn-sec="pedidos"]');
      if (b) { var i = b.querySelector('i'); if (!i && pend) { i = document.createElement('i'); b.appendChild(i); } if (i) { i.textContent = pend; if (!pend) i.remove(); } }
    }
  }

  async function carregarPedidos() {
    var r = await S.sb.rpc('brands_painel_pedidos', { p_filtro: S.pf });
    if (r.error) { S.ped = []; render(); return aviso('Não foi possível carregar os pedidos: ' + erroTxt(r.error), true); }
    S.ped = r.data || [];
    if (S.sec === 'pedidos' && !S.edit && S.root) { var c = S.root.querySelector('.pn-corpo'); if (c) c.innerHTML = corpo(); }
  }

  function pedidos() {
    if (!S.ped) { carregarPedidos(); return '<p class="sm">Carregando pedidos...</p>'; }
    if (!S.entregadores) { S.entregadores = []; S.sb.rpc('brands_lista_entregadores').then(function (r) { if (!r.error && (r.data || []).length) { S.entregadores = r.data; var c = S.root && S.root.querySelector('.pn-corpo'); if (c && S.sec === 'pedidos' && !S.edit) c.innerHTML = corpo(); } }); }
    if (!S.ped.length) return '<p class="em">Nenhum pedido aqui.</p>';
    return '<div class="pd-grade">' + S.ped.map(function (o) {
      var tel = String(o.cliente_telefone || '').replace(/\D/g, ''), telWa = tel.length <= 11 ? '55' + tel : tel;
      var onde = o.tipo === 'retirada'
        ? '<b>Buscar na loja</b> · ' + dataBR(o.retirar_em) + (o.reserva_ate ? ' <small>reserva até ' + new Date(o.reserva_ate).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '</small>' : '')
        : '<b>Entrega</b> · ' + esc(o.bairro || '') + (o.endereco ? '<small>' + esc([o.endereco.rua + ', ' + o.endereco.numero, o.endereco.complemento, o.endereco.referencia].filter(Boolean).join(' · ')) + '</small>' : '');
      var msg = {
        pendente: o.pagamento === 'pix' ? 'Olá, ' + o.cliente_nome + '! Recebemos seu pedido #' + o.numero + ' na Brands. Assim que o comprovante do PIX chegar, separamos tudo.' : 'Olá, ' + o.cliente_nome + '! Recebemos seu pedido #' + o.numero + ' na Brands e já vamos separar.',
        confirmado: 'Olá, ' + o.cliente_nome + '! Seu pedido #' + o.numero + ' na Brands está confirmado.',
        pronto: 'Olá, ' + o.cliente_nome + '! Seu pedido #' + o.numero + ' está pronto para retirar na Brands (' + ((S.d.conf && S.d.conf.address) || 'R. Mário Lobo, 131, Loja 3') + ').',
        saiu: 'Olá, ' + o.cliente_nome + '! Seu pedido #' + o.numero + ' da Brands saiu para entrega.'
      }[o.status] || 'Olá, ' + o.cliente_nome + '! Sobre o seu pedido #' + o.numero + ' na Brands:';
      var bt = function (st, txt, cls) { return '<button type="button" class="btn ' + (cls || 'red') + '" data-pn-ped="' + o.id + '" data-st="' + st + '">' + txt + '</button>'; };
      var acoes = '';
      if (o.status === 'pendente') acoes = bt('confirmado', o.pagamento === 'pix' ? 'Aprovar pagamento' : 'Confirmar pedido');
      if (o.status === 'confirmado') acoes = o.tipo === 'retirada' ? bt('pronto', 'Pronto para retirar') : bt('saiu', 'Saiu para entrega');
      if (o.status === 'pronto') acoes = bt('concluido', 'Cliente retirou');
      if (o.status === 'saiu') acoes = bt('concluido', 'Entregue');
      if (['pendente', 'confirmado', 'pronto', 'saiu'].indexOf(o.status) >= 0) acoes += '<button type="button" class="pn-link perigo" data-pn-ped="' + o.id + '" data-st="cancelado">' + (S.confirma === 'ped:' + o.id ? 'Confirmar cancelamento' : 'Cancelar') + '</button>';
      var ent = o.tipo === 'entrega' && ['confirmado', 'saiu'].indexOf(o.status) >= 0
        ? (S.entregadores.length ? '<div class="pd-ent"><select class="in" data-pn-entsel="' + o.id + '" aria-label="Entregador do pedido ' + o.numero + '"><option value="">Sem entregador</option>' + S.entregadores.map(function (e) { return '<option value="' + e.id + '"' + (o.entregador_id === e.id ? ' selected' : '') + '>' + esc(e.nome) + '</option>'; }).join('') + '</select><button type="button" class="chip" data-pn-entregador="' + o.id + '">Salvar</button></div>'
          : (o.entregador ? '<p class="sm">Entregador: ' + esc(o.entregador) + '</p>' : ''))
        : (o.entregador ? '<p class="sm">Entregador: ' + esc(o.entregador) + '</p>' : '');
      return '<article class="pd-card st-' + esc(o.status) + '"><header><div><b>#' + esc(o.numero) + '</b><small>' + horaBR(o.created_at) + '</small></div><span class="pd-st">' + esc(rotulo(o)) + '</span></header>' +
        '<p class="pd-cli">' + esc(o.cliente_nome || '') + (tel ? ' · <a href="https://wa.me/' + telWa + '?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener">' + esc(tel.replace(/^(\d{2})(\d+)(\d{4})$/, '($1) $2-$3')) + '</a>' : '') + '</p>' +
        '<p class="pd-onde">' + onde + '</p>' +
        '<ul>' + (o.itens || []).map(function (i) { return '<li><span>' + i.qtd + '× ' + esc(i.nome) + ' <small>' + esc([i.ref, 'Tam. ' + i.tamanho].filter(Boolean).join(' · ')) + '</small></span><b>' + brl(i.preco * i.qtd) + '</b></li>'; }).join('') + '</ul>' +
        (o.observacao ? '<p class="pd-obs">“' + esc(o.observacao) + '”</p>' : '') +
        '<footer><span>' + PAG[o.pagamento] + (o.pago_em && o.pagamento === 'pix' ? ' · pago' : '') + (o.troco_para ? ' · troco para ' + brl(o.troco_para) : '') + (Number(o.taxa_entrega) ? ' · entrega ' + brl(o.taxa_entrega) : '') + '</span><b>' + brl(o.total) + '</b></footer>' +
        (o.status === 'cancelado' && o.cancelado_motivo ? '<p class="sm">' + esc(o.cancelado_motivo) + '</p>' : '') + ent +
        (acoes ? '<div class="pd-acoes">' + acoes + '</div>' : '') + '</article>';
    }).join('') + '</div>';
  }

  async function escolherEntregador(id, btn) {
    var sel = S.root.querySelector('[data-pn-entsel="' + id + '"]');
    btn.disabled = true;
    var r = await S.sb.rpc('brands_pedido_entregador', { p_pedido: id, p_entregador: sel && sel.value ? sel.value : null });
    btn.disabled = false;
    if (r.error) return aviso(erroTxt(r.error), true);
    aviso(sel && sel.value ? 'Entregador escolhido. A entrega aparece no painel dele.' : 'Entregador removido do pedido.');
    carregarPedidos();
  }

  async function mudarPedido(id, st, btn) {
    if (st === 'cancelado' && S.confirma !== 'ped:' + id) { S.confirma = 'ped:' + id; btn.textContent = 'Confirmar cancelamento'; return; }
    S.confirma = null; btn.disabled = true;
    var r = await S.sb.rpc('brands_pedido_status', { p_pedido: id, p_status: st, p_motivo: null });
    if (r.error) { btn.disabled = false; aviso(erroTxt(r.error), true); return carregarPedidos(); }
    aviso(st === 'cancelado' ? 'Pedido cancelado. As peças voltaram ao estoque.' : 'Pedido atualizado. Avise o cliente pelo WhatsApp (toque no telefone).');
    await carregarPedidos();
    vigiarPedidos();
  }

  /* ---------- ENTREGA E PAGAMENTO (admin) ---------- */
  function entrega() {
    if (!S.edit || S.edit.tipo !== 'entrega') {
      var c = S.d.conf;
      S.edit = { tipo: 'entrega', obj: { retirada_ativa: c.retirada_ativa !== false, entrega_ativa: !!c.entrega_ativa, reserva_dias: String(c.reserva_dias != null ? c.reserva_dias : 2), pedido_minimo: c.pedido_minimo ? String(c.pedido_minimo).replace('.', ',') : '', pix_chave: c.pix_chave || '', pix_nome: c.pix_nome || '' } };
    }
    var o = S.edit.obj;
    return '<section class="pn-bloco"><h3>Como o cliente recebe</h3><div class="pn-checks"><label><input type="checkbox" data-k="retirada_ativa"' + (o.retirada_ativa ? ' checked' : '') + '> Reservar e buscar na loja</label>' +
      '<label><input type="checkbox" data-k="entrega_ativa"' + (o.entrega_ativa ? ' checked' : '') + '> Entrega em casa</label></div>' +
      '<div class="g2" style="margin-top:14px"><label class="fl">Prazo máximo da reserva (dias)<input class="in" type="number" min="0" max="30" data-k="reserva_dias" value="' + esc(o.reserva_dias) + '"></label>' +
      '<label class="fl">Pedido mínimo (R$, opcional)<input class="in" inputmode="decimal" data-k="pedido_minimo" placeholder="0" value="' + esc(o.pedido_minimo) + '"></label></div>' +
      '<p class="sm" id="pn-reserva-txt">' + textoReserva(o.reserva_dias) + '</p></section>' +
      '<section class="pn-bloco"><h3>PIX</h3><p class="sm">O cliente vê a chave depois de fazer o pedido e manda o comprovante pelo WhatsApp. Deixe em branco para não oferecer PIX.</p><div class="g2">' +
      '<label class="fl">Chave PIX<input class="in" data-k="pix_chave" maxlength="120" value="' + esc(o.pix_chave) + '"></label>' +
      '<label class="fl">Nome de quem recebe<input class="in" data-k="pix_nome" maxlength="80" value="' + esc(o.pix_nome) + '"></label></div></section>' +
      '<div class="pn-acoes"><button type="button" class="btn red" data-pn="salvar-entrega">Salvar entrega e pagamento</button><button type="button" class="btn ghost" data-pn="desfazer">Desfazer alterações</button></div>' +
      '<section class="pn-bloco"><h3>Bairros e taxas de entrega</h3><p class="sm">Só os bairros ativos aparecem para o cliente. Taxa 0 = entrega grátis.</p>' +
      '<div class="pn-barra"><input class="in" id="pn-nbairro" maxlength="60" placeholder="Nome do bairro" aria-label="Nome do bairro"><input class="in pn-taxa" id="pn-ntaxa" inputmode="decimal" placeholder="Taxa (R$)" aria-label="Taxa de entrega"><button type="button" class="btn red" data-pn="novo-bairro">Adicionar bairro</button></div>' +
      '<div class="pn-lista">' + (S.d.bairros.map(function (b) {
        return '<div class="pn-cat"><input class="in" value="' + esc(b.name) + '" maxlength="60" data-pn-bnome="' + b.id + '" aria-label="Bairro"><input class="in pn-taxa" inputmode="decimal" value="' + esc(String(b.fee).replace('.', ',')) + '" data-pn-btaxa="' + b.id + '" aria-label="Taxa">' +
          '<button type="button" class="chip" data-pn-bsalva="' + b.id + '">Salvar</button>' +
          '<button type="button" class="chip' + (b.active ? '' : ' on') + '" data-pn-bativa="' + b.id + '">' + (b.active ? 'Desativar' : 'Ativar') + '</button>' +
          '<button type="button" class="pn-link perigo" data-pn-bexclui="' + b.id + '">' + (S.confirma === 'b:' + b.id ? 'Confirmar exclusão' : 'Excluir') + '</button></div>';
      }).join('') || '<p class="em">Nenhum bairro cadastrado. Sem bairros, a entrega não aparece para o cliente.</p>') + '</div></section>';
  }

  function textoReserva(d) {
    d = Number(d);
    var quando = !(d >= 0) ? '' : d === 0 ? 'só para buscar hoje' : d === 1 ? 'buscar hoje ou amanhã' : 'buscar de hoje até daqui a ' + d + ' dias';
    return (quando ? 'O cliente pode escolher ' + quando + ' (só dias com a loja aberta). ' : '') + 'Se não buscar até o fechamento do dia escolhido, o pedido é cancelado e as peças voltam ao estoque.';
  }

  async function salvarEntrega(btn) {
    var o = S.edit.obj, dias = Number(o.reserva_dias), min = num(o.pedido_minimo);
    if (!Number.isInteger(dias) || dias < 0 || dias > 30) return aviso('O prazo da reserva precisa ser de 0 a 30 dias.', true);
    if (min !== null && (isNaN(min) || min < 0)) return aviso('Pedido mínimo inválido.', true);
    if (!o.retirada_ativa && !o.entrega_ativa) return aviso('Deixe pelo menos uma opção ligada (buscar na loja ou entrega).', true);
    btn.disabled = true; aviso('Salvando...');
    var r = await S.sb.from('site_config').update({ retirada_ativa: !!o.retirada_ativa, entrega_ativa: !!o.entrega_ativa, reserva_dias: dias, pedido_minimo: min || 0, pix_chave: o.pix_chave.trim(), pix_nome: o.pix_nome.trim(), updated_at: new Date().toISOString() }).eq('id', 1).select('id');
    btn.disabled = false;
    if (r.error || !r.data || !r.data.length) return aviso('Não foi possível salvar' + (r.error ? ': ' + erroTxt(r.error) : ' (sem permissão).'), true);
    S.edit = null;
    await carregar();
    aviso('Entrega e pagamento salvos.');
  }

  async function bairroAcao(tipo, id) {
    var r, sb = S.sb;
    if (tipo === 'novo') {
      var nome = ($('#pn-nbairro').value || '').trim(), taxa = num($('#pn-ntaxa').value || '0');
      if (nome.length < 2) return aviso('Digite o nome do bairro.', true);
      if (taxa === null || isNaN(taxa) || taxa < 0) return aviso('Taxa inválida.', true);
      if (S.d.bairros.some(function (b) { return b.name.toLowerCase() === nome.toLowerCase(); })) return aviso('Esse bairro já está na lista.', true);
      r = await sb.from('delivery_areas').insert({ name: nome, fee: taxa, active: true });
    } else if (tipo === 'salva') {
      var n2 = (S.root.querySelector('[data-pn-bnome="' + id + '"]').value || '').trim(), t2 = num(S.root.querySelector('[data-pn-btaxa="' + id + '"]').value);
      if (n2.length < 2 || t2 === null || isNaN(t2) || t2 < 0) return aviso('Confira o nome e a taxa do bairro.', true);
      r = await sb.from('delivery_areas').update({ name: n2, fee: t2 }).eq('id', id);
    } else if (tipo === 'ativa') {
      var b = S.d.bairros.find(function (x) { return x.id === id; });
      r = await sb.from('delivery_areas').update({ active: !b.active }).eq('id', id);
    } else if (tipo === 'exclui') {
      if (S.confirma !== 'b:' + id) { S.confirma = 'b:' + id; return render(); }
      S.confirma = null;
      r = await sb.from('delivery_areas').delete().eq('id', id);
    }
    if (r && r.error) return aviso('Não foi possível salvar: ' + erroTxt(r.error), true);
    var guardado = S.edit; await carregar(); S.edit = guardado; render();
    aviso('Bairros atualizados.');
  }

  /* ---------- PRODUTOS ---------- */
  function listaProdutos() {
    var q = S.q.trim().toLowerCase();
    var l = S.d.prod.filter(function (p) {
      if (S.st === 'ativos' && !p.active) return false;
      if (S.st === 'escondidos' && p.active) return false;
      return !q || (p.name + ' ' + (p.ref || '') + ' ' + catNome(p.category_id)).toLowerCase().indexOf(q) >= 0;
    });
    return '<div class="pn-barra"><input class="in" type="search" placeholder="Buscar por nome, código ou categoria" value="' + esc(S.q) + '" data-pn-busca="q" aria-label="Buscar produtos">' +
      '<select class="in" data-pn-filtro aria-label="Mostrar">' + [['ativos', 'À venda'], ['escondidos', 'Escondidos'], ['todos', 'Todos']].map(function (o) { return '<option value="' + o[0] + '"' + (S.st === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="btn red" data-pn="novo-produto">Cadastrar produto</button></div>' +
      '<p class="sm">' + l.length + (l.length === 1 ? ' produto' : ' produtos') + '</p>' +
      '<div class="pn-lista">' + (l.map(function (p) {
        var t = totalEst(p.id);
        return '<button type="button" class="pn-prod" data-pn-edita="' + p.id + '">' +
          '<span class="pn-th">' + (foto(p.photo_url || p.image_key) ? '<img src="' + esc(foto(p.photo_url || p.image_key)) + '" alt="" loading="lazy">' : '') + '</span>' +
          '<span class="pn-pi"><b>' + esc(p.name) + '</b><small>' + esc([p.ref, catNome(p.category_id), p.gender].filter(Boolean).join(' · ')) + '</small></span>' +
          '<span class="pn-pp">' + (p.compare_price ? '<s>' + brl(p.compare_price) + '</s>' : '') + brl(p.price) + '</span>' +
          '<span class="pn-tag' + (!p.active ? ' off' : t === 0 ? ' warn' : '') + '">' + (!p.active ? 'Escondido' : t === null ? 'Estoque livre' : t === 0 ? 'Esgotado' : t + ' un.') + '</span></button>';
      }).join('') || '<p class="em">Nenhum produto encontrado.</p>') + '</div>';
  }

  function editarProduto(id) {
    var p = id ? prodPorId(id) : null;
    var est = p ? estoqueDe(p.id) : {};
    var e = {};
    Object.keys(est).forEach(function (k) { e[k] = String(est[k]); });
    S.edit = {
      tipo: 'produto', obj: p ? {
        id: p.id, ref: p.ref || '', name: p.name || '', price: p.price != null ? Number(p.price).toFixed(2).replace('.', ',') : '',
        compare_price: p.compare_price ? Number(p.compare_price).toFixed(2).replace('.', ',') : '', gender: p.gender || 'Unissex',
        category_id: p.category_id || '', origin: p.origin || '', sizes: (p.sizes || []).join(', '), estoque: e,
        description: p.description || '', photo_url: p.photo_url || p.image_key || '', video_url: p.video_url || '',
        featured: !!p.featured, active: !!p.active, sort: p.sort || 0
      } : { id: null, ref: '', name: '', price: '', compare_price: '', gender: 'Unissex', category_id: '', origin: '', sizes: 'P, M, G, GG', estoque: {}, description: '', photo_url: '', video_url: '', featured: false, active: true, sort: 0 }
    };
    S.confirma = null; S.trocou = true;
    render();
  }

  var tamanhos = function (txt) { var vistos = {}; return String(txt || '').split(/[,;/\s]+/).map(function (t) { return t.trim().toUpperCase(); }).filter(function (t) { if (!t || vistos[t]) return false; vistos[t] = 1; return true; }); };

  function gradeEstoque(o) {
    var ts = tamanhos(o.sizes);
    if (!ts.length) return '<p class="sm">Informe os tamanhos para controlar o estoque.</p>';
    return '<div class="pn-est">' + ts.map(function (t) {
      return '<label><span>' + esc(t) + '</span><input class="in" type="number" min="0" max="100000" inputmode="numeric" placeholder="—" value="' + esc(o.estoque[t] != null ? o.estoque[t] : '') + '" data-pn-est="' + esc(t) + '" aria-label="Estoque do tamanho ' + esc(t) + '"></label>';
    }).join('') + '</div><p class="sm">Deixe em branco para não controlar o estoque daquele tamanho. Com 0, o tamanho some do site.</p>';
  }

  function formProduto() {
    var o = S.edit.obj, novo = !o.id;
    var cats = '<option value="">Sem categoria</option>' + S.d.cat.map(function (c) { return '<option value="' + c.id + '"' + (o.category_id === c.id ? ' selected' : '') + '>' + esc(c.name) + (c.active ? '' : ' (desativada)') + '</option>'; }).join('');
    var sel = function (k, ops) { return '<select class="in" data-k="' + k + '">' + ops.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (o[k] === x[0] ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select>'; };
    var inp = function (k, rot, extra) { return '<label class="fl">' + rot + '<input class="in" data-k="' + k + '" value="' + esc(o[k]) + '"' + (extra || '') + '></label>'; };
    return '<div class="pn-form">' +
      '<div class="pn-form-top"><button type="button" class="pn-link" data-pn="voltar">‹ Voltar para a lista</button><h3>' + (novo ? 'Cadastrar produto' : 'Editar produto') + '</h3></div>' +
      '<div class="pn-cols"><div>' + campoMidia('photo_url', o.photo_url, 'Foto principal', 'produtos', 'foto') +
      campoMidia('video_url', o.video_url, 'Vídeo (opcional)', 'produtos', 'video', true) + '</div><div>' +
      '<div class="g2">' + inp('name', 'Nome da peça', ' maxlength="120" required') + inp('ref', 'Código (etiqueta)', ' maxlength="30" placeholder="Em branco: gera sozinho"') +
      inp('price', 'Preço (R$)', ' inputmode="decimal" placeholder="129,90"') + inp('compare_price', 'Preço "de" (opcional)', ' inputmode="decimal" placeholder="199,90"') +
      '<label class="fl">Gênero' + sel('gender', [['Masculino', 'Masculino'], ['Feminino', 'Feminino'], ['Unissex', 'Unissex']]) + '</label>' +
      '<label class="fl">Categoria<select class="in" data-k="category_id">' + cats + '</select></label>' +
      '<label class="fl">Origem' + sel('origin', [['', 'Não informar'], ['Nacional', 'Nacional'], ['Importado', 'Importado']]) + '</label>' +
      inp('sizes', 'Tamanhos (separe por vírgula)', ' placeholder="P, M, G, GG" data-pn-tams') + '</div>' +
      '<h4>Estoque por tamanho</h4><div id="pn-estoque">' + gradeEstoque(o) + '</div>' +
      '<label class="fl">Descrição (opcional)<textarea class="in" rows="3" maxlength="1200" data-k="description">' + esc(o.description) + '</textarea></label>' +
      '<div class="pn-checks"><label><input type="checkbox" data-k="active"' + (o.active ? ' checked' : '') + '> À venda no site</label>' +
      '<label><input type="checkbox" data-k="featured"' + (o.featured ? ' checked' : '') + '> Destaque (aparece em Novidades da semana, na página inicial)</label></div>' +
      '<div class="pn-acoes"><button type="button" class="btn red" data-pn="salvar-produto">' + (novo ? 'Cadastrar produto' : 'Salvar alterações') + '</button>' +
      '<button type="button" class="btn ghost" data-pn="voltar">Cancelar</button>' +
      (novo ? '' : '<button type="button" class="pn-link perigo" data-pn="excluir-produto">' + (S.confirma === 'produto' ? 'Clique de novo para excluir' : 'Excluir produto') + '</button>') +
      '</div></div></div></div>';
  }

  async function salvarProduto(btn) {
    var o = S.edit.obj;
    var preco = num(o.price), de = num(o.compare_price);
    if (!o.name.trim()) return aviso('Informe o nome da peça.', true);
    if (preco === null || isNaN(preco) || preco < 0) return aviso('Informe um preço válido (ex.: 129,90).', true);
    if (isNaN(de)) return aviso('O preço "de" está inválido.', true);
    var ts = tamanhos(o.sizes), est = {};
    for (var i = 0; i < ts.length; i++) {
      var v = o.estoque[ts[i]];
      if (v === '' || v == null) continue;
      var n = Number(v);
      if (!Number.isInteger(n) || n < 0) return aviso('Estoque inválido no tamanho ' + ts[i] + '.', true);
      est[ts[i]] = n;
    }
    var p = {
      id: o.id, ref: o.ref, name: o.name.trim(), price: preco, compare_price: de, gender: o.gender, category_id: o.category_id || null,
      origin: o.origin, sizes: ts, estoque: est, description: o.description, photo_url: o.photo_url, video_url: o.video_url,
      featured: o.featured, active: o.active, sort: o.sort
    };
    btn.disabled = true; aviso('Salvando...');
    var r = await S.sb.rpc('brands_salvar_produto', { p: p });
    btn.disabled = false;
    if (r.error) return aviso('Não foi possível salvar: ' + erroTxt(r.error), true);
    S.edit = null; S.sec = 'produtos';
    await carregar();
    aviso('Produto salvo. Ele aparece no site quando a página for atualizada.');
  }

  async function excluirProduto() {
    if (S.confirma !== 'produto') { S.confirma = 'produto'; return render(); }
    var r = await S.sb.from('products').delete().eq('id', S.edit.obj.id);
    if (r.error) {
      S.confirma = null; render();
      return aviso('Esse produto já aparece em pedidos e não pode ser apagado. Desmarque "À venda no site" para escondê-lo.', true);
    }
    S.edit = null; S.confirma = null;
    await carregar();
    aviso('Produto excluído.');
  }

  /* ---------- COLEÇÕES ---------- */
  function listaColecoes() {
    return '<div class="pn-barra"><p class="sm">As coleções aparecem em "Explorar" na página inicial, na ordem abaixo.</p><button type="button" class="btn red" data-pn="nova-colecao">Nova coleção</button></div>' +
      '<div class="pn-cols-grid">' + (S.d.col.map(function (c) {
        var nl = S.d.looks.filter(function (l) { return l.collection_id === c.id; }).length;
        return '<button type="button" class="pn-col" data-pn-col="' + c.id + '"><span class="pn-col-img">' + (c.cover_url ? '<img src="' + esc(foto(c.cover_url)) + '" alt="" loading="lazy" style="object-position:' + esc(c.focus || '50% 50%') + '">' : '') + '</span>' +
          '<span class="pn-col-t"><b>' + esc(c.name) + '</b><small>' + nl + (nl === 1 ? ' look' : ' looks') + ' · ' + (c.published ? 'No site' : 'Escondida') + '</small></span></button>';
      }).join('') || '<p class="em">Nenhuma coleção ainda.</p>') + '</div>';
  }

  function editarColecao(id) {
    var c = id ? S.d.col.find(function (x) { return x.id === id; }) : null;
    var looks = c ? S.d.looks.filter(function (l) { return l.collection_id === c.id; }).sort(function (a, b) { return a.sort - b.sort; }).map(function (l) {
      return { photo_url: l.photo_url, gender: l.gender || '', products: S.d.li.filter(function (x) { return x.look_id === l.id; }).sort(function (a, b) { return a.sort - b.sort; }).map(function (x) { return x.product_id; }) };
    }) : [];
    S.edit = {
      tipo: 'colecao', slugManual: !!c, obj: c ? {
        id: c.id, name: c.name, slug: c.slug, tagline: c.tagline || '', description: c.description || '', cover_url: c.cover_url || '',
        video_url: c.video_url || '', video_mobile_url: c.video_mobile_url || '', poster_url: c.poster_url || '', extra_images: c.extra_images || [],
        focus: c.focus || '50% 50%', sort: c.sort || 0, published: !!c.published, featured: !!c.featured, looks: looks
      } : { id: null, name: '', slug: '', tagline: '', description: '', cover_url: '', video_url: '', video_mobile_url: '', poster_url: '', extra_images: [], focus: '50% 50%', sort: S.d.col.length + 1, published: true, featured: false, looks: [] }
    };
    S.confirma = null; S.trocou = true;
    render();
  }

  function formColecao() {
    var o = S.edit.obj, novo = !o.id;
    var opcoes = S.d.prod.filter(function (p) { return p.active; }).map(function (p) { return '<option value="' + esc((p.ref || '') + ' · ' + p.name) + '"></option>'; }).join('');
    var looks = o.looks.map(function (l, i) {
      var pecas = l.products.map(function (id, j) {
        var p = prodPorId(id);
        return p ? '<span class="pn-chip">' + esc(p.ref || '') + ' · ' + esc(p.name) + '<button type="button" aria-label="Tirar ' + esc(p.name) + ' do look" data-pn-tirapeca="' + i + '.' + j + '">×</button></span>' : '';
      }).join('');
      return '<div class="pn-look"><div class="pn-look-top"><b>Look ' + (i + 1) + '</b><span>' +
        '<button type="button" class="pn-link" data-pn-move="' + i + '.-1"' + (i ? '' : ' disabled') + ' aria-label="Subir look">↑</button>' +
        '<button type="button" class="pn-link" data-pn-move="' + i + '.1"' + (i < o.looks.length - 1 ? '' : ' disabled') + ' aria-label="Descer look">↓</button>' +
        '<button type="button" class="pn-link perigo" data-pn-tiralook="' + i + '">Remover look</button></span></div>' +
        campoMidia('looks.' + i + '.photo_url', l.photo_url, 'Foto do look', 'colecoes', 'foto') +
        '<label class="fl">Para quem<select class="in" data-k="looks.' + i + '.gender"><option value="">Todos</option><option value="m"' + (l.gender === 'm' ? ' selected' : '') + '>Masculino</option><option value="f"' + (l.gender === 'f' ? ' selected' : '') + '>Feminino</option></select></label>' +
        '<div class="pn-pecas">' + (pecas || '<small class="sm">Nenhuma peça neste look ainda.</small>') + '</div>' +
        '<div class="pn-addpeca"><input class="in" list="pn-prods" placeholder="Digite o código ou o nome da peça" data-pn-busca-peca="' + i + '" aria-label="Adicionar peça ao look ' + (i + 1) + '"><button type="button" class="btn ghost" data-pn-addpeca="' + i + '">Adicionar</button></div></div>';
    }).join('');
    var inp = function (k, rot, extra) { return '<label class="fl">' + rot + '<input class="in" data-k="' + k + '" value="' + esc(o[k]) + '"' + (extra || '') + '></label>'; };
    return '<div class="pn-form"><datalist id="pn-prods">' + opcoes + '</datalist>' +
      '<div class="pn-form-top"><button type="button" class="pn-link" data-pn="voltar">‹ Voltar para as coleções</button><h3>' + (novo ? 'Nova coleção' : 'Editar coleção') + '</h3></div>' +
      '<div class="pn-cols"><div>' + campoMidia('cover_url', o.cover_url, 'Capa', 'colecoes', 'foto') +
      '<label class="fl">Parte da capa que aparece<select class="in" data-k="focus">' + FOCOS.map(function (f) { return '<option value="' + f[0] + '"' + (o.focus === f[0] ? ' selected' : '') + '>' + f[1] + '</option>'; }).join('') + '</select></label>' +
      campoMidia('video_url', o.video_url, 'Vídeo da coleção (opcional)', 'colecoes', 'video', true) + '</div><div>' +
      '<div class="g2">' + inp('name', 'Nome', ' maxlength="80" data-pn-nomecol') + inp('slug', 'Endereço no site', ' maxlength="60" data-pn-slug') +
      inp('tagline', 'Linha pequena (opcional)', ' maxlength="60" placeholder="Brands Outlet Joinville"') + inp('sort', 'Ordem', ' type="number" min="0" max="999"') + '</div>' +
      '<p class="sm">Link: <b>#colecao/' + esc(o.slug || '...') + '</b></p>' +
      '<label class="fl">Descrição<textarea class="in" rows="3" maxlength="600" data-k="description">' + esc(o.description) + '</textarea></label>' +
      '<div class="pn-checks"><label><input type="checkbox" data-k="published"' + (o.published ? ' checked' : '') + '> Mostrar no site</label>' +
      '<label><input type="checkbox" data-k="featured"' + (o.featured ? ' checked' : '') + '> Destaque</label></div></div></div>' +
      '<h4>Looks</h4><p class="sm">Cada look é uma foto com as peças que aparecem nela. As peças precisam estar cadastradas em Produtos.</p>' +
      '<div class="pn-looks">' + looks + '</div>' +
      '<button type="button" class="btn ghost" data-pn="novo-look">Adicionar look</button>' +
      '<div class="pn-acoes"><button type="button" class="btn red" data-pn="salvar-colecao">' + (novo ? 'Criar coleção' : 'Salvar coleção') + '</button>' +
      '<button type="button" class="btn ghost" data-pn="voltar">Cancelar</button>' +
      (novo ? '' : '<button type="button" class="pn-link perigo" data-pn="excluir-colecao">' + (S.confirma === 'colecao' ? 'Clique de novo para excluir' : 'Excluir coleção') + '</button>') +
      '</div></div>';
  }

  async function salvarColecao(btn) {
    var o = S.edit.obj;
    if (o.name.trim().length < 2) return aviso('Informe o nome da coleção.', true);
    o.slug = slugify(o.slug || o.name);
    if (!o.slug) return aviso('Informe o endereço da coleção.', true);
    var vazio = o.looks.findIndex(function (l) { return !l.photo_url || !l.products.length; });
    if (vazio >= 0) return aviso('O look ' + (vazio + 1) + ' precisa de foto e de pelo menos uma peça.', true);
    var c = JSON.parse(JSON.stringify(o));
    c.sort = Number(c.sort) || 0;
    c.poster_url = c.poster_url || c.cover_url;
    btn.disabled = true; aviso('Salvando...');
    var r = await S.sb.rpc('brands_salvar_colecao', { c: c });
    btn.disabled = false;
    if (r.error) return aviso('Não foi possível salvar: ' + erroTxt(r.error), true);
    S.edit = null; S.sec = 'colecoes';
    await carregar();
    aviso('Coleção salva. Ela aparece no site quando a página for atualizada.');
  }

  async function excluirColecao() {
    if (S.confirma !== 'colecao') { S.confirma = 'colecao'; return render(); }
    var r = await S.sb.from('collections').delete().eq('id', S.edit.obj.id);
    if (r.error) return aviso('Não foi possível excluir: ' + erroTxt(r.error), true);
    S.edit = null; S.confirma = null;
    await carregar();
    aviso('Coleção excluída. As peças continuam cadastradas em Produtos.');
  }

  function addPeca(i) {
    var campo = S.root.querySelector('[data-pn-busca-peca="' + i + '"]');
    var t = (campo && campo.value || '').trim().toLowerCase();
    if (!t) return;
    var ref = t.split(' · ')[0];
    var p = S.d.prod.find(function (x) { return (x.ref || '').toLowerCase() === ref; }) ||
      S.d.prod.find(function (x) { return x.name.toLowerCase() === t; }) ||
      S.d.prod.filter(function (x) { return (x.ref + ' ' + x.name).toLowerCase().indexOf(t) >= 0; })[0];
    if (!p) return aviso('Peça não encontrada. Cadastre-a primeiro em Produtos.', true);
    var l = S.edit.obj.looks[i];
    if (l.products.indexOf(p.id) < 0) l.products.push(p.id);
    render();
    var c = S.root.querySelector('[data-pn-busca-peca="' + i + '"]'); if (c) c.focus();
  }

  /* ---------- CATEGORIAS ---------- */
  function categorias() {
    return '<div class="pn-barra"><input class="in" id="pn-novacat" placeholder="Nome da nova categoria (ex.: Jaquetas)" maxlength="40" aria-label="Nova categoria"><button type="button" class="btn red" data-pn="nova-cat">Adicionar</button></div>' +
      '<div class="pn-lista">' + (S.d.cat.map(function (c) {
        var n = S.d.prod.filter(function (p) { return p.category_id === c.id; }).length;
        return '<div class="pn-cat"><input class="in" value="' + esc(c.name) + '" maxlength="40" data-pn-catnome="' + c.id + '" aria-label="Nome da categoria">' +
          '<small>' + n + (n === 1 ? ' produto' : ' produtos') + '</small>' +
          '<button type="button" class="chip" data-pn-catsalva="' + c.id + '">Salvar nome</button>' +
          '<button type="button" class="chip' + (c.active ? '' : ' on') + '" data-pn-catativa="' + c.id + '">' + (c.active ? 'Esconder' : 'Mostrar') + '</button>' +
          '<button type="button" class="pn-link perigo" data-pn-catexclui="' + c.id + '">' + (S.confirma === 'cat:' + c.id ? 'Confirmar exclusão' : 'Excluir') + '</button></div>';
      }).join('') || '<p class="em">Nenhuma categoria.</p>') + '</div>';
  }

  async function catAcao(tipo, id) {
    var sb = S.sb, r;
    if (tipo === 'nova') {
      var nome = ($('#pn-novacat').value || '').trim();
      if (nome.length < 2) return aviso('Digite o nome da categoria.', true);
      if (S.d.cat.some(function (c) { return c.name.toLowerCase() === nome.toLowerCase(); })) return aviso('Essa categoria já existe.', true);
      r = await sb.from('categories').insert({ name: nome, slug: slugify(nome), active: true });
    } else if (tipo === 'nome') {
      var v = (S.root.querySelector('[data-pn-catnome="' + id + '"]').value || '').trim();
      if (v.length < 2) return aviso('Nome muito curto.', true);
      r = await sb.from('categories').update({ name: v, slug: slugify(v) }).eq('id', id);
    } else if (tipo === 'ativa') {
      var c = S.d.cat.find(function (x) { return x.id === id; });
      r = await sb.from('categories').update({ active: !c.active }).eq('id', id);
    } else if (tipo === 'exclui') {
      if (S.confirma !== 'cat:' + id) { S.confirma = 'cat:' + id; return render(); }
      S.confirma = null;
      if (S.d.prod.some(function (p) { return p.category_id === id; })) { render(); return aviso('Essa categoria tem produtos. Mude a categoria deles antes, ou use "Esconder".', true); }
      r = await sb.from('categories').delete().eq('id', id);
    }
    if (r && r.error) return aviso('Não foi possível salvar: ' + erroTxt(r.error), true);
    await carregar();
    aviso('Categorias atualizadas.');
  }

  /* ---------- INÍCIO DO SITE (admin) ---------- */
  function inicio() {
    var c = S.edit && S.edit.tipo === 'inicio' ? S.edit.obj : null;
    if (!c) {
      var conf = S.d.conf, ch = conf.category_heroes || {};
      var bloco = function (k) { var h = ch[k] || {}; return { video: h.video || '', poster: h.poster || '', foco: h.foco || '50% 50%' }; };
      var num = function (v) { return v == null ? '' : String(v).replace('.', ','); };
      S.edit = { tipo: 'inicio', obj: {
        hero_mode: conf.hero_mode === 'vitrine' ? 'vitrine' : 'video',
        hero_video_url: conf.hero_video_url || '', hero_video_mobile_url: conf.hero_video_mobile_url || '', hero_poster_url: conf.hero_poster_url || '',
        cats: { todos: bloco('todos'), masculino: bloco('masculino'), feminino: bloco('feminino') },
        slides: (S.d.slides || []).map(function (s) {
          return { id: s.id, product_id: s.product_id || '', name: s.name || '', description: s.description || '', price: num(s.price), compare_price: num(s.compare_price),
            media_url: s.media_url || '', thumb_url: s.thumb_url || '', color_from: s.color_from || '#93664a', color_to: s.color_to || '#3b2418', theme: s.theme || 'escuro', active: !!s.active };
        })
      } };
      c = S.edit.obj;
    }
    var cat = function (k, nome) {
      return '<div class="pn-bloco"><h4>' + nome + '</h4><div class="pn-cols">' +
        campoMidia('cats.' + k + '.video', c.cats[k].video, 'Vídeo do topo', 'site', 'video', true) +
        campoMidia('cats.' + k + '.poster', c.cats[k].poster, 'Foto (aparece enquanto o vídeo carrega)', 'site', 'foto') + '</div></div>';
    };
    var modo = function (v, tit, txt) {
      return '<label class="pn-modo' + (c.hero_mode === v ? ' on' : '') + '"><input type="radio" name="hero_mode" value="' + v + '" data-k="hero_mode"' + (c.hero_mode === v ? ' checked' : '') + '><b>' + tit + '</b><small>' + txt + '</small></label>';
    };
    var opcoes = '<option value="">Sem peça ligada (não mostra botão de comprar)</option>' + S.d.prod.filter(function (x) { return x.active; }).map(function (x) {
      return '<option value="' + x.id + '">' + esc(x.name) + (x.ref ? ' (' + esc(x.ref) + ')' : '') + '</option>';
    }).join('');
    var slide = function (s, i) {
      var pre = 'slides.' + i + '.';
      var o = opcoes.replace('value="' + s.product_id + '"', 'value="' + s.product_id + '" selected');
      return '<div class="pn-slide' + (s.active ? '' : ' off') + '"><div class="pn-slide-top"><b>Peça ' + (i + 1) + '</b>' +
        '<label class="pn-chk"><input type="checkbox" data-k="' + pre + 'active"' + (s.active ? ' checked' : '') + '> Mostrar no site</label>' +
        '<span class="pn-slide-ac"><button type="button" class="pn-link" data-pn-smove="' + i + '.-1"' + (i === 0 ? ' disabled' : '') + '>Subir</button>' +
        '<button type="button" class="pn-link" data-pn-smove="' + i + '.1"' + (i === c.slides.length - 1 ? ' disabled' : '') + '>Descer</button>' +
        '<button type="button" class="pn-link" data-pn-stira="' + i + '">Remover</button></span></div>' +
        '<div class="g2"><label class="fl">Nome que aparece<input class="in" maxlength="120" data-k="' + pre + 'name" value="' + esc(s.name) + '"></label>' +
        '<label class="fl">Peça do catálogo (liga o botão "Ver a peça")<select class="in" data-k="' + pre + 'product_id">' + o + '</select></label></div>' +
        '<label class="fl">Descrição curta (opcional)<textarea class="in" rows="2" maxlength="300" data-k="' + pre + 'description">' + esc(s.description) + '</textarea></label>' +
        '<div class="g2"><label class="fl">Preço (vazio = preço da peça ligada)<input class="in" inputmode="decimal" data-k="' + pre + 'price" value="' + esc(s.price) + '" placeholder="Ex.: 289,90"></label>' +
        '<label class="fl">Preço antigo, riscado (opcional)<input class="in" inputmode="decimal" data-k="' + pre + 'compare_price" value="' + esc(s.compare_price) + '" placeholder="Ex.: 399,90"></label></div>' +
        '<div class="pn-cols">' + campoMidia(pre + 'media_url', s.media_url, 'Foto da peça em tela cheia', 'site', 'foto', true) +
        campoMidia(pre + 'thumb_url', s.thumb_url, 'Miniatura recortada (opcional)', 'site', 'foto', true) + '</div>' +
        '<div class="g2"><div class="pn-cores"><label class="fl">Cor clara do fundo<input type="color" data-k="' + pre + 'color_from" value="' + esc(s.color_from) + '"></label>' +
        '<label class="fl">Cor escura do fundo<input type="color" data-k="' + pre + 'color_to" value="' + esc(s.color_to) + '"></label></div>' +
        '<label class="fl">Cor dos textos<select class="in" data-k="' + pre + 'theme"><option value="escuro"' + (s.theme === 'escuro' ? ' selected' : '') + '>Texto branco (fundo escuro)</option><option value="claro"' + (s.theme === 'claro' ? ' selected' : '') + '>Texto escuro (fundo claro)</option></select></label></div></div>';
    };
    return '<section class="pn-bloco"><h3>O que aparece no topo da página inicial</h3><p class="sm">Escolha um dos dois. Depois de salvar, atualize o site para ver.</p>' +
      '<div class="pn-modos">' + modo('video', 'Vídeo', 'Vídeo de fundo com o nome BRANDS por cima.') + modo('vitrine', 'Vitrine 3D', 'Peças em tela cheia, com setas e transição em 3D.') + '</div></section>' +
      '<section class="pn-bloco"><h3>Peças da vitrine 3D</h3><p class="sm">Cada peça é uma tela. A foto ideal tem <b>1920×1080</b>, com a peça parada no centro (uns 60% da altura) sobre um degradê da cor dela. As duas cores abaixo preenchem as bordas no celular e a transição. Só aparecem as peças marcadas em "Mostrar no site".</p>' +
      (c.slides.length ? c.slides.map(slide).join('') : '<p class="em">Nenhuma peça ainda. Clique em "Adicionar peça".</p>') +
      '<div class="pn-acoes"><button type="button" class="btn ghost" data-pn="nova-slide">Adicionar peça</button></div></section>' +
      '<section class="pn-bloco"><h3>Vídeo da página inicial</h3><p class="sm">É o vídeo de fundo do topo do site, com o nome BRANDS por cima.</p>' +
      '<div class="pn-cols">' + campoMidia('hero_video_url', c.hero_video_url, 'Vídeo (computador e celular)', 'site', 'video') +
      campoMidia('hero_poster_url', c.hero_poster_url, 'Foto de espera', 'site', 'foto') + '</div>' +
      campoMidia('hero_video_mobile_url', c.hero_video_mobile_url, 'Vídeo vertical só para celular (opcional)', 'site', 'video', true) + '</section>' +
      '<section class="pn-bloco"><h3>Vídeos das páginas de categorias</h3><p class="sm">Aparecem no topo de Todas as peças, Masculino e Feminino.</p>' +
      cat('todos', 'Todas as peças') + cat('masculino', 'Masculino') + cat('feminino', 'Feminino') + '</section>' +
      '<div class="pn-acoes"><button type="button" class="btn red" data-pn="salvar-inicio">Salvar início do site</button><button type="button" class="btn ghost" data-pn="desfazer">Desfazer alterações</button></div>';
  }

  async function salvarInicio(btn) {
    var o = S.edit.obj;
    var preco = function (v) { var t = String(v == null ? '' : v).trim().replace(/\./g, '').replace(',', '.'); return t === '' ? null : Number(t); };
    var vitrine = o.slides.filter(function (s) { return s.active; });
    if (o.hero_mode === 'video' && !o.hero_video_url) return aviso('O início precisa de um vídeo.', true);
    if (o.hero_mode === 'vitrine' && !vitrine.some(function (s) { return s.media_url; })) return aviso('Para usar a vitrine 3D, deixe pelo menos uma peça com foto marcada em "Mostrar no site".', true);
    for (var n = 0; n < o.slides.length; n++) {
      var s0 = o.slides[n];
      if (s0.name.trim().length < 2) return aviso('A peça ' + (n + 1) + ' da vitrine precisa de um nome.', true);
      if (s0.active && !s0.media_url) return aviso('A peça ' + (n + 1) + ' da vitrine está marcada para aparecer, mas ainda não tem foto.', true);
      var p1 = preco(s0.price), p2 = preco(s0.compare_price);
      if ((p1 !== null && !(p1 >= 0)) || (p2 !== null && !(p2 >= 0))) return aviso('Confira os preços da peça ' + (n + 1) + ' da vitrine (use só números, ex.: 289,90).', true);
    }
    var ch = {};
    Object.keys(o.cats).forEach(function (k) {
      var antigo = (S.d.conf.category_heroes || {})[k] || {};
      ch[k] = { video: o.cats[k].video, videoMobile: o.cats[k].video === antigo.video ? (antigo.videoMobile || '') : '', poster: o.cats[k].poster, foco: antigo.foco || o.cats[k].foco };
    });
    btn.disabled = true; aviso('Salvando...');
    var r = await S.sb.from('site_config').update({ hero_mode: o.hero_mode, hero_video_url: o.hero_video_url, hero_video_mobile_url: o.hero_video_mobile_url, hero_poster_url: o.hero_poster_url, category_heroes: ch, updated_at: new Date().toISOString() }).eq('id', 1).select('id');
    if (r.error || !r.data || !r.data.length) { btn.disabled = false; return aviso('Não foi possível salvar' + (r.error ? ': ' + erroTxt(r.error) : ' (sem permissão).'), true); }
    /* vitrine: apaga as removidas, atualiza as que já existiam e cria as novas */
    var mantidos = o.slides.filter(function (s) { return s.id; }).map(function (s) { return s.id; });
    var apagar = (S.d.slides || []).filter(function (s) { return mantidos.indexOf(s.id) < 0; }).map(function (s) { return s.id; });
    var falha = null;
    if (apagar.length) { var d = await S.sb.from('hero_slides').delete().in('id', apagar); if (d.error) falha = d.error; }
    for (var i = 0; i < o.slides.length && !falha; i++) {
      var s = o.slides[i];
      var linha = { product_id: s.product_id || null, name: s.name.trim(), description: s.description.trim(), price: preco(s.price), compare_price: preco(s.compare_price),
        media_url: s.media_url, media_type: 'foto', thumb_url: s.thumb_url, color_from: s.color_from, color_to: s.color_to, theme: s.theme, sort: i + 1, active: !!s.active };
      var w = s.id ? await S.sb.from('hero_slides').update(linha).eq('id', s.id) : await S.sb.from('hero_slides').insert(linha);
      if (w.error) falha = w.error;
    }
    btn.disabled = false;
    if (falha) { await carregar(); return aviso('O início foi salvo, mas a vitrine deu erro: ' + erroTxt(falha), true); }
    S.edit = null;
    await carregar();
    aviso('Início do site salvo. Atualize a página do site para ver.');
  }

  /* ---------- TEXTOS E FOTOS (admin) ---------- */
  /* fotos fixas do site (as chaves são as mesmas do app.js) */
  var FOTOS = [['couple', 'Novidades (banner) e categoria Novidades'], ['sand', 'Início (foto do meio) e Cashback'], ['linen_f', 'Início (foto da esquerda)'], ['linen_m', 'Início (foto da direita)'],
    ['brown_m', 'Bastidores: Por trás da foto'], ['bandana', 'Bastidores: Influencers'], ['satin', 'Bastidores: Canais'], ['denim', 'Looks: jeans'], ['jungle_m', 'Looks: camisa clara'], ['tee_m', 'Looks: verão'], ['tex', 'Textura de fundo']];

  function textos() {
    if (!S.edit || S.edit.tipo !== 'textos') {
      var c = S.d.conf, cp = c.campanha || {};
      S.edit = { tipo: 'textos', obj: { t: Object.assign({}, c.textos || {}), fotos: Object.assign({}, c.fotos || {}), faixa_rolante: c.faixa_rolante || '',
        campanha: { titulo: cp.titulo || '', subtitulo: cp.subtitulo || '', nota: cp.nota || '', masculino: cp.masculino || '', feminino: cp.feminino || '' } }, q: '' };
    }
    var o = S.edit.obj, P = window.BRANDS_TEXTOS_PADRAO || {}, q = (S.edit.q || '').toLowerCase();
    var grupos = {};
    Object.keys(P).forEach(function (k) {
      var d = P[k];
      if (q && (d.texto + ' ' + (o.t[k] || '') + ' ' + d.pagina).toLowerCase().indexOf(q) < 0) return;
      (grupos[d.pagina] = grupos[d.pagina] || []).push(k);
    });
    var campo = function (k) {
      var d = P[k], longo = d.texto.length > 60;
      return '<label class="fl pn-txt">' + esc(d.texto.length > 70 ? d.texto.slice(0, 70) + '…' : d.texto) +
        (longo ? '<textarea class="in" rows="2" data-k="t.' + k + '" placeholder="' + esc(d.texto) + '">' + esc(o.t[k] || '') + '</textarea>'
          : '<input class="in" data-k="t.' + k + '" placeholder="' + esc(d.texto) + '" value="' + esc(o.t[k] || '') + '">') + '</label>';
    };
    var temTextos = Object.keys(P).length;
    return '<p class="sm">Escreva só o que quiser trocar. Campo vazio = continua o texto atual (aparece em cinza). Depois clique em Salvar e atualize o site.</p>' +
      '<div class="pn-acoes"><button type="button" class="btn red" data-pn="salvar-textos">Salvar textos e fotos</button><button type="button" class="btn ghost" data-pn="desfazer">Desfazer alterações</button></div>' +
      '<section class="pn-bloco"><h3>Campanha da semana</h3><p class="sm">Aparece na página Novidades. Uma peça por linha, no formato <b>Nome | preço</b> (ex.: Camisetas nacionais | 49,99). Sem título, fica a campanha que já estava no site.</p>' +
      '<div class="g2"><label class="fl">Título<input class="in" data-k="campanha.titulo" maxlength="80" value="' + esc(o.campanha.titulo) + '"></label>' +
      '<label class="fl">Linha de baixo (datas, condições)<input class="in" data-k="campanha.subtitulo" maxlength="120" value="' + esc(o.campanha.subtitulo) + '"></label>' +
      '<label class="fl">Masculino<textarea class="in" rows="5" data-k="campanha.masculino">' + esc(o.campanha.masculino) + '</textarea></label>' +
      '<label class="fl">Feminino<textarea class="in" rows="5" data-k="campanha.feminino">' + esc(o.campanha.feminino) + '</textarea></label></div>' +
      '<label class="fl">Observação (letra pequena)<input class="in" data-k="campanha.nota" maxlength="160" value="' + esc(o.campanha.nota) + '"></label></section>' +
      '<section class="pn-bloco"><h3>Faixa que passa na página inicial</h3><label class="fl">Frases separadas por ✦ (vazio = as frases atuais)<input class="in" data-k="faixa_rolante" maxlength="200" value="' + esc(o.faixa_rolante) + '" placeholder="Novidades toda semana ✦ Cashback de 15% na próxima compra ✦ Moda de marca com preço de outlet"></label></section>' +
      '<section class="pn-bloco"><h3>Fotos do site</h3><p class="sm">Fotos fixas das páginas. As das peças e coleções ficam em Produtos e Coleções.</p><div class="pn-fotos">' +
      FOTOS.map(function (f) { var atual = o.fotos[f[0]] || (typeof IMG !== 'undefined' ? IMG[f[0]] : ''); return campoMidia('fotos.' + f[0], atual, f[1], 'site', 'foto', !!o.fotos[f[0]]); }).join('') + '</div></section>' +
      '<section class="pn-bloco"><h3>Textos das páginas</h3>' + (temTextos ?
        '<div class="pn-barra"><input class="in" type="search" placeholder="Procurar um texto (ex.: cashback, endereço)" value="' + esc(S.edit.q || '') + '" data-pn-tq aria-label="Procurar texto"></div><div id="pn-txts">' +
        Object.keys(grupos).map(function (g) { return '<h4>' + esc(g) + '</h4><div class="pn-txt-grade">' + grupos[g].map(campo).join('') + '</div>'; }).join('') + '</div>'
        : '<p class="em">Atualize a página para carregar os textos do site.</p>') + '</section>' +
      '<div class="pn-acoes"><button type="button" class="btn red" data-pn="salvar-textos">Salvar textos e fotos</button></div>';
  }

  async function salvarTextos(btn) {
    var o = S.edit.obj, t = {}, f = {};
    Object.keys(o.t).forEach(function (k) { var v = String(o.t[k] || '').trim(); if (v) t[k] = v.slice(0, 600); });
    Object.keys(o.fotos).forEach(function (k) { if (o.fotos[k]) f[k] = o.fotos[k]; });
    var cp = o.campanha, campanha = cp.titulo.trim() ? { titulo: cp.titulo.trim(), subtitulo: cp.subtitulo.trim(), nota: cp.nota.trim(), masculino: cp.masculino.trim(), feminino: cp.feminino.trim() } : null;
    btn.disabled = true; aviso('Salvando...');
    var r = await S.sb.from('site_config').update({ textos: t, fotos: f, campanha: campanha, faixa_rolante: String(o.faixa_rolante || '').trim(), updated_at: new Date().toISOString() }).eq('id', 1).select('id');
    btn.disabled = false;
    if (r.error || !r.data || !r.data.length) return aviso('Não foi possível salvar' + (r.error ? ': ' + erroTxt(r.error) : ' (sem permissão).'), true);
    S.edit = null;
    await carregar();
    aviso('Textos e fotos salvos. Atualize a página do site para ver.');
  }

  /* ---------- LOJA E HORÁRIOS (admin) ---------- */
  function loja() {
    if (!S.edit || S.edit.tipo !== 'loja') {
      var conf = S.d.conf, h = {};
      (conf.hours || []).forEach(function (x) { h[x.dia] = x; });
      S.edit = {
        tipo: 'loja', obj: {
          whatsapp: conf.whatsapp || '', top_strip: conf.top_strip || '', instagram: conf.instagram || '', tiktok: conf.tiktok || '', address: conf.address || '',
          dias: DIAS.map(function (d) { var x = h[d[0]]; return { dia: d[0], aberto: !!(x && !x.fechado), abre: x && x.abre || '09:30', fecha: x && x.fecha || '18:30' }; }),
          esp: (conf.special_hours || []).map(function (x) { return { data: x.data, fechado: !!x.fechado, abre: x.abre || '09:00', fecha: x.fecha || '18:00' }; })
        }
      };
    }
    var o = S.edit.obj;
    return '<section class="pn-bloco"><h3>Contato e faixa do topo</h3><div class="g2">' +
      '<label class="fl">WhatsApp da loja (só números, com 55 e DDD)<input class="in" data-k="whatsapp" inputmode="numeric" maxlength="13" value="' + esc(o.whatsapp) + '" placeholder="5547991404861"></label>' +
      '<label class="fl">Faixa do topo (separe as frases com ✦; vazia = a faixa some)<input class="in" data-k="top_strip" maxlength="160" value="' + esc(o.top_strip) + '"></label>' +
      '<label class="fl">Endereço da loja (aparece nos pedidos e no mapa)<input class="in" data-k="address" maxlength="160" value="' + esc(o.address) + '"></label>' +
      '<label class="fl">Instagram (usuário, sem @)<input class="in" data-k="instagram" maxlength="40" value="' + esc(o.instagram) + '" placeholder="brandsoutletjv"></label>' +
      '<label class="fl">TikTok (usuário, sem @)<input class="in" data-k="tiktok" maxlength="40" value="' + esc(o.tiktok) + '" placeholder="brandsoutletje"></label></div></section>' +
      '<section class="pn-bloco"><h3>Horário de funcionamento</h3><div class="pn-dias">' + o.dias.map(function (d, i) {
        return '<div class="pn-dia"><label><input type="checkbox" data-k="dias.' + i + '.aberto"' + (d.aberto ? ' checked' : '') + '> ' + DIAS[i][1] + '</label>' +
          (d.aberto ? '<input class="in" type="time" data-k="dias.' + i + '.abre" value="' + esc(d.abre) + '" aria-label="Abre"><span>às</span><input class="in" type="time" data-k="dias.' + i + '.fecha" value="' + esc(d.fecha) + '" aria-label="Fecha">' : '<em>Fechado</em>') + '</div>';
      }).join('') + '</div></section>' +
      '<section class="pn-bloco"><h3>Datas especiais</h3><p class="sm">Feriados, Black Friday, Natal... Valem só no dia marcado. Datas que já passaram somem do site sozinhas.</p>' +
      '<div class="pn-dias">' + o.esp.map(function (x, i) {
        return '<div class="pn-dia"><input class="in" type="date" data-k="esp.' + i + '.data" value="' + esc(x.data) + '" aria-label="Data">' +
          '<label><input type="checkbox" data-k="esp.' + i + '.fechado"' + (x.fechado ? ' checked' : '') + '> Fechado</label>' +
          (x.fechado ? '' : '<input class="in" type="time" data-k="esp.' + i + '.abre" value="' + esc(x.abre) + '" aria-label="Abre"><span>às</span><input class="in" type="time" data-k="esp.' + i + '.fecha" value="' + esc(x.fecha) + '" aria-label="Fecha">') +
          '<button type="button" class="pn-link perigo" data-pn-tiraesp="' + i + '">Remover</button></div>';
      }).join('') + '</div><button type="button" class="btn ghost" data-pn="nova-data">Adicionar data</button></section>' +
      '<div class="pn-acoes"><button type="button" class="btn red" data-pn="salvar-loja">Salvar loja e horários</button><button type="button" class="btn ghost" data-pn="desfazer">Desfazer alterações</button></div>';
  }

  async function salvarLoja(btn) {
    var o = S.edit.obj;
    var w = String(o.whatsapp).replace(/\D/g, '');
    if (!/^55\d{10,11}$/.test(w)) return aviso('WhatsApp inválido. Use 55 + DDD + número, só números (ex.: 5547991404861).', true);
    var dias = [];
    for (var i = 0; i < o.dias.length; i++) {
      var d = o.dias[i];
      if (!d.aberto) continue;
      if (!d.abre || !d.fecha || d.abre >= d.fecha) return aviso('Confira o horário de ' + DIAS[i][1] + ': a abertura precisa ser antes do fechamento.', true);
      dias.push({ dia: d.dia, abre: d.abre, fecha: d.fecha });
    }
    if (!dias.length) return aviso('Marque pelo menos um dia aberto.', true);
    var esp = [], vistas = {};
    for (var j = 0; j < o.esp.length; j++) {
      var x = o.esp[j];
      if (!x.data) return aviso('Preencha a data da linha ' + (j + 1) + ' em Datas especiais.', true);
      if (vistas[x.data]) return aviso('A data ' + x.data.split('-').reverse().join('/') + ' está repetida.', true);
      vistas[x.data] = 1;
      if (!x.fechado && (!x.abre || !x.fecha || x.abre >= x.fecha)) return aviso('Confira o horário do dia ' + x.data.split('-').reverse().join('/') + '.', true);
      esp.push(x.fechado ? { data: x.data, fechado: true } : { data: x.data, abre: x.abre, fecha: x.fecha });
    }
    esp.sort(function (a, b) { return a.data < b.data ? -1 : 1; });
    btn.disabled = true; aviso('Salvando...');
    var ig = String(o.instagram || '').trim().replace(/^@/, ''), tt = String(o.tiktok || '').trim().replace(/^@/, '');
    if ((ig && !/^[A-Za-z0-9._]{1,40}$/.test(ig)) || (tt && !/^[A-Za-z0-9._]{1,40}$/.test(tt))) return aviso('Instagram e TikTok: só o nome de usuário, sem link e sem @.', true);
    var r = await S.sb.from('site_config').update({ whatsapp: w, top_strip: String(o.top_strip || '').trim(), instagram: ig, tiktok: tt, address: String(o.address || '').trim().slice(0, 160), hours: dias, special_hours: esp, updated_at: new Date().toISOString() }).eq('id', 1).select('id');
    btn.disabled = false;
    if (r.error || !r.data || !r.data.length) return aviso('Não foi possível salvar' + (r.error ? ': ' + erroTxt(r.error) : ' (sem permissão).'), true);
    S.edit = null;
    await carregar();
    aviso('Loja e horários salvos. Atualize a página do site para ver.');
  }

  /* ---------- EQUIPE (admin) ---------- */
  function equipe() {
    if (!S.equipe) { carregarEquipe(); return '<p class="sm">Carregando contas...</p>'; }
    var q = S.qe.trim().toLowerCase();
    var l = S.equipe.filter(function (u) { return !q || ((u.full_name || '') + ' ' + (u.email || '') + ' ' + (u.phone || '')).toLowerCase().indexOf(q) >= 0; });
    var equipeN = S.equipe.filter(function (u) { return u.role === 'admin' || u.role === 'vendedor' || u.role === 'entregador'; }).length;
    return '<p class="sm">' + equipeN + ' pessoas na equipe e ' + (S.equipe.length - equipeN) + ' clientes. O vendedor cuida de produtos, preços, estoque, coleções e pedidos; o entregador só vê as entregas; o administrador mexe em tudo.</p>' +
      '<div class="pn-barra"><input class="in" type="search" placeholder="Buscar por nome, e-mail ou telefone" value="' + esc(S.qe) + '" data-pn-busca="qe" aria-label="Buscar contas"></div>' +
      '<div class="pn-lista">' + l.slice(0, 80).map(function (u) {
        var eu = u.id === S.uid;
        var ops = ['customer', 'vendedor', 'entregador', 'admin'];
        return '<div class="pn-user' + (u.ativo ? '' : ' off') + '"><span class="pn-pi"><b>' + esc(u.full_name || 'Sem nome') + (eu ? ' (você)' : '') + '</b><small>' + esc([u.email, u.phone].filter(Boolean).join(' · ')) + '</small></span>' +
          (eu ? '<span class="pn-tag">' + PAPEIS[u.role] + '</span>' :
            '<select class="in" data-pn-papel="' + u.id + '" aria-label="Perfil de ' + esc(u.full_name || u.email) + '">' + ops.map(function (p) { return '<option value="' + p + '"' + (u.role === p ? ' selected' : '') + '>' + PAPEIS[p] + '</option>'; }).join('') + '</select>' +
            '<button type="button" class="chip" data-pn-salvapapel="' + u.id + '">' + (S.confirma === 'papel:' + u.id ? 'Confirmar' : 'Salvar') + '</button>' +
            '<button type="button" class="pn-link' + (u.ativo ? ' perigo' : '') + '" data-pn-ativa="' + u.id + '">' + (S.confirma === 'ativa:' + u.id ? 'Confirmar' : u.ativo ? 'Suspender' : 'Reativar') + '</button>') +
          '</div>';
      }).join('') + (l.length > 80 ? '<p class="sm">Mostrando 80 de ' + l.length + '. Use a busca para achar uma conta.</p>' : '') + '</div>';
  }

  async function carregarEquipe() {
    var r = await S.sb.rpc('brands_painel_equipe');
    if (r.error) { S.equipe = []; render(); return aviso('Não foi possível carregar a equipe: ' + erroTxt(r.error), true); }
    S.equipe = r.data || [];
    if (S.sec === 'equipe' && !S.edit) render();
  }

  async function salvarPapel(id) {
    var sel = S.root.querySelector('[data-pn-papel="' + id + '"]'), u = S.equipe.find(function (x) { return x.id === id; });
    if (!sel || sel.value === u.role) return aviso('Nada mudou nessa conta.');
    if (sel.value === 'admin' && S.confirma !== 'papel:' + id) {
      S.confirma = 'papel:' + id; var v = sel.value; render();
      S.root.querySelector('[data-pn-papel="' + id + '"]').value = v;
      return aviso('Atenção: administrador pode mudar tudo no site, inclusive a equipe. Clique em Confirmar para continuar.', true);
    }
    S.confirma = null;
    var r = await S.sb.rpc('brands_admin_definir_papel', { p_usuario: id, p_papel: sel.value });
    if (r.error) { render(); return aviso(erroTxt(r.error), true); }
    u.role = sel.value; render();
    aviso((u.full_name || u.email) + ' agora é ' + PAPEIS[u.role] + '. A mudança vale quando a pessoa atualizar a página.');
  }

  async function ativarConta(id) {
    var u = S.equipe.find(function (x) { return x.id === id; });
    if (S.confirma !== 'ativa:' + id) { S.confirma = 'ativa:' + id; return render(); }
    S.confirma = null;
    var r = await S.sb.rpc('brands_admin_ativar_conta', { p_usuario: id, p_ativo: !u.ativo });
    if (r.error) { render(); return aviso(erroTxt(r.error), true); }
    u.ativo = !u.ativo; render();
    aviso(u.ativo ? 'Conta reativada.' : 'Conta suspensa: ela não consegue mais usar o painel.');
  }

  /* ---------- eventos ---------- */
  function ligar(el) {
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || !el.contains(b)) return;
      var D = b.dataset;
      if (D.pnSec) { S.sec = D.pnSec; S.edit = null; S.confirma = null; S.trocou = true; if (S.sec === 'equipe') S.equipe = null; if (S.sec === 'pedidos') { S.ped = null; S.entregadores = null; } if (S.sec === 'resumo') S.resumo = null; if (S.sec === 'entregas') S.ent = null; return render(); }
      if (D.pnEdita) { S.sec = 'produtos'; return editarProduto(D.pnEdita); }
      if (D.pnCol) return editarColecao(D.pnCol);
      if (D.pnTira) { setK(S.edit.obj, D.pnTira, ''); return render(); }
      if (D.pnStira) { S.edit.obj.slides.splice(+D.pnStira, 1); return render(); }
      if (D.pnSmove) { var sm = D.pnSmove.split('.'), si = +sm[0], sj = si + +sm[1], SL = S.edit.obj.slides; if (sj < 0 || sj >= SL.length) return; var st = SL[si]; SL[si] = SL[sj]; SL[sj] = st; return render(); }
      if (D.pnTirapeca) { var a = D.pnTirapeca.split('.'); S.edit.obj.looks[+a[0]].products.splice(+a[1], 1); return render(); }
      if (D.pnTiralook) { S.edit.obj.looks.splice(+D.pnTiralook, 1); return render(); }
      if (D.pnMove) { var m = D.pnMove.split('.'), i = +m[0], j = i + +m[1], L = S.edit.obj.looks; var t = L[i]; L[i] = L[j]; L[j] = t; return render(); }
      if (D.pnAddpeca) return addPeca(+D.pnAddpeca);
      if (D.pnTiraesp) { S.edit.obj.esp.splice(+D.pnTiraesp, 1); return render(); }
      if (D.pnPf) { S.pf = D.pnPf; S.ped = null; return render(); }
      if (D.pnEnt) return acaoEntrega(D.pnEnt, D.id, b);
      if (D.pnEntregador !== undefined) return escolherEntregador(D.pnEntregador, b);
      if (D.pnPed) return mudarPedido(D.pnPed, D.st, b);
      if (D.pnBsalva) return bairroAcao('salva', D.pnBsalva);
      if (D.pnBativa) return bairroAcao('ativa', D.pnBativa);
      if (D.pnBexclui) return bairroAcao('exclui', D.pnBexclui);
      if (D.pnCatsalva) return catAcao('nome', D.pnCatsalva);
      if (D.pnCatativa) return catAcao('ativa', D.pnCatativa);
      if (D.pnCatexclui) return catAcao('exclui', D.pnCatexclui);
      if (D.pnSalvapapel) return salvarPapel(D.pnSalvapapel);
      if (D.pnAtiva) return ativarConta(D.pnAtiva);
      switch (D.pn) {
        case 'recarregar': S.edit = null; S.equipe = null; if (entregador()) { S.ent = null; return render(); } return carregar();
        case 'voltar': S.edit = null; S.confirma = null; S.trocou = true; return render();
        case 'desfazer': S.edit = null; return render();
        case 'novo-produto': S.sec = 'produtos'; return editarProduto(null);
        case 'nova-colecao': S.sec = 'colecoes'; return editarColecao(null);
        case 'salvar-produto': return salvarProduto(b);
        case 'excluir-produto': return excluirProduto();
        case 'salvar-colecao': return salvarColecao(b);
        case 'excluir-colecao': return excluirColecao();
        case 'novo-look': S.edit.obj.looks.push({ photo_url: '', gender: '', products: [] }); return render();
        case 'nova-cat': return catAcao('nova');
        case 'salvar-inicio': return salvarInicio(b);
        case 'nova-slide': S.edit.obj.slides.push({ id: null, product_id: '', name: '', description: '', price: '', compare_price: '', media_url: '', thumb_url: '', color_from: '#93664a', color_to: '#3b2418', theme: 'escuro', active: true }); return render();
        case 'salvar-loja': return salvarLoja(b);
        case 'salvar-entrega': return salvarEntrega(b);
        case 'salvar-textos': return salvarTextos(b);
        case 'novo-bairro': return bairroAcao('novo');
        case 'nova-data': S.edit.obj.esp.push({ data: '', fechado: true, abre: '09:00', fecha: '18:00' }); return render();
      }
    });

    var mudou = function (e) {
      var t = e.target;
      if (!S.root || !S.root.contains(t)) return;
      if (t.dataset.pnBusca) {
        S[t.dataset.pnBusca] = t.value;
        var pos = t.selectionStart;
        var corpoEl = S.root.querySelector('.pn-corpo'); corpoEl.innerHTML = corpo();
        var n = S.root.querySelector('[data-pn-busca="' + t.dataset.pnBusca + '"]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { } }
        return;
      }
      if (t.matches('[data-pn-filtro]')) { S.st = t.value; return render(); }
      if (t.matches('[data-pn-tq]') && S.edit) { S.edit.q = t.value; var pos2 = t.selectionStart; var cc = S.root.querySelector('.pn-corpo'); cc.innerHTML = corpo(); var n2 = S.root.querySelector('[data-pn-tq]'); if (n2) { n2.focus(); try { n2.setSelectionRange(pos2, pos2); } catch (x) { } } return; }
      if (t.dataset.pnEst && S.edit) { S.edit.obj.estoque[t.dataset.pnEst] = t.value; return; }
      var k = t.dataset.k;
      if (!k || !S.edit) return;
      var v = t.type === 'checkbox' ? t.checked : t.value;
      setK(S.edit.obj, k, v);
      if (t.matches('[data-pn-tams]') && e.type === 'input') { var g = S.root.querySelector('#pn-estoque'); if (g) g.innerHTML = gradeEstoque(S.edit.obj); }
      if (t.matches('[data-pn-slug]')) S.edit.slugManual = true;
      if (k === 'hero_mode') return render();
      var mp = /^slides\.(\d+)\.product_id$/.exec(k);
      if (mp) { var sl = S.edit.obj.slides[+mp[1]], pr = prodPorId(v); if (pr && !sl.name.trim()) sl.name = pr.name; return render(); }
      if (k === 'reserva_dias') { var rt = S.root.querySelector('#pn-reserva-txt'); if (rt) rt.textContent = textoReserva(v); }
      if (t.matches('[data-pn-nomecol]') && !S.edit.slugManual) {
        S.edit.obj.slug = slugify(v);
        var s = S.root.querySelector('[data-pn-slug]'); if (s) s.value = S.edit.obj.slug;
      }
      /* checkboxes que mudam o formulário (dia aberto, data fechada) */
      if (t.type === 'checkbox' && /^(dias|esp)\./.test(k)) render();
    };
    el.addEventListener('input', mudou);
    el.addEventListener('change', async function (e) {
      var t = e.target;
      if (t.dataset.pnUp) {
        var f = t.files && t.files[0];
        if (!f) return;
        var box = t.closest('.pn-midia');
        if (box) box.classList.add('enviando');
        aviso('Enviando arquivo...');
        try {
          var url = await enviar(f, t.dataset.pasta, t.dataset.tipo);
          setK(S.edit.obj, t.dataset.pnUp, url);
          render();
          aviso('Arquivo enviado. Não esqueça de salvar.');
        } catch (x) {
          if (box) box.classList.remove('enviando');
          t.value = '';
          aviso('Não foi possível enviar: ' + erroTxt(x), true);
        }
        return;
      }
      if (t.type === 'checkbox' || t.tagName === 'SELECT' || t.type === 'date' || t.type === 'time') mudou(e);
    });
    el.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      if (e.target.dataset.pnBuscaPeca != null) { e.preventDefault(); addPeca(+e.target.dataset.pnBuscaPeca); }
      if (e.target.id === 'pn-novacat') { e.preventDefault(); catAcao('nova'); }
    });
  }

  window.BrandsPainel = { abrir: abrir, montado: montado };
  /* o painel carrega depois do resto do site: se a pessoa já está em Minha conta > Painel, abre agora */
  try { if (typeof racc === 'function' && !document.getElementById('p-conta').hidden) racc(); } catch (e) { }
})();
