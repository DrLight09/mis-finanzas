// scripts/pruebas-archivar.js (npm run archivar) — archivar personas en un Chromium real: solo en cero, se oculta en Préstamos y Encargos
// con «Ver archivados», y una archivada con plata nunca se esconde. Sale con código 1 si algo falla.
'use strict';
const { abrir } = require('./lib/navegador.js');

(async () => {
  const h = await abrir('2026-11-30');
  const fallos = [];
  try {
    const p = h.page;
    await p.waitForFunction(() => window._appFullyLoaded === true, null, { timeout: 60000 }).catch(() => {});
    const r = await p.evaluate(async () => {
      for (const g of Object.keys(Loader.GROUPS)) { try { await Loader.ensure(g); } catch (e) { /* grupo no cargable en la prueba */ } }
      const l = document.getElementById('fb-loading-screen'); if (l) l.remove();
      const o = {};
      const mover = (monto, tipo) => ({ id: uid(), tipo, monto, fecha: '2026-11-01', fuente: 'efectivo', grupoId: 'g' + monto + tipo });
      const ana = Personas.crear({ nombre: 'Ana Prueba' }).persona.id, beto = Personas.crear({ nombre: 'Beto Prueba' }).persona.id;
      S.deudores = [{ id: 'da', personaId: ana, movimientos: [mover(50000, 'prestamo')], grupos: [] }, { id: 'db', personaId: beto, movimientos: [mover(10, 'prestamo'), mover(10, 'abono')], grupos: [] }];
      S.encargos = [{ id: 'eb', personaId: beto, nota: 'Viejo', saldoInicial: 0, movimientos: [] }];
      const texto = id => (document.getElementById(id) || {}).textContent || '';
      // Los diálogos reales se aceptan solos; se anotan los títulos y mensajes que llegaron a verse.
      const vistos = [];
      const vigilante = setInterval(() => {
        const ov = document.getElementById('dialog-overlay');
        if (ov && ov.classList.contains('open')) { vistos.push(document.getElementById('dialog-title').textContent + ' | ' + document.getElementById('dialog-msg').textContent); _closeDialog(true); }
      }, 30);
      // Con saldo: no se archiva, avisa y no pregunta
      await _archivarPersona(ana);
      o.conSaldoNoArchiva = !Personas.obtener(ana).archivada && vistos.length === 1 && /^No se puede archivar \| .*Te debe/.test(vistos[0]);
      // En cero: sí
      await _archivarPersona(beto);
      o.enCeroArchiva = !!Personas.obtener(beto).archivada && /^Archivar a /.test(vistos[1] || '');
      _renderListaDeudas('favor'); _pintarEncargosList();
      const prest = texto('deudoresList'), enc = texto('encargosList');
      o.prestamosOcultaYOfrece = /Ana Prueba/.test(prest) && !/Beto Prueba/.test(prest) && /Ver archivados \(1\)/.test(prest);
      o.encargosOcultaYOfrece = !/Viejo/.test(enc) && /Ver archivados \(1\)/.test(enc);
      _alternarArchivadosDeudas('favor'); _alternarEncargosArchivados();
      o.verArchivados = /Beto Prueba/.test(texto('deudoresList')) && /Archivada/.test(texto('deudoresList')) && /Viejo/.test(texto('encargosList'));
      // Plata que llega a una archivada: nunca se esconde, y hidratarEstado la reabre
      S.deudores[1].movimientos.push(mover(5000, 'prestamo'));
      _alternarArchivadosDeudas('favor'); // ocultar de nuevo
      o.conPlataSeVe = /Beto Prueba/.test(texto('deudoresList'));
      hidratarEstado(S); // el camino real (cargar, importar, fusionar con la nube)
      o.reabre = !Personas.obtener(beto).archivada;
      clearInterval(vigilante);
      return o;
    });
    Object.entries(r).forEach(([k, v]) => { if (!v) fallos.push(k); });
    h.errores.filter(e => /pageerror/.test(e)).forEach(e => fallos.push(e));
  } finally { await h.cerrar(); }
  if (fallos.length) { console.error('✖ archivar — FALLÓ:\n  ' + fallos.join('\n  ')); process.exit(1); }
  console.log('✔ archivar: solo en cero, listas con «Ver archivados» y plata nunca escondida OK');
})().catch(e => { console.error(e); process.exit(1); });
