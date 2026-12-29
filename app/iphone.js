// Lo que en Android hace la app instalada, aquí lo hace el propio iPhone. Se carga antes que app.js.
(() => {
  const $ = i => document.getElementById(i), sw = navigator.serviceWorker; let reg, cambiando, lista;
  const pinta = async w => { // pregunta a la versión nueva cómo se llama y qué trae
    const c = new MessageChannel(); c.port1.onmessage = e => window.hayVersion && hayVersion(e.data); w.postMessage('quien', [c.port2]);
  };
  const espera = w => new Promise(ok => { const f = () => /installed|activ|redundant/.test(w.state) && ok(w.state); w.addEventListener('statechange', f); f(); });
  async function mira(pedido) {
    try {
      reg = await reg.update() || reg;
      if (reg.installing && await espera(reg.installing) === 'redundant') throw 0;
      if (reg.waiting && sw.controller) pinta(reg.waiting); else if (pedido) avisar('Ya tienes la última versión.');
    } catch (e) { if (pedido) avisar('No he podido mirarlo. Comprueba que tienes internet.'); }
  }
  window.Android = {
    iphone: true, lista: new Promise(ok => { lista = ok; setTimeout(ok, 9000); }), // para no bajar el lector dos veces la primera vez
    foto() { $('fcam').click(); }, elegir() { $('farch').click(); }, pendiente: () => 0, tomar: () => 0,
    version: () => VER.nombre,
    pega: () => navigator.clipboard.readText(),
    comparte(t) {
      if (navigator.share) navigator.share({ text: t }).catch(e => { if (e.name !== 'AbortError') avisar('No se ha podido compartir.'); });
      else navigator.clipboard.writeText(t).then(() => avisar('Mensaje copiado.'), () => avisar('No se ha podido copiar.'));
    },
    documento(b64, nombre) { // en el menú de compartir del iPhone están WhatsApp, Mail e Imprimir
      const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], nombre, { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) return void navigator.share({ files: [f] }).catch(e => { if (e.name !== 'AbortError') avisar('No se ha podido compartir.'); });
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = nombre; a.click();
    },
    async arrancada() {
      if (!sw) return lista();
      sw.addEventListener('controllerchange', () => { if (cambiando) location.reload(); });
      try { reg = await sw.register('sw.js'); (await sw.ready).active.postMessage('guarda'); } catch (e) { return; } finally { lista(); }
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
      mira(false); let u = Date.now();
      document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - u > 36e5) { u = Date.now(); mira(false); } });
    },
    buscarVersion() { if (reg) mira(true); else avisar('No he podido mirarlo. Comprueba que tienes internet.'); },
    actualizar() { avanceVersion(60); cambiando = true; if (reg && reg.waiting) reg.waiting.postMessage('pasa'); else location.reload(); }
  };
  // el teclado del iPhone tapa lo de abajo: las ventanas se quedan justo encima de él
  const v = window.visualViewport, mide = () => { document.documentElement.style.setProperty('--tapa', Math.max(0, innerHeight - v.height - v.offsetTop) + 'px'); };
  if (v) { v.addEventListener('resize', mide); v.addEventListener('scroll', mide); }
})();
