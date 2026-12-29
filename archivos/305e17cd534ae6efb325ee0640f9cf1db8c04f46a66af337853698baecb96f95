// Reparte la lectura entre varios hilos del móvil para que vaya más rápido.
const Motor = (() => {
  let listo, W = [], id = 0; const esp = new Map();
  const buf = u => fetch(u).then(r => { if (!r.ok) throw Error('No se pudo cargar ' + u); return r.arrayBuffer(); });
  const js = b => URL.createObjectURL(new Blob([b], { type: 'text/javascript' }));

  function arrancar() {
    return listo = listo || (async () => {
      const [ort, ortw, cod, wasm, det, rec, chars] = await Promise.all([buf('ocr/ort.mjs'), buf('ocr/ortw.mjs'), buf('lector.js'), buf('ocr/ort.wasm'), buf('ocr/det.onnx'), buf('ocr/rec.onnx'), fetch('ocr/chars.json').then(r => r.json())]);
      const u = js(ort), uw = js(ortw), uc = js(cod), n = Math.max(1, Math.min(window.Android && Android.iphone ? 2 : 3, (navigator.hardwareConcurrency || 4) - 1));
      W = await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok, mal) => {
        const w = new Worker(uc, { type: 'module' });
        w.onerror = e => mal(Error(e.message || 'No arranca el lector'));
        w.onmessage = ({ data: m }) => {
          if (m.tipo === 'listo') return ok(w);
          const e = esp.get(m.id);
          if (m.tipo === 'avance') e && e.avance && e.avance(m.n);
          else if (m.tipo === 'fin') { esp.delete(m.id); e.ok(m.r); }
          else if (m.tipo === 'error') { if (e) { esp.delete(m.id); e.mal(Error(m.msg)); } else mal(Error(m.msg)); }
        };
        w.postMessage({ tipo: 'inicio', ort: u, ortw: uw, wasm, det: i ? null : det, rec, chars });
      })));
    })().catch(e => { listo = null; throw e; });
  }
  const pedir = (w, m, avance, tr) => new Promise((ok, mal) => { esp.set(++id, { ok, mal, avance }); w.postMessage({ ...m, id }, tr || []); });

  // img: ImageData → { lineas, img (ya derecha) }
  async function leer(img, avance) {
    await arrancar();
    const { img: d, cajas } = await pedir(W[0], { tipo: 'preparar', img: { width: img.width, height: img.height, data: img.data } }, null, [img.data.buffer]);
    avance(.25);
    let hechas = 0; const partes = W.map(() => []);
    cajas.forEach((c, i) => partes[i % W.length].push(c));
    const r = await Promise.all(W.map((w, i) => partes[i].length ? pedir(w, { tipo: 'reconocer', img: d, cajas: partes[i] }, n => { hechas += n; avance(.25 + .75 * hechas / cajas.length); }) : []));
    return { lineas: r.flat(), img: d };
  }
  return { arrancar, leer };
})();
