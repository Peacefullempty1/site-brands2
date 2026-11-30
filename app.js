
/* Brands Outlet Joinville - lógica do site. Produtos de exemplo: lista PR. WhatsApp: constante WA. */

/* ==========================================
   SUPABASE AUTH
========================================== */

const SUPABASE_URL = window.BRANDS_CONFIG?.supabaseUrl;
const SUPABASE_KEY = window.BRANDS_CONFIG?.supabaseAnonKey;

let sbClient = null;
let sbSession = null;
let sbUser = null;
let sbProfile = null;
let recoveryMode = false;

if (window.supabase?.createClient && SUPABASE_URL && SUPABASE_KEY) {
  sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
      storage: window.localStorage
    }
  });
} else {
  console.error('Supabase não foi configurado corretamente. Confira o config.js e o carregamento da biblioteca.');
}

/* WhatsApp: vem das configurações do painel (BRANDS_SITE); sem banco, usa o número de sempre */
const SITE = window.BRANDS_SITE || {};
const WA = SITE.whatsapp || '5547991404861', IMG = {
  "tex": "assets/tex.jpg",
  "sand": "assets/sand.jpg",
  "linen_f": "assets/linen_f.jpg",
  "linen_m": "assets/linen_m.jpg",
  "satin": "assets/satin.jpg",
  "bandana": "assets/bandana.jpg",
  "brown_m": "assets/brown_m.jpg",
  "jungle_m": "assets/jungle_m.jpg",
  "denim": "assets/denim.jpg",
  "tee_m": "assets/tee_m.jpg",
  "couple": "assets/couple.jpg",
  "logo": "assets/logo.png"
};

document.documentElement.style.setProperty('--tex', 'url(' + IMG.tex + ')');

const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const wa = m => 'https://wa.me/' + WA + '?text=' + encodeURIComponent(m);

const CAMP = {
  t: 'A maior Black da nossa história',
  s: 'Semana 1 · 06/11 a 12/11 · peças com preço fixo',
  n: '*Peças selecionadas. Confirme as condições no WhatsApp.',
  m: [['Camisetas nacionais', '49,99'], ['Camisetas importadas', '99,99'], ['Calças jeans, de sarja e de tecido', '99,99'], ['Suéteres nacionais e importados', '89,99'], ['Calçados', '149,99']],
  f: [['Camisetas', '49,99'], ['Calças jeans e de tecido', '99,99'], ['Jaquetas, blazers e tricôs', '99,99'], ['Bolsas', '129,99']]
};

const M = [
  ['linen_m', 'Camisas de linho', 'Tons neutros para o dia a dia e para o fim de semana.'],
  ['brown_m', 'Camisetas', 'Caimento limpo em tons de terra.'],
  ['jungle_m', 'Camisas manga longa', 'Para trabalhar, passear e viajar.'],
  ['tee_m', 'Bermudas e looks de verão', 'Leveza para os dias quentes.']
];

const F = [
  ['linen_f', 'Camisas e blusas', 'Listras, linho e modelagem solta.'],
  ['satin', 'Conjuntos e cetim', 'Looks completos para ocasiões especiais.'],
  ['bandana', 'Básicos em tons terrosos', 'Peças que combinam com tudo.'],
  ['denim', 'Jeans e vestidos', 'Do casual ao look de sol.']
];

const L = [
  ['sand', 'Linho e areia'],
  ['denim', 'Jeans em dia de sol'],
  ['jungle_m', 'Camisa e calça claras'],
  ['brown_m', 'Marrom que combina'],
  ['satin', 'Cetim para a noite'],
  ['bandana', 'Tons de caramelo']
];

const card = (c, who) => `<article class="card"><img data-img="${c[0]}" alt="${c[1]}"><h3>${c[1]}</h3><p>${c[2]}</p><a class="link" data-wa="Olá! Quero ver ${who}: ${c[1]}." target="_blank" rel="noopener">Perguntar no WhatsApp</a></article>`;

$$('#g-m').forEach(e => e.innerHTML = M.map(c => card(c, 'peças masculinas')).join(''));
$$('#g-f').forEach(e => e.innerHTML = F.map(c => card(c, 'peças femininas')).join(''));

const P = [
  ['sand', 'Conjunto de linho', 'Feminino'],
  ['linen_m', 'Camisa de linho', 'Masculino'],
  ['denim', 'Vestido jeans', 'Feminino'],
  ['brown_m', 'Camiseta marrom', 'Masculino'],
  ['satin', 'Conjunto de cetim', 'Feminino'],
  ['jungle_m', 'Camisa manga longa', 'Masculino'],
  ['bandana', 'Blusa caramelo', 'Feminino'],
  ['tee_m', 'Camiseta e bermuda', 'Masculino'],
  ['linen_f', 'Camisa listrada', 'Feminino']
];

document.getElementById('trk').innerHTML = P.map(p => `<article class="pc"><img data-img="${p[0]}" alt="${p[1]}"><div class="pr2"><b>${p[1]}</b><span>${p[2]}</span></div><a class="link" data-wa="Olá! Quero saber sobre: ${p[1]} (${p[2]})." target="_blank" rel="noopener">Perguntar no WhatsApp</a></article>`).join('');

const rows = a => a.map(r => `<div class="pr"><span>${r[0]}</span><i></i><span>R$</span><b>${r[1]}</b></div>`).join('');

$$('#camp').forEach(e => e.innerHTML = `<div style="grid-column:1/-1"><h2>${CAMP.t}</h2><p>${CAMP.s}</p></div><div><h3>Masculino</h3>${rows(CAMP.m)}</div><div><h3>Feminino</h3>${rows(CAMP.f)}</div><p style="grid-column:1/-1;font-size:.9rem;color:var(--muted)">${CAMP.n}</p>`);

$$('[data-img]').forEach(i => i.src = IMG[i.dataset.img]);
$$('[data-wa]').forEach(a => a.href = wa(a.dataset.wa));

/* horário */

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const f = m => String(m / 60 | 0).padStart(2, '0') + 'h' + String(m % 60).padStart(2, '0');

/* horários: do painel (BRANDS_SITE.hours / special_hours). Sem banco, usa os horários fixos abaixo. */
const hm = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const hrsDoPainel = d => {
  const esp = (SITE.special_hours || []).find(x => x && x.data === ymd(d));
  if (esp) return esp.fechado ? null : (hm(esp.abre) != null && hm(esp.fecha) != null ? [hm(esp.abre), hm(esp.fecha)] : null);
  const dia = (SITE.hours || []).find(x => x && +x.dia === d.getDay());
  return dia && !dia.fechado && hm(dia.abre) != null && hm(dia.fecha) != null ? [hm(dia.abre), hm(dia.fecha)] : null;
};

const hrs = d => {
  if (Array.isArray(SITE.hours) && SITE.hours.length) return hrsDoPainel(d);
  const n = d.getDate();
  if (d.getFullYear() == 2026 && d.getMonth() == 10) {
    if ([2, 15, 20].includes(n)) return null;
    if ([27, 28].includes(n)) return [540, 1140];
    if (n == 29) return [720, 1080];
  }
  return d.getDay() ? [570, 1110] : null;
};

function status() {
  const s = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
  const h = hrs(s), m = s.getHours() * 60 + s.getMinutes();

  if (h && m >= h[0] && m < h[1]) return ['open', 'Aberto agora · fecha às ' + f(h[1])];
  if (h && m < h[0]) return ['closed', 'Fechado · abre hoje às ' + f(h[0])];

  for (let i = 1; i < 9; i++) {
    const d = new Date(s);
    d.setDate(s.getDate() + i);
    const x = hrs(d);
    if (x) return ['closed', 'Fechado · abre ' + (i == 1 ? 'amanhã' : DIAS[d.getDay()]) + ' às ' + f(x[0])];
  }
  return ['closed', 'Fechado'];
}

const S = status();

$$('.st').forEach(e => {
  e.classList.add(S[0]);
  e.textContent = S[1];
});

/* rotas */

const R = ['home', 'masculino', 'feminino', 'novidades', 'cashback', 'bastidores', 'vagas', 'loja', 'produtos', 'carrinho', 'conta', 'categorias', 'favoritos', 'admin', 'login', 'cadastro', 'recuperar', 'politicas', 'colecao'];
const nav = document.getElementById('nav'), mt = document.getElementById('mt'), ov = document.getElementById('ov');

function route() {
  let h = location.hash.slice(1);
  let colSlug = null;
  if (h.indexOf('colecao/') === 0) {
    colSlug = decodeURIComponent(h.slice(8));
    h = 'colecao';
  }
  if (!R.includes(h)) h = 'home';

  /* áreas que exigem login: sem conta, a pessoa vai para Entrar e depois volta para cá */
  if (semLogin() && PRIVADAS[h]) {
    pedirLogin(PRIVADAS[h], '#' + h);
    return;
  }

  /* já logado e abriu Entrar/Criar conta: segue para onde ia (ou Minha conta) */
  if (logado() && (h === 'login' || h === 'cadastro')) {
    irDepoisDoLogin();
    return;
  }

  const cur = ['login', 'cadastro', 'recuperar', 'favoritos', 'admin'].includes(h) ? 'conta' : h === 'produtos' ? 'categorias' : h;

  if (h === 'favoritos' || h === 'admin') {
    tab = h;
    h = 'conta';
  } else if (h === 'masculino' || h === 'feminino') {
    FL.g = h === 'masculino' ? 'Masculino' : 'Feminino';
    FL.c = '';
    h = 'categorias';
  } else if (h === 'produtos' || h === 'categorias') {
    FL.g = '';
    h = 'categorias';
  } else if (h === 'login' || h === 'cadastro' || h === 'recuperar') {
    /* Entrar, Criar conta e Recuperar senha ficam na mesma tela (abas) */
    authMode = h;
    h = 'login';
  }

  $$('.page').forEach(p => p.hidden = p.id !== 'p-' + h);

  $$('[data-r]').forEach(a =>
    a.dataset.r === cur
      ? a.setAttribute('aria-current', 'page')
      : a.removeAttribute('aria-current')
  );

  ov.classList.remove('on');
  mt.setAttribute('aria-expanded', 'false');
  mt.textContent = 'Menu';
  document.body.classList.remove('lock');
  if (h === 'colecao' && window.renderColecao) window.renderColecao(colSlug);
  else {
    /* o botão "Veja também" é só da página de coleção */
    const pill = document.querySelector('.col-pill');
    if (pill) pill.classList.remove('on');
  }
  window.scrollTo(0, 0);
  onRoute(h);
  hdrState();
}

/* ==========================================
   ACESSO LIMITADO PARA QUEM NÃO TEM LOGIN
   Sem conta: dá para ver a loja, as coleções e os preços.
   Sacola, favoritos, finalizar pedido e Minha conta pedem login.
========================================== */

let authMode = 'login';
let authAviso = '';
let authReady = !sbClient; /* fica true quando o Supabase responde se há sessão */

const PRIVADAS = {
  carrinho: 'Entre ou crie sua conta para ver sua sacola.',
  conta: 'Entre ou crie sua conta para acessar sua área.',
  favoritos: 'Entre ou crie sua conta para ver seus favoritos.',
  admin: 'Entre com sua conta de administrador.'
};

const logado = () => !!sbUser;
/* só bloqueia depois de saber se há sessão (evita mandar para o login quem já está logado) */
const semLogin = () => authReady && !sbUser;

function pedirLogin(motivo, volta) {
  try { sessionStorage.setItem('b_volta', volta || location.hash || '#home'); } catch (e) { }
  authAviso = motivo || '';
  od(false);
  if (location.hash === '#login') {
    authMode = 'login';
    rauth('login');
  } else {
    location.hash = 'login';
  }
}

function irDepoisDoLogin() {
  let v = '';
  try {
    v = sessionStorage.getItem('b_volta') || '';
    sessionStorage.removeItem('b_volta');
  } catch (e) { }
  v = v.replace(/^#/, '');
  if (!v || ['login', 'cadastro', 'recuperar'].includes(v)) v = 'conta';
  if (v === 'conta') tab = 'pedidos';
  location.hash === '#' + v ? route() : location.hash = v;
}

/* chamado quando o estado do login muda */
function guardRoute() {
  const h = location.hash.slice(1);
  if (semLogin() && PRIVADAS[h]) pedirLogin(PRIVADAS[h], '#' + h);
  else if (logado() && (h === 'login' || h === 'cadastro')) irDepoisDoLogin();
}

/* Cabeçalho transparente sobre o vídeo da tela inicial (somente visual).
   Fica "over" no topo da home; ao rolar, abrir menu/busca/sacola ou em outras páginas, volta a ser branco. */
function hdrState() {
  const w = document.querySelector('.pill-wrap'), home = document.getElementById('p-home');
  if (!w || !home) return;
  const busy = document.body.classList.contains('lock') || document.getElementById('sb').classList.contains('on');
  w.classList.toggle('over', !home.hidden && !busy && scrollY < 40);
}

mt.onclick = () => {
  const o = ov.classList.toggle('on');
  mt.setAttribute('aria-expanded', o);
  mt.textContent = o ? 'Fechar' : 'Menu';
  document.body.classList.toggle('lock', o);
  hdrState();
};

addEventListener('keydown', e => {
  if (e.key === 'Escape' && ov.classList.contains('on')) mt.click();
});

addEventListener('hashchange', route);

document.documentElement.classList.add('js');

const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const trk = document.getElementById('trk'), pg = document.getElementById('pg');

document.getElementById('nx').onclick = () => trk.scrollBy({ left: 300, behavior: 'smooth' });
document.getElementById('pvb').onclick = () => trk.scrollBy({ left: -300, behavior: 'smooth' });

const prog = () => pg.style.width = (trk.scrollLeft + trk.clientWidth) / trk.scrollWidth * 100 + '%';
trk.addEventListener('scroll', prog);
prog();

let dn = 0, sx = 0, sl = 0;

trk.onpointerdown = e => {
  if (e.pointerType !== 'mouse') return;
  dn = 1;
  sx = e.clientX;
  sl = trk.scrollLeft;
  trk.classList.add('dg');
};

addEventListener('pointermove', e => {
  if (dn) trk.scrollLeft = sl - (e.clientX - sx);
});

addEventListener('pointerup', () => {
  dn = 0;
  trk.classList.remove('dg');
});

$$('.ov nav a').forEach(a =>
  a.onmouseenter = () => { document.getElementById('ovi').src = IMG[a.dataset.pv] }
);

if (!RM) addEventListener('pointermove', e => {
  const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
  $$('.f').forEach(f => f.style.translate = (x * f.dataset.d) + 'px ' + (y * f.dataset.d) + 'px');
});

function cnt(e) {
  if (RM) return;
  const to = +e.dataset.to, dec = +e.dataset.dec || 0, suf = e.dataset.suf || '', t0 = performance.now();

  (function f(t) {
    const k = Math.min(1, (t - t0) / 1100);
    e.textContent = (to * (1 - Math.pow(1 - k, 3))).toFixed(dec).replace('.', ',') + suf;
    if (k < 1) requestAnimationFrame(f);
  })(t0);
}

const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) {
    e.target.classList.add('in');
    io.unobserve(e.target);
    if (e.target.classList.contains('cnt')) cnt(e.target);
  }
}), { threshold: .2 });

$$('.rv,.cr,.cnt').forEach(e => io.observe(e));

/* loja */

const ld = (k, d) => {
  try {
    const v = JSON.parse(localStorage.getItem(k));
    return v == null ? d : v;
  } catch (e) {
    return d;
  }
};

const sv = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { }
};

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let cart = ld('b_cart', []);
let orders = ld('b_orders', []);
let addr = ld('b_addr', []);
let me = ld('b_me', {});
let cfg = ld('b_cfg', {});
let tab = 'pedidos';
let wipe = 0;
let fav = ld('b_fav', []);

const FL = { q: '', c: '', g: '', s: [], o: 'novo' };
const SZ = ['P', 'M', 'G', 'GG'];

/* DADOS DE EXEMPLO: edite aqui nome, preço, categoria, tamanhos e foto */

const PR = [
  { id: 1, n: 'Conjunto de linho', g: 'Feminino', c: 'Conjuntos', o: 'Nacional', p: 99.99, s: ['P', 'M', 'G'], i: 'sand', d: 9 },
  { id: 2, n: 'Camisa masculina de linho', g: 'Masculino', c: 'Camisas', o: 'Nacional', p: 49.99, s: ['M', 'G', 'GG'], i: 'linen_m', d: 8 },
  { id: 3, n: 'Vestido jeans', g: 'Feminino', c: 'Vestidos', o: 'Nacional', p: 99.99, s: ['P', 'M'], i: 'denim', d: 7 },
  { id: 4, n: 'Camiseta marrom', g: 'Masculino', c: 'Camisetas', o: 'Nacional', p: 49.99, s: ['P', 'M', 'G', 'GG'], i: 'brown_m', d: 6 },
  { id: 5, n: 'Conjunto de cetim', g: 'Feminino', c: 'Conjuntos', o: 'Importado', p: 99.99, s: ['P', 'M', 'G'], i: 'satin', d: 5 },
  { id: 6, n: 'Camisa manga longa', g: 'Masculino', c: 'Camisas', o: 'Nacional', p: 49.99, s: ['M', 'G'], i: 'jungle_m', d: 4 },
  { id: 7, n: 'Blusa caramelo', g: 'Feminino', c: 'Camisetas', o: 'Nacional', p: 49.99, s: ['P', 'M', 'G'], i: 'bandana', d: 3 },
  { id: 8, n: 'Camiseta e bermuda', g: 'Masculino', c: 'Camisetas', o: 'Importado', p: 99.99, s: ['M', 'G', 'GG'], i: 'tee_m', d: 2 },
  { id: 9, n: 'Camisa listrada de linho', g: 'Feminino', c: 'Camisas', o: 'Nacional', p: 49.99, s: ['P', 'M', 'G'], i: 'linen_f', d: 1 }
];

/* CATÁLOGO REAL: todas as peças das coleções (collections.js) viram produtos do site.
   Cada código aparece uma vez. Se não houver nenhuma peça nas coleções, ficam os exemplos acima. */
const SEM_TAM = 'A confirmar';
const FEM = /^(vestido|blusa|saia|macaquinho|macac|top|body|cropped|biqu|mai[ôo])/i;

const idDoCodigo = s => {
  let h = 5381;
  for (const ch of String(s)) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  return 100000 + h % 900000;
};

const plural = nome => {
  const w = String(nome || '').trim().split(/\s+/)[0];
  if (!w) return 'Outros';
  const c = w[0].toUpperCase() + w.slice(1).toLowerCase();
  return /s$/i.test(c) ? c : c + 's';
};

function catalogoDasColecoes() {
  const out = [], vistos = new Set();
  /* peças cadastradas no painel que não estão em nenhum look (só com banco) */
  const avulsas = (window.BRANDS_AVULSOS || []).length
    ? [{ nome: '', slug: '', ordem: -1, looks: [{ pecas: window.BRANDS_AVULSOS }] }] : [];

  avulsas.concat((window.BRANDS_COLECOES || [])
    .filter(c => c.publicado !== false)
    .sort((a, b) => (a.ordem || 0) - (b.ordem || 0)))
    .forEach((c, ci) => (c.looks || []).forEach((l, li) => (l.pecas || []).forEach(pc => {
      if (!pc || !pc.codigo || vistos.has(pc.codigo)) return;
      vistos.add(pc.codigo);

      const key = 'col_' + pc.codigo;
      IMG[key] = pc.foto || l.foto;
      const gen = pc.genero || l.genero;

      out.push({
        id: idDoCodigo(pc.codigo),
        uuid: pc.uuid || null,
        n: pc.nome,
        ref: pc.codigo,
        desc: pc.descricao || '',
        g: gen === 'f' ? 'Feminino' : gen === 'm' ? 'Masculino' : (FEM.test(pc.nome) ? 'Feminino' : 'Masculino'),
        c: pc.categoria || plural(pc.nome),
        o: c.nome || 'Brands',
        col: c.nome,
        slug: c.slug,
        p: Number(pc.preco) || 0,
        pd: Number(pc.precoDe) || 0,
        s: pc.tamanhos && pc.tamanhos.length ? pc.tamanhos : [SEM_TAM],
        i: key,
        d: 100000 - (ci * 1000 + li * 10)
      });
    })));

  return out;
}

{
  const doCatalogo = catalogoDasColecoes();
  if (doCatalogo.length) PR.splice(0, PR.length, ...doCatalogo);
}

const Rm = v => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',');
const byId = i => PR.find(p => p.id == i);

/* remove da sacola/favoritos peças que não existem mais no catálogo */
cart = cart.filter(x => byId(x.id));
fav = fav.filter(id => byId(id));
const tot = () => cart.reduce((a, x) => a + (byId(x.id)?.p || 0) * x.q, 0);
const nCart = () => cart.reduce((a, x) => a + x.q, 0);

/* Cartão de produto: foto grande, nome em serifa com coração ao lado e "compra rápida" (tamanhos + sacola) */
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.4A4 4 0 0119 10c0 5.6-7 10-7 10z"/></svg>';

/* pd-col: nome da coleção, aparece ao passar o mouse na foto (no celular fica embaixo do nome) */
const pcard = p => {
  const on = fav.includes(p.id);
  const tams = p.s.filter(s => s !== SEM_TAM);
  const sizes = tams.length ? `<div class="szs">${tams.map((s, i) => `<button class="sz${i ? '' : ' on'}" data-sz="${esc(s)}" aria-label="Tamanho ${esc(s)}">${esc(s)}</button>`).join('')}</div>` : '';
  const sub = p.ref ? 'Ref. ' + esc(p.ref) : `${p.g} · ${p.o} · ${p.c}`;
  const consulta = p.ref ? `<a class="pd-wa" href="${wa('Olá! Vim pelo site da Brands Outlet e tenho interesse em: ' + p.n + ' (' + p.ref + ')' + (p.col ? ', ' + p.col : '') + '.')}" target="_blank" rel="noopener">Consultar no WhatsApp</a>` : '';

  return `<article class="pd"><div class="pd-media"><div class="ph2"><img src="${esc(IMG[p.i])}" alt="${esc(p.n)}" loading="lazy" decoding="async">${p.col ? `<span class="pd-col">${esc(p.col)}</span>` : ''}</div><div class="pd-quick">${sizes}<button class="add" data-add="${p.id}">Adicionar à sacola</button>${consulta}</div></div><div class="pd-info"><div class="pd-top"><h3>${esc(p.n)}</h3><button class="heart${on ? ' on' : ''}" data-fav="${p.id}" aria-label="Favoritar ${esc(p.n)}" aria-pressed="${on}">${HEART}</button></div><small>${sub}${p.col ? `<span class="pd-col-m"> · ${esc(p.col)}</span>` : ''}</small><b class="pc2">${p.pd > p.p ? `<s>${Rm(p.pd)}</s> ` : ''}${Rm(p.p)}</b></div></article>`;
};

const lines = c => c.map((x, i) => {
  const p = byId(x.id);
  if (!p) return '';
  return `<div class="ln"><img src="${IMG[p.i]}" alt=""><div><b>${p.n}</b><small>Tam. ${x.s} · ${Rm(p.p)}</small><div class="qt"><button data-q="-1" data-i="${i}" aria-label="Menos">−</button><span>${x.q}</span><button data-q="1" data-i="${i}" aria-label="Mais">+</button></div></div><button class="rm" data-rm="${i}" aria-label="Remover">×</button></div>`;
}).join('') || '<p class="em" style="padding:18px 0">Seu carrinho está vazio.</p>';

function upCart() {
  sv('b_cart', cart);
  const b = $('#bd'), n = nCart();
  b.textContent = n;
  b.hidden = !n;
  const tb = $('#tbd');
  tb.textContent = n;
  tb.hidden = !n;
  b.classList.add('pop');
  setTimeout(() => b.classList.remove('pop'), 300);
  $('#dl').innerHTML = lines(cart);
  $('#dt').textContent = Rm(tot());
  rcart();
}

function rcart() {
  $('#cl').innerHTML = lines(cart);
  $('#ct').textContent = Rm(tot());
  $('#cs').style.display = cart.length ? '' : 'none';
}

const dr = $('#dr'), sc = $('#sc'), sb = $('#sb'), qi = $('#q');

const od = o => {
  dr.classList.toggle('on', o);
  sc.classList.toggle('on', o);
  document.body.classList.toggle('lock', o);
  hdrState();
};

function add(id, s) {
  const k = cart.find(x => x.id == id && x.s === s);
  k ? k.q++ : cart.push({ id: +id, s, q: 1 });
  upCart();
  od(true);
}

/* ==========================================
   PÁGINA DE CATEGORIAS (substitui a antiga página de produtos)
   Lateral: Masculino/Feminino + tipos de peça (botão amplia a lateral com fotos).
   Topo: vídeo do gênero (BRANDS_CATEGORIAS em collections.js). Abaixo: todas as peças.
========================================== */

let catHeroKey = null;

function rcatHero(base) {
  const key = FL.g ? FL.g.toLowerCase() : 'todos';
  if (catHeroKey === key) return;
  catHeroKey = key;

  const cf = (window.BRANDS_CATEGORIAS || {})[key] || {};
  const poster = cf.poster || (base[0] ? IMG[base[0].i] : IMG.couple);
  const vid = cf.video
    ? `<video autoplay muted loop playsinline preload="metadata" poster="${esc(poster)}" aria-hidden="true">${cf.videoMobile ? `<source src="${esc(cf.videoMobile)}" type="video/mp4" media="(max-width:860px) and (orientation:portrait)">` : ''}<source src="${esc(cf.video)}" type="video/mp4"></video>`
    : '';
  const txt = {
    todos: 'Todas as peças das nossas coleções, em um só lugar.',
    masculino: 'Camisas, camisetas, polos, bermudas e calças das nossas coleções.',
    feminino: 'Blusas, vestidos, calças, shorts e conjuntos das nossas coleções.'
  }[key] || '';

  $('#cat2hero').style.setProperty('--foco', cf.foco || '50% 50%');
  $('#cat2hero').innerHTML = `<img src="${esc(poster)}" alt="">${vid}<div class="cat2-ht"><small>Brands Outlet Joinville</small><h1>${FL.g || 'Todas as peças'}</h1><p>${txt}</p></div>`;

  const v = $('#cat2hero video');
  if (v) {
    v.muted = true;
    const pl = v.play();
    if (pl && pl.catch) pl.catch(() => { });
  }
}

function rcatalogo() {
  const q = FL.q.trim().toLowerCase();
  const base = PR.filter(p => !FL.g || p.g === FL.g);
  if (FL.c && !base.some(p => p.c === FL.c)) FL.c = '';

  const l = base.filter(p =>
    (!FL.c || p.c === FL.c) &&
    (!q || (p.n + ' ' + (p.ref || '') + ' ' + (p.col || '') + ' ' + p.c).toLowerCase().includes(q))
  );

  l.sort(
    FL.o === 'menor' ? (a, b) => a.p - b.p :
      FL.o === 'maior' ? (a, b) => b.p - a.p :
        (a, b) => b.d - a.d
  );

  $('#cat2gen').innerHTML = ['Masculino', 'Feminino'].map(g => {
    const on = FL.g === g;
    return `<a href="#${on ? 'categorias' : g.toLowerCase()}" class="${on ? 'on' : ''}"${on ? ' aria-current="true"' : ''}>${g}</a>`;
  }).join('');

  const cats = [...new Set(base.map(p => p.c))].sort((a, b) => a.localeCompare(b, 'pt'));
  const item = (v, n, it) => `<button type="button" class="cat2-c${FL.c === v ? ' on' : ''}" data-cc="${esc(v)}"${FL.c === v ? ' aria-pressed="true"' : ''}><span class="cat2-ci">${it[0] ? `<img src="${esc(IMG[it[0].i])}" alt="" loading="lazy" decoding="async">` : ''}</span><span class="cat2-cn">${esc(n)}</span><small>${it.length}</small></button>`;

  $('#cat2list').innerHTML = item('', 'Todas as peças', base) + cats.map(c => item(c, c, base.filter(p => p.c === c))).join('');

  const cols = (window.BRANDS_COLECOES || []).filter(c => c.publicado !== false).sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
  $('#cat2cols').innerHTML = cols.length
    ? '<h3>Coleções</h3>' + cols.map(c => `<a href="#colecao/${esc(c.slug)}">${esc(c.nome)}</a>`).join('')
    : '';

  rcatHero(base);

  $('#cat2n').textContent = l.length + (l.length == 1 ? ' peça' : ' peças') + (FL.c ? ' · ' + FL.c : '');
  $('#cat2grid').innerHTML = l.map(pcard).join('') || '<p class="em">Nenhuma peça encontrada. Tente outra busca ou categoria.</p>';
  $('#cat2q').value = FL.q;
  $('#cat2o').value = FL.o;
}

const fi = (id, l, v, ty) => `<label class="fl">${l}<input class="in" id="${id}" type="${ty || 'text'}" value="${esc(v)}"></label>`;

/* ==========================================
   PAINEL ADMINISTRATIVO SUPABASE
========================================== */

let adminSection = 'dashboard';
let adminEditingProduct = null;
let adminCache = {
  products: [],
  categories: [],
  inventory: [],
  orders: [],
  orderItems: [],
  profiles: []
};

function adminNotice(message, error = false) {
  const el = $('#admin-message');
  if (!el) return;

  el.textContent = message;
  el.style.color = error ? 'var(--red)' : 'var(--ink)';
}

function adminDate(value) {
  if (!value) return '—';

  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';

  return d.toLocaleString('pt-BR');
}

function adminStatusOptions(current) {
  const statuses = [
    'pendente',
    'pago',
    'em_preparacao',
    'enviado',
    'entregue',
    'cancelado'
  ];

  return statuses.map(s =>
    `<option value="${s}" ${s === current ? 'selected' : ''}>${s.replaceAll('_', ' ')}</option>`
  ).join('');
}

function adminNavigation() {
  const sections = [
    ['dashboard', 'Visão geral'],
    ['products', 'Produtos'],
    ['categories', 'Categorias'],
    ['inventory', 'Estoque'],
    ['orders', 'Pedidos'],
    ['customers', 'Clientes']
  ];

  return `<div class="admin-navigation" style="display:flex;gap:8px;flex-wrap:wrap;margin:18px 0">
    ${sections.map(([id, label]) =>
    `<button type="button" class="chip${adminSection === id ? ' on' : ''}" data-admin-section="${id}">${label}</button>`
  ).join('')}
  </div>`;
}

async function loadAdminPanel() {
  if (!sbClient || !sbUser || sbProfile?.role !== 'admin') {
    $('#ac').innerHTML = '<p class="em">Acesso restrito. Entre com uma conta de administrador.</p>';
    return;
  }

  $('#ac').innerHTML = '<p class="sm">Carregando dados do painel...</p>';

  try {
    const [
      productsResult,
      categoriesResult,
      inventoryResult,
      ordersResult,
      itemsResult,
      profilesResult
    ] = await Promise.all([
      sbClient.from('products').select('*').order('created_at', { ascending: false }),
      sbClient.from('categories').select('*').order('name'),
      sbClient.from('inventory').select('*'),
      sbClient.from('orders').select('*').order('created_at', { ascending: false }),
      sbClient.from('order_items').select('*'),
      sbClient.from('profiles').select('*').order('created_at', { ascending: false })
    ]);

    const results = [
      ['Produtos', productsResult],
      ['Categorias', categoriesResult],
      ['Estoque', inventoryResult],
      ['Pedidos', ordersResult],
      ['Itens dos pedidos', itemsResult],
      ['Clientes', profilesResult]
    ];

    const failed = results.filter(([name, result]) => result.error);

    if (failed.length) {
      console.error('Erros ao carregar painel:', failed);
    }

    adminCache = {
      products: productsResult.data || [],
      categories: categoriesResult.data || [],
      inventory: inventoryResult.data || [],
      orders: ordersResult.data || [],
      orderItems: itemsResult.data || [],
      profiles: profilesResult.data || []
    };

    renderAdminPanel();

    if (failed.length) {
      adminNotice(
        'Algumas informações não puderam ser carregadas: ' +
        failed.map(([name, result]) => name + ': ' + result.error.message).join(' | '),
        true
      );
    }

  } catch (error) {
    console.error('Erro ao carregar painel administrativo:', error);
    $('#ac').innerHTML = '<p class="em">Não foi possível carregar o painel. Confira sua conexão e as permissões do Supabase.</p>';
  }
}

function renderAdminPanel() {
  if (!sbUser || sbProfile?.role !== 'admin') return;

  const products = adminCache.products;
  const categories = adminCache.categories;
  const inventory = adminCache.inventory;
  const allOrders = adminCache.orders;
  const customers = adminCache.profiles.filter(p => p.role !== 'admin');

  const totalOrders = allOrders.reduce((sum, order) => sum + Number(order.total || 0), 0);
  const pendingOrders = allOrders.filter(o => !['entregue', 'cancelado'].includes(o.status)).length;

  let content = '';

  if (adminSection === 'dashboard') {
    content = `
      <div class="stats">
        <div><b>${products.length}</b>Produtos cadastrados</div>
        <div><b>${allOrders.length}</b>Pedidos registrados</div>
        <div><b>${customers.length}</b>Clientes cadastrados</div>
        <div><b>${Rm(totalOrders)}</b>Total em pedidos</div>
      </div>

      <div class="stats" style="margin-top:12px">
        <div><b>${categories.length}</b>Categorias</div>
        <div><b>${pendingOrders}</b>Pedidos em andamento</div>
        <div><b>${inventory.reduce((sum, item) => sum + Number(item.quantity || 0), 0)}</b>Unidades em estoque</div>
        <div><b>Administrador</b>Acesso autorizado</div>
      </div>

      <h3 style="margin-top:28px">Pedidos recentes</h3>
      ${allOrders.slice(0, 5).map(order => `
        <div class="od">
          <div>
            <b>Pedido #${esc(String(order.id).slice(0, 8))}</b>
            <small>${adminDate(order.created_at)} · ${esc(order.status || 'pendente')}</small>
          </div>
          <b>${Rm(order.total)}</b>
        </div>
      `).join('') || '<p class="em">Ainda não existem pedidos no banco de dados.</p>'}
    `;
  }

  if (adminSection === 'products') {
    content = renderAdminProducts();
  }

  if (adminSection === 'categories') {
    content = renderAdminCategories();
  }

  if (adminSection === 'inventory') {
    content = renderAdminInventory();
  }

  if (adminSection === 'orders') {
    content = renderAdminOrders();
  }

  if (adminSection === 'customers') {
    content = renderAdminCustomers();
  }

  $('#ac').innerHTML = `
    <section class="admin-panel">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
        <div>
          <h2 style="margin:0">Painel administrativo</h2>
          <p class="sm" style="margin:5px 0 0">Dados conectados ao Supabase</p>
        </div>
        <button type="button" class="chip" data-admin-refresh>Atualizar dados</button>
      </div>

      ${adminNavigation()}

      <p id="admin-message" class="sm" role="status" style="margin:12px 0"></p>

      ${content}
    </section>
  `;
}

function renderAdminProducts() {
  const editing = adminEditingProduct
    ? adminCache.products.find(p => p.id === adminEditingProduct)
    : null;

  const categoryOptions = adminCache.categories.map(c =>
    `<option value="${c.id}" ${editing?.category_id === c.id ? 'selected' : ''}>${esc(c.name)}</option>`
  ).join('');

  return `
    <div class="od" style="display:block">
      <h3>${editing ? 'Editar produto' : 'Cadastrar produto'}</h3>

      <div class="g2">
        ${fi('admin-product-name', 'Nome do produto', editing?.name || '')}
        ${fi('admin-product-price', 'Preço (ex.: 99.90)', editing?.price ?? '', 'number')}
        ${fi('admin-product-gender', 'Gênero (Masculino/Feminino)', editing?.gender || '')}
        ${fi('admin-product-origin', 'Origem (Nacional/Importado)', editing?.origin || '')}
        ${fi('admin-product-image', 'Imagem (chave em IMG ou caminho)', editing?.image_key || '')}
      </div>

      <label class="fl" style="display:block;margin-top:12px">
        Descrição
        <textarea class="in" id="admin-product-description" rows="3" style="width:100%">${esc(editing?.description || '')}</textarea>
      </label>

      <label class="fl" style="display:block;margin-top:12px">
        Categoria
        <select class="in" id="admin-product-category" style="width:100%">
          <option value="">Sem categoria</option>
          ${categoryOptions}
        </select>
      </label>

      <label class="fl" style="display:block;margin-top:12px">
        Tamanhos separados por vírgula
        <input class="in" id="admin-product-sizes" value="${esc((editing?.sizes || []).join(', '))}" placeholder="P, M, G, GG" style="width:100%">
      </label>

      <label style="display:flex;align-items:center;gap:8px;margin:14px 0">
        <input type="checkbox" id="admin-product-active" ${editing ? (editing.active ? 'checked' : '') : 'checked'}>
        Produto ativo
      </label>

      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn red" data-admin-save-product>${editing ? 'Salvar alterações' : 'Cadastrar produto'}</button>
        ${editing ? '<button type="button" class="btn ghost" data-admin-cancel-edit>Cancelar edição</button>' : ''}
      </div>
    </div>

    <h3 style="margin-top:28px">Produtos cadastrados (${adminCache.products.length})</h3>

    ${adminCache.products.map(p => {
    const category = adminCache.categories.find(c => c.id === p.category_id);
    const stock = adminCache.inventory
      .filter(i => i.product_id === p.id)
      .reduce((sum, i) => sum + Number(i.quantity || 0), 0);

    return `
        <div class="od" style="align-items:flex-start">
          <div style="min-width:0;flex:1">
            <b>${esc(p.name)}</b>
            <small>${esc(p.gender || 'Sem gênero')} · ${esc(category?.name || 'Sem categoria')} · ${esc(p.active ? 'Ativo' : 'Inativo')}</small>
            <small>${Rm(p.price)} · Estoque: ${stock} unidade(s)</small>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="chip" data-admin-edit-product="${p.id}">Editar</button>
            <button type="button" class="chip" data-admin-delete-product="${p.id}">Excluir</button>
          </div>
        </div>
      `;
  }).join('') || '<p class="em">Nenhum produto cadastrado no banco de dados.</p>'}
  `;
}

function renderAdminCategories() {
  return `
    <div class="od" style="display:block">
      <h3>Nova categoria</h3>
      <div class="g2">
        ${fi('admin-category-name', 'Nome da categoria', '')}
        ${fi('admin-category-slug', 'Slug (ex.: camisetas)', '')}
        ${fi('admin-category-image', 'Imagem (chave ou caminho)', '')}
      </div>
      <label style="display:flex;align-items:center;gap:8px;margin:14px 0">
        <input type="checkbox" id="admin-category-active" checked>
        Categoria ativa
      </label>
      <button type="button" class="btn red" data-admin-save-category>Cadastrar categoria</button>
    </div>

    <h3 style="margin-top:28px">Categorias cadastradas</h3>

    ${adminCache.categories.map(c => `
      <div class="od">
        <div>
          <b>${esc(c.name)}</b>
          <small>${esc(c.slug || '')} · ${c.active ? 'Ativa' : 'Inativa'}</small>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="chip" data-admin-toggle-category="${c.id}" data-active="${c.active ? 'true' : 'false'}">${c.active ? 'Desativar' : 'Ativar'}</button>
          <button type="button" class="chip" data-admin-delete-category="${c.id}">Excluir</button>
        </div>
      </div>
    `).join('') || '<p class="em">Nenhuma categoria cadastrada.</p>'}
  `;
}

function renderAdminInventory() {
  return `
    <p class="sm">Informe a quantidade disponível de cada tamanho. Ao salvar, o estoque será atualizado no banco.</p>

    ${adminCache.products.map(p => {
    const sizes = p.sizes || [];

    return `
        <div class="od" style="display:block">
          <b>${esc(p.name)}</b>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin:12px 0">
            ${sizes.map(size => {
      const item = adminCache.inventory.find(i => i.product_id === p.id && i.size === size);
      return `
                <label class="fl" style="min-width:75px">
                  ${esc(size)}
                  <input
                    class="in"
                    type="number"
                    min="0"
                    step="1"
                    value="${Number(item?.quantity || 0)}"
                    data-stock-size="${esc(size)}"
                    data-stock-product="${p.id}"
                    style="width:80px"
                  >
                </label>
              `;
    }).join('') || '<span class="sm">Cadastre tamanhos no produto para controlar o estoque.</span>'}
          </div>
          ${sizes.length ? `<button type="button" class="btn red" data-admin-save-stock="${p.id}">Salvar estoque</button>` : ''}
        </div>
      `;
  }).join('') || '<p class="em">Cadastre produtos antes de gerenciar o estoque.</p>'}
  `;
}

function renderAdminOrders() {
  return adminCache.orders.map(order => {
    const items = adminCache.orderItems.filter(i => i.order_id === order.id);
    const customer = adminCache.profiles.find(p => p.id === order.user_id);

    return `
      <div class="od" style="display:block">
        <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div>
            <b>Pedido #${esc(String(order.id).slice(0, 8))}</b>
            <small>${adminDate(order.created_at)}</small>
            <small>Cliente: ${esc(customer?.full_name || 'Cliente')}</small>
          </div>
          <b>${Rm(order.total)}</b>
        </div>

        <ul style="margin:12px 0;padding-left:20px">
          ${items.map(item => `
            <li>${esc(item.product_name)} · ${Number(item.quantity || 0)} un. · ${Rm(item.unit_price)}</li>
          `).join('') || '<li>Itens não encontrados</li>'}
        </ul>

        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <label class="fl">
            Status
            <select class="in" id="admin-order-status-${order.id}">
              ${adminStatusOptions(order.status || 'pendente')}
            </select>
          </label>
          <button type="button" class="btn red" data-admin-update-order="${order.id}">Atualizar pedido</button>
        </div>
      </div>
    `;
  }).join('') || '<p class="em">Ainda não existem pedidos cadastrados no Supabase.</p>';
}

function renderAdminCustomers() {
  return `
    <h3>Clientes cadastrados (${adminCache.profiles.filter(p => p.role !== 'admin').length})</h3>

    ${adminCache.profiles.filter(p => p.role !== 'admin').map(p => `
      <div class="od">
        <div>
          <b>${esc(p.full_name || 'Nome não informado')}</b>
          <small>${esc(p.phone || 'Telefone não informado')}</small>
          <small>${adminDate(p.created_at)}</small>
        </div>
        <span class="sm">${esc(p.role || 'customer')}</span>
      </div>
    `).join('') || '<p class="em">Nenhum cliente cadastrado.</p>'}
  `;
}

async function adminSaveProduct() {
  if (!sbClient || sbProfile?.role !== 'admin') return;

  const name = $('#admin-product-name')?.value.trim();
  const price = Number($('#admin-product-price')?.value);
  const gender = $('#admin-product-gender')?.value.trim();
  const origin = $('#admin-product-origin')?.value.trim();
  const imageKey = $('#admin-product-image')?.value.trim();
  const description = $('#admin-product-description')?.value.trim();
  const categoryId = $('#admin-product-category')?.value || null;
  const sizes = ($('#admin-product-sizes')?.value || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  const active = $('#admin-product-active')?.checked ?? true;

  if (!name) {
    adminNotice('Informe o nome do produto.', true);
    return;
  }

  if (!Number.isFinite(price) || price < 0) {
    adminNotice('Informe um preço válido.', true);
    return;
  }

  if (!sizes.length) {
    adminNotice('Informe pelo menos um tamanho.', true);
    return;
  }

  const payload = {
    name,
    price,
    gender: gender || null,
    origin: origin || null,
    image_key: imageKey || null,
    description: description || null,
    category_id: categoryId,
    sizes,
    active,
    updated_at: new Date().toISOString()
  };

  adminNotice('Salvando produto...');

  let result;

  if (adminEditingProduct) {
    result = await sbClient
      .from('products')
      .update(payload)
      .eq('id', adminEditingProduct);
  } else {
    result = await sbClient
      .from('products')
      .insert(payload);
  }

  if (result.error) {
    console.error(result.error);
    adminNotice('Erro ao salvar produto: ' + result.error.message, true);
    return;
  }

  adminEditingProduct = null;
  await loadAdminPanel();
  adminNotice('Produto salvo com sucesso!');
}

async function adminDeleteProduct(id) {
  if (!confirm('Tem certeza de que deseja excluir este produto?')) return;

  const { error } = await sbClient
    .from('products')
    .delete()
    .eq('id', id);

  if (error) {
    adminNotice('Não foi possível excluir: ' + error.message, true);
    return;
  }

  adminEditingProduct = null;
  await loadAdminPanel();
  adminNotice('Produto excluído com sucesso.');
}

async function adminSaveCategory() {
  const name = $('#admin-category-name')?.value.trim();
  const slug = $('#admin-category-slug')?.value.trim();
  const imageKey = $('#admin-category-image')?.value.trim();
  const active = $('#admin-category-active')?.checked ?? true;

  if (!name || !slug) {
    adminNotice('Informe o nome e o slug da categoria.', true);
    return;
  }

  const { error } = await sbClient
    .from('categories')
    .insert({
      name,
      slug,
      image_key: imageKey || null,
      active
    });

  if (error) {
    adminNotice('Erro ao cadastrar categoria: ' + error.message, true);
    return;
  }

  await loadAdminPanel();
  adminNotice('Categoria cadastrada com sucesso!');
}

async function adminToggleCategory(id, active) {
  const { error } = await sbClient
    .from('categories')
    .update({ active: !active })
    .eq('id', id);

  if (error) {
    adminNotice('Erro ao atualizar categoria: ' + error.message, true);
    return;
  }

  await loadAdminPanel();
  adminNotice('Categoria atualizada.');
}

async function adminDeleteCategory(id) {
  if (!confirm('Deseja excluir esta categoria? Produtos vinculados podem impedir a exclusão.')) return;

  const { error } = await sbClient
    .from('categories')
    .delete()
    .eq('id', id);

  if (error) {
    adminNotice('Não foi possível excluir a categoria: ' + error.message, true);
    return;
  }

  await loadAdminPanel();
  adminNotice('Categoria excluída.');
}

async function adminSaveStock(productId) {
  const inputs = $$(`[data-stock-product="${CSS.escape(productId)}"]`);

  const rows = inputs.map(input => ({
    product_id: productId,
    size: input.dataset.stockSize,
    quantity: Math.max(0, parseInt(input.value, 10) || 0),
    updated_at: new Date().toISOString()
  }));

  if (!rows.length) {
    adminNotice('Este produto não possui tamanhos cadastrados.', true);
    return;
  }

  const { error } = await sbClient
    .from('inventory')
    .upsert(rows, { onConflict: 'product_id,size' });

  if (error) {
    adminNotice('Erro ao salvar estoque: ' + error.message, true);
    return;
  }

  await loadAdminPanel();
  adminNotice('Estoque atualizado com sucesso!');
}

async function adminUpdateOrder(orderId) {
  const statusElement = $('#admin-order-status-' + CSS.escape(orderId));
  const status = statusElement?.value;

  if (!status) {
    adminNotice('Selecione um status válido.', true);
    return;
  }

  const { error } = await sbClient
    .from('orders')
    .update({ status })
    .eq('id', orderId);

  if (error) {
    adminNotice('Erro ao atualizar pedido: ' + error.message, true);
    return;
  }

  await loadAdminPanel();
  adminNotice('Status do pedido atualizado!');
}

/* ==========================================
   PERFIL E CONTA
========================================== */

function currentProfile() {
  if (!sbUser) return null;

  return {
    n: sbProfile?.full_name || sbUser.user_metadata?.full_name || sbUser.email?.split('@')[0] || 'Cliente',
    e: sbUser.email || '',
    t: sbProfile?.phone || sbUser.user_metadata?.phone || ''
  };
}

function racc() {
  const TL = [
    ['favoritos', 'Favoritos', '<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.4A4 4 0 0119 10c0 5.6-7 10-7 10z"/>'],
    ['pedidos', 'Pedidos', '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 016 0"/>'],
    ['enderecos', 'Endereços', '<path d="M12 21s-6-5.3-6-10a6 6 0 0112 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>'],
    ['dados', 'Meus dados', '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4-6.5 8-6.5s7 2 8 6.5"/>'],
    ['config', 'Ajustes', '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1-2.1"/>']
  ];

  const u = currentProfile();
  const isAdmin = sbProfile?.role === 'admin';

  if (isAdmin) {
    TL.push(['admin', 'Painel', '<path d="M5 20V10M12 20V4M19 20v-7"/>']);
  }

  if (tab === 'admin' && !isAdmin) tab = 'pedidos';

  $('#pf').innerHTML = '<div class="phd">' + (
    u
      ? `<div><h1 style="font-size:2.2rem">Olá, ${esc(u.n.split(' ')[0])}</h1><p class="sm" style="margin:0">${esc(u.e)}</p></div><button class="chip" data-logout>Sair</button>`
      : '<a class="login-card" href="#login"><span>Entrar / Cadastre-se</span><b>›</b></a>'
  ) + '</div><span class="promo">15% de cashback na sua próxima compra</span>';

  $('#tabs').innerHTML = TL.map(([k, n, d]) =>
    `<button class="tile2${tab === k ? ' on' : ''}" data-tab="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg><span>${n}</span></button>`
  ).join('');

  let h = '';

  if (tab === 'favoritos') {
    h = fav.length
      ? '<div class="pgr">' + fav.map(id => byId(id)).filter(Boolean).map(pcard).join('') + '</div>'
      : '<div class="empty"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.4A4 4 0 0119 10c0 5.6-7 10-7 10z"/></svg><p>Sua lista de desejos está vazia.<br>Toque no coração das peças para salvar aqui.</p><a class="btn red" href="#produtos">Ver produtos</a></div>';
  }

  if (tab === 'pedidos') {
    h = orders.length
      ? orders.map(o => `<div class="od"><div><b>Pedido #${esc(o.id)}</b><small>${esc(o.d)} · ${esc(o.st)}</small></div><ul>${o.it.map(i => `<li>${esc(i)}</li>`).join('')}</ul><b>${Rm(o.t)}</b></div>`).join('')
      : '<p class="em">Você ainda não tem pedidos. Quando finalizar um pelo WhatsApp, ele aparece aqui.</p>';
  }

  if (tab === 'enderecos') {
    h = addr.map((a, i) => `<div class="od"><div><b>${esc(a.n) || 'Endereço'}</b><small>${esc(a.r)}, ${esc(a.nu)} · ${esc(a.b)} · ${esc(a.c)}/${esc(a.u)} · CEP ${esc(a.z)}</small></div><button class="link" data-da="${i}" style="background:none;border-width:0 0 1.5px;cursor:pointer;color:var(--ink)">Remover</button></div>`).join('') +
      `<h3 style="margin:24px 0 12px">Novo endereço</h3><div class="g2">${fi('a_n', 'Apelido (casa, trabalho)', '')}${fi('a_z', 'CEP', '')}${fi('a_r', 'Rua', '')}${fi('a_nu', 'Número', '')}${fi('a_b', 'Bairro', '')}${fi('a_c', 'Cidade', '')}${fi('a_u', 'UF', '')}</div><button class="btn red" data-sa>Salvar endereço</button>`;
  }

  if (tab === 'dados') {
    const profile = currentProfile() || { n: '', e: '', t: '' };
    h = `<div class="g2">${fi('m_n', 'Nome completo', profile.n, '')}${fi('m_e', 'E-mail', profile.e, 'email')}${fi('m_t', 'WhatsApp', profile.t, 'tel')}</div><button class="btn red" data-sm>Salvar dados</button> <span class="sm" id="ms"></span>`;
  }

  if (tab === 'config') {
    h = `<div class="od"><label for="th">Tema do site</label><select id="th" class="in" style="max-width:200px"><option value="auto">Automático</option><option value="light">Claro</option><option value="dark">Escuro</option></select></div><div class="od"><label><input type="checkbox" id="nt" ${cfg.nt ? 'checked' : ''}> Quero receber as novidades da semana pelo WhatsApp</label></div><div class="od"><label><input type="checkbox" id="cm" ${cfg.cm ? 'checked' : ''}> Reduzir animações</label></div><button class="btn ghost" data-wipe>${wipe ? 'Clique de novo para confirmar' : 'Apagar meus dados neste aparelho'}</button>`;
  }

  if (tab === 'admin' && isAdmin) {
    h = '<p class="sm">Carregando painel administrativo...</p>';
  }

  $('#ac').innerHTML = h + (
    tab === 'admin'
      ? ''
      : '<p class="sm" style="margin-top:24px">Favoritos, pedidos de demonstração e endereços ficam salvos neste aparelho.</p>'
  );

  if (tab === 'config') $('#th').value = cfg.theme || 'auto';

  if (tab === 'admin' && isAdmin) {
    loadAdminPanel();
  }
}

/* ==========================================
   CONFIGURAÇÕES E CHECKOUT
========================================== */

function applyCfg() {
  const d = document.documentElement;
  if (cfg.theme && cfg.theme !== 'auto') d.dataset.theme = cfg.theme;
  else delete d.dataset.theme;
  d.classList.toggle('calm', !!cfg.cm);
}

function checkout() {
  if (!cart.length) return;

  const L = cart.map(x => {
    const p = byId(x.id);
    return x.q + 'x ' + p.n + ' (' + x.s + ') - ' + Rm(p.p * x.q);
  });

  const T = tot();

  orders.unshift({
    id: String(Date.now()).slice(-6),
    d: new Date().toLocaleDateString('pt-BR'),
    it: L,
    t: T,
    st: 'Enviado pelo WhatsApp'
  });

  sv('b_orders', orders);

  window.open(
    wa('Olá! Quero finalizar este pedido do site:\n' + L.join('\n') + '\nTotal: ' + Rm(T)),
    '_blank',
    'noopener'
  );

  cart = [];
  upCart();
  od(false);
  tab = 'pedidos';
  location.hash = 'conta';
  racc();
}

/* ==========================================
   ROTAS INTERNAS
========================================== */

function onRoute(h) {
  sb.classList.remove('on');
  od(false);

  if (h === 'carrinho') rcart();
  if (h === 'conta') racc();
  if (h === 'categorias') rcatalogo();
  if (h === 'login') rauth(authMode);
}

$('#sbtn').onclick = () => {
  const o = sb.classList.toggle('on');
  hdrState();
  if (o) setTimeout(() => qi.focus(), 250);
};

/* sacola: sem login, pede para entrar */
const abrirSacola = () => semLogin() ? pedirLogin(PRIVADAS.carrinho, location.hash || '#home') : od(true);

$('#cbtn').onclick = abrirSacola;
$('#dx').onclick = sc.onclick = () => od(false);

qi.oninput = () => {
  const v = qi.value.trim().toLowerCase();

  $('#sg').innerHTML = v
    ? (PR.filter(p => (p.n + ' ' + (p.ref || '') + ' ' + (p.col || '')).toLowerCase().includes(v)).slice(0, 5).map(p => `<a href="#categorias" data-sg="${esc(p.ref || p.n)}"><img src="${esc(IMG[p.i])}" alt=""><span>${esc(p.n)}${p.ref ? ' · ' + esc(p.ref) : ''}</span><b>${Rm(p.p)}</b></a>`).join('') || '<p class="em" style="padding:8px">Nada encontrado.</p>')
    : '';
};

/* Busca do topo: abre Categorias com o texto buscado (em todas as peças) */
function buscarNoCatalogo(texto) {
  FL.q = texto;
  FL.g = '';
  FL.c = '';
  sb.classList.remove('on');
  hdrState();
  location.hash === '#categorias' ? rcatalogo() : location.hash = 'categorias';
}

qi.onkeydown = e => {
  if (e.key === 'Enter') buscarNoCatalogo(qi.value.trim());
};

addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    sb.classList.remove('on');
    od(false);
  }
});

/* Formulários de login/cadastro: Enter aciona o botão (data-auth) sem recarregar a página */
document.addEventListener('submit', e => {
  if (e.target.closest('.auth-form')) e.preventDefault();
});

$('#cat2q').oninput = e => {
  FL.q = e.target.value;
  rcatalogo();
};

$('#cat2o').onchange = e => {
  FL.o = e.target.value;
  rcatalogo();
};

/* botão de ampliar a lateral de categorias (mostra as categorias com foto) */
$('#cat2exp').onclick = () => {
  const big = $('#cat2').classList.toggle('big');
  const b = $('#cat2exp');
  b.setAttribute('aria-expanded', big);
  b.setAttribute('aria-label', big ? 'Reduzir categorias' : 'Ampliar categorias');
  b.title = big ? 'Reduzir categorias' : 'Ampliar categorias';
};

/* ==========================================
   EVENTOS DO SITE
========================================== */

document.addEventListener('click', e => {
  const t = e.target.closest('button,a');
  if (!t) return;

  const D = t.dataset;

  if (D.adminSection) {
    adminSection = D.adminSection;
    adminEditingProduct = null;
    renderAdminPanel();
  }
  else if (D.adminRefresh !== undefined) {
    loadAdminPanel();
  }
  else if (D.adminSaveProduct !== undefined) {
    adminSaveProduct();
  }
  else if (D.adminCancelEdit !== undefined) {
    adminEditingProduct = null;
    renderAdminPanel();
  }
  else if (D.adminEditProduct) {
    adminEditingProduct = D.adminEditProduct;
    renderAdminPanel();
  }
  else if (D.adminDeleteProduct) {
    adminDeleteProduct(D.adminDeleteProduct);
  }
  else if (D.adminSaveCategory !== undefined) {
    adminSaveCategory();
  }
  else if (D.adminToggleCategory) {
    adminToggleCategory(D.adminToggleCategory, D.active === 'true');
  }
  else if (D.adminDeleteCategory) {
    adminDeleteCategory(D.adminDeleteCategory);
  }
  else if (D.adminSaveStock) {
    adminSaveStock(D.adminSaveStock);
  }
  else if (D.adminUpdateOrder) {
    adminUpdateOrder(D.adminUpdateOrder);
  }
  else if (D.add) {
    if (semLogin()) return pedirLogin('Entre ou crie sua conta para adicionar peças à sacola.');
    const c = t.closest('.pd').querySelector('.sz.on');
    add(D.add, c ? c.dataset.sz : byId(D.add).s[0]);
  }
  else if (D.sz) {
    t.parentNode.querySelectorAll('.sz').forEach(b => b.classList.remove('on'));
    t.classList.add('on');
  }
  else if (D.q) {
    const x = cart[+D.i];
    x.q += +D.q;
    if (x.q < 1) cart.splice(+D.i, 1);
    upCart();
  }
  else if (D.rm !== undefined) {
    cart.splice(+D.rm, 1);
    upCart();
  }
  else if (D.checkout !== undefined) {
    if (semLogin()) return pedirLogin('Entre ou crie sua conta para finalizar seu pedido.', '#carrinho');
    checkout();
  }
  else if (D.cc !== undefined) {
    /* categoria escolhida na lateral da página de Categorias */
    FL.c = D.cc;
    rcatalogo();
    if (innerWidth <= 860) {
      const bar = $('.cat2-bar');
      if (bar && bar.getBoundingClientRect().top > innerHeight * .6) bar.scrollIntoView({ behavior: 'smooth' });
    }
  }
  else if (D.authTab) {
    /* Entrar / Criar conta / Recuperar senha: troca na mesma tela, sem recarregar a página */
    authMode = D.authTab;
    history.replaceState(null, '', '#' + D.authTab);
    rauth(D.authTab);
    const f = $('#p-login .af .in');
    if (f && innerWidth > 860) f.focus();
  }
  else if (D.sg) {
    qi.value = '';
    $('#sg').innerHTML = '';
    buscarNoCatalogo(D.sg);
  }
  else if (D.tab) {
    tab = D.tab;
    wipe = 0;
    racc();
  }
  else if (D.sa !== undefined) {
    const g = i => $('#' + i).value.trim();

    if (!g('a_r') || !g('a_z')) return;

    addr.push({
      n: g('a_n'),
      z: g('a_z'),
      r: g('a_r'),
      nu: g('a_nu'),
      b: g('a_b'),
      c: g('a_c'),
      u: g('a_u')
    });

    sv('b_addr', addr);
    racc();
  }
  else if (D.da !== undefined) {
    addr.splice(+D.da, 1);
    sv('b_addr', addr);
    racc();
  }
  else if (D.sm !== undefined) {
    saveProfile();
  }
  else if (D.wipe !== undefined) {
    if (!wipe) {
      wipe = 1;
      racc();
    } else {
      cart = [];
      orders = [];
      addr = [];
      me = {};
      cfg = {};
      fav = [];

      ['b_cart', 'b_orders', 'b_addr', 'b_me', 'b_cfg', 'b_fav'].forEach(k => {
        try { localStorage.removeItem(k) } catch (x) { }
      });

      wipe = 0;
      applyCfg();
      upCart();
      racc();
    }
  }
  else if (D.fav) {
    if (semLogin()) return pedirLogin('Entre ou crie sua conta para salvar seus favoritos.');
    const id = +D.fav;
    fav = fav.includes(id) ? fav.filter(x => x !== id) : [...fav, id];
    sv('b_fav', fav);
    t.classList.toggle('on', fav.includes(id));
    t.setAttribute('aria-pressed', fav.includes(id));

    if (!$('#p-conta').hidden && tab === 'favoritos') racc();
  }
  else if (D.cat !== undefined) {
    const k = CAT[+D.cat];

    if (k.r) location.hash = k.r;
    else if (k.g) location.hash = k.g.toLowerCase();
    else {
      FL.g = '';
      FL.q = '';
      FL.c = k.c;
      location.hash === '#categorias' ? rcatalogo() : location.hash = 'categorias';
    }
  }
  else if (D.auth) {
    doAuth(D.auth);
  }
  else if (D.google !== undefined) {
    doGoogleAuth();
  }
  else if (D.logout !== undefined) {
    doLogout();
  }
  else if (t.tagName === 'A' && t.closest('#dr')) {
    od(false);
  }
});

document.addEventListener('change', e => {
  const i = e.target.id;

  if (i === 'th') cfg.theme = e.target.value;
  else if (i === 'nt') cfg.nt = e.target.checked;
  else if (i === 'cm') cfg.cm = e.target.checked;
  else return;

  sv('b_cfg', cfg);
  applyCfg();
});

/* ==========================================
   CATEGORIAS
========================================== */

/* "Compre por categoria" da home: gêneros + tipos de peça do catálogo (com a foto da primeira peça) */
const primeira = f => PR.find(f);

const CAT = [
  { n: 'Masculino', g: 'Masculino', i: (primeira(p => p.g === 'Masculino') || { i: 'linen_m' }).i },
  { n: 'Feminino', g: 'Feminino', i: (primeira(p => p.g === 'Feminino') || { i: 'linen_f' }).i },
  ...[...new Set(PR.map(p => p.c))].sort((a, b) => a.localeCompare(b, 'pt')).map(c => ({ n: c, c, i: primeira(p => p.c === c).i })),
  { n: 'Novidades', r: 'novidades', i: 'couple' },
  { n: 'Cashback', r: 'cashback', i: 'sand' }
];

const catb = (c, i) => `<button class="cb" data-cat="${i}"><span class="cc"><img src="${esc(IMG[c.i])}" alt="" loading="lazy"></span><span>${esc(c.n)}</span></button>`;

/* ==========================================
   AUTENTICAÇÃO SUPABASE
========================================== */

function authMessage(message, isError = false) {
  const m = $('#am');
  if (m) {
    m.textContent = message;
    m.style.color = isError ? 'var(--red)' : 'var(--ink)';
  }
}

/* Campo do login/cadastro com rótulo dentro da caixa (os IDs continuam os mesmos usados pelo doAuth) */
const afi = (id, label, type, auto, req = true) =>
  `<label class="af"><input class="in" id="${id}" type="${type || 'text'}" placeholder=" " autocomplete="${auto || 'off'}"><span>${label}${req ? ' *' : ''}</span></label>`;

function rauth(h) {
  const T = {
    login: ['Entrar', 'Acesse sua conta Brands para ver pedidos, favoritos e cashback.', 'couple'],
    cadastro: ['Criar conta', 'Cadastre-se para guardar seus favoritos e acompanhar seus pedidos.', 'linen_f'],
    recuperar: ['Recuperar senha', 'Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.', 'sand']
  }[h];

  if (!T) return;

  const rec = h === 'recuperar' && recoveryMode;
  let fields = '';

  if (h === 'cadastro') {
    fields += afi('r_n', 'Nome completo', 'text', 'name');
    fields += afi('r_t', 'WhatsApp', 'tel', 'tel', false);
  }

  if (!rec) fields += afi('r_e', 'E-mail', 'email', 'email');

  if (rec) {
    fields += afi('r_p', 'Nova senha (mínimo 6 caracteres)', 'password', 'new-password');
    fields += afi('r_p2', 'Confirme a nova senha', 'password', 'new-password');
  } else if (h !== 'recuperar') {
    fields += afi('r_p', h === 'cadastro' ? 'Senha (mínimo 6 caracteres)' : 'Senha', 'password', h === 'cadastro' ? 'new-password' : 'current-password');
  }

  const buttonText = rec ? 'Salvar nova senha' : (h === 'recuperar' ? 'Enviar link' : T[0]);
  const action = rec ? 'nova-senha' : h;

  /* abas como na Ralph Lauren: trocam na mesma tela (data-auth-tab), sem sair da página */
  const head = h === 'recuperar'
    ? `<h1 class="auth-title">${rec ? 'Criar nova senha' : T[0]}</h1>`
    : `<div class="auth-tabs" role="tablist" aria-label="Entrar ou criar conta"><button type="button" role="tab" data-auth-tab="login" aria-selected="${h === 'login'}"${h === 'login' ? ' class="on"' : ''}>Entrar</button><button type="button" role="tab" data-auth-tab="cadastro" aria-selected="${h === 'cadastro'}"${h === 'cadastro' ? ' class="on"' : ''}>Criar conta</button></div>`;

  const row = h === 'recuperar'
    ? ''
    : `<div class="auth-row">${h === 'login' ? '<button type="button" class="auth-lnk" data-auth-tab="recuperar">Esqueceu a senha?</button>' : '<span></span>'}<span>* Obrigatório</span></div>`;

  const social = h !== 'recuperar'
    ? `<div class="auth-or"><span>ou</span></div><div class="auth-social"><button type="button" data-google aria-label="Continuar com Google">Google</button></div>`
    : '';

  const links = {
    login: 'Ainda não tem conta? <button type="button" class="auth-lnk" data-auth-tab="cadastro">Cadastre-se</button>',
    cadastro: 'Já tem conta? <button type="button" class="auth-lnk" data-auth-tab="login">Entrar</button>',
    recuperar: '<button type="button" class="auth-lnk" data-auth-tab="login">Voltar para entrar</button>'
  }[h];

  const box = `
    <form class="auth-box auth-form auth-in" novalidate>
     ${head}
     <p class="auth-sub">${rec ? 'Digite e confirme sua nova senha.' : T[1]}</p>
     <div class="auth-fields">${fields}</div>
     ${row}
     <button class="btn red auth-btn" type="submit" data-auth="${action}">${buttonText}</button>
     <p class="sm auth-msg" id="am" role="status"></p>
     ${social}
     <p class="auth-links">${links}</p>
    </form>`;

  const page = $('#p-login');
  const main = page.querySelector('.auth-main');

  /* se a tela já está aberta, troca só o formulário (a foto e o fundo continuam no lugar) */
  if (main) main.innerHTML = box;
  else page.innerHTML = `
  <div class="auth">
   <div class="auth-main">${box}</div>
   <aside class="auth-art" aria-hidden="true">
    <img src="${IMG.couple}" alt="">
    <div><small>Brands Outlet Joinville</small><strong>Moda de marca com preço de outlet.</strong></div>
   </aside>
  </div>
 `;

  /* aviso de por que a pessoa caiu no login (ex.: tentou adicionar à sacola sem conta) */
  if (authAviso) {
    authMessage(authAviso);
    authAviso = '';
  }
}

async function doAuth(h) {
  if (!sbClient) {
    authMessage('O Supabase não foi carregado. Confira o arquivo config.js e a biblioteca do Supabase.', true);
    return;
  }

  const g = i => ($('#' + i) || { value: '' }).value.trim();
  const email = g('r_e').toLowerCase();

  if (h === 'nova-senha') {
    const password = g('r_p');
    const confirm = g('r_p2');

    if (password.length < 6) {
      authMessage('A nova senha precisa ter ao menos 6 caracteres.', true);
      return;
    }

    if (password !== confirm) {
      authMessage('As senhas não são iguais.', true);
      return;
    }

    authMessage('Salvando sua nova senha...');

    const { error } = await sbClient.auth.updateUser({ password });

    if (error) {
      authMessage(error.message, true);
      return;
    }

    recoveryMode = false;
    authMessage('Senha alterada com sucesso! Você já pode entrar com a nova senha.');
    setTimeout(() => location.hash = 'login', 1800);
    return;
  }

  if (!/^\S+@\S+\.\S+$/.test(email)) {
    authMessage('Informe um e-mail válido.', true);
    return;
  }

  try {
    if (h === 'recuperar') {
      authMessage('Enviando e-mail de recuperação...');

      const { error } = await sbClient.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + window.location.pathname
      });

      if (error) {
        authMessage(error.message, true);
        return;
      }

      authMessage('Se esse e-mail estiver cadastrado, você receberá um link para redefinir sua senha. Confira também o spam.');
      return;
    }

    const password = g('r_p');

    if (password.length < 6) {
      authMessage('A senha precisa ter ao menos 6 caracteres.', true);
      return;
    }

    if (h === 'cadastro') {
      const name = g('r_n');
      const phone = g('r_t');

      if (!name) {
        authMessage('Informe seu nome completo.', true);
        return;
      }

      authMessage('Criando sua conta...');

      const { data, error } = await sbClient.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: name,
            phone: phone
          },
          emailRedirectTo: window.location.origin + window.location.pathname
        }
      });

      if (error) {
        authMessage(error.message, true);
        return;
      }

      if (data.session) {
        authMessage('Conta criada com sucesso!');
        await refreshAuthState(data.session);
        if (/^#(login|cadastro)?$/.test(location.hash)) irDepoisDoLogin();
      } else {
        authMessage('Conta criada! Confira seu e-mail para confirmar o cadastro antes de entrar.');
      }

      return;
    }

    if (h === 'login') {
      authMessage('Entrando...');

      const { data, error } = await sbClient.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        authMessage(error.message, true);
        return;
      }

      /* volta para onde a pessoa estava (ex.: a peça que quis adicionar à sacola) */
      await refreshAuthState(data.session);
      if (/^#(login|cadastro)?$/.test(location.hash)) irDepoisDoLogin();
    }

  } catch (error) {
    console.error('Erro de autenticação:', error);
    authMessage('Não foi possível concluir a operação. Tente novamente.', true);
  }
}

async function doGoogleAuth() {
  if (!sbClient) {
    authMessage('O Supabase não foi carregado corretamente.', true);
    return;
  }

  try {
    const { error } = await sbClient.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + window.location.pathname
      }
    });

    if (error) {
      console.error('Erro no login com Google:', error);
      authMessage(error.message, true);
    }

  } catch (error) {
    console.error('Erro no login com Google:', error);
    authMessage('Não foi possível iniciar o login com Google.', true);
  }
}

async function doLogout() {
  if (!sbClient) return;

  const { error } = await sbClient.auth.signOut();

  if (error) {
    console.error('Erro ao sair:', error);
    return;
  }

  sbSession = null;
  sbUser = null;
  sbProfile = null;
  me = {};
  tab = 'pedidos';
  location.hash = 'home';
}

/* ==========================================
   PERFIL NO BANCO SUPABASE
========================================== */

async function refreshAuthState(session) {
  sbSession = session || null;
  sbUser = session?.user || null;
  sbProfile = null;

  if (sbUser && sbClient) {
    try {
      const { data, error } = await sbClient
        .from('profiles')
        .select('full_name, phone, role')
        .eq('id', sbUser.id)
        .maybeSingle();

      if (error) {
        console.error('Não foi possível carregar o perfil:', error);
      } else {
        sbProfile = data;
      }
    } catch (error) {
      console.error('Erro ao consultar perfil:', error);
    }

    const profile = currentProfile();

    if (profile) {
      me = profile;
    }
  } else {
    me = {};
  }

  if (!$('#p-conta').hidden) racc();

  /* agora já se sabe se há sessão: libera ou bloqueia as áreas que exigem login */
  authReady = true;
  guardRoute();
}

/* Atualização dos dados pessoais */

async function saveProfile() {
  if (!sbClient || !sbUser) {
    $('#ms').textContent = 'Entre na sua conta para alterar seus dados.';
    return;
  }

  const name = $('#m_n').value.trim();
  const phone = $('#m_t').value.trim();

  if (!name) {
    $('#ms').textContent = 'Informe seu nome completo.';
    return;
  }

  $('#ms').textContent = 'Salvando...';

  try {
    const { error } = await sbClient
      .from('profiles')
      .update({
        full_name: name,
        phone: phone
      })
      .eq('id', sbUser.id);

    if (error) {
      $('#ms').textContent = 'Erro ao salvar: ' + error.message;
      return;
    }

    const { error: metadataError } = await sbClient.auth.updateUser({
      data: {
        full_name: name,
        phone: phone
      }
    });

    if (metadataError) {
      console.warn('Perfil salvo, mas os metadados não foram atualizados:', metadataError);
    }

    await refreshAuthState(sbSession);
    $('#ms').textContent = 'Dados atualizados com sucesso.';

  } catch (error) {
    console.error(error);
    $('#ms').textContent = 'Não foi possível salvar seus dados.';
  }
}

/* ==========================================
   INICIALIZAÇÃO DO SUPABASE AUTH
========================================== */

let authEventReceived = false;

if (sbClient) {

  sbClient.auth.onAuthStateChange((event, session) => {
    authEventReceived = true;

    if (event === 'PASSWORD_RECOVERY') {
      recoveryMode = true;

      setTimeout(() => {
        location.hash = 'recuperar';
        rauth('recuperar');
      }, 0);
    }

    setTimeout(async () => {
      await refreshAuthState(session);

      /*
       * O Supabase primeiro processa o token recebido.
       * Só depois limpamos a URL e mostramos a conta.
       */
      if (
        event === 'SIGNED_IN' &&
        location.hash.includes('access_token=')
      ) {
        /* login com Google: limpa a URL e volta para onde a pessoa estava */
        history.replaceState(
          null,
          '',
          window.location.pathname + '#login'
        );

        irDepoisDoLogin();
      }
    }, 0);
  });

  sbClient.auth.getSession()
    .then(({ data, error }) => {
      if (error) {
        console.error('Erro ao recuperar sessão:', error);
        authReady = true;
        guardRoute();
        return;
      }

      /*
       * Evita que getSession sobrescreva uma sessão
       * que acabou de ser recebida pelo evento de autenticação.
       */
      if (!authEventReceived) {
        refreshAuthState(data.session);
      }
    })
    .catch(error => {
      console.error('Erro ao inicializar autenticação:', error);
      authReady = true;
      guardRoute();
    });
}

/* ==========================================
   FINALIZAÇÃO
========================================== */

$('#catrow').innerHTML = CAT.map(catb).join('');
$('#tcart').onclick = abrirSacola;

applyCfg();
upCart();
route();

(() => {
  const w = document.querySelector('.pill-wrap');
  let ly = scrollY, tk = 0;

  addEventListener('scroll', () => {
    if (tk) return;

    tk = 1;

    requestAnimationFrame(() => {
      const y = Math.max(0, scrollY);
      const d = y - ly;
      const keep = document.body.classList.contains('lock') || sb.classList.contains('on') || dr.classList.contains('on');

      if (y < 80 || keep || d < -6) w.classList.remove('hide');
      else if (d > 6) w.classList.add('hide');

      if (Math.abs(d) > 6 || y < 80) ly = y;

      hdrState();
      tk = 0;
    });
  }, { passive: true });
})();

/* Vídeo da tela inicial no celular em pé: se não houver vídeo vertical (hero-mobile.mp4),
   mostra o vídeo horizontal inteiro sobre um fundo desfocado, em vez de cortar só o centro. */
(() => {
  const hero = document.querySelector('.vhero'), v = hero && hero.querySelector('.hv');
  if (!v) return;

  if (v.poster) hero.style.setProperty('--hero-poster', 'url("' + v.poster + '")');

  const ajusta = () => {
    const emPe = innerHeight > innerWidth;
    const deitado = v.videoWidth > 0 && v.videoWidth > v.videoHeight;
    hero.classList.toggle('fit', emPe && deitado);
  };

  v.addEventListener('loadedmetadata', ajusta);
  addEventListener('resize', ajusta);
  ajusta();
})();

/* Home: Masculino e Feminino. No celular aparece um por vez: deslizar para o lado ou tocar na seta. */
(() => {
  const tr = document.getElementById('duotrk'), nx = document.getElementById('duonx');
  if (!tr || !nx) return;

  const dots = [...document.querySelectorAll('.duo-dots i')];
  const idx = () => Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth));

  const atualiza = () => {
    const i = idx();
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
    nx.classList.toggle('back', i > 0);
    nx.setAttribute('aria-label', i > 0 ? 'Ver Masculino' : 'Ver Feminino');
  };

  nx.onclick = () => tr.scrollTo({ left: idx() > 0 ? 0 : tr.clientWidth, behavior: 'smooth' });
  tr.addEventListener('scroll', atualiza, { passive: true });
  addEventListener('resize', atualiza);
  atualiza();
})();

/* vídeos de Masculino/Feminino da home: só tocam quando aparecem na tela (economiza internet do celular) */
(() => {
  const vs = [...document.querySelectorAll('.duo-v')];
  if (!vs.length || matchMedia('(prefers-reduced-motion:reduce)').matches) return;

  const toca = v => {
    v.muted = true;
    const p = v.play();
    if (p && p.catch) p.catch(() => { });
  };

  if (!('IntersectionObserver' in window)) return vs.forEach(toca);

  const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? toca(e.target) : e.target.pause()), { threshold: .25 });
  vs.forEach(v => io.observe(v));
})();

/* ano atual no rodapé */
{
  const ano = document.getElementById('ano');
  if (ano) ano.textContent = new Date().getFullYear();
}
