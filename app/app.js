{
const EMP = [
  { id: 'citylogic', n: 'City Loging' },
  { id: 'delcom', n: 'Delcom', tipos: true }, // en Delcom se distingue tarjeta física y comodín
  { id: 'areatrans', n: 'Área Trans' }
];
const $ = i => document.getElementById(i), emp = id => EMP.find(e => e.id === id);
const el = (t, p, ...h) => { const e = Object.assign(document.createElement(t), p); e.append(...h); return e; };
const lee = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const pon = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

// listas = { delcom: { fecha, l: [{ p: '1234BCD', t: 'tarjeta' | 'comodin' | null }] } }
let listas = lee('listas', {}), actual = lee('actual', null), num = '', elegida = null, hoja = null, vista = 'buscar';
const lista = () => (listas[actual] || { l: [] }).l;
// En Delcom, lo que no pone tarjeta es comodín
if (listas.delcom) listas.delcom.l.forEach(m => { m.t = m.t || 'comodin'; });
const NTIPO = { tarjeta: 'Tarjeta física', comodin: 'Comodín' };

const cuantas = n => n === 1 ? '1 matrícula' : n + ' matrículas';

function ver(v) {
  vista = v;
  for (const x of ['buscar', 'empresa', 'leyendo', 'revisar']) $(x).hidden = x !== v;
  for (const x of ['empresa', 'revisar']) $(x).className = 'vista ' + (actual || '');
  if (v === 'buscar') pintaBuscar(); if (v === 'empresa') pintaEmpresa(); if (v === 'revisar') pintaRevisar();
}

/* ---------- Pantalla de cada empresa: fotos y lista ---------- */
const camion = n => `<svg viewBox="0 0 360 170" aria-hidden="true"><ellipse cx="180" cy="160" rx="172" ry="8" fill="#0004"/><g class="caja"><path d="M250 44h48q12 0 19 11l27 43q6 9 6 20v14q0 10-10 10h-90z" fill="#fff"/><path d="M264 58h32q7 0 11 7l20 34h-63z" fill="#24404f"/><path d="M264 92l30-34h-30z" fill="#ffffff2e"/><rect x="334" y="112" width="14" height="14" rx="6" fill="#ffd95a"/><rect x="8" y="8" width="238" height="130" rx="18" fill="var(--c)"/><path d="M8 112h238v8q0 18-18 18H26q-18 0-18-18z" fill="#0002"/><rect x="4" y="134" width="346" height="10" rx="5" fill="#1b2127"/><text x="127" y="74" text-anchor="middle" dominant-baseline="central" font-family="Barlow" font-weight="700" font-size="42" fill="var(--t)">${n}</text></g>${[62, 292].map(x => `<g class="rueda"><circle cx="${x}" cy="140" r="21" fill="#15191d"/><circle cx="${x}" cy="140" r="10" fill="#c9d1d8"/><path d="M${x} 132v16M${x - 8} 140h16" stroke="#6d7780" stroke-width="3"/></g>`).join('')}</svg>`;
const dia = (f, largo) => { const d = new Date(f), h = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }); return d.toLocaleDateString('es-ES', largo ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short' }).replace('.', '') + ', ' + h; };
function pintaEmpresa() {
  const e = emp(actual), d = listas[actual];
  $('empresa').querySelector('h1').textContent = e.n; $('empresa').querySelector('.camion').innerHTML = camion(e.n);
  $('cuantasE').textContent = d ? cuantas(d.l.length) : 'Falta la hoja';
  $('fecha').textContent = !d ? 'Haz una foto a la hoja de ' + e.n + '.' : d.fecha ? 'Hoja puesta el ' + dia(d.fecha, true) + deQuien(d.q) : 'Puestas a mano. Falta la foto de la hoja.';
  const u = ultimo(d); $('ultimo').hidden = !(u && u.n && d.c && (d.c !== d.q || d.v - d.fecha > 6e4)); $('ultimo').textContent = u ? 'Último cambio: ' + u.n + ', ' + dia(u.f) : '';
  $('ojo').textContent = d ? 'Al guardar una foto nueva se borra esta lista.' : '';
  $('lista').hidden = $('papel').hidden = !d; $('atrasE').hidden = !Comp.puede('h');
  $('soy').hidden = !Comp.yo; if (Comp.yo) $('soy').textContent = Comp.yo.n + ' · Mi usuario';
}

/* ---------- Buscar ---------- */
const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '+', '0', '<'];
$('teclas').append(...TECLAS.map(t => {
  const b = el('button', { textContent: t, onclick: () => tecla(t) });
  if (t === '<') { b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 5h11v14H9l-6-7zM12 9.500l5 5M17 9.500l-5 5"/></svg>'; b.setAttribute('aria-label', 'Quitar el último número'); }
  if (t === '+') { b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Añadir'; b.setAttribute('aria-label', 'Añadir una matrícula a mano'); }
  if (t === '+' || t === '<') b.className = 'aux';
  return b;
}));
function tecla(t) {
  $('aviso').hidden = true;
  if (t === '+') return meterAMano(elegida ? '' : num);
  if (t === 'Borrar') num = ''; else if (t === '<') num = num.slice(0, -1);
  else if (elegida || num.length >= 4 && !todas().some(x => cifras(x.m.p).includes(num + t))) num = t; // con 4 cifras puestas, empieza la siguiente
  else num += t;
  elegida = null; pintaBuscar();
  if (navigator.vibrate && num.length > 3 && t !== '<') navigator.vibrate($('buscar').classList.contains('mal') ? [70, 60, 70] : 35); // se nota sin mirar
}
$('limpia').onclick = () => tecla('Borrar');
addEventListener('keydown', e => {
  if (vista !== 'buscar' || !$('pide').hidden || !$('mano').hidden) return;
  if (/^\d$/.test(e.key)) tecla(e.key); else if (e.key === 'Backspace') tecla('<'); else if (e.key === 'Escape') tecla('Borrar');
});
const todas = () => EMP.flatMap(e => (listas[e.id] || { l: [] }).l.map(m => ({ m, e }))); // todas las empresas juntas
const cifras = p => p.replace(/\D/g, '');

// Meter una matrícula sin foto: se guarda al momento
function meterAMano(n, de) { // de: empresa fija, o ninguna para elegirla aquí
  const m = { p: '', t: 'comodin' }, H = $('mano'); let e = de ? emp(de) : null;
  const i = el('input', { id: 'manoP', value: n ? n + ' ' : '', placeholder: '1234 BCD', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxLength: 12 });
  i.setAttribute('aria-label', 'Matrícula'); const fallo = el('p', { className: 'nota' }), tipo = selTipo(m, () => {});
  const cierra = () => { H.hidden = true; i.blur(); };
  const cual = el('div', { className: 'cualE' }, ...EMP.map(x => el('button', { className: x.id, textContent: x.n, onclick: () => { e = x; fallo.textContent = ''; marca(); } })));
  const marca = () => { [...cual.children].forEach((b, k) => b.setAttribute('aria-pressed', EMP[k] === e)); tipo.hidden = !(e && e.tipos); };
  const guarda = () => {
    m.p = Mat.norma(i.value);
    if (!valida(m.p)) { fallo.textContent = 'Escribe la matrícula con sus números y letras.'; return; }
    if (!e) { fallo.textContent = 'Toca de qué empresa es.'; return; }
    const habia = listas[e.id], d = habia || { fecha: null, l: [] };
    if (d.l.some(x => x.p === m.p)) { fallo.textContent = Mat.bonita(m.p) + ' ya está en ' + e.n + '.'; return; }
    listas[e.id] = d; d.l.unshift({ p: m.p, t: e.tipos ? m.t : null });
    if (!pon('listas', listas)) { d.l.shift(); if (!habia) delete listas[e.id]; fallo.textContent = 'No se ha podido guardar: el móvil no tiene espacio.'; return; }
    cierra(); if (vista === 'buscar') { num = cifras(m.p); elegida = m.p; }
    ver(vista); aviso(Mat.bonita(m.p) + ' guardada en ' + e.n + '.'); Comp.cambios(e.id, [], [d.l.find(x => x.p === m.p)]);
  };
  i.onkeydown = v => { if (v.key === 'Enter') guarda(); }; i.oninput = () => { fallo.textContent = ''; };
  H.firstElementChild.replaceChildren(el('h2', { textContent: de ? 'Meter a mano en ' + e.n : 'Meter a mano' }), i, ...(de ? [] : [cual]), tipo, fallo,
    el('div', { className: 'dos' }, el('button', { id: 'manoNo', textContent: 'Cancelar', onclick: cierra }), el('button', { id: 'manoSi', textContent: 'Guardar', onclick: guarda })));
  marca(); H.hidden = false; i.focus(); i.setSelectionRange(i.value.length, i.value.length);
}
$('soy').onclick = () => verYo();
$('mas').onclick = () => meterAMano('', actual);

function selTipo(m, alCambiar) {
  const d = el('div', { className: 'tipo' });
  for (const t of ['tarjeta', 'comodin']) {
    const b = el('button', { textContent: NTIPO[t], onclick: () => { m.t = t; m.supuesto = false; [...d.children].forEach(x => x.setAttribute('aria-pressed', x === b)); alCambiar(); } });
    b.setAttribute('aria-pressed', m.t === t); d.append(b);
  }
  return d;
}

const ultimo = d => !d ? null : d.c && d.v ? { n: Comp.quien(d.c), f: d.v } : d.fecha ? { n: Comp.quien(d.q), f: d.fecha } : null; // quién hizo el último cambio y cuándo
function pintaBuscar() {
  const S = $('sale'), N = $('num'), T = todas(), pone = (...x) => N.replaceChildren(...x.map(([t, h]) => el('span', { textContent: t, className: h ? 'hueco' : '' })));
  $('empresas').replaceChildren(...EMP.map(e => {
    const d = listas[e.id], u = ultimo(d);
    return el('button', { className: e.id, onclick: () => { actual = e.id; pon('actual', actual); ver('empresa'); } },
      el('b', { textContent: e.n }), el('em', { textContent: d ? d.l.length : 0 }), el('span', { textContent: d && d.l.length === 1 ? 'matrícula' : 'matrículas' }),
      ...(u ? [el('span', { className: 'act', textContent: u.n ? 'Último cambio' : 'Actualizado' }), ...(u.n ? [el('span', { className: 'por', textContent: u.n })] : [])] : []), el('span', { textContent: u ? dia(u.f) : d ? 'A mano' : 'Falta la hoja' }));
  }));
  const V = $('buscar'), pon1 = c => { V.className = 'vista ' + c; }; pon1(''); $('limpia').hidden = !num;
  $('personas').hidden = !!num || Comp.estado !== 'ok' || !Comp.puede('i') && !Comp.puede('q'); $('personas').querySelector('b').textContent = Object.values(Comp.gente).filter(g => !g.b).length;
  S.replaceChildren(); S.scrollTop = 0;
  const aMano = t => el('button', { className: 'mano', textContent: t, onclick: () => meterAMano(num) });
  const faltan = EMP.filter(e => !(listas[e.id] && listas[e.id].fecha)).map(e => e.n), y = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1];

  if (!num) {
    pone(['0000', 1]);
    S.append(el('p', { className: 'dice', textContent: T.length ? 'Escribe el número de la matrícula' : 'Toca una empresa y haz la foto a su hoja' }), chipLista());
    return;
  }

  const casan = elegida ? T.filter(x => x.m.p === elegida) : T.filter(x => cifras(x.m.p).includes(num));
  const placas = [...new Set(casan.map(x => x.m.p))].sort((a, b) => !cifras(a).startsWith(num) - !cifras(b).startsWith(num) || (a < b ? -1 : 1));
  const botones = (ps, l) => el('div', { className: 'varias' }, ...ps.map(p => {
    const b = el('button', { textContent: Mat.bonita(p), onclick: () => { elegida = p; pintaBuscar(); } });
    b.append(el('small', { textContent: l.filter(x => x.m.p === p).map(x => x.e.n).join(' y ') })); return b;
  }));

  if (!placas.length) {
    pone([num]); pon1('mal');
    S.append(el('h2', { textContent: 'NO ESTÁ' }), el('p', { textContent: faltan.length === 3 ? 'Todavía no hay ninguna hoja.' : faltan.length ? 'Ojo: falta la hoja de ' + y(faltan) + '.' : 'En ninguna de las tres empresas.' }));
    if (Comp.yo && Comp.estado !== 'ok') S.append(el('p', { className: 'dice', textContent: Comp.estado === 'fuera' ? 'Tu lista ya no se actualiza.' : 'Sin conexión: puede faltar lo último que hayan metido.' }));
    // por si un número se leyó mal en la foto
    const cerca = num.length > 3 ? T.filter(({ m }) => { const c = cifras(m.p); return c.length === num.length && [...c].filter((x, i) => x !== num[i]).length === 1; }) : [];
    if (cerca.length) S.append(el('p', { textContent: 'Se parece a esta. Si dudas, mira la hoja:' }), botones([...new Set(cerca.map(x => x.m.p))].slice(0, 4), cerca));
    if (num.length > 3) S.append(aMano('Meter la ' + num + ' a mano'));
    return;
  }
  if (placas.length === 1 && (elegida || num.length > 3)) {
    pone(...Mat.bonita(placas[0]).split(' ').map(x => [x])); pon1('ok');
    S.append(el('h2', { textContent: 'SÍ ESTÁ' }), ...casan.map(({ m, e }) => {
      const c = el('div', { className: 'de ' + e.id + (casan.length > 1 || innerHeight < 640 ? ' fila2' : '') }, el('b', { textContent: e.n }));
      if (e.tipos) {
        const otro = m.t === 'tarjeta' ? 'comodin' : 'tarjeta';
        c.append(el('strong', { textContent: m.t === 'tarjeta' ? 'TARJETA FÍSICA' : 'COMODÍN' }),
          el('button', { className: 'cambia', textContent: 'Cambiar a ' + NTIPO[otro].toLowerCase(), onclick: () => { const era = { ...m }; m.t = otro; pon('listas', listas); Comp.cambios(e.id, [era], [m], listas[e.id].fecha); elegida = m.p; pintaBuscar(); } }));
      }
      return c;
    }));
    return;
  }
  if (num.length > 3) {
    pone([num], ['¿?', 1]); pon1('ok');
    S.append(el('h2', { textContent: 'SÍ ESTÁ' }), el('p', { textContent: 'Hay ' + placas.length + ' con ese número. Toca la que tenga las mismas letras:' }), botones(placas, casan));
  } else {
    pon1('elige'); const u = placas.length === 1 ? Mat.bonita(placas[0]) : '';
    if (u.startsWith(num)) pone([num], [u.slice(num.length), 1]); else pone([num], ['0000'.slice(num.length), 1]);
    S.append(el('p', { className: 'dice', textContent: placas.length > 30 ? 'Hay ' + placas.length + ' con esos números. Sigue escribiendo.' : 'Sigue escribiendo, o toca la que sea:' }));
    if (placas.length <= 30) S.append(botones(placas, casan));
  }
}

/* ---------- Foto, imagen o PDF ---------- */
const movil = window.Android; // puente con la app instalada; en un navegador no existe
const camara = () => movil ? movil.foto() : $('fcam').click();
$('foto').onclick = camara;
$('otra').onclick = () => { hoja.cerca = null; pon('borrador', hoja); camara(); };
const recibe = f => hoja && hoja.cerca ? leerCerca(f) : leerArchivos(f);
$('archivo').onclick = () => movil ? movil.elegir() : $('farch').click();
$('fcam').onchange = $('farch').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) recibe(f); };
window.entrada = async () => { // la app instalada avisa de que hay archivos preparados
  const n = movil.tomar(); if (!n || !actual) return;
  const f = []; for (let i = 0; i < n; i++) f.push(await (await fetch('entrada/' + i + '?' + Date.now())).blob());
  recibe(f);
};
window.avisar = t => aviso(t);

const LADO = 2600;
const imagen = f => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(Error('No se abre la foto')); i.src = URL.createObjectURL(f); }); // así el iPhone abre también las HEIC y las pone derechas
async function* paginas(f) {
  if (/pdf/.test(f.type)) {
    await import('./ocr/pdfw.mjs'); const pdf = await import('./ocr/pdf.mjs');
    const doc = await pdf.getDocument({ data: await f.arrayBuffer(), useSystemFonts: true, isEvalSupported: false }).promise;
    for (let i = 1; i <= doc.numPages; i++) {
      const p = await doc.getPage(i), v0 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: 2200 / Math.max(v0.width, v0.height) });
      const c = el('canvas', { width: v.width | 0, height: v.height | 0 }), x = c.getContext('2d', { willReadFrequently: true });
      await p.render({ canvasContext: x, viewport: v }).promise;
      // si el PDF trae el texto dentro, se usa tal cual, sin reconocer nada
      const lineas = (await p.getTextContent()).items.filter(t => t.str && t.str.trim()).map(t => {
        const m = pdf.Util.transform(v.transform, t.transform), a = Math.atan2(m[1], m[0]), h = Math.hypot(m[2], m[3]), w = t.width * v.scale, co = Math.cos(a), si = Math.sin(a);
        return { t: t.str, conf: 1, raya: 0, a, w, h, cx: m[4] + w / 2 * co + h * .35 * si, cy: m[5] + w / 2 * si - h * .35 * co };
      });
      yield { c, x, lineas };
    }
  } else {
    const b = movil && movil.iphone ? await imagen(f) : await createImageBitmap(f), s = Math.min(1, LADO / Math.max(b.width, b.height));
    const c = el('canvas', { width: b.width * s | 0, height: b.height * s | 0 }), x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); if (b.close) b.close(); else URL.revokeObjectURL(b.src); yield { c, x };
  }
}

let fotos = []; // las páginas de esta hoja, para enseñarlas al revisar; se olvidan al guardar
async function leerPaginas(files, guardaFoto) {
  const e = emp(actual), nuevas = []; let mal = 0, pag = 0;
  ver('leyendo');
  const barra = $('leyendo').querySelector('.barra div'), tit = $('leyendo').querySelector('b'), img = $('leyendo').querySelector('img');
  for (const f of files) {
    try {
      for await (const P of paginas(f)) {
        pag++; barra.style.width = '3%'; tit.textContent = pag > 1 ? 'Leyendo la página ' + pag + '…' : 'Leyendo la hoja…';
        const mini = el('canvas', { width: P.c.width / 3 | 0, height: P.c.height / 3 | 0 }); mini.getContext('2d').drawImage(P.c, 0, 0, mini.width, mini.height); img.src = mini.toDataURL('image/jpeg', .7);
        let q = P.lineas ? Mat.deHoja(P.lineas, e.tipos) : [];
        if (!q.length) {
          const r = await Motor.leer(P.x.getImageData(0, 0, P.c.width, P.c.height), v => { barra.style.width = v * 100 + '%'; });
          P.c.width = r.img.width; P.c.height = r.img.height; P.x.putImageData(new ImageData(r.img.data, r.img.width, r.img.height), 0, 0);
          q = Mat.deHoja(r.lineas, e.tipos);
        }
        if (!q.length) mal++;
        let pg = null;
        if (guardaFoto && q.length) {
          const s = Math.min(1, 1500 / Math.max(P.c.width, P.c.height)), g = el('canvas', { width: P.c.width * s | 0, height: P.c.height * s | 0 });
          g.getContext('2d').drawImage(P.c, 0, 0, g.width, g.height); pg = fotos.push(g.toDataURL('image/jpeg', .72)) - 1;
        }
        const W = P.c.width, H = P.c.height;
        for (const m of q) nuevas.push({ pg, x: m.caja.cx / W, y: m.caja.cy / H, w: m.caja.w / W, h: m.caja.h / H, ileg: m.ileg, p: m.p, t: m.tipo, tipo: m.tipo, dud: m.dud, nota: m.nota, tipoDud: m.tipoDud, tachada: m.tachada, corregida: m.corregida, img: recorte(P.c, m.caja, e.tipos) });
        P.c.width = 1;
      }
    } catch (err) { console.error(err); mal++; }
  }
  return { nuevas, mal };
}

async function leerArchivos(files) {
  const previas = hoja && !hoja.edita ? hoja.f : []; if (!previas.length) fotos = [];
  const { nuevas, mal } = await leerPaginas(files, true);
  const f = Mat.unir(previas.map(m => ({ ...m, tipo: m.supuesto ? null : m.t })).concat(nuevas)).map(m => ({ ...m, t: m.tipo || (emp(actual).tipos ? 'comodin' : null), supuesto: !m.tipo }));
  if (!f.length) { hoja = null; ver('empresa'); aviso('No he encontrado matrículas. Haz la foto más de cerca, con luz y sin mover el móvil.'); return; }
  let n = 0; f.forEach(m => { if (porMirar(m)) m.n = ++n; else delete m.n; });
  hoja = { emp: actual, f }; pon('borrador', hoja); ver('revisar');
  if (mal) aviso(mal === 1 ? 'En una página no he encontrado matrículas.' : 'En ' + mal + ' páginas no he encontrado matrículas.');
}

// Foto de cerca: arregla la matrícula pedida y, de paso, las otras dudosas que salgan en ella
async function leerCerca(files) {
  const n = hoja.cerca; hoja.cerca = null;
  const { nuevas } = await leerPaginas(files, false), claras = nuevas.filter(m => !m.ileg && !m.tachada), m = hoja.f.find(x => x.n === n);
  const cambia = (m, k) => { Object.assign(m, { p: k.p, img: k.img, dud: false, nota: null, ileg: false, tachada: false, visto: true, tipoDud: false }); if (k.t) { m.t = k.t; m.supuesto = false; } };
  const mejor = m => claras.map(k => [Mat.dist(k.p, m.p), k]).sort((a, b) => a[0] - b[0])[0];
  let hecha = false;
  if (m && claras.length) {
    const [d, k] = mejor(m);
    if (claras.length === 1 || d <= 3) { cambia(m, k); hecha = true; }
    for (const o of hoja.f) if (o !== m && porMirar(o)) { const [d2, k2] = mejor(o); if (d2 <= 1) cambia(o, k2); }
  }
  pon('borrador', hoja); ver('revisar'); irA(n);
  aviso(hecha ? 'En la foto de cerca leo ' + Mat.bonita(m.p) + '. Comprueba que está bien.' : claras.length ? 'No encuentro esa matrícula en la foto. Enfoca solo esa, o escríbela a mano.' : 'Tampoco se lee bien. Escríbela a mano.');
}

function recorte(c, k, ancho) { // trocito de la foto con la matrícula (y lo que tenga a la derecha, en Delcom)
  const h = k.h * 1.5, w = k.w * (ancho ? 3.9 : 1.15), s = 60 / h, d = el('canvas', { width: Math.min(620, w * s) | 0, height: 60 }), x = d.getContext('2d');
  x.scale(s, s); x.translate(k.w * .06 + k.w / 2, h / 2); x.rotate(-k.a); x.translate(-k.cx, -k.cy); x.drawImage(c, 0, 0);
  return d.toDataURL('image/jpeg', .72);
}

/* ---------- Revisar lo leído y editar la lista ---------- */
const CRUZ = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const valida = p => p.length >= 4 && p.length <= 10 && /\d/.test(p);
const porMirar = m => !m.visto && !m.tachada && (m.dud || m.ileg);
const buenas = () => hoja.f.filter(m => !m.tachada && !m.ileg && valida(m.p));

function pintaRevisar() {
  const e = emp(actual), C = $('cuerpo'), rev = hoja.edita ? [] : hoja.f.filter(m => m.n), ok = hoja.f.filter(m => !rev.includes(m) && !m.tachada), tach = hoja.f.filter(m => m.tachada);
  $('revisar').querySelector('h1').textContent = e.n; $('otra').hidden = !!hoja.edita;
  const suelta = el('input', { id: 'suelta', placeholder: 'Añadir una a mano', autocomplete: 'off', autocapitalize: 'characters', maxLength: 12 });
  const mete = () => {
    const p = Mat.norma(suelta.value); if (!valida(p)) return aviso('Escribe la matrícula con sus números y letras.');
    if (hoja.f.some(m => m.p === p && !m.tachada)) return aviso(Mat.bonita(p) + ' ya está en la lista.');
    hoja.f = hoja.f.filter(m => m.p !== p); hoja.f.unshift({ p, t: e.tipos ? 'comodin' : null }); cambio(); pintaRevisar(); $('cuerpo').scrollTop = 0;
  };
  suelta.onkeydown = v => { if (v.key === 'Enter') mete(); };
  C.replaceChildren(el('div', { className: 'anade' }, suelta, el('button', { textContent: 'Añadir', onclick: mete })));
  if (rev.length) C.append(el('h2', { textContent: rev.length === 1 ? 'Hay una que no se ve clara' : 'Hay ' + rev.length + ' que no se ven claras' }),
    el('p', { textContent: fotos.length ? 'Toca un número para ir a esa matrícula. Toca la foto para verla más grande.' : 'Compáralas con el trozo de foto.' }), ...laminas(rev), ...rev.map(m => fila(m, e)));
  // las tachadas se quitan solas; se nombran por si alguna no lo estaba
  if (tach.length) C.append(el('h2', { textContent: 'Quitadas por estar tachadas' }), el('p', { textContent: 'Si alguna no lo estaba, tócala para ponerla.' }),
    el('div', { className: 'tach' }, ...tach.map(m => el('button', { textContent: Mat.bonita(m.p), onclick: () => { m.tachada = false; m.visto = true; cambio(); pintaRevisar(); aviso(Mat.bonita(m.p) + ' puesta en la lista.'); } }))));
  if (ok.length) {
    if (rev.length || tach.length) C.append(el('h2', { textContent: 'Leídas sin dudas' }));
    C.append(...ok.map(m => fila(m, e)));
  }
  pintaTotal(); C.scrollTop = 0; $('cual').value = ''; filtra();
}
// Buscar dentro de la hoja o de la lista, para corregir una matrícula
function filtra() {
  const C = $('cuerpo'), q = Mat.norma($('cual').value); let n = 0, v = $('nohay'); if (v) v.remove(); $('borraCual').hidden = !q; C.classList.toggle('buscando', !!q);
  for (const F of C.querySelectorAll('.fila')) { F.hidden = !!q && !Mat.norma(F.querySelector('.m input').value).includes(q); if (!F.hidden) n++; }
  if (!q || n) return;
  const otras = EMP.filter(e => e.id !== actual && listas[e.id] && listas[e.id].l.some(m => m.p.includes(q))).map(e => e.n);
  v = el('div', { id: 'nohay' }, el('b', { textContent: 'No está en ' + emp(actual).n }), el('p', { textContent: otras.length ? 'Sí hay en ' + otras.join(' y ') + '.' : 'Prueba solo con los números.' }));
  if (valida(q)) v.append(el('button', { className: 'mete', textContent: 'Añadir ' + Mat.bonita(q), onclick: () => { hoja.f = hoja.f.filter(m => m.p !== q); hoja.f.unshift({ p: q, t: emp(actual).tipos ? 'comodin' : null }); cambio(); pintaRevisar(); $('cual').value = Mat.bonita(q); filtra(); } }));
  C.append(v);
}
$('cual').oninput = filtra; $('borraCual').onclick = () => { $('cual').value = ''; filtra(); };
// La foto con un cuadro numerado en cada matrícula dudosa
function laminas(rev) {
  return fotos.map((src, pg) => {
    const suyas = rev.filter(m => m.pg === pg); if (!suyas.length) return null;
    const im = el('img', { src, alt: 'Foto de la hoja con las dudosas marcadas' }), papel = el('div', { className: 'papel' }, im), marco = el('div', { className: 'marco' }, papel);
    for (const m of suyas) {
      const b = el('button', { className: 'marca', onclick: () => irA(m.n) }, el('span', { textContent: m.n }));
      b.dataset.n = m.n; b.setAttribute('aria-label', 'Dudosa número ' + m.n); b.classList.toggle('hecha', !porMirar(m));
      const aw = Math.max(m.w * 1.12, .03), ah = Math.max(m.h * 1.3, .012);
      b.style.cssText = `left:${(m.x - aw / 2) * 100}%;top:${(m.y - ah / 2) * 100}%;width:${aw * 100}%;height:${ah * 100}%`; papel.append(b);
    }
    im.onclick = ev => { // acerca o aleja donde se toca
      const r = im.getBoundingClientRect(), fx = (ev.clientX - r.left) / r.width, fy = (ev.clientY - r.top) / r.height, q = marco.getBoundingClientRect();
      marco.classList.toggle('grande'); const z = im.getBoundingClientRect();
      marco.scrollLeft = fx * z.width - (ev.clientX - q.left); marco.scrollTop = fy * z.height - (ev.clientY - q.top);
    };
    return marco;
  }).filter(Boolean);
}
function irA(n) {
  const F = $('cuerpo').querySelector('.fila[data-n="' + n + '"]'); if (!F) return;
  F.scrollIntoView({ block: 'center' }); F.classList.add('luz'); setTimeout(() => F.classList.remove('luz'), 1600);
}

function pintaTotal() {
  const n = buenas().length; $('cuantas').textContent = cuantas(n);
  $('guardar').textContent = hoja.edita ? 'Guardar cambios' : 'Guardar ' + n; $('guardar').disabled = !n;
}
function cambio() { hoja.tocada = true; if (!hoja.edita) pon('borrador', hoja); pintaTotal(); }

function fila(m, e) {
  const F = el('div', { className: 'fila' }); if (m.n) F.dataset.n = m.n;
  const listo = () => { m.visto = true; m.ileg = m.tachada = m.dud = m.tipoDud = false; cambio(); pinta(); const b = $('cuerpo').querySelector('.marca[data-n="' + m.n + '"]'); if (b) b.classList.add('hecha'); };
  const pinta = () => {
    F.replaceChildren(); 
    if (m.n) F.append(el('b', { className: 'cual' + (porMirar(m) ? '' : ' hecha'), textContent: m.n + (porMirar(m) ? '' : ', revisada') }));
    if (m.img) F.append(el('img', { src: m.img, alt: 'Trozo de la foto' }));
    if (m.ileg) F.append(el('p', { className: 'nota', textContent: 'Casi no se lee: no se guarda hasta que la confirmes.' }));
    else if (m.dud) F.append(el('p', { className: 'nota', textContent: m.nota || 'No se lee del todo bien.' }));
    const i = el('input', { value: Mat.bonita(m.p), autocomplete: 'off', autocapitalize: 'characters', maxLength: 12, spellcheck: false });
    i.setAttribute('aria-label', 'Matrícula'); i.oninput = () => { m.p = Mat.norma(i.value); cambio(); }; i.onblur = () => { i.value = Mat.bonita(m.p); };
    i.onchange = () => { if (m.n && porMirar(m) && valida(m.p)) listo(); }; // escrita a mano: queda revisada
    const q = el('button', { className: 'quita', innerHTML: CRUZ, onclick: () => { hoja.f.splice(hoja.f.indexOf(m), 1); F.remove(); const b = m.n && $('cuerpo').querySelector('.marca[data-n="' + m.n + '"]'); if (b) b.remove(); cambio(); } });
    q.setAttribute('aria-label', 'Quitar ' + Mat.bonita(m.p));
    F.append(el('div', { className: 'm' }, i, q));
    if (m.n && porMirar(m)) F.append(el('div', { className: 'dos' },
      el('button', { className: 'mete', textContent: 'Foto de cerca', onclick: () => { hoja.cerca = m.n; pon('borrador', hoja); camara(); } }),
      el('button', { className: 'mete', textContent: 'Está bien', onclick: () => valida(m.p) ? listo() : aviso('Escribe la matrícula con sus números y letras.') })));
    if (e.tipos) F.append(selTipo(m, cambio));
  };
  pinta(); return F;
}

$('lista').onclick = () => { hoja = { emp: actual, edita: true, base: lista().map(m => ({ ...m })), f: lista().map(m => ({ ...m })) }; ver('revisar'); };
$('guardar').onclick = () => {
  const faltan = hoja.edita ? 0 : hoja.f.filter(m => porMirar(m)).length, hay = listas[actual], n = emp(actual).n;
  const t = [faltan ? (faltan === 1 ? 'Queda una sin comprobar y puede estar mal leída.' : 'Quedan ' + faltan + ' sin comprobar y pueden estar mal leídas.') : '',
    !hoja.edita && hay && hay.l.length ? 'Se borrarán todas las matrículas de ' + n + ' (ahora hay ' + hay.l.length + ') y quedará solo lo de esta hoja: ' + cuantas(buenas().length) + (Comp.yo ? ', para todos.' : '.') + ' ¿Aceptas?' : ''].filter(Boolean).join(' ');
  if (t) pide(t, 'Acepto, guardar', faltan ? 'Volver a mirarlas' : 'Cancelar', guardar); else guardar();
};
function guardar() {
  const vistas = new Set(), l = buenas().filter(m => !vistas.has(m.p) && vistas.add(m.p)).map(m => ({ p: m.p, t: m.t || null })), antes = listas[actual];
  if (!l.length) return;
  let nueva = { fecha: Date.now(), l };
  if (hoja.edita) { // mientras se corregía, un compañero ha podido cambiar otra cosa: solo se aplica lo mío
    const de = Object.fromEntries(hoja.base.map(m => [m.p, m.t])), a = Object.fromEntries(l.map(m => [m.p, m.t])), hay = new Set(antes.l.map(m => m.p));
    nueva = { fecha: antes.fecha, l: antes.l.filter(m => !(m.p in de) || m.p in a).map(m => m.p in a && a[m.p] !== de[m.p] ? { p: m.p, t: a[m.p] } : m) };
    nueva.l.unshift(...l.filter(m => !(m.p in de) && !hay.has(m.p)));
  }
  listas[actual] = nueva;
  if (!pon('listas', listas)) { listas[actual] = antes; return aviso('No se ha podido guardar: el móvil no tiene espacio.'); }
  const id = actual, ed = hoja.edita; hoja = null; if (ed) Comp.cambios(id, antes.l, nueva.l); else { if (Comp.yo) nueva.q = nueva.c = Comp.yo.uid, nueva.v = nueva.fecha; Comp.hoja(id, nueva); } fotos = []; pon('borrador', null); num = ''; elegida = null; ver('buscar');
  aviso(ed ? 'Cambios guardados.' : (l.length === 1 ? 'Guardada ' : 'Guardadas ') + cuantas(l.length) + ' de ' + emp(id).n + '.' + (antes ? ' La lista anterior se ha borrado.' : ''), antes && (!Comp.yo || ed) && (() => { // con la lista de todos, volver atrás una hoja es cosa del encargado
    const ya = listas[id]; listas[id] = antes; pon('listas', listas); if (ed) Comp.cambios(id, ya.l, antes.l); ver(vista);
  }));
}

/* ---------- Avisos y volver ---------- */
let reloj;
function aviso(t, deshacer) {
  const A = $('aviso'), b = A.querySelector('button'); A.querySelector('span').textContent = t; b.hidden = !deshacer; A.hidden = false;
  b.onclick = () => { A.hidden = true; deshacer(); };
  clearTimeout(reloj); reloj = setTimeout(() => { A.hidden = true; }, deshacer ? 8000 : 5000);
}
function pide(t, si, no, hacer) {
  $('pide').querySelector('p').textContent = t; $('siP').textContent = si; $('noP').textContent = no; $('pide').hidden = false;
  $('siP').onclick = () => { $('pide').hidden = true; hacer(); }; $('noP').onclick = () => { $('pide').hidden = true; };
}
window.atras = () => { // también lo llama el botón de atrás del móvil
  if (!$('nueva').hidden) { if (!$('nueva').classList.contains('bajando')) $('nueva').hidden = true; return true; }
  if (!$('pide').hidden) { $('pide').hidden = true; return true; }
  if (!$('mano').hidden) { $('mano').hidden = true; return true; }
  if (vista === 'buscar') { if (!num) return false; tecla('Borrar'); return true; }
  if (vista === 'leyendo') return true;
  if (vista === 'revisar') {
    const sal = () => { hoja = null; fotos = []; pon('borrador', null); ver('empresa'); };
    if (hoja.edita && !hoja.tocada) sal(); else pide(hoja.edita ? 'Hay cambios sin guardar.' : 'La hoja nueva no está guardada. Si sales, te quedas con la de antes.', 'Salir sin guardar', 'Seguir aquí', sal);
    return true;
  }
  num = ''; elegida = null; ver('buscar'); return true;
};
document.querySelectorAll('[data-atras]').forEach(b => { b.onclick = window.atras; });

/* ---------- Arranque ---------- */
hoja = lee('borrador', null);
if (hoja && emp(hoja.emp)) { actual = hoja.emp; ver('revisar'); } else { hoja = null; ver('buscar'); }
if (movil && movil.pendiente()) window.entrada();

/* ---------- Personas y lista de todos ---------- */
const INSTALA = 'https://kalebra1.github.io/matriculas/'; // página para elegir Android o iPhone
const ventana = (...h) => { $('mano').firstElementChild.replaceChildren(...h.filter(Boolean)); $('mano').hidden = false; }, cierraV = () => { $('mano').hidden = true; };
const boton = (t, f, c) => el('button', { className: 'largo ' + (c || ''), textContent: t, onclick: f });
const tit = t => el('h2', { textContent: t }), par = t => el('p', { textContent: t }), nota = () => el('p', { className: 'nota' });
async function prueba(b, fallo, f) { // botón ocupado mientras habla con la base, y el fallo a la vista
  const t = b.textContent; b.disabled = true; b.textContent = 'Un momento…'; if (fallo) fallo.textContent = '';
  try { await f(); } catch (e) { if (fallo) fallo.textContent = e.message; else aviso(e.message); } b.disabled = false; b.textContent = t;
}
const campo = o => { const i = el('input', { autocomplete: 'off', spellcheck: false, ...o }); i.className = 'normal'; return i; };
const alEnter = (i, b) => { i.onkeydown = e => { if (e.key === 'Enter') b.click(); }; };

// Aviso bajo la matrícula: nada si todo va bien. «Personas» es un botón del lateral
function chipLista() {
  const c = (t, k, f) => el('button', { className: 'chip ' + k, textContent: t, onclick: f });
  if (!Comp.clave || !Comp.yo) return c(Comp.clave ? 'Falta tu nombre' : 'Entrar en la lista de todos', 'solo', empieza);
  if (Comp.estado === 'fuera') return c('Ya no tienes acceso a la lista', 'noexiste', verYo);
  if (Comp.estado !== 'ok') return c('Sin conexión', 'sin', verYo);
  return '';
}
$('personas').onclick = () => { verPersonas(); const v = $('mano').firstElementChild.firstChild; Comp.traeGente().then(() => { if (!$('mano').hidden && $('mano').firstElementChild.firstChild === v) verPersonas(); }, () => { }); }; // se enseña lo que hay y se pone al día

async function empieza() {
  if (Comp.clave && !Comp.yo) { // ya tenía la lista de la versión anterior
    try { const i = await Comp.info(Comp.clave); return i ? pideNombre({ c: Comp.clave, info: i }) : pideEncargado(); } catch (e) { return aviso(e.message); }
  }
  const a = el('textarea', { id: 'codigo', placeholder: 'Pega aquí el mensaje', rows: 3, spellcheck: false }), f = nota(); a.setAttribute('aria-label', 'Mensaje con el código');
  const sigue = boton('Seguir', () => prueba(sigue, f, async () => {
    const c = Comp.codigo(a.value); if (!c) throw Error('Ahí no veo ningún código. Copia el mensaje entero y pégalo.');
    const v = await Comp.mira(c); if (!v) throw Error('Esta invitación no vale. Copia el mensaje entero o pide otra.');
    if (v.usada) return pideNombre(v, true); if (v.vieja) throw Error('Esta invitación ha caducado. Pide otra a ' + (v.info.n || 'quien te invitó') + '.');
    pideClave(v, v.n, false);
  }), 'fuerte');
  ventana(tit('Hola. ¿Te han mandado un mensaje?'), par('Copia entero el mensaje que te ha pasado tu compañero y pégalo aquí.'), a,
    movil && movil.pega ? boton('Pegar el mensaje', async () => { try { a.value = await movil.pega(); } catch (e) { f.textContent = 'No he podido pegarlo. Mantén el dedo en el recuadro y toca «Pegar».'; return; } if (Comp.codigo(a.value)) sigue.click(); else f.textContent = 'Lo que tienes copiado no lleva ningún código.'; }) : null,
    f, sigue, boton('Ahora no', cierraV));
}
function pideEncargado() {
  const i = campo({ id: 'persona', placeholder: 'Tu nombre', maxLength: 30, autocapitalize: 'words' }), f = nota();
  const b = boton('Entrar', () => prueba(b, f, async () => { await Comp.funda(i.value, listas); cierraV(); ver('buscar'); aviso('Listo, ' + Comp.yo.n + '. Ya estás en la lista.'); }), 'fuerte'); alEnter(i, b);
  ventana(tit('¿Cómo te llamas?'), par('Verás quién entra, podrás quitarle el acceso y volver atrás si alguien se equivoca. No necesitas clave.'), i, f, b, boton('Ahora no', cierraV)); i.focus();
}
// Entrar con un usuario que ya existe. v: lo que dice Comp.mira
function pideNombre(v, usada) {
  const i = campo({ id: 'persona', placeholder: 'Tu nombre', maxLength: 30, autocapitalize: 'words' }), f = nota(), q = v.info.n || 'quien te invitó';
  const b = boton('Seguir', () => prueba(b, f, async () => { const n = i.value.trim(); if (!(await Comp.nombre(v.c, n)).cogido) throw Error('No hay nadie con ese nombre. Si es tu primera vez, pide a ' + q + ' una invitación para ti.'); pideClave(v, n, true); }), 'fuerte'); alEnter(i, b);
  ventana(tit(usada ? 'Esta invitación ya se ha usado' : '¿Cómo te llamas?'), par((usada ? 'Cada una vale para una sola persona. ' : '') + 'Si ya tienes usuario, entra con tu nombre y tu clave. Si no, pide a ' + q + ' una invitación para ti.'), i, f, b, boton('Ahora no', cierraV)); i.focus();
}
function pideClave(v, n, ya) {
  const i = campo({ id: 'pase', type: 'password', placeholder: 'Clave', maxLength: 40, autocapitalize: 'none' }), f = nota(), atras = () => ya ? pideNombre(v) : empieza();
  const ve = el('button', { className: 'enlace', textContent: 'Ver la clave', onclick: () => { i.type = i.type === 'text' ? 'password' : 'text'; ve.textContent = i.type === 'text' ? 'Ocultar la clave' : 'Ver la clave'; } });
  const b = boton('Entrar', () => prueba(b, f, async () => { await Comp.entra(v.c, n, i.value, v.info, ya ? null : v.i); cierraV(); num = ''; elegida = null; ver('buscar'); aviso('Hola, ' + Comp.yo.n + '. Ya tienes las matrículas de todos.'); marca(); setTimeout(ofrece, 4500); }), 'fuerte'); alEnter(i, b);
  ventana(tit('Hola, ' + n), par(ya ? 'Pon tu clave.' : 'Elige una clave solo para ti, de 6 letras o números como mínimo. Te la pedirá si cambias de móvil. Tu nombre saldrá cuando actualices una hoja.'), i, ve, f, b,
    ya ? boton('He perdido la clave', () => ventana(tit('He perdido la clave'), par('Díselo a ' + (v.info.n || 'quien te invitó') + ': te mandará una invitación nueva y podrás elegir otra clave.'), boton('Volver', () => pideClave(v, n, ya)))) : boton('Ya tengo usuario', () => pideNombre(v)),
    boton('Volver', atras)); i.focus();
}

function invita(nombre) { // cada invitación es para una persona y vale una vez
  const i = campo({ id: 'persona', placeholder: 'Nombre de tu compañero', maxLength: 30, autocapitalize: 'words' }), f = nota(); if (typeof nombre === 'string') i.value = nombre;
  const b = (t, q, k) => { const x = boton(t, () => prueba(x, f, async () => manda(await Comp.invita(i.value), q)), k); return x; };
  ventana(tit('Invitar a un compañero'), par('Escribe su nombre y toca el móvil que tiene. El código será solo para él y valdrá una vez.'), i, f, b('Tiene iPhone', 'iphone', 'fuerte'), b('Tiene Android', 'android', 'fuerte'), b('No sé qué móvil tiene', ''), boton('Volver', verPersonas));
  if (!i.value) i.focus();
}
function manda(v, q) { // v: invitación { i, m, n }; q: iphone, android o nada si no se sabe
  const pasos = ['Copia este mensaje entero.', ...(q === 'iphone' ? ['Abre este enlace con Safari: ' + INSTALA + '#iphone', 'Toca Compartir y luego «Añadir a pantalla de inicio».'] : q === 'android' ? ['Abre este enlace, descarga la app e instálala: ' + INSTALA + '#android'] : ['Abre este enlace, elige iPhone o Android e instala la app: ' + INSTALA]), 'Abre Matrículas, pulsa «Pegar el mensaje» y elige una clave.'];
  const t = 'Matrículas del trabajo. Invitación n.º ' + v.m + ', solo para ' + v.n + '. Vale una vez y caduca en 7 días.\n\n' + pasos.map((p, i) => i + 1 + '. ' + p).join('\n') + '\n\nCódigo: ' + v.i;
  const va = () => { if (movil && movil.comparte) movil.comparte(t); else if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => aviso('Mensaje copiado.'), () => { }); };
  ventana(tit('Invitación n.º ' + v.m + ' para ' + v.n), par('Mándasela solo a ' + v.n + '. En cuanto entre, el código deja de valer.'), boton('Mandar el mensaje', va, 'fuerte'), boton('Volver', verPersonas));
  if (movil && !movil.iphone) va(); // el iPhone solo deja compartir justo al tocar un botón
}
/* ---------- Abrir con la huella ----------
   Lo decide cada uno en su móvil. huella: null (sin preguntar), 'no' (no quiere) o lo que devuelve el móvil al activarla. */
const conHuella = movil && movil.huella, HUELLA = movil && movil.iphone ? 'Face ID o huella' : 'la huella', RATO = 5 * 60000;
let huella = lee('huella', null), cerrada = false, pidiendo = false;
const puesta = () => !!huella && huella !== 'no';
const ponHuella = v => { huella = v; pon('huella', v); };
const pideHuella = alta => movil.iphone ? movil.huella(alta ? Comp.yo.n : null, huella) : new Promise(ok => { window.huellaDice = ok; movil.huella(); });
const marca = () => { if (!cerrada) pon('abierto', Date.now()); };
async function activa() {
  if (!await movil.puedeHuella()) return ventana(tit('Abrir con ' + HUELLA), par('Este móvil no tiene puesta la huella ni otro bloqueo. Ponlo en los ajustes del móvil y vuelve aquí.'), boton('Cerrar', cierraV));
  const v = await pideHuella(true); if (!v) return aviso('No se ha activado. Prueba otra vez.');
  ponHuella(v); marca(); cierraV(); aviso('Listo. Matrículas se abrirá con ' + HUELLA + '.');
}
async function ofrece() { // se pregunta una sola vez, cuando no hay nada más en pantalla
  if (!conHuella || huella !== null || !Comp.yo || cerrada || vista !== 'buscar' || num || !$('mano').hidden || !$('nueva').hidden || !await movil.puedeHuella()) return;
  ventana(tit('¿Abrir con ' + HUELLA + '?'), par('Así nadie más ve las matrículas si coge tu móvil. Se pide al abrir la app, si llevas más de 5 minutos sin usarla.'), boton('Activar', activa, 'fuerte'), boton('Ahora no', () => { ponHuella('no'); cierraV(); }));
}
async function abre() {
  if (pidiendo) return; pidiendo = true; $('cierreMal').textContent = '';
  const ok = await (await movil.puedeHuella() ? pideHuella(false) : !movil.iphone); pidiendo = false; // sin bloqueo en el móvil no hay nada que pedir
  if (ok) descorre(); else $('cierreMal').textContent = 'No se ha podido comprobar. Prueba otra vez.';
}
function descorre() { cerrada = false; marca(); $('cierre').hidden = true; document.body.classList.remove('cerrada'); $('cierreClave').hidden = true; $('cierreK').value = ''; $('cierreMal').textContent = ''; }
function echa() {
  if (cerrada || !puesta() || !Comp.yo || !conHuella || Date.now() - lee('abierto', 0) < RATO) return;
  cerrada = true; $('cierre').hidden = false; document.body.classList.add('cerrada'); $('cierreQuien').textContent = 'Hola, ' + Comp.yo.n; setTimeout(abre, 350);
}
if (conHuella) {
  $('cierreSi').textContent = 'Abrir con ' + HUELLA; $('cierreSi').onclick = abre;
  $('cierreCon').onclick = () => { $('cierreClave').hidden = !$('cierreClave').hidden; if (!$('cierreClave').hidden) $('cierreK').focus(); };
  const b = $('cierreVa'), f = $('cierreMal'); b.onclick = () => prueba(b, f, async () => { await Comp.comprueba($('cierreK').value); descorre(); }); alEnter($('cierreK'), b);
  document.addEventListener('visibilitychange', () => { if (document.hidden) marca(); else echa(); });
  echa(); setTimeout(ofrece, 2500);
}
function verYo() {
  const n = Comp.pendientes;
  ventana(tit(Comp.yo.n), par(Comp.estado === 'fuera' ? 'Te han quitado el acceso. La lista de este móvil ya no se actualiza.' : Comp.estado === 'ok' ? 'Todo lo que cambies lo ven los demás al momento.' : 'Ahora no hay conexión. Ves la última lista que llegó' + (n ? ', y tus cambios se mandarán solos.' : '.')),
    !conHuella ? null : puesta() ? boton('Dejar de pedir ' + HUELLA, () => { ponHuella('no'); verYo(); }) : boton('Abrir con ' + HUELLA, activa),
    boton('Salir en este móvil', () => { cierraV(); pide('Para volver a entrar necesitarás el mensaje de una invitación' + (Comp.yo.dueno ? '. Si no te has puesto una clave en «Personas», no podrás volver.' : ' y tu clave.'), 'Salir', 'Cancelar', () => { Comp.sal(); ponHuella(null); listas = {}; pon('listas', listas); num = ''; elegida = null; ver('buscar'); }); }), boton('Cerrar', cierraV, 'fuerte'));
}
const puesto = u => Comp.permisos(u).e ? 'Encargado' : 'Expendedor';
function verPersonas() {
  const g = Object.entries(Comp.gente).filter(([, x]) => !x.x).sort((a, b) => !!a[1].b - !!b[1].b || a[1].d - b[1].d), f = nota();
  const p = Object.entries(Comp.pend).sort((a, b) => a[1].m - b[1].m);
  ventana(tit('Personas'), el('div', { className: 'gente' }, ...g.map(([u, x]) => {
    const b = el('button', { onclick: () => verPersona(u) }, el('b', { textContent: x.n }), el('span', { textContent: x.b ? 'Sin acceso' : puesto(u) + (u === Comp.yo.uid ? ' (tú)' : Comp.esDueno(u) ? ' · lleva la app' : (Object.keys(Comp.permisos(u)).some(k => k !== 'e') ? ' con permisos' : '') + ' · entró el ' + dia(x.d)) })); b.className = x.b ? 'fuera' : ''; b.disabled = !Comp.toca(u); return b;
  }), ...p.map(([k, x]) => { const b = el('button', { onclick: () => verInvitacion(k, x) }, el('b', { textContent: x.n }), el('span', { textContent: 'Invitación n.º ' + x.m + (Comp.caducada(x) ? ', caducada' : ', sin usar') })); return b; })),
    f, Comp.puede('i') ? boton('Invitar a un compañero', invita, 'fuerte') : null, Comp.yo.dueno ? boton('Mi clave para entrar en otro móvil', verMiClave) : null, boton('Cerrar', cierraV));
}
function verInvitacion(k, x) {
  const f = nota(), a = boton('Anularla', () => prueba(a, f, async () => { await Comp.anula(k); verPersonas(); }));
  ventana(tit(x.n), par('Invitación n.º ' + x.m + ', del ' + dia(x.t) + '. ' + (Comp.caducada(x) ? 'Ha caducado.' : 'Todavía no la ha usado.')), f, boton('Mandarle otra nueva', () => invita(x.n), 'fuerte'), a, boton('Volver', verPersonas));
}
function verPersona(u) {
  const x = Comp.gente[u], f = nota(), hace = (b, t, si, luego) => pide(t, 'Aceptar', 'Cancelar', () => prueba(b, f, async () => { await si(); (luego || verPersonas)(); }));
  const con = Object.keys(Comp.permisos(u)).length ? ' También pierde sus permisos.' : '';
  const q = boton(x.b ? 'Devolverle el acceso' : 'Quitarle el acceso', () => x.b ? prueba(q, f, async () => { await Comp.quita(u, false); verPersonas(); }) : hace(q, x.n + ' dejará de ver y cambiar la lista.' + con, () => Comp.quita(u, true)));
  const k = boton('Ha perdido la clave', () => hace(k, 'Se borra la clave de ' + x.n + '. Tendrás que mandarle una invitación nueva para que elija otra.' + con, () => Comp.perdida(u), () => invita(x.n)));
  ventana(tit(x.n), par(x.b ? 'Ahora no tiene acceso.' : 'Entró el ' + dia(x.d) + '.'), f, Comp.yo.dueno && !x.b ? boton('Permisos', () => verPermisos(u), 'fuerte') : null, x.b || !Comp.puede('i') ? null : k, q, boton('Volver', verPersonas));
}
function verPermisos(u) { // solo quien lleva la app
  const x = Comp.gente[u], d = { ...Comp.permisos(u) }, f = nota();
  const op = (k, t, s) => { const b = el('button', { onclick: () => { if (d[k]) delete d[k]; else d[k] = true; b.setAttribute('aria-checked', !!d[k]); } }, el('span', {}, el('b', { textContent: t }), el('small', { textContent: s })), el('i')); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', !!d[k]); return b; };
  const g = boton('Guardar', () => prueba(g, f, async () => { await Comp.permite(u, d); verPersonas(); aviso('Permisos de ' + x.n + ' guardados.'); }), 'fuerte');
  ventana(tit('Permisos de ' + x.n), el('div', { className: 'permisos' },
    op('e', 'Es el encargado', 'Sale como encargado en la lista'), op('i', 'Invitar a compañeros', 'Mandar invitaciones y anularlas'),
    op('q', 'Quitar el acceso', 'A expendedores sin permisos'), op('h', 'Volver atrás', 'Recuperar una hoja anterior')),
    par('Solo tú das y quitas permisos. Nadie puede quitarte el acceso a ti.'), f, g, boton('Volver', () => verPersona(u)));
}
function verMiClave() {
  const i = campo({ id: 'pase', type: 'text', placeholder: 'Clave nueva', maxLength: 40, autocapitalize: 'none' }), f = nota();
  const b = boton('Guardar mi clave', () => prueba(b, f, async () => { await Comp.miClave(i.value); verPersonas(); aviso('Clave guardada. Apúntala en un sitio seguro.'); }), 'fuerte'); alEnter(i, b);
  ventana(tit('Mi clave'), par('En este móvil no la necesitas. Sirve para entrar con tus mismas opciones si cambias de móvil o borras la app: pega cualquier invitación que hayas mandado, toca «Ya tengo usuario» y pon tu nombre (' + Comp.yo.n + ') y esta clave.'), i, f, b, boton('Volver', verPersonas)); i.focus();
}
// Imprimir la lista o mandarla en PDF
$('papel').onclick = () => {
  let todas = false; const e = emp(actual), sel = el('div', { className: 'tipo' }), con = EMP.filter(x => listas[x.id]);
  const marca = () => [...sel.children].forEach((b, i) => b.setAttribute('aria-pressed', !!i === todas));
  sel.append(el('button', { textContent: 'Solo ' + e.n, onclick: () => { todas = false; marca(); } }), el('button', { textContent: 'Todas', onclick: () => { todas = true; marca(); } })); marca();
  const hace = que => {
    const q = todas ? con : [e], s = Papel.pdf(q.map(x => {
      const d = listas[x.id], l = d.l.slice().sort((a, b) => cifras(a.p) < cifras(b.p) ? -1 : 1);
      return { nombre: x.n, tipos: x.tipos, l, linea: cuantas(l.length) + (d.fecha ? '. Última actualización: ' + dia(d.fecha, true) + deQuien(d.q) : '') };
    }));
    const n = 'Matriculas ' + (todas ? 'todas' : e.n.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) + ' ' + new Date().toLocaleDateString('es-ES').replace(/\//g, '-') + '.pdf';
    if (movil && movil.documento) { cierraV(); movil.documento(btoa(s), n, que); }
  };
  ventana(tit('Imprimir o enviar'), con.length > 1 ? sel : null, ...(movil && movil.iphone ? [boton('Elegir impresora, WhatsApp o correo', () => hace('manda'), 'fuerte')] : [boton('Imprimir', () => hace('imprime'), 'fuerte'), boton('Mandar por WhatsApp o correo', () => hace('manda'), 'fuerte')]), par('Se hace un PDF.' + (movil && movil.iphone ? ' En el menú que sale, toca «Imprimir», WhatsApp o Mail.' : '') + ' Lleva matrículas de clientes: mándalo solo a gente del trabajo.'), boton('Cerrar', cierraV));
};
const deQuien = u => Comp.quien(u) ? ', por ' + Comp.quien(u) : '';
$('atrasE').onclick = async () => { // volver a una hoja anterior: solo el encargado
  const e = emp(actual), f = nota(); ventana(tit('Hojas anteriores de ' + e.n), par('Cargando…'), boton('Cerrar', cierraV));
  try {
    const l = await Comp.historial(e.id);
    ventana(tit('Hojas anteriores de ' + e.n), par(l.length ? 'Toca la que quieras recuperar. La de ahora se queda aquí guardada.' : 'Todavía no hay ninguna. Aquí se guarda la que había cada vez que alguien pone una hoja nueva.'), l.length ? el('div', { className: 'gente' }, ...l.map(x => {
      const b = el('button', { onclick: () => pide('Se quita la lista de ahora de ' + e.n + ' y vuelve la del ' + (x.f ? dia(x.f) : 'principio') + ', con ' + cuantas(x.n) + '.', 'Volver a esa', 'Cancelar', async () => {
        b.disabled = true; f.textContent = ''; try { await Comp.vuelve(e.id, x.id); cierraV(); aviso('Recuperada la hoja de ' + e.n + '.'); } catch (z) { f.textContent = z.message; b.disabled = false; }
      }) }, el('b', { textContent: x.f ? dia(x.f) : 'Puestas a mano' }), el('span', { textContent: cuantas(x.n) + deQuien(x.q) })); return b;
    })) : null, f, boton('Cerrar', cierraV));
  } catch (z) { cierraV(); aviso(z.message); }
};

Comp.arranca(({ listas: n, fallo, nuevos, cambia: otro }) => {
  if (fallo) aviso(fallo); if (nuevos && nuevos.length) aviso((nuevos.length > 1 ? 'Han entrado ' : 'Ha entrado ') + nuevos.join(', ') + '.');
  let cambia = !n;
  if (n) {
    if (n.delcom) n.delcom.l.forEach(m => { m.t = m.t || 'comodin'; });
    const firma = d => d ? (d.fecha || 0) + (d.q || '') + (d.c || '') + (d.v || '') + d.l.map(m => m.p + (m.t || '')).sort().join() : '';
    for (const e of EMP) if (firma(n[e.id]) !== firma(listas[e.id])) {
      cambia = true; const antes = listas[e.id], ya = n[e.id];
      if (ya && ya.q !== Comp.yo.uid && antes && (ya.fecha || 0) > (antes.fecha || 0) && vista !== 'revisar') aviso(e.n + ': hoja nueva' + (Comp.quien(ya.q) ? ' de ' + Comp.quien(ya.q) : '') + '.');
      if (ya) listas[e.id] = ya; else delete listas[e.id];
    }
    if (cambia) pon('listas', listas);
  }
  if (otro && !n) { if (vista === 'buscar') pintaBuscar(); else if (vista === 'empresa' && $('mano').hidden) ver(vista); return; }
  if (cambia && (vista === 'buscar' || vista === 'empresa')) ver(vista);
});
if (!Comp.yo && vista === 'buscar') empieza();

/* ---------- Versiones nuevas ---------- */
const conVersiones = movil && movil.version;
let versionNueva = null;
window.hayVersion = v => { // lo primero que se ve al abrir, salvo que haya una hoja a medias
  versionNueva = v; if (vista !== 'buscar' && vista !== 'empresa') return;
  $('verTit').textContent = 'Versión ' + v.nombre; $('verQue').replaceChildren(...v.cambios.map(t => el('li', { textContent: t })));
  $('verMal').textContent = ''; $('nueva').classList.remove('bajando'); $('nueva').hidden = false;
};
window.avanceVersion = x => { $('nueva').querySelector('.barra div').style.width = x + '%'; };
window.falloVersion = t => { $('nueva').classList.remove('bajando'); $('verMal').textContent = t; };
$('verSi').onclick = () => { window.avanceVersion(2); $('verMal').textContent = ''; $('nueva').classList.add('bajando'); movil.actualizar(); };
$('verNo').onclick = () => { $('nueva').hidden = true; };
$('cualVer').hidden = !conVersiones;
if (conVersiones) {
  $('cualVer').textContent = 'Versión ' + movil.version() + ' · Buscar actualización';
  $('cualVer').onclick = () => movil.buscarVersion();
  movil.arrancada();
  const v = movil.version(); // tras actualizar, se confirma una vez
  if (lee('version', '') !== v) { pon('version', v); aviso('Ya tienes la versión ' + v + '.'); }
}
setTimeout(async () => { if (movil && movil.iphone) await movil.lista; Motor.arrancar().catch(e => console.error(e)); }, 600); // deja el lector preparado
}
