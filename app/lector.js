// Lector de texto. Corre en un hilo aparte (Worker) para no congelar la pantalla.
// La página le pasa los modelos ya cargados; aquí no se usa internet.
let ort, det, rec, CH;

self.onmessage = async ({ data: m }) => {
  try {
    if (m.tipo === 'inicio') {
      ort = await import(m.ort);
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.wasmBinary = m.wasm;
      ort.env.wasm.wasmPaths = { mjs: m.ortw };
      CH = m.chars;
      const o = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
      if (m.det) det = await ort.InferenceSession.create(new Uint8Array(m.det), o);
      rec = await ort.InferenceSession.create(new Uint8Array(m.rec), o);
      self.postMessage({ tipo: 'listo' });
    } else if (m.tipo === 'preparar') { // busca el texto y pone la hoja derecha
      const r = await preparar(m.img);
      self.postMessage({ tipo: 'fin', id: m.id, r }, [r.img.data.buffer]);
    } else if (m.tipo === 'reconocer') {
      const r = await reconocer(m.img, m.cajas, n => self.postMessage({ tipo: 'avance', id: m.id, n }));
      self.postMessage({ tipo: 'fin', id: m.id, r });
    }
  } catch (e) {
    self.postMessage({ tipo: 'error', id: m.id, msg: String(e && e.message || e) });
  }
};

function girar(img, g) { // giro de 90, 180 o 270 grados
  if (!g) return img;
  const { width: w, height: h } = img, s = new Uint32Array(img.data.buffer);
  const W = g === 180 ? w : h, H = g === 180 ? h : w, d = new Uint32Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = g === 90 ? h - 1 - y : g === 180 ? w - 1 - x : y;
    const Y = g === 90 ? x : g === 180 ? h - 1 - y : w - 1 - x;
    d[Y * W + X] = s[y * w + x];
  }
  return { width: W, height: H, data: new Uint8ClampedArray(d.buffer) };
}

async function preparar(img) {
  let giro = 0, cajas = await detectar(img);
  if (cajas.length > 2 && cajas.filter(c => c.alto).length > cajas.length / 2) { giro = 90; img = girar(img, 90); cajas = await detectar(img); }
  // ¿está del revés? se leen unas cuantas líneas de las dos maneras y gana la que se entiende mejor
  const m = cajas.filter(c => c.w > c.h * 2.2), paso = Math.max(1, m.length / 12), muestra = [];
  for (let i = 0; i < m.length; i += paso) muestra.push(m[i | 0]);
  const nota = l => l.reduce((x, y) => x + y.conf + (/\d{4}[ -]?[BCDFGHJKLMNPRSTVWXYZ]{3}\b|TARJETA|COMODIN/i.test(y.t) ? 1 : 0), 0);
  const der = nota(await reconocer(img, muestra)), rev = nota(await reconocer(img, muestra.map(c => ({ ...c, a: c.a + Math.PI }))));
  if (rev > der) {
    giro += 180; cajas.forEach(c => { c.cx = img.width - c.cx; c.cy = img.height - c.cy; }); img = girar(img, 180);
  }
  return { img, cajas, giro };
}

// Mira si una raya de boli cruza el recorte de lado a lado por el centro
function rayado(g, W) {
  let media = 0; for (const v of g) media += v; media /= g.length;
  let osc = 0, n = 0; for (const v of g) if (v < media) { osc += v; n++; } osc /= n || 1;
  const u = (media + osc) / 2 + (media - osc) * .25; let mejor = 0;
  // rectas entre un punto del borde izquierdo y otro del derecho, por la franja central
  for (let a = 10; a <= 38; a++) for (let b = 10; b <= 38; b++) {
    let k = 0;
    for (let x = 0; x < W; x += 2) { const y = Math.round(a + (b - a) * x / W); if (Math.min(g[y * W + x], g[(y - 1) * W + x], g[(y + 1) * W + x]) < u) k++; }
    if (k > mejor) mejor = k;
  }
  return mejor / (W / 2);
}

async function detectar(img) {
  const { width: w, height: h, data } = img, r = Math.min(1, 1600 / Math.max(w, h));
  const W = Math.max(32, Math.round(w * r / 32) * 32), H = Math.max(32, Math.round(h * r / 32) * 32);
  const t = new Float32Array(3 * W * H), n = W * H, sx = w / W, sy = h / H;
  // reducción por promedio 2x2 alrededor de cada punto
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = Math.min(w - 1, (x + .25) * sx | 0), x1 = Math.min(w - 1, (x + .75) * sx | 0);
    const y0 = Math.min(h - 1, (y + .25) * sy | 0) * w, y1 = Math.min(h - 1, (y + .75) * sy | 0) * w;
    const a = (y0 + x0) * 4, b = (y0 + x1) * 4, c = (y1 + x0) * 4, d = (y1 + x1) * 4, i = y * W + x;
    for (let k = 0; k < 3; k++) // el modelo espera azul, verde, rojo
      t[k * n + i] = (data[a + 2 - k] + data[b + 2 - k] + data[c + 2 - k] + data[d + 2 - k]) / 510 - 1;
  }
  const out = await det.run({ [det.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, H, W]) });
  return manchas(out[det.outputNames[0]].data, W, H, w / W, h / H);
}

function manchas(p, W, H, ex, ey) { // agrupa los puntos con texto y saca un rectángulo inclinado de cada grupo
  const visto = new Uint8Array(W * H), pila = new Int32Array(W * H), res = [];
  for (let s = 0; s < W * H; s++) {
    if (visto[s] || p[s] <= .3) continue;
    let n = 0, i = 0, suma = 0; pila[n++] = s; visto[s] = 1; const borde = [];
    while (i < n) {
      const q = pila[i++], x = q % W, y = q / W | 0; suma += p[q]; let fuera = false;
      for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
        const X = x + dx, Y = y + dy;
        if (X < 0 || Y < 0 || X >= W || Y >= H) { fuera = true; continue; }
        const k = Y * W + X;
        if (p[k] <= .3) fuera = true; else if (!visto[k]) { visto[k] = 1; pila[n++] = k; }
      }
      if (fuera) borde.push([x, y]);
    }
    if (n < 20 || suma / n < .5) continue;
    const c = rectangulo(borde); if (!c || Math.min(c.w, c.h) < 3) continue;
    const d = c.w * c.h * 1.6 / (2 * (c.w + c.h)); c.w += 2 * d; c.h += 2 * d;
    let a = c.a; // el lado largo manda, salvo que esté casi de pie
    if (c.h > c.w) { [c.w, c.h] = [c.h, c.w]; a += Math.PI / 2; }
    while (a > Math.PI / 2) a -= Math.PI; while (a <= -Math.PI / 2) a += Math.PI;
    const alto = Math.abs(a) > Math.PI / 4 && c.w > c.h * 1.5;
    if (Math.abs(a) > Math.PI / 4 && !alto) { [c.w, c.h] = [c.h, c.w]; a -= Math.sign(a) * Math.PI / 2; }
    res.push({ cx: c.cx * ex, cy: c.cy * ey, w: c.w * ex, h: c.h * ey, a, alto });
  }
  return res;
}

function rectangulo(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cruz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const media = l => { const r = []; for (const q of l) { while (r.length > 1 && cruz(r[r.length - 2], r[r.length - 1], q) <= 0) r.pop(); r.push(q); } r.pop(); return r; };
  const c = media(pts).concat(media(pts.slice().reverse())); if (c.length < 3) return null;
  let mejor = null;
  for (let i = 0; i < c.length; i++) {
    const [x1, y1] = c[i], [x2, y2] = c[(i + 1) % c.length], a = Math.atan2(y2 - y1, x2 - x1), co = Math.cos(a), si = Math.sin(a);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, y] of c) { const u = x * co + y * si, v = y * co - x * si; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
    const w = u1 - u0 + 1, h = v1 - v0 + 1;
    if (!mejor || w * h < mejor.w * mejor.h) { const u = (u0 + u1) / 2, v = (v0 + v1) / 2; mejor = { w, h, a, cx: u * co - v * si + .5, cy: u * si + v * co + .5 }; }
  }
  return mejor;
}

async function reconocer(img, cajas, avance) {
  const { width: w, height: h, data } = img, res = [], N = CH.length;
  for (let q = 0; q < cajas.length; q++) {
    const c = cajas[q], W = Math.max(48, Math.min(1600, Math.ceil(48 * c.w / c.h))), n = W * 48;
    const T = Math.max(W, 160), t = new Float32Array(3 * 48 * T), g = new Float32Array(n);
    const ux = Math.cos(c.a), uy = Math.sin(c.a), px = c.w / W, py = c.h / 48;
    for (let y = 0; y < 48; y++) for (let x = 0; x < W; x++) {
      const du = (x + .5) * px - c.w / 2, dv = (y + .5) * py - c.h / 2;
      let X = c.cx + du * ux - dv * uy - .5, Y = c.cy + du * uy + dv * ux - .5;
      X = X < 0 ? 0 : X > w - 1.01 ? w - 1.01 : X; Y = Y < 0 ? 0 : Y > h - 1.01 ? h - 1.01 : Y;
      const x0 = X | 0, y0 = Y | 0, fx = X - x0, fy = Y - y0, i = (y0 * w + x0) * 4, j = i + w * 4;
      for (let k = 0; k < 3; k++) {
        const o = 2 - k, v = (data[i + o] * (1 - fx) + data[i + 4 + o] * fx) * (1 - fy) + (data[j + o] * (1 - fx) + data[j + 4 + o] * fx) * fy;
        t[k * 48 * T + y * T + x] = v / 127.5 - 1; g[y * W + x] += v / 3;
      }
    }
    const o = await rec.run({ [rec.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, 48, T]) });
    const p = o[rec.outputNames[0]].data; let ant = 0, txt = '', s = 0, m = 0;
    for (let i = 0; i < p.length; i += N) {
      let b = 0; for (let k = 1; k < N; k++) if (p[i + k] > p[i + b]) b = k;
      if (b && b !== ant) { txt += CH[b]; s += p[i + b]; m++; } ant = b;
    }
    if (txt.trim()) res.push({ t: txt.trim(), conf: s / m, cx: c.cx, cy: c.cy, w: c.w, h: c.h, a: c.a, raya: rayado(g, W) });
    if (avance && q % 4 === 3) avance(4);
  }
  return res;
}
