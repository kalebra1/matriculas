// Hace un PDF (A4) con las matrículas, para imprimir o mandar. Sin librerías ni internet.
const Papel = (() => {
  const A = 595, H = 842, M = 40;
  const lat = s => [...s].map(c => c.charCodeAt(0) < 256 ? c : { '–': '-', '’': "'", '«': '\xab', '»': '\xbb' }[c] || '?').join('');
  const esc = s => lat(s).replace(/[\\()]/g, '\\$&');
  // hojas: [{ nombre, linea, tipos, l: [{ p, t }] }] → texto binario del PDF
  function pdf(hojas) {
    const pags = [];
    for (const h of hojas) {
      const col = h.tipos ? 3 : 4, an = (A - 2 * M) / col, alto = 21, arriba = 118, filas = Math.floor((H - arriba - 50) / alto), l = h.l, n = Math.max(1, Math.ceil(l.length / (filas * col)));
      for (let k = 0; k < n; k++) {
        const o = [], T = (x, y, t, f, z, g) => o.push(`BT /${f} ${z} Tf ${g || 0} g ${x.toFixed(1)} ${(H - y).toFixed(1)} Td (${esc(t)}) Tj ET`);
        T(M, 62, h.nombre, 'B', 25); T(M, 84, h.linea, 'N', 11, .3); o.push(`1.5 w 0 G ${M} ${H - 97} m ${A - M} ${H - 97} l S`);
        const estas = l.slice(k * filas * col, (k + 1) * filas * col), fc = Math.max(1, k < n - 1 ? filas : Math.ceil(estas.length / col));
        for (let i = 0; i < fc; i += 2) o.push(`.93 g ${M} ${H - arriba - i * alto - 6.5} ${A - 2 * M} ${alto} re f`);
        estas.forEach((m, i) => {
          const x = M + 8 + Math.floor(i / fc) * an, y = arriba + i % fc * alto; T(x, y, Mat.bonita(m.p), 'B', 13);
          if (h.tipos) T(x + 84, y, m.t === 'tarjeta' ? 'TARJETA' : 'Comodín', m.t === 'tarjeta' ? 'B' : 'N', 10, m.t === 'tarjeta' ? 0 : .35);
        });
        if (!l.length) T(M, arriba + 10, 'No hay matrículas.', 'N', 13);
        T(M, H - 24, 'Impreso el ' + new Date().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }), 'N', 9, .4); if (n > 1) T(A - M - 62, H - 24, `Página ${k + 1} de ${n}`, 'N', 9, .4);
        pags.push(o.join('\n'));
      }
    }
    const ob = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Count ${pags.length} /Kids [${pags.map((_, i) => 5 + i * 2 + ' 0 R').join(' ')}] >>`,
      ...['Helvetica', 'Helvetica-Bold'].map(f => `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`)];
    pags.forEach((p, i) => ob.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A} ${H}] /Resources << /Font << /N 3 0 R /B 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`, `<< /Length ${p.length} >>\nstream\n${p}\nendstream`));
    let s = '%PDF-1.4\n'; const pos = ob.map((x, i) => { const q = s.length; s += `${i + 1} 0 obj\n${x}\nendobj\n`; return q; }), x = s.length;
    return s + `xref\n0 ${ob.length + 1}\n0000000000 65535 f \n${pos.map(q => String(q).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${ob.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  }
  return { pdf };
})();
