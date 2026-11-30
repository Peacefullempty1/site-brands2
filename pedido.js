/* Brands Outlet · Finalizar pedido e "Meus pedidos"
   - O cliente escolhe: buscar na loja (dia da reserva) ou entrega (bairro + endereço) e a forma de pagamento.
   - O banco confere tudo (preço, estoque, taxa, dia) e devolve o número do pedido.
   - PIX: o cliente manda o comprovante pelo WhatsApp e a equipe aprova no painel.
   Usa o que o app.js já tem: cart, byId, Rm, esc, sbClient, sbUser, sbProfile, upCart, SITE. */
(function () {
  'use strict';

  var CFG = null;          /* opções de entrega/pagamento vindas do banco */
  var F = null;            /* o que o cliente está preenchendo */
  var FEITO = null;        /* pedido recém-criado (tela de confirmação) */
  var ENVIANDO = false;
  var CONFIRMA = null;     /* cancelar pedido: pede o segundo clique */

  var MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  var PAG = { pix: 'PIX', cartao: 'Cartão', dinheiro: 'Dinheiro' };

  var hora = function (t) { var p = String(t || '').split(':'); return +p[0] + 'h' + (p[1] && p[1] !== '00' ? p[1] : ''); };
  var dataTxt = function (d, comSemana) {
    var p = String(d).split('-'), dt = new Date(+p[0], +p[1] - 1, +p[2]);
    return (comSemana ? SEMANA[dt.getDay()] + ', ' : '') + dt.getDate() + ' de ' + MESES[dt.getMonth()];
  };
  var hojeTxt = function () {
    var h = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
    return h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0') + '-' + String(h.getDate()).padStart(2, '0');
  };
  var num = function (v) { var t = String(v == null ? '' : v).trim(); if (!t) return null; if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.'); var n = Number(t); return isFinite(n) ? n : NaN; };
  var foneTxt = function (t) { t = String(t || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); return t.length >= 10 ? '(' + t.slice(0, 2) + ') ' + t.slice(2, -4) + '-' + t.slice(-4) : t; };
  var waLink = function (numero, txt) { return 'https://wa.me/' + String(numero || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(txt); };
  var erroTxt = function (e) { return (e && e.message) || 'erro desconhecido'; };

  function salvarRascunho() {
    try { localStorage.setItem('b_checkout', JSON.stringify({ tipo: F.tipo, pagamento: F.pagamento, bairro_id: F.bairro_id, endereco: F.endereco, nome: F.nome, telefone: F.telefone })); } catch (e) { }
  }

  function itensDaSacola() {
    return cart.map(function (x) { var p = byId(x.id); return p ? { p: p, s: x.s, q: x.q } : null; }).filter(Boolean);
  }

  /* ---------------- FINALIZAR ---------------- */
  async function finalizar(el) {
    if (FEITO) return telaFeito(el);
    var itens = itensDaSacola();
    if (!itens.length) {
      el.innerHTML = '<div class="ck-vazio"><h1>Sua sacola está vazia</h1><p class="sm">Escolha suas peças e volte aqui para finalizar.</p><a class="btn red" href="#categorias">Ver peças</a></div>';
      return;
    }
    /* sem banco (site abriu com o catálogo do arquivo): segue pelo WhatsApp como antes */
    if (!sbClient || !window.BRANDS_DO_BANCO || itens.some(function (i) { return !i.p.uuid; })) {
      el.innerHTML = '<div class="ck-vazio"><h1>Finalizar pelo WhatsApp</h1><p class="sm">Não conseguimos carregar o catálogo atualizado agora. Você pode mandar o pedido pelo WhatsApp ou atualizar a página e tentar de novo.</p><div class="btns"><button class="btn red" data-checkout-wa>Enviar pelo WhatsApp</button><button class="btn ghost" onclick="location.reload()">Atualizar a página</button></div></div>';
      return;
    }
    el.innerHTML = '<p class="sm" style="padding:40px 0">Carregando opções de entrega e pagamento...</p>';
    var r = await sbClient.rpc('brands_checkout_config');
    if (r.error || !r.data) {
      el.innerHTML = '<div class="ck-vazio"><h1>Não foi possível carregar</h1><p class="sm">' + esc(erroTxt(r.error)) + '</p><button class="btn red" onclick="location.reload()">Tentar de novo</button></div>';
      return;
    }
    CFG = r.data;
    if (!F) {
      var salvo = {};
      try { salvo = JSON.parse(localStorage.getItem('b_checkout') || '{}') || {}; } catch (e) { }
      F = {
        tipo: salvo.tipo || '', pagamento: salvo.pagamento || '', bairro_id: salvo.bairro_id || '',
        endereco: salvo.endereco || { rua: '', numero: '', complemento: '', referencia: '' },
        nome: (sbProfile && sbProfile.full_name) || salvo.nome || (sbUser && sbUser.user_metadata && sbUser.user_metadata.full_name) || '',
        telefone: (sbProfile && sbProfile.phone) || salvo.telefone || '', retirar_em: '', troco_para: '', observacao: '', erro: ''
      };
    }
    /* opções que o admin desligou somem */
    if (F.tipo === 'entrega' && !CFG.entrega_ativa) F.tipo = '';
    if (F.tipo === 'retirada' && !CFG.retirada_ativa) F.tipo = '';
    if (!F.tipo) F.tipo = CFG.retirada_ativa ? 'retirada' : CFG.entrega_ativa ? 'entrega' : '';
    if (F.pagamento === 'pix' && !CFG.pix) F.pagamento = '';
    if (F.bairro_id && !CFG.bairros.some(function (b) { return b.id === F.bairro_id; })) F.bairro_id = '';
    if (F.retirar_em && !CFG.dias.some(function (d) { return d.data === F.retirar_em; })) F.retirar_em = '';
    desenha(el);
  }

  function totais() {
    var sub = itensDaSacola().reduce(function (a, i) { return a + i.p.p * i.q; }, 0);
    var b = CFG.bairros.find(function (x) { return x.id === F.bairro_id; });
    var taxa = F.tipo === 'entrega' && b ? Number(b.taxa) : 0;
    return { sub: sub, taxa: taxa, total: sub + taxa, semBairro: F.tipo === 'entrega' && !b };
  }

  function desenha(el) {
    var it = itensDaSacola(), t = totais();
    var opcao = function (grupo, valor, titulo, sub, on) {
      return '<button type="button" class="ck-op' + (on ? ' on' : '') + '" data-ck="' + grupo + '" data-v="' + valor + '" aria-pressed="' + on + '"><b>' + titulo + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</button>';
    };
    var semOpcao = !CFG.retirada_ativa && !CFG.entrega_ativa;

    var receber = semOpcao ? '<p class="em">A loja não está recebendo pedidos pelo site no momento. Fale com a gente pelo WhatsApp.</p>' :
      '<div class="ck-ops">' +
      (CFG.retirada_ativa ? opcao('tipo', 'retirada', 'Reservar e buscar na loja', 'Separamos as peças para você', F.tipo === 'retirada') : '') +
      (CFG.entrega_ativa ? opcao('tipo', 'entrega', 'Receber em casa', 'Entrega em Joinville, taxa por bairro', F.tipo === 'entrega') : '') + '</div>';

    var detalhe = '';
    if (F.tipo === 'retirada') {
      detalhe = '<h3>Quando você vem buscar?</h3>' + (CFG.dias.length ?
        '<div class="ck-dias">' + CFG.dias.map(function (d) {
          var hoje = d.data === hojeTxt();
          return opcao('dia', d.data, hoje ? 'Hoje' : dataTxt(d.data, true).replace(/^./, function (c) { return c.toUpperCase(); }), (hoje ? dataTxt(d.data) + ' · ' : '') + hora(d.abre) + ' às ' + hora(d.fecha), F.retirar_em === d.data);
        }).join('') + '</div><p class="sm">As peças ficam reservadas até o fechamento da loja no dia escolhido. Endereço: R. Mário Lobo, 131, Loja 3, Centro.</p>'
        : '<p class="em">Não há dias disponíveis para retirada agora. Fale com a loja pelo WhatsApp.</p>');
    } else if (F.tipo === 'entrega') {
      detalhe = '<h3>Endereço de entrega</h3>' + (CFG.bairros.length ?
        '<div class="g2"><label class="fl">Bairro<select class="in" data-ckf="bairro_id"><option value="">Escolha o bairro</option>' + CFG.bairros.map(function (b) {
          return '<option value="' + esc(b.id) + '"' + (F.bairro_id === b.id ? ' selected' : '') + '>' + esc(b.nome) + ' · ' + (Number(b.taxa) ? Rm(b.taxa) : 'grátis') + '</option>';
        }).join('') + '</select></label>' +
        '<label class="fl">Rua<input class="in" data-ckf="endereco.rua" maxlength="120" autocomplete="address-line1" value="' + esc(F.endereco.rua) + '"></label>' +
        '<label class="fl">Número<input class="in" data-ckf="endereco.numero" maxlength="20" value="' + esc(F.endereco.numero) + '"></label>' +
        '<label class="fl">Complemento (opcional)<input class="in" data-ckf="endereco.complemento" maxlength="80" autocomplete="address-line2" value="' + esc(F.endereco.complemento) + '"></label></div>' +
        '<label class="fl">Ponto de referência (opcional)<input class="in" data-ckf="endereco.referencia" maxlength="120" value="' + esc(F.endereco.referencia) + '"></label>' +
        '<p class="sm">Seu bairro não está na lista? Fale com a loja pelo WhatsApp.</p>'
        : '<p class="em">Ainda não há bairros de entrega cadastrados. Escolha buscar na loja ou fale pelo WhatsApp.</p>');
    }

    var pagamento = '<h3>Pagamento</h3><div class="ck-ops">' +
      (CFG.pix ? opcao('pagamento', 'pix', 'PIX', 'Você manda o comprovante pelo WhatsApp', F.pagamento === 'pix') : '') +
      opcao('pagamento', 'cartao', 'Cartão', F.tipo === 'entrega' ? 'Na entrega (débito ou crédito)' : 'Na loja (débito ou crédito)', F.pagamento === 'cartao') +
      opcao('pagamento', 'dinheiro', 'Dinheiro', F.tipo === 'entrega' ? 'Na entrega' : 'Na loja', F.pagamento === 'dinheiro') + '</div>' +
      (F.pagamento === 'dinheiro' && F.tipo === 'entrega' ? '<label class="fl ck-troco">Troco para quanto? (opcional)<input class="in" data-ckf="troco_para" inputmode="decimal" placeholder="Ex.: 200" value="' + esc(F.troco_para) + '"></label>' : '');

    var resumo = '<aside class="sum ck-sum"><h3>Seu pedido</h3><div class="ck-itens">' + it.map(function (i) {
      return '<div class="ck-it"><img src="' + esc(IMG[i.p.i]) + '" alt=""><span>' + esc(i.p.n) + '<small>Tam. ' + esc(i.s) + ' · ' + i.q + ' × ' + Rm(i.p.p) + '</small></span><b>' + Rm(i.p.p * i.q) + '</b></div>';
    }).join('') + '</div>' +
      '<div class="row"><span>Subtotal</span><b>' + Rm(t.sub) + '</b></div>' +
      (F.tipo === 'entrega' ? '<div class="row"><span>Entrega</span><b>' + (t.semBairro ? 'Escolha o bairro' : t.taxa ? Rm(t.taxa) : 'Grátis') + '</b></div>' : '') +
      '<div class="row ck-total"><span>Total</span><b>' + Rm(t.total) + '</b></div>' +
      (CFG.pedido_minimo && t.sub < CFG.pedido_minimo ? '<p class="ck-erro">O pedido mínimo é de ' + Rm(CFG.pedido_minimo) + '.</p>' : '') +
      '<p class="ck-erro" id="ck-erro" role="alert">' + esc(F.erro || '') + '</p>' +
      '<button type="button" class="btn red ck-enviar" data-ck-enviar' + (semOpcao || ENVIANDO ? ' disabled' : '') + '>' + (ENVIANDO ? 'Enviando...' : 'Fazer pedido') + '</button>' +
      '<a class="btn ghost" href="#carrinho">Voltar para a sacola</a></aside>';

    el.innerHTML = '<div class="ph"><h1>Finalizar pedido</h1></div><div class="cart ck">' +
      '<div class="ck-form"><section><h3>Como você quer receber?</h3>' + receber + detalhe + '</section>' +
      '<section>' + pagamento + '</section>' +
      '<section><h3>Seus dados</h3><div class="g2"><label class="fl">Nome<input class="in" data-ckf="nome" maxlength="80" autocomplete="name" value="' + esc(F.nome) + '"></label>' +
      '<label class="fl">WhatsApp com DDD<input class="in" data-ckf="telefone" inputmode="tel" maxlength="20" autocomplete="tel" placeholder="(47) 99999-9999" value="' + esc(F.telefone) + '"></label></div>' +
      '<label class="fl">Observação (opcional)<textarea class="in" data-ckf="observacao" rows="2" maxlength="300">' + esc(F.observacao) + '</textarea></label></section></div>' +
      resumo + '</div>';
  }

  async function enviar(el) {
    var t = totais();
    var erro = !F.tipo ? 'Escolha como quer receber.' :
      F.tipo === 'retirada' && !F.retirar_em ? 'Escolha o dia para buscar na loja.' :
      F.tipo === 'entrega' && !F.bairro_id ? 'Escolha o bairro da entrega.' :
      F.tipo === 'entrega' && (F.endereco.rua.trim().length < 3 || !F.endereco.numero.trim()) ? 'Informe a rua e o número.' :
      !F.pagamento ? 'Escolha a forma de pagamento.' :
      F.nome.trim().length < 2 ? 'Informe seu nome.' :
      String(F.telefone).replace(/\D/g, '').length < 10 ? 'Informe seu WhatsApp com DDD.' : '';
    var troco = F.pagamento === 'dinheiro' && F.tipo === 'entrega' ? num(F.troco_para) : null;
    if (!erro && troco !== null && (isNaN(troco) || troco < t.total)) erro = 'O troco precisa ser para um valor maior que o total (' + Rm(t.total) + ').';
    if (erro) { F.erro = erro; desenha(el); var e1 = el.querySelector('#ck-erro'); if (e1) e1.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }

    var itens = itensDaSacola().map(function (i) { return { produto: i.p.uuid, tamanho: i.s, qtd: i.q }; });
    var p = {
      tipo: F.tipo, pagamento: F.pagamento, nome: F.nome.trim(), telefone: F.telefone, observacao: F.observacao, itens: itens,
      retirar_em: F.tipo === 'retirada' ? F.retirar_em : null,
      bairro_id: F.tipo === 'entrega' ? F.bairro_id : null, endereco: F.tipo === 'entrega' ? F.endereco : null,
      troco_para: troco
    };
    ENVIANDO = true; F.erro = ''; desenha(el);
    var r = await sbClient.rpc('brands_criar_pedido', { p: p });
    ENVIANDO = false;
    if (r.error) { F.erro = erroTxt(r.error); desenha(el); return; }
    salvarRascunho();
    FEITO = r.data;
    FEITO.itens = itensDaSacola().map(function (i) { return i.q + 'x ' + i.p.n + ' (' + i.s + ')'; });
    cart = []; upCart();
    F.retirar_em = ''; F.observacao = ''; F.troco_para = '';
    telaFeito(el);
    window.scrollTo(0, 0);
  }

  function blocoPix(chave, nome, numero, total, whatsapp) {
    return '<div class="ck-pix"><p><b>Pague com PIX</b> e mande o comprovante pelo WhatsApp. A loja confirma o pagamento e separa seu pedido.</p>' +
      '<div class="ck-chave"><span>Chave PIX<b>' + esc(chave) + '</b>' + (nome ? '<small>' + esc(nome) + '</small>' : '') + '</span><button type="button" class="chip" data-ck-copiar="' + esc(chave) + '">Copiar chave</button></div>' +
      '<p class="sm">Valor: <b>' + Rm(total) + '</b></p>' +
      '<a class="btn red" target="_blank" rel="noopener" href="' + esc(waLink(whatsapp, 'Olá! Fiz o pedido #' + numero + ' no site da Brands, total ' + Rm(total) + '. Segue o comprovante do PIX:')) + '">Enviar comprovante no WhatsApp</a></div>';
  }

  function telaFeito(el) {
    var o = FEITO;
    var quando = o.tipo === 'retirada' ? 'Suas peças ficam reservadas para ' + dataTxt(o.retirar_em, true) + ', até o fechamento da loja.' : 'Vamos te avisar pelo WhatsApp quando o pedido sair para entrega.';
    el.innerHTML = '<div class="ck-ok"><p class="ck-num">Pedido #' + esc(o.numero) + '</p><h1>Pedido recebido</h1><p>' + quando + '</p>' +
      (o.pagamento === 'pix' ? blocoPix(o.pix_chave, o.pix_nome, o.numero, o.total, o.whatsapp) :
        '<p class="sm">Pagamento em ' + (o.pagamento === 'cartao' ? 'cartão' : 'dinheiro') + (o.tipo === 'retirada' ? ' na loja' : ' na entrega') + '. Total: <b>' + Rm(o.total) + '</b>. A loja vai confirmar seu pedido.</p>' +
        '<a class="btn ghost" target="_blank" rel="noopener" href="' + esc(waLink(o.whatsapp, 'Olá! Fiz o pedido #' + o.numero + ' no site da Brands.')) + '">Falar com a loja no WhatsApp</a>') +
      '<div class="btns"><a class="btn ghost" href="#conta" data-ck-meus>Acompanhar em Meus pedidos</a><a class="link" href="#categorias">Continuar comprando</a></div></div>';
  }

  /* ---------------- MEUS PEDIDOS ---------------- */
  var ROTULO = function (o) {
    switch (o.status) {
      case 'pendente': return o.pagamento === 'pix' ? (o.pago_em ? 'Pagamento aprovado' : 'Aguardando pagamento') : 'Aguardando confirmação';
      case 'confirmado': return o.tipo === 'retirada' ? 'Confirmado · separando suas peças' : 'Confirmado · preparando a entrega';
      case 'pronto': return 'Pronto para retirar';
      case 'saiu': return 'Saiu para entrega';
      case 'concluido': return o.tipo === 'retirada' ? 'Retirado' : 'Entregue';
      case 'cancelado': return 'Cancelado';
      default: return o.status || '';
    }
  };

  async function meusPedidos(el) {
    if (!sbClient || !sbUser) return;
    el.innerHTML = '<p class="sm">Carregando seus pedidos...</p>';
    var r = await sbClient.from('orders').select('*, order_items(*)').eq('user_id', sbUser.id).order('created_at', { ascending: false }).limit(30);
    var cfg = await sbClient.rpc('brands_checkout_config');
    if (r.error) { el.innerHTML = '<p class="em">Não foi possível carregar seus pedidos (' + esc(erroTxt(r.error)) + ').</p>'; return; }
    var c = cfg.data || {};
    var lista = (r.data || []).filter(function (o) { return o.tipo; });
    var antigos = (typeof orders !== 'undefined' && orders) || [];
    var html = lista.map(function (o) {
      var itens = (o.order_items || []).map(function (i) { return '<li>' + i.quantity + '× ' + esc(i.product_name) + ' <small>Tam. ' + esc(i.size) + '</small></li>'; }).join('');
      var onde = o.tipo === 'retirada' ? 'Buscar na loja · ' + dataTxt(o.retirar_em, true) : 'Entrega · ' + esc(o.bairro || '');
      var acoes = '';
      if (o.status === 'pendente' && o.pagamento === 'pix' && c.pix_chave) acoes += blocoPix(c.pix_chave, c.pix_nome, o.numero, o.total, c.whatsapp);
      if (o.status === 'pendente') acoes += '<button type="button" class="pn-link perigo" data-ck-cancelar="' + o.id + '">' + (CONFIRMA === o.id ? 'Clique de novo para cancelar' : 'Cancelar pedido') + '</button>';
      return '<article class="mp' + (o.status === 'cancelado' ? ' off' : '') + '"><header><div><b>Pedido #' + esc(o.numero) + '</b><small>' + new Date(o.created_at).toLocaleDateString('pt-BR') + ' · ' + onde + ' · ' + PAG[o.pagamento] + '</small></div>' +
        '<span class="mp-st st-' + esc(o.status) + '">' + esc(ROTULO(o)) + '</span></header>' +
        '<ul>' + itens + '</ul>' +
        (o.cancelado_motivo && o.status === 'cancelado' ? '<p class="sm">' + esc(o.cancelado_motivo) + '</p>' : '') +
        '<footer><span>Total</span><b>' + Rm(o.total) + '</b></footer>' + (acoes ? '<div class="mp-acoes">' + acoes + '</div>' : '') + '</article>';
    }).join('');
    if (antigos.length) {
      html += '<h3 class="mp-tit">Pedidos enviados pelo WhatsApp</h3>' + antigos.map(function (o) {
        return '<div class="od"><div><b>Pedido #' + esc(o.id) + '</b><small>' + esc(o.d) + ' · ' + esc(o.st) + '</small></div><ul>' + o.it.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul><b>' + Rm(o.t) + '</b></div>';
      }).join('');
    }
    el.innerHTML = html || '<div class="empty"><p>Você ainda não fez pedidos.</p><a class="btn red" href="#categorias">Ver peças</a></div>';
  }

  /* ---------------- eventos ---------------- */
  document.addEventListener('click', async function (e) {
    var b = e.target.closest('[data-ck],[data-ck-enviar],[data-ck-copiar],[data-ck-cancelar],[data-ck-meus],[data-checkout-wa]');
    if (!b) return;
    var el = document.getElementById('ckbox');
    if (b.dataset.ck) {
      var g = b.dataset.ck, v = b.dataset.v;
      if (g === 'tipo') F.tipo = v;
      if (g === 'pagamento') F.pagamento = v;
      if (g === 'dia') F.retirar_em = v;
      F.erro = '';
      salvarRascunho();
      return desenha(el);
    }
    if (b.hasAttribute('data-ck-enviar')) return enviar(el);
    if (b.hasAttribute('data-checkout-wa')) { if (window.checkoutWhatsApp) window.checkoutWhatsApp(); return; }
    if (b.dataset.ckCopiar) {
      try { await navigator.clipboard.writeText(b.dataset.ckCopiar); b.textContent = 'Copiada!'; } catch (x) { b.textContent = 'Selecione e copie'; }
      setTimeout(function () { b.textContent = 'Copiar chave'; }, 2500);
      return;
    }
    if (b.hasAttribute('data-ck-meus')) { FEITO = null; tab = 'pedidos'; return; }
    if (b.dataset.ckCancelar) {
      var id = b.dataset.ckCancelar, box = b.closest('#ac');
      if (CONFIRMA !== id) { CONFIRMA = id; b.textContent = 'Clique de novo para cancelar'; return; }
      CONFIRMA = null; b.disabled = true;
      var r = await sbClient.rpc('brands_cancelar_meu_pedido', { p_pedido: id });
      if (r.error) { b.disabled = false; b.textContent = erroTxt(r.error); return; }
      if (box) meusPedidos(box);
    }
  });

  var campo = function (e) {
    var t = e.target, k = t.dataset && t.dataset.ckf;
    if (!k || !F) return;
    if (k.indexOf('endereco.') === 0) F.endereco[k.slice(9)] = t.value; else F[k] = t.value;
    if (k === 'bairro_id') { salvarRascunho(); desenha(document.getElementById('ckbox')); }
  };
  document.addEventListener('input', campo);
  document.addEventListener('change', campo);

  window.BrandsPedido = {
    finalizar: function (el) { return finalizar(el); },
    meusPedidos: meusPedidos,
    novo: function () { FEITO = null; }
  };
})();
