// Guarda la app en el iPhone para que funcione sin internet, y trae las versiones nuevas.
const V = {"n": 17, "nombre": "0.07", "cambios": ["Cada invitación lleva un código distinto, para una sola persona", "El código vale una vez y caduca a los 7 días", "En «Personas» ves las invitaciones sin usar y puedes anularlas", "Puedes dar permisos a quien quieras, por ejemplo al encargado", "Buscador dentro de cada empresa para corregir una matrícula", "Se ve quién ha hecho el último cambio"], "archivos": {"app.js": "f83fdb4c1594bb91a4b1", "compartida.js": "7c3bd32cb2b7d3076d74", "estilo.css": "5a37e89e0987db332923", "icono180.png": "f1efe051226a5fb8983b", "icono512.png": "1dfe4580fae61200e5fe", "index.html": "e3a0c223fc5d4bc30098", "iphone.js": "f2bbf1147a6acbf68e19", "lector.js": "1cb0feb3936ca69ba3f0", "matriculas.js": "3da25529387ed191b01d", "motor.js": "305e17cd534ae6efb325", "papel.js": "3d39e21fe558e524e239", "fonts/b500.woff2": "2bb52fb4fc06f72bb420", "fonts/b600.woff2": "87bea23eaaaeb69ed2a6", "fonts/b700.woff2": "988f33884418f5bf58b1", "fonts/c700.woff2": "86e035b00784f53b78bf", "ocr/chars.json": "f01f9448191f68b527f1", "ocr/det.onnx": "090f04abcd9d9a7498bc", "ocr/ort.mjs": "400486becb6ed10beb00", "ocr/ort.wasm": "45eaee27761ad883742a", "ocr/ortw.mjs": "f5eb66ec3f16be6ce1bf", "ocr/pdf.mjs": "44ec6f011027ee777913", "ocr/pdfw.mjs": "bd88805178a26c729db8", "ocr/rec.onnx": "c4807754e1efec6809fe"}}, CAJA = 'matriculas', clave = p => new Request(new URL(p + '?h=' + V.archivos[p], registration.scope));
const pesado = p => p.startsWith('ocr/');
const camino = new Map(); // lo que ya se está bajando no se pide dos veces
async function trae(p) {
  const c = await caches.open(CAJA), k = clave(p), ya = await c.match(k); if (ya) return ya;
  if (!camino.has(p)) camino.set(p, (async () => {
    const r = await fetch(k, { cache: 'no-cache' }); if (!r.ok) throw Error(p + ' ' + r.status); await c.put(k, r);
  })().finally(() => camino.delete(p)));
  await camino.get(p); return c.match(k);
}
self.addEventListener('install', e => e.waitUntil(Promise.all(Object.keys(V.archivos).filter(p => !pesado(p)).map(trae))));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const c = await caches.open(CAJA), vale = new Set(Object.keys(V.archivos).map(p => clave(p).url));
  for (const k of await c.keys()) if (!vale.has(k.url)) await c.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => {
  if (e.data === 'pasa') self.skipWaiting();
  if (e.data === 'quien') e.ports[0].postMessage({ nombre: V.nombre, cambios: V.cambios });
  if (e.data === 'guarda') e.waitUntil((async () => { for (const p of Object.keys(V.archivos)) await trae(p).catch(() => { }); })());
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !u.href.startsWith(registration.scope)) return;
  const p = decodeURIComponent(u.href.slice(registration.scope.length).split(/[?#]/)[0]) || 'index.html';
  if (V.archivos[p]) e.respondWith(trae(p));
});
