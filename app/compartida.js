// Lista de todos: personas con nombre y clave, encargado, y cambios al momento entre móviles.
// Base privada (ver firebase/reglas.json). El código dice a qué lista se entra; la clave, quién es cada uno.
// Para entrar hace falta una invitación: invita/código { c: lista, n: nombre, s: nombre corto, m: número, t: cuándo, u: quién la usó }. Vale una vez, para esa persona y 7 días.
// permisos/lista/persona { i: invitar, q: quitar acceso, h: volver atrás, e: es el encargado de la estación }. Solo los escribe quien creó la lista.
// listas/código/empresa: { f: fecha de la hoja, v: último cambio, c: quién hizo el último cambio, q: quién puso la hoja, h: número de hoja, m: { '1234BCD': 't' tarjeta | 'c' comodín | '-' } }
const Comp = (() => {
  const P = window.PRUEBA || {}, BD = P.bd || 'https://matriculas-e06e2-default-rtdb.europe-west1.firebasedatabase.app';
  const ID = P.id || 'https://identitytoolkit.googleapis.com/v1', TK = P.tk || 'https://securetoken.googleapis.com/v1/token';
  const APP = 'AIzaSyC639OLPW5eAcaL3vSp7xmxzdo320WV5Hg'; // identificador público de la app; no da acceso a nada por sí solo
  const RE = /[A-Z2-9]{4}(?:-[A-Z2-9]{4}){5}/, EMPRESAS = ['citylogic', 'delcom', 'areatrans'], HORA = { '.sv': 'timestamp' }, CADUCA = 7 * 864e5;
  const lee = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const pon = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  let clave = lee('clave', null), yo = lee('yo', null), gente = lee('gente', {}), cola = lee('cola', []), pend = {}, permisos = lee('permisos', {});
  let remoto = null, es = null, estado = 'sin', mandando = false, reloj, vigila, pase = null, avisa = () => { };
  if (!yo) cola = [];

  const azar = n => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return [...crypto.getRandomValues(new Uint8Array(n))].map(x => A[x % 32]).join(''); };
  const L = { tarjeta: 't', comodin: 'c' }, T = { t: 'tarjeta', c: 'comodin' };
  const aMapa = l => Object.fromEntries(l.map(m => [m.p, L[m.t] || '-'])), cif = p => p.replace(/\D/g, '');
  const aLista = r => ({ fecha: r.f || null, q: r.q || null, c: r.c || null, v: r.v || null, l: Object.entries(r.m || {}).map(([p, t]) => ({ p, t: T[t] || null })).sort((a, b) => cif(a.p) < cif(b.p) ? -1 : 1) });

  /* ----- Red ----- */
  const pide = (u, o) => fetch(u, { signal: AbortSignal.timeout(15000), ...o }).catch(() => { throw Error('Sin conexión. Prueba otra vez cuando tengas internet.'); });
  async function cuenta(que, d) {
    const q = await pide(`${ID}/accounts:${que}?key=${APP}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...d, returnSecureToken: true }) }), r = await q.json();
    if (!q.ok) { const e = Error((r.error && r.error.message) || 'fallo'); e.cod = e.message.split(' ')[0]; throw e; }
    pase = { t: r.idToken, hasta: Date.now() + (r.expiresIn - 120) * 1000 }; return { uid: r.localId, rt: r.refreshToken };
  }
  async function permiso(nuevo) {
    if (!nuevo && pase && pase.hasta > Date.now()) return pase.t;
    if (!yo) throw Error('Falta entrar con tu nombre.');
    const q = await pide(`${TK}?key=${APP}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(yo.rt) });
    if (q.status === 400) { yo = null; pon('yo', null); cierra(); cambiaEstado('sinyo'); throw Error('Tienes que entrar otra vez con tu nombre.'); }
    if (!q.ok) throw Error('Sin conexión.');
    const r = await q.json(); pase = { t: r.id_token, hasta: Date.now() + (r.expires_in - 120) * 1000 };
    if (r.refresh_token !== yo.rt) { yo.rt = r.refresh_token; pon('yo', yo); }
    return pase.t;
  }
  async function bd(ruta, o) {
    const q = await pide(`${BD}/${ruta}.json?auth=${await permiso()}`, o);
    if (q.status === 401 || q.status === 403) { const e = Error('No tienes permiso para esto.'); e.cod = 401; throw e; }
    if (!q.ok) throw Error('Ha fallado. Prueba otra vez.'); return q.json();
  }
  const junto = d => bd('', { method: 'PATCH', body: JSON.stringify(d) }); // todo o nada
  const abierto = async ruta => { const q = await pide(`${BD}/${ruta}.json`); if (!q.ok) throw Error('Ha fallado. Prueba otra vez.'); return q.json(); };

  /* ----- Mezclar lo de todos con lo mío que aún no ha salido ----- */
  // Un cambio pendiente ya no vale si después entró una hoja más nueva: la hoja nueva lo borra todo
  const vale = (r, op) => !r || (op.hoja ? (r.f || 0) <= op.f : (r.f || 0) <= op.t);
  function aplica(r, op) {
    if (!vale(r, op)) return r;
    if (op.hoja) return { f: op.f, h: op.h, q: yo && yo.uid, c: yo && yo.uid, v: op.t, m: { ...op.m } };
    const m = { ...(r && r.m) }; for (const p in op.m) if (op.m[p] == null) delete m[p]; else m[p] = op.m[p];
    return { ...r, f: (r && r.f) || op.f || 0, c: yo && yo.uid, v: op.t, m };
  }
  function junta() {
    if (!remoto) return; const o = {};
    for (const e of EMPRESAS) { let r = remoto[e] || null; for (const op of cola) if (op.e === e) r = aplica(r, op); if (r) o[e] = aLista(r); }
    if (Object.values(o).some(d => d.q && !gente[d.q] || d.c && !gente[d.c])) traeGente().catch(() => { });
    avisa({ listas: o });
  }
  function pone(ruta, d) {
    const k = ruta.split('/').filter(Boolean); if (!k.length) { remoto = d || {}; return; }
    let o = remoto = remoto || {}; for (const x of k.slice(0, -1)) o = o[x] = o[x] && typeof o[x] === 'object' ? o[x] : {};
    if (d == null) delete o[k[k.length - 1]]; else o[k[k.length - 1]] = d;
  }
  const cambiaEstado = x => { if (estado !== x) { estado = x; avisa({}); } };
  const puede = k => !!yo && (yo.dueno || !!(permisos[yo.uid] || {})[k]);
  let pidiendo = null;
  function traeGente() {
    return pidiendo = pidiendo || (async () => {
      const antes = new Set(lee('vistos', [])), g = await bd('gente/' + clave) || {}, i = await abierto('info/' + clave) || {}, z = await bd('permisos/' + clave).catch(() => null) || {};
      gente = g; pon('gente', g); permisos = z; pon('permisos', z); yo.dueno = i.dueno === yo.uid; yo.jefe = i.dueno; yo.num = i.i || 0; pon('yo', yo);
      pend = {}; if (puede('i')) { // invitaciones mandadas; las ya usadas se quitan de la lista
        const p = await bd('pend/' + clave).catch(() => null) || {}, us = new Set(Object.values(g).map(x => x.i)), fin = Object.keys(p).filter(k => us.has(k));
        for (const k of fin) delete p[k]; pend = p; if (fin.length) junto(Object.fromEntries(fin.map(k => [`pend/${clave}/${k}`, null]))).catch(() => { });
      }
      const nuevos = Object.keys(g).filter(u => !antes.has(u) && u !== yo.uid); pon('vistos', Object.keys(g));
      avisa({ cambia: true, nuevos: yo.dueno && antes.size ? nuevos.map(u => g[u].n) : [] });
    })().finally(() => { pidiendo = null; });
  }

  /* ----- Conexión ----- */
  function cierra() { if (es) es.close(); es = null; clearTimeout(reloj); clearTimeout(vigila); }
  const reintenta = () => { cierra(); if (estado !== 'fuera' && estado !== 'sinyo') cambiaEstado('sin'); reloj = setTimeout(conecta, 6000); };
  let turno = 0;
  async function conecta() {
    cierra(); if (!clave || !yo || document.hidden) return; const mio = ++turno;
    let t; try { t = await permiso(); } catch (e) { if (yo) reintenta(); return; }
    if (mio !== turno || document.hidden) return;
    es = new EventSource(`${BD}/listas/${clave}.json?auth=${t}`);
    // si no contesta en 10 s, o luego calla más de 80 s (la base da señales cada 30), se vuelve a conectar
    let primera = true; const vivo = ms => { clearTimeout(vigila); vigila = setTimeout(reintenta, ms); }; vivo(10000);
    es.addEventListener('keep-alive', () => vivo(80000));
    es.addEventListener('put', x => { vivo(80000); const { path, data } = JSON.parse(x.data); pone(path, data); if (primera) { primera = false; cambiaEstado('ok'); traeGente().catch(() => { }); } junta(); manda(); });
    es.addEventListener('patch', x => { vivo(80000); const { path, data } = JSON.parse(x.data); for (const k in data) pone(path + '/' + k, data[k]); junta(); });
    es.addEventListener('auth_revoked', () => { pase = null; conecta(); }); es.addEventListener('cancel', falla); es.onerror = falla;
  }
  async function falla() { // ¿es la red o es que ya no me dejan entrar?
    cierra(); const mio = turno;
    try { await bd('gente/' + clave + '/' + yo.uid); } catch (e) {
      if (e.cod === 401) { try { await permiso(true); await bd('gente/' + clave + '/' + yo.uid); } catch (x) { if (x.cod === 401) { cambiaEstado('fuera'); clearTimeout(reloj); reloj = setTimeout(conecta, 60000); return; } } }
    }
    if (mio === turno) reintenta();
  }
  document.addEventListener('visibilitychange', () => document.hidden ? cierra() : conecta());
  addEventListener('online', conecta); addEventListener('offline', reintenta);

  /* ----- Cambios ----- */
  const foto = r => ({ f: r.f || 0, s: HORA, ...(r.q ? { q: r.q } : {}), ...(r.m ? { m: r.m } : {}) }), num = r => r.h || 'v' + r.v;
  function cambioHoja(e, r, n) { // la hoja que había se guarda en el historial a la vez que entra la nueva
    const d = { [`listas/${clave}/${e}`]: { ...n, c: yo.uid, v: HORA } }; if (r) d[`historial/${clave}/${e}/${num(r)}`] = foto(r); return d;
  }
  async function manda() {
    if (mandando || estado !== 'ok') return; mandando = true;
    try {
      while (cola.length && estado === 'ok') {
        const op = cola[0], r = (remoto && remoto[op.e]) || null;
        if (vale(r, op)) {
          try {
            if (op.hoja) { if (r && r.f >= op.f) op.f = r.f + 1; await junto(cambioHoja(op.e, r, { f: op.f, h: op.h, q: yo.uid, m: op.m })); }
            else { const d = { v: HORA, c: yo.uid }; if (!r) { d.f = 0; d.h = azar(12); } for (const p in op.m) d['m/' + p] = op.m[p]; await bd(`listas/${clave}/${op.e}`, { method: 'PATCH', body: JSON.stringify(d) }); }
            remoto = remoto || {}; remoto[op.e] = aplica(remoto[op.e] || null, op);
          } catch (e) { if (e.cod !== 401) throw e; avisa({ fallo: 'Un cambio no se ha podido guardar para todos.' }); }
        }
        cola.shift(); pon('cola', cola.length ? cola : null);
      }
    } catch (e) { reintenta(); }
    mandando = false; junta();
  }
  function encola(op) { if (!clave || !yo) return; cola.push({ t: Date.now(), ...op }); pon('cola', cola); manda(); }

  /* ----- Personas ----- */
  const corto = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  async function correo(c, s, r) { // cada persona es una cuenta; el «correo» es inventado y no recibe nada
    const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(c)))].slice(0, 6).map(x => x.toString(16).padStart(2, '0')).join('');
    return `${s}.${r}.${h}@matriculas-e06e2.firebaseapp.com`;
  }
  async function dentro(c, u, n, dueno) {
    clave = c; yo = { ...u, n, dueno }; cola = []; remoto = null; pon('clave', c); pon('yo', yo); pon('cola', null); estado = 'sin';
    conecta(); for (let i = 0; i < 50 && estado !== 'ok'; i++) await new Promise(r => setTimeout(r, 150));
  }
  const pruebaNombre = n => { const s = corto(n); if (s.length < 2) throw Error('Escribe tu nombre.'); return s; };

  return {
    get clave() { return clave; }, get estado() { return estado; }, get pendientes() { return cola.length; }, get yo() { return yo; }, get gente() { return gente; }, get pend() { return pend; }, puede,
    /** Lo que se le ha dejado hacer a alguien. */
    permisos: u => permisos[u] || {}, esDueno: u => !!yo && u === yo.jefe,
    /** ¿Puedo quitarle o devolverle el acceso? Quien tiene permisos solo depende de quien lleva la app. */
    toca: u => !!yo && u !== yo.uid && u !== yo.jefe && (yo.dueno || puede('q') && !permisos[u] && (!gente[u].b || typeof gente[u].b === 'string' && gente[u].b !== yo.jefe)),
    async permite(u, d) { await bd(`permisos/${clave}/${u}`, { method: 'PUT', body: JSON.stringify(Object.keys(d).length ? d : null) }); await traeGente(); },
    quien: u => u ? yo && u === yo.uid ? yo.n : gente[u] ? gente[u].n : '' : '',
    codigo: t => ((t || '').toUpperCase().match(RE) || [])[0] || null,
    arranca(f) { avisa = f; conecta(); },
    info: c => abierto('info/' + c),
    /** Qué es el código pegado: una invitación { c, info, n, i, usada, vieja } o, de versiones anteriores, el de la lista { c, info }. */
    async mira(k) {
      const v = await abierto('invita/' + k), c = v ? v.c : k, info = await abierto('info/' + c); if (!info) return null;
      return v ? { c, info, n: v.n, i: k, usada: !!v.u, vieja: v.t < Date.now() - CADUCA } : { c, info, usada: true };
    },
    hoja(e, d) { const r = estado === 'ok' && remoto && remoto[e]; encola({ e, hoja: true, h: azar(12), f: Math.max(d.fecha || Date.now(), r ? r.f + 1 : 0), m: aMapa(d.l) }); },
    /** Solo manda lo que cambia entre dos listas, para no pisar lo que hagan los demás. */
    cambios(e, antes, ahora) {
      const a = aMapa(antes), b = aMapa(ahora), m = {};
      for (const p in b) if (a[p] !== b[p]) m[p] = b[p]; for (const p in a) if (!(p in b)) m[p] = null;
      if (Object.keys(m).length) encola({ e, m });
    },
    /** ¿Ese nombre ya está cogido en la lista? */
    async nombre(c, n) { const d = await abierto(`nombres/${c}/${pruebaNombre(n)}`); return { cogido: !!(d && d.u), r: (d && d.r) || 1 }; },
    async entra(c, n, k, info, inv) {
      const s = pruebaNombre(n), d = await abierto(`nombres/${c}/${s}`), r = (d && d.r) || 1, email = await correo(c, s, r); let u;
      if (k.length < 6) throw Error('La clave tiene que tener al menos 6 letras o números.');
      if (d && d.u) {
        try { u = await cuenta('signInWithPassword', { email, password: k }); } catch (e) { throw e.cod ? Error(e.cod === 'TOO_MANY_ATTEMPTS_TRY_LATER' ? 'Demasiados intentos. Espera unos minutos.' : 'Esa no es la clave.') : e; }
        const q = await pide(`${BD}/gente/${c}/${u.uid}.json?auth=${pase.t}`); if (!q.ok) throw Error('Ahora no tienes acceso. Habla con ' + (info.n || 'quien te invitó') + '.');
        const g = await q.json(); return dentro(c, u, (g && g.n) || n, info.dueno === u.uid);
      }
      if (!inv) throw Error('Para entrar por primera vez necesitas una invitación tuya. Pídesela a ' + (info.n || 'quien te invitó') + '.');
      try { u = await cuenta('signUp', { email, password: k }); } catch (e) {
        if (e.cod !== 'EMAIL_EXISTS') throw e.cod ? Error('No se ha podido crear tu usuario. Prueba otra vez.') : e;
        try { u = await cuenta('signInWithPassword', { email, password: k }); } catch (x) { throw x.cod ? Error('Ese nombre ya está empezado con otra clave. Añade tu apellido.') : x; }
      }
      try { await junto({ [`nombres/${c}/${s}`]: { u: u.uid, r }, [`gente/${c}/${u.uid}`]: { n: n.trim(), s, d: HORA, i: inv }, [`invita/${inv}/u`]: u.uid }); }
      catch (e) { throw e.cod === 401 ? Error('Esta invitación ya no vale. Pide otra a ' + (info.n || 'quien te invitó') + '.') : e; }
      return dentro(c, u, n.trim(), false);
    },
    /** El encargado entra sin clave: la app le crea una por dentro. Sirve para empezar una lista o para hacerse cargo de la que creó con la versión anterior. */
    async funda(n, listas) {
      const s = pruebaNombre(n), k = lee('fundando', null) || { c: clave || azar(24).match(/.{4}/g).join('-'), k: azar(24) }; pon('fundando', k);
      const email = await correo(k.c, s, 1); let u;
      try { u = await cuenta('signUp', { email, password: k.k }); } catch (e) { if (e.cod !== 'EMAIL_EXISTS') throw e.cod ? Error('No se ha podido crear. Prueba otra vez.') : e; u = await cuenta('signInWithPassword', { email, password: k.k }).catch(() => { throw Error('Prueba con otro nombre.'); }); }
      const d = { ['info/' + k.c]: { dueno: u.uid, n: n.trim() }, [`nombres/${k.c}/${s}`]: { u: u.uid, r: 1 }, [`gente/${k.c}/${u.uid}`]: { n: n.trim(), s, d: HORA } };
      if (!clave) for (const e in listas) d[`listas/${k.c}/${e}`] = { f: listas[e].fecha || 0, v: HORA, q: u.uid, c: u.uid, h: azar(12), m: aMapa(listas[e].l) };
      try { await junto(d); } catch (e) { throw e.cod === 401 ? Error('Esta lista ya está en marcha. Pide que te inviten.') : e; }
      pon('fundando', null); return dentro(k.c, u, n.trim(), true);
    },
    sal() { cierra(); clave = null; yo = null; pase = null; gente = {}; permisos = {}; pend = {}; cola = []; remoto = null; for (const k of ['clave', 'yo', 'cola', 'gente', 'vistos', 'permisos']) pon(k, null); estado = 'sin'; avisa({}); },

    /* ----- Solo quien tiene permiso (lo comprueba la base, no solo la app) ----- */
    traeGente,
    async quita(u, si) { await junto({ [`gente/${clave}/${u}/b`]: si ? yo.uid : null, ...(si && yo.dueno ? { [`permisos/${clave}/${u}`]: null } : {}) }); await traeGente(); },
    async perdida(u) { // se le borra la clave: al volver a entrar con su nombre, elige otra
      const g = gente[u], d = await abierto(`nombres/${clave}/${g.s}`); await junto({ [`nombres/${clave}/${g.s}`]: { r: ((d && d.r) || 1) + 1 }, ...(g.b ? {} : { [`gente/${clave}/${u}/b`]: yo.uid }), [`gente/${clave}/${u}/x`]: true, ...(yo.dueno ? { [`permisos/${clave}/${u}`]: null } : {}) }); await traeGente();
    },
    /** Invitación nueva para una persona. La que tuviera sin usar deja de valer. */
    async invita(n) {
      n = n.trim(); const s = pruebaNombre(n), d = await abierto(`nombres/${clave}/${s}`); if (d && d.u) throw Error('Ya hay alguien que se llama ' + n + '. Añade su apellido.');
      await traeGente(); const i = azar(24).match(/.{4}/g).join('-'), m = (yo.num || 0) + 1, x = { [`invita/${i}`]: { c: clave, n, s, m, t: HORA }, [`pend/${clave}/${i}`]: { n, s, m, t: HORA }, [`info/${clave}/i`]: m };
      for (const k in pend) if (pend[k].s === s) { x[`pend/${clave}/${k}`] = null; x[`invita/${k}`] = null; }
      await junto(x); await traeGente(); return { i, m, n };
    },
    async anula(i) { await junto({ [`pend/${clave}/${i}`]: null, [`invita/${i}`]: null }); await traeGente(); },
    caducada: x => x.t < Date.now() - CADUCA,
    /** ¿Es esta mi clave? Para abrir la app si falla la huella. */
    async comprueba(k) {
      const s = (gente[yo.uid] || {}).s || pruebaNombre(yo.n), d = await abierto(`nombres/${clave}/${s}`);
      const u = await cuenta('signInWithPassword', { email: await correo(clave, s, (d && d.r) || 1), password: k }).catch(e => { throw e.cod ? Error(e.cod === 'TOO_MANY_ATTEMPTS_TRY_LATER' ? 'Demasiados intentos. Espera unos minutos.' : 'Esa no es la clave.') : e; });
      if (u.uid !== yo.uid) throw Error('Esa no es la clave.');
    },
    async miClave(k) { if (k.length < 6) throw Error('Pon al menos 6 letras o números.'); const u = await cuenta('update', { idToken: await permiso(), password: k }).catch(e => { throw e.cod ? Error('No se ha podido poner. Prueba otra vez.') : e; }); yo.rt = u.rt || yo.rt; pon('yo', yo); },
    async historial(e) {
      const d = await bd(`historial/${clave}/${e}`) || {}, l = Object.entries(d).map(([id, r]) => ({ id, ...r, n: Object.keys(r.m || {}).length })).sort((a, b) => b.s - a.s);
      const sobra = l.slice(20); if (sobra.length) junto(Object.fromEntries(sobra.map(x => [`historial/${clave}/${e}/${x.id}`, null]))).catch(() => { }); return l.slice(0, 20);
    },
    async vuelve(e, id) {
      const x = await bd(`historial/${clave}/${e}/${id}`); if (!x) throw Error('Esa hoja ya no está.'); const r = await bd(`listas/${clave}/${e}`);
      const n = { f: x.f, h: azar(12), m: x.m || null }; if (x.q) n.q = x.q;
      await junto({ ...cambioHoja(e, r, n), [`historial/${clave}/${e}/${id}`]: null });
    }
  };
})();
