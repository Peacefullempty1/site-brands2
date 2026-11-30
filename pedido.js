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
  var ENDERECO = function () { return (window.BRANDS_SITE && window.BRANDS_SITE.address) || 'R. Mário Lobo, 131, Loja 3, Centro, Joinville'; };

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
        }).join('') + '</div><p class="sm">As peças ficam reservadas até o fechamento da loja no dia escolhido. Endereço: ' + esc(ENDERECO()) + '.</p>'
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
    toast('Pedido #' + FEITO.numero + ' recebido.');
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
      '<div class="btns"><a class="btn ghost" href="#pedido/' + esc(o.id) + '">Acompanhar o pedido</a><a class="link" href="#categorias">Continuar comprando</a></div></div>';
  }

  /* ---------------- MEUS PEDIDOS ---------------- */
  var FINAIS = ['concluido', 'cancelado'];
  var ICON = {
    seta: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    ampliar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    repetir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0114-5.3L20 9M20 4v5h-5M20 12a8 8 0 01-14 5.3L4 15M4 20v-5h5"/></svg>',
    voltar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>',
    whats: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-3.9A8 8 0 1112 20a8 8 0 01-4.1-1.1z"/></svg>'
  };
  var ROTULO = function (o) {
    switch (o.status) {
      case 'pendente': return o.pagamento === 'pix' ? 'Aguardando pagamento' : 'Aguardando confirmação';
      case 'confirmado': return o.pagamento === 'pix' ? 'Pagamento aprovado' : 'Pedido confirmado';
      case 'pronto': return 'Pronto para retirar';
      case 'saiu': return 'Saiu para entrega';
      case 'concluido': return o.tipo === 'retirada' ? 'Retirado' : 'Entregue';
      case 'cancelado': return 'Cancelado';
      default: return o.status || '';
    }
  };
  /* etapas que o cliente vê na linha do tempo */
  var PASSOS = function (o) {
    return [
      ['pendente', o.pagamento === 'pix' ? 'Pedido recebido · aguardando PIX' : 'Pedido recebido'],
      ['confirmado', o.pagamento === 'pix' ? 'Pagamento aprovado' : 'Pedido confirmado pela loja'],
      o.tipo === 'retirada' ? ['pronto', 'Pronto para retirar'] : ['saiu', 'Saiu para entrega'],
      ['concluido', o.tipo === 'retirada' ? 'Retirado na loja' : 'Entregue']
    ];
  };
  var dataHora = function (iso) { var d = new Date(iso); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ', ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };

  async function meusPedidos(el) {
    if (!sbClient || !sbUser) return;
    el.innerHTML = '<p class="sm">Carregando seus pedidos...</p>';
    var r = await sbClient.from('orders').select('*').eq('user_id', sbUser.id).order('created_at', { ascending: false }).limit(50);
    if (r.error) { el.innerHTML = '<p class="em">Não foi possível carregar seus pedidos (' + esc(erroTxt(r.error)) + ').</p>'; return; }
    var lista = (r.data || []).filter(function (o) { return o.tipo; });
    var antigos = (typeof orders !== 'undefined' && orders) || [];
    var html = lista.length ? '<div class="mp-lista">' + lista.map(function (o) {
      return '<div class="mp-item"><a class="mp-linha" href="#pedido/' + esc(o.id) + '" aria-label="Ver detalhes do pedido ' + esc(o.numero) + '">' +
        '<span class="mp-amp" aria-hidden="true">' + ICON.ampliar + '</span>' +
        '<span class="mp-q"><b>Pedido #' + esc(o.numero) + '</b><small>' + dataHora(o.created_at) + ' · ' + (o.tipo === 'retirada' ? 'Buscar na loja' : 'Entrega') + ' · ' + PAG[o.pagamento] + '</small></span>' +
        '<span class="mp-st st-' + esc(o.status) + '">' + esc(ROTULO(o)) + '</span><b class="mp-total">' + Rm(o.total) + '</b>' + ICON.seta + '</a>' +
        (FINAIS.indexOf(o.status) >= 0 ? '<button type="button" class="mp-repetir" data-ck-repetir="' + esc(o.id) + '">' + ICON.repetir + ' Pedir de novo</button>' : '') + '</div>';
    }).join('') + '</div>' : '';
    if (antigos.length) {
      html += '<h3 class="mp-tit">Pedidos enviados pelo WhatsApp</h3>' + antigos.map(function (o) {
        return '<div class="od"><div><b>Pedido #' + esc(o.id) + '</b><small>' + esc(o.d) + ' · ' + esc(o.st) + '</small></div><ul>' + o.it.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul><b>' + Rm(o.t) + '</b></div>';
      }).join('');
    }
    el.innerHTML = html || '<div class="empty"><p>Você ainda não fez pedidos.<br>Quando fizer, você acompanha tudo por aqui.</p><a class="btn red" href="#categorias">Ver peças</a></div>';
  }

  /* ---------------- DETALHE DO PEDIDO (etapas, entrega, itens) ---------------- */
  var VIGIA = 0, MOSTRADO = '';
  async function detalhe(id, el) {
    clearInterval(VIGIA);
    if (!el || !id) return;
    if (!sbUser) { el.innerHTML = '<p class="sm" style="padding:40px 0">Carregando pedido...</p>'; return; }
    if (MOSTRADO !== id) el.innerHTML = '<p class="sm" style="padding:40px 0">Carregando pedido...</p>';
    var desenhar = async function () {
      var res = await Promise.all([
        sbClient.from('orders').select('*').eq('id', id).maybeSingle(),
        sbClient.from('order_items').select('*').eq('order_id', id),
        sbClient.from('order_events').select('*').eq('order_id', id).order('created_at'),
        CFG ? Promise.resolve({ data: CFG }) : sbClient.rpc('brands_checkout_config'),
        sbClient.rpc('brands_entregador_do_pedido', { p_pedido: id })
      ]);
      if (location.hash.indexOf('#pedido/' + id) !== 0) { clearInterval(VIGIA); return; }
      var o = res[0].data, itens = res[1].data || [], ev = res[2].error ? [] : (res[2].data || []), c = res[3].data || {};
      if (res[3].data) CFG = res[3].data;
      if (!o) { el.innerHTML = '<div class="ck-vazio"><h1>Pedido não encontrado</h1><a class="btn red" href="#conta" data-ck-meus>Meus pedidos</a></div>'; return; }
      MOSTRADO = id;
      var passos = PASSOS(o), atual = passos.map(function (x) { return x[0]; }).indexOf(o.status);
      var quando = function (st) { var e = ev.filter(function (x) { return x.status === st; }).pop(); return e ? dataHora(e.created_at) : st === 'pendente' ? dataHora(o.created_at) : ''; };
      var final = FINAIS.indexOf(o.status) >= 0;
      var linha = o.status === 'cancelado'
        ? '<div class="pdc-cancelado">Este pedido foi cancelado.' + (o.cancelado_motivo ? '<small>' + esc(o.cancelado_motivo) + '</small>' : '') + '</div>'
        : '<ol class="pdc-tempo">' + passos.map(function (p, i) {
          var cls = i < atual || (o.status === 'concluido' && i === atual) ? 'feito' : i === atual ? 'agora' : '';
          return '<li class="' + cls + '"' + (i === atual ? ' aria-current="step"' : '') + '><i></i><div><b>' + esc(p[1]) + '</b>' + (i <= atual && quando(p[0]) ? '<small>' + quando(p[0]) + '</small>' : '') + '</div></li>';
        }).join('') + '</ol>';
      var onde = o.tipo === 'retirada'
        ? '<div class="pdc-box"><small>Buscar na loja</small><b>' + (o.retirar_em ? dataTxt(o.retirar_em, true).replace(/^./, function (x) { return x.toUpperCase(); }) : '') + (o.reserva_ate ? ', até ' + new Date(o.reserva_ate).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '') + '</b><p>' + esc(ENDERECO()) + '</p><a class="link" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(ENDERECO()) + '" target="_blank" rel="noopener">Abrir no mapa</a></div>'
        : '<div class="pdc-box"><small>Entrega · ' + esc(o.bairro || '') + '</small><b>' + esc(o.endereco ? o.endereco.rua + ', ' + o.endereco.numero : '') + '</b>' + (o.endereco && (o.endereco.complemento || o.endereco.referencia) ? '<p>' + esc([o.endereco.complemento, o.endereco.referencia].filter(Boolean).join(' · ')) + '</p>' : '') + '</div>';
      var resumoTxt = 'Olá! Sobre o meu pedido #' + o.numero + ' no site da Brands:\n' + itens.map(function (i) { return i.quantity + 'x ' + i.product_name + ' (' + i.size + ')'; }).join('\n') + '\nTotal: ' + Rm(o.total);
      var ehDono = o.user_id === sbUser.id;
      var ent = res[4] && !res[4].error && res[4].data ? res[4].data : null;
      var codigo = o.tipo === 'entrega' && o.status === 'saiu' && o.codigo_entrega
        ? '<div class="pdc-codigo"><small>Código de entrega</small><p aria-label="Código ' + esc(o.codigo_entrega.split('').join(' ')) + '">' + esc(o.codigo_entrega) + '</p><span>Informe este código ao entregador só quando receber o pedido.</span></div>' : '';
      var quemLeva = ent && ent.nome && o.tipo === 'entrega' && ['confirmado', 'saiu', 'concluido'].indexOf(o.status) >= 0
        ? '<div class="pdc-box"><small>' + (o.status === 'concluido' ? 'Quem entregou' : 'Seu entregador') + '</small><b>' + esc(ent.nome) + '</b></div>' : '';
      el.innerHTML = '<div class="pdc-topo"><a class="pdc-voltar" href="#conta" data-ck-meus>' + ICON.voltar + ' Meus pedidos</a>' +
        '<p class="conta-eye">Acompanhe seu pedido</p><h1>Pedido #' + esc(o.numero) + '</h1><p class="sm">' + dataHora(o.created_at) + ' · ' + (o.tipo === 'retirada' ? 'Buscar na loja' : 'Entrega') + ' · <span class="mp-st st-' + esc(o.status) + '">' + esc(ROTULO(o)) + '</span></p></div>' +
        '<div class="pdc-grid"><div class="pdc-esq">' + linha + codigo + onde + quemLeva +
        (o.status === 'pendente' && o.pagamento === 'pix' && c.pix_chave ? blocoPix(c.pix_chave, c.pix_nome, o.numero, o.total, c.whatsapp) : '') +
        (o.pagamento === 'pix' && o.pago_em ? '<p class="pdc-ok">Pagamento PIX confirmado pela loja.</p>' : '') +
        (o.observacao ? '<div class="pdc-box"><small>Sua observação</small><p>' + esc(o.observacao) + '</p></div>' : '') +
        '<div class="pdc-acoes">' + (c.whatsapp ? '<a class="btn ghost" target="_blank" rel="noopener" href="' + esc(waLink(c.whatsapp, resumoTxt)) + '">' + ICON.whats + ' Falar com a loja</a>' : '') +
        (final && ehDono ? '<button type="button" class="btn ghost" data-ck-repetir="' + esc(o.id) + '">' + ICON.repetir + ' Pedir de novo</button>' : '') +
        (o.status === 'pendente' && ehDono ? '<button type="button" class="pn-link perigo" data-ck-cancelar="' + esc(o.id) + '">' + (CONFIRMA === o.id ? 'Clique de novo para cancelar' : 'Cancelar pedido') + '</button>' : '') + '</div></div>' +
        '<aside class="sum pdc-sum"><h3>Itens</h3>' + itens.map(function (i) {
          var p = (typeof PR !== 'undefined' ? PR : []).find(function (x) { return x.uuid === i.product_id; });
          return '<div class="ck-it">' + (p ? '<img src="' + esc(IMG[p.i]) + '" alt="">' : '<span class="ck-sem"></span>') + '<span>' + i.quantity + '× ' + esc(i.product_name) + '<small>' + esc([i.ref, 'Tam. ' + i.size].filter(Boolean).join(' · ')) + '</small></span><b>' + Rm(i.unit_price * i.quantity) + '</b></div>';
        }).join('') +
        '<div class="row"><span>Subtotal</span><b>' + Rm(o.subtotal) + '</b></div>' +
        (o.tipo === 'entrega' ? '<div class="row"><span>Entrega</span><b>' + (Number(o.taxa_entrega) ? Rm(o.taxa_entrega) : 'Grátis') + '</b></div>' : '') +
        '<div class="row ck-total"><span>Total</span><b>' + Rm(o.total) + '</b></div>' +
        '<p class="sm">Pagamento: ' + PAG[o.pagamento] + (o.pagamento !== 'pix' ? (o.tipo === 'retirada' ? ' na loja' : ' na entrega') : '') + (o.troco_para ? ' · troco para ' + Rm(o.troco_para) : '') + '</p></aside></div>';
      if (final) clearInterval(VIGIA);
    };
    await desenhar();
    /* atualiza sozinho enquanto o pedido está andando */
    VIGIA = setInterval(function () { if (document.getElementById('p-pedido').hidden) return clearInterval(VIGIA); desenhar(); }, 20000);
  }

  /* pedir de novo: põe na sacola as peças que ainda estão à venda, no mesmo tamanho */
  async function repetir(id) {
    var r = await sbClient.from('order_items').select('*').eq('order_id', id);
    if (r.error) return toast('Não foi possível carregar o pedido.', null, true);
    var ok = 0, fora = 0;
    (r.data || []).forEach(function (i) {
      var p = PR.find(function (x) { return x.uuid === i.product_id; });
      if (!p || (p.s.indexOf(i.size) < 0 && p.s[0] !== 'A confirmar')) { fora++; return; }
      var k = cart.find(function (x) { return x.id == p.id && x.s === i.size; });
      k ? (k.q += i.quantity) : cart.push({ id: p.id, s: i.size, q: i.quantity });
      ok++;
    });
    upCart();
    if (!ok) return toast('As peças desse pedido não estão mais disponíveis.', null, true);
    toast(ok + (ok === 1 ? ' peça voltou' : ' peças voltaram') + ' para a sacola' + (fora ? ' (' + fora + ' indisponível)' : '') + '.', { href: '#carrinho', txt: 'Ver sacola' });
  }

  /* ---------------- eventos ---------------- */
  document.addEventListener('click', async function (e) {
    var b = e.target.closest('[data-ck],[data-ck-enviar],[data-ck-copiar],[data-ck-cancelar],[data-ck-meus],[data-ck-repetir],[data-checkout-wa]');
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
      try { await navigator.clipboard.writeText(b.dataset.ckCopiar); b.textContent = 'Copiada!'; toast('Chave PIX copiada.'); } catch (x) { b.textContent = 'Selecione e copie'; }
      setTimeout(function () { b.textContent = 'Copiar chave'; }, 2500);
      return;
    }
    if (b.hasAttribute('data-ck-meus')) { FEITO = null; tab = 'pedidos'; return; }
    if (b.dataset.ckRepetir) return repetir(b.dataset.ckRepetir);
    if (b.dataset.ckCancelar) {
      var id = b.dataset.ckCancelar, box = b.closest('#ac'), naPagina = b.closest('#pdbox');
      if (CONFIRMA !== id) { CONFIRMA = id; b.textContent = 'Clique de novo para cancelar'; return; }
      CONFIRMA = null; b.disabled = true;
      var r = await sbClient.rpc('brands_cancelar_meu_pedido', { p_pedido: id });
      if (r.error) { b.disabled = false; toast(erroTxt(r.error), null, true); return; }
      toast('Pedido cancelado.');
      if (box) meusPedidos(box);
      if (naPagina) detalhe(id, naPagina);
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
    detalhe: detalhe,
    novo: function () { FEITO = null; }
  };
})();
