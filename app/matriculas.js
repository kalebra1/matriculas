// Saca matrículas (y tarjeta/comodín) de las líneas de texto leídas. Sin pantalla: se puede probar suelto.
const Mat = (() => {
  const limpia = s => s.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const norma = s => limpia(s).replace(/[^A-Z0-9]/g, '');
  const aNum = s => s.replace(/[OQD]/g, '0').replace(/[IL|]/g, '1').replace(/Z/g, '2').replace(/S/g, '5').replace(/G/g, '6').replace(/T/g, '7').replace(/B/g, '8');
  const aLet = s => s.replace(/0/g, 'D').replace(/8/g, 'B').replace(/5/g, 'S').replace(/2/g, 'Z').replace(/6/g, 'G').replace(/7/g, 'T').replace(/1/g, 'L').replace(/U/g, 'V');

  // Cómo se escribe: 1234 BCD, R 1234 BCD, M 1234 AB
  function bonita(p) {
    let m;
    if (m = p.match(/^(\d{4})([A-Z]{3})$/)) return m[1] + ' ' + m[2];
    if (m = p.match(/^([A-Z]{1,2})(\d{4,5})([A-Z]{0,3})$/)) return (m[1] + ' ' + m[2] + ' ' + m[3]).trim();
    return p;
  }

  const S = '[\\s\\-_.,:/*]*', N = '[0-9OQDILZSGTB]', A = '[A-Z0-9]', C = '[BCDFGHJKLMNPRSTVWXYZ]';
  const cuenta = (t, re) => (t.match(re) || []).length;
  const REGLAS = [
    // [expresión, montar, ¿dudosa?]
    [`(?<![A-Z0-9])(R?)${S}((?:\\d[ .]?){3}\\d)${S}((?:${C} ?){2}${C})(?![A-Z0-9])`, m => (m[1] + m[2] + m[3]).replace(/[ .]/g, ''), 0],
    [`(?<![A-Z0-9])([A-Z]{1,2})${S}(\\d{4})${S}([A-Z]{1,2})(?![A-Z0-9])`, m => m[1] + m[2] + m[3], 0],
    [`(?<![A-Z0-9])(R?)${S}(${N}{4})${S}(${A}{3})(?![A-Z0-9])`, m => cuenta(m[2], /\d/g) + Math.min(2, cuenta(m[3], /[A-Z]/g)) > 4 && cuenta(m[2], /\d/g) > 2 && cuenta(m[3], /[A-Z]/g) ? m[1] + aNum(m[2]) + aLet(m[3]) : '', 1],
    // 7 letras y números pegados con los ceros y unos leídos como letras: OI23BCD → 0123BCD
    [`(?<![A-Z0-9])(?=[A-Z]*\\d)([0-9OQDILS]{4})(${C}{3})(?![A-Z0-9])`, m => aNum(m[1]) + m[2], 1],
    ['(?<![A-Z0-9])((?=(?:[A-Z\\-]*\\d){2})(?=(?:[\\d\\-]*[A-Z]){2})[A-Z0-9]+(?:-[A-Z0-9]+){0,2})(?![A-Z0-9])', m => m[1].replace(/-/g, ''), 1]
  ];

  function buscar(texto) {
    let t = ' ' + limpia(texto) + ' '; const r = [];
    for (const [re, monta, dud] of REGLAS)
      t = t.replace(new RegExp(re, 'g'), (...m) => {
        const p = monta(m);
        if (/^[A-Z]{2}\d{3,7}$/.test(p) || p.length < 5 || p.length > 9 || (p.match(/\d/g) || []).length < 2) return m[0];
        r.push({ p, dud: !!dud, pos: m[m.length - 2] }); return ' '.repeat(m[0].length);
      });
    return r.sort((a, b) => a.pos - b.pos);
  }

  function dist(a, b) {
    let f = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const g = [i]; for (let j = 1; j <= b.length; j++) g[j] = Math.min(f[j] + 1, g[j - 1] + 1, f[j - 1] + (a[i - 1] !== b[j - 1])); f = g; }
    return f[b.length];
  }
  function tipoDe(texto) { // 'tarjeta', 'comodin', 'ambos' o null
    let t = 0, c = 0;
    for (const w of limpia(texto).split(/[^A-Z0-9]+/)) {
      if (w.length < 5) continue;
      const x = Math.min(dist(w, 'COMODIN'), dist(w, 'COMODINES')), y = Math.min(dist(w, 'TARJETA'), dist(w, 'TARJETAS')), lim = w.length === 7 ? 3 : 2;
      if (x <= lim && x < y) c = 1; else if (y <= lim && y < x) t = 1;
    }
    return t && c ? 'ambos' : t ? 'tarjeta' : c ? 'comodin' : null;
  }

  // lineas: [{t, conf, cx, cy, w, h, a, raya}] → [{p, dud, tipo, tipoDud, tachada, caja}]
  // raya: qué parte del ancho cruza una raya seguida (1 = tachada de lado a lado)
  const TACHADA = .89, TARJETA_TACHADA = .84;
  function deHoja(lineas, conTipo) {
    // lo muy borroso se aparta; si aun así parece matrícula, se avisa para que la mire una persona
    lineas = lineas.filter(l => l.conf >= .72 || tipoDe(l.t) || l.conf >= .55 && buscar(l.t).length);
    if (!lineas.length) return [];
    const an = lineas.filter(l => l.w > l.h * 2).map(l => l.a).sort((a, b) => a - b), a = an[an.length >> 1] || 0, co = Math.cos(a), si = Math.sin(a);
    const L = lineas.map(l => ({ ...l, u: l.cx * co + l.cy * si, v: l.cy * co - l.cx * si })).sort((x, y) => x.v - y.v);
    const alto = L.map(l => l.h).sort((x, y) => x - y)[L.length >> 1];
    const mismaFila = (x, y) => Math.abs(x.v - y.v) < Math.min(x.h, y.h, alto * 1.3) * .5;
    // número y letras en casillas separadas: se juntan
    for (const x of L) {
      if (x.usada || !/^R?[\s-]*\d{4}\W*$/.test(limpia(x.t))) continue;
      const y = L.filter(k => k !== x && !k.usada && mismaFila(x, k) && k.u > x.u && k.u - k.w / 2 - x.u - x.w / 2 < alto * 5 && /^\W*[A-Z]{3}\W*$/.test(limpia(k.t))).sort((m, n) => m.u - n.u)[0];
      if (y) {
        const d = y.u + y.w / 2, i = x.u - x.w / 2, u = (d + i) / 2, v = (x.v + y.v) / 2;
        Object.assign(x, { t: x.t + ' ' + y.t, conf: Math.min(x.conf, y.conf), raya: Math.min(x.raya || 0, y.raya || 0), w: d - i, u, v, cx: u * co - v * si, cy: u * si + v * co }); y.usada = 1;
      }
    }
    // comillas de «igual que arriba»: 9015 " → las letras de la matrícula de encima
    const solas = L.filter(l => !l.usada && /^\W*\d{4}\W*$/.test(l.t) && l.conf >= .88), letrasDe = l => (buscar(l.t)[0] || { p: '' }).p.match(/^R?\d{4}([A-Z]{3})$/);
    for (const x of solas) {
      const y = L.find(k => k !== x && !k.usada && mismaFila({ ...x, h: alto * 2 }, { ...k, h: alto * 2 }) && k.u > x.u && k.u - k.w / 2 - x.u - x.w / 2 < alto * 8 && k.t.replace(/\s/g, '').length < 4 && /^[\s"'“”„«»`´.,:;1lIiuUnN(\\/|=-]+$/.test(k.t));
      const enc = y && L.filter(k => k.v < x.v && x.v - k.v < alto * 12 && Math.abs(k.u - k.w / 2 - x.u + x.w / 2) < alto * 4 && letrasDe(k)).sort((m, n) => n.v - m.v)[0];
      if (enc) { x.t = x.t.replace(/\D/g, '') + letrasDe(enc)[1]; x.nota = 'Las letras son las de arriba, por las comillas.'; y.usada = 1; }
      // número suelto, sin letras (en Delcom no, si va detrás de una matrícula: es otro dato)
      else if (x.conf >= .95 && !(conTipo && L.some(k => k !== x && k.u < x.u && mismaFila(k, x) && buscar(k.t).length))) x.solo = true;
    }
    const V = L.filter(l => !l.usada), mats = [];
    for (const l of V) { l.mats = buscar(l.t); if (l.solo) { l.mats = [{ p: l.t.replace(/\D/g, ''), dud: true }]; l.nota = 'En la hoja está sin letras. Se guarda solo el número.'; } l.tipo = conTipo ? tipoDe(l.t) : null; }
    for (const l of V) l.mats.forEach(m => mats.push({
      p: m.p, dud: m.dud || l.conf < .88 || !!l.nota, nota: l.nota, ileg: l.conf < .72, tachada: (l.raya || 0) >= TACHADA && l.mats.length === 1 && !l.tipo, l, u: l.u, v: l.v,
      caja: { cx: l.cx, cy: l.cy, w: l.w, h: l.h, a: l.a }
    }));
    // la M a mano se confunde con la H: si en la hoja casi todas empiezan por M o N, se pone M y se avisa
    const ini = x => (x.p.match(/^R?\d{4}([A-Z])[A-Z]{2}$/) || [])[1], hs = mats.filter(m => ini(m) === 'H');
    if (hs.length < mats.length * .2 && mats.filter(m => /[MN]/.test(ini(m) || '')).length > mats.length * .3)
      for (const m of hs) { m.p = m.p.replace(/H(?=..$)/, 'M'); m.dud = true; m.l.nota = m.l.nota || 'La primera letra puede ser M o H.'; m.nota = m.l.nota; }
    if (conTipo) {
      // cada «Tarjeta» o «Comodín» va con la matrícula que tiene a su izquierda, a su misma altura
      for (const k of V) {
        if (k.mats.length) continue;
        const izq = mats.filter(m => m.u < k.u && Math.abs(m.v - k.v) < alto * .85);
        if (!izq.length) continue;
        const cerca = Math.max(...izq.map(m => m.u)), m = izq.filter(x => cerca - x.u < alto * 3).sort((x, y) => Math.abs(x.v - k.v) - Math.abs(y.v - k.v))[0];
        (m.der = m.der || []).push(k);
      }
      for (const m of mats) {
        // hasta dónde se mira: lejos para el primero, y pegado para una corrección a mano
        let fin = m.u + m.l.w / 2, lim = alto * 25;
        const d = (m.der || []).filter(k => k.tipo).sort((x, y) => x.u - y.u).filter(k => {
          if (k.u - k.w / 2 - fin > lim) return false;
          fin = k.u + k.w / 2; lim = alto * 6; return true;
        });
        if (m.l.tipo && m.l.tipo !== 'ambos') d.unshift(m.l);
        if (!d.length) continue;
        const f = d[d.length - 1]; m.tipo = f.tipo === 'ambos' ? null : f.tipo; // manda lo último escrito
        if (d.length === 1 && f !== m.l && f.tipo === 'tarjeta' && (f.raya || 0) >= TARJETA_TACHADA && !m.tachada) { m.tipo = 'comodin'; m.tipoDud = true; }
        if (d.length > 1 && d[0].tipo !== f.tipo) m.corregida = true;
      }
      // hojas con un título («Tarjetas») y las matrículas debajo
      if (mats.filter(m => m.tipo).length < mats.length * .2) {
        const tit = V.filter(l => l.tipo && l.tipo !== 'ambos' && !l.mats.length && !mats.some(m => (m.der || []).includes(l)));
        for (const m of mats) {
          const enc = tit.filter(k => k.v < m.v); if (m.tipo || !enc.length) continue;
          const v = Math.max(...enc.map(k => k.v));
          m.tipo = enc.filter(k => Math.abs(k.v - v) < alto).sort((x, y) => Math.abs(x.u - m.u) - Math.abs(y.u - m.u))[0].tipo;
        }
      }
    }
    // orden de lectura: por columnas y de arriba abajo
    const us = mats.slice().sort((x, y) => x.u - y.u); let col = 0;
    us.forEach((m, i) => { if (i && m.u - us[i - 1].u > alto * 4) col++; m.col = col; });
    mats.sort((x, y) => x.col - y.col || x.v - y.v);
    return unir(mats.map(({ p, dud, nota, ileg, tipo, tipoDud, tachada, corregida, caja }) => ({ p, dud, nota, ileg, tipo: tipo || null, tipoDud: !!tipoDud, tachada, corregida: !!corregida, caja })));
  }

  // Quita repetidas: una matrícula tachada en un sitio y sin tachar en otro cuenta como que está
  function unir(l) {
    const r = [];
    for (const m of l) {
      const k = r.find(x => x.p === m.p && !!x.ileg === !!m.ileg); if (!k) { r.push({ ...m }); continue; }
      if (k.tachada !== m.tachada) { if (k.tachada) Object.assign(k, m, { tipo: m.tipo || null }); continue; }
      if (!k.tipo && m.tipo) { k.tipo = m.tipo; k.tipoDud = m.tipoDud; k.corregida = m.corregida; }
      if (k.dud && !m.dud) { k.dud = false; k.nota = null; k.caja = m.caja; k.pg = m.pg; k.img = m.img; }
    }
    // un trozo dudoso de otra que sí se leyó entera sobra
    return r.filter(m => !(m.dud && r.some(k => k !== m && k.p.length > m.p.length && k.p.includes(m.p))));
  }

  return { unir, norma, bonita, buscar, tipoDe, deHoja, dist };
})();
if (typeof module !== 'undefined') module.exports = Mat;
