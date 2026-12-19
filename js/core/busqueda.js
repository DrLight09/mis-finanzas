/* ================================================================
   BÚSQUEDA (parte pura) — js/core/busqueda.js

   `buscar(S, texto, deps)` recibe el estado y devuelve la lista de resultados YA ordenada; no toca el DOM ni lee globales
   (todo lo que necesita de otros módulos llega en `deps`), así que se prueba con datos sintéticos. La pantalla vive en
   busqueda-global.js.

   Qué encuentra:
   · Texto (sin acentos ni mayúsculas) en descripción, nota, nombre, categoría, alias…
   · Monto: si lo escrito es solo un número («50000», «$50.000»; mínimo 3 cifras), los registros con ese monto exacto.
     Los depósitos de Alcancía NO se encuentran por monto: la app lo muestra oculto y buscarlo lo revelaría.
   · Fecha: «2026», «2026-03» o «2026-03-15» encuentran los registros con esa fecha (prefijo).
   Orden: primero los que coinciden mejor (texto exacto, luego al inicio, luego el resto) y dentro de cada nivel
   lo más reciente primero. Así lo que buscas casi siempre está arriba, no entre los más viejos.
   ================================================================ */
import { exponerGlobales } from './puente.js';

// Minúsculas y sin tildes. Es la única forma de normalizar texto en la búsqueda.
export function norm(s) {
  return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// ¿Lo escrito es un monto? Solo dígitos y separadores de miles ($ . , espacio), mínimo 3 cifras. Devuelve el número o null.
export function montoDeTexto(q) {
  const t = String(q || '').trim();
  if (!/^\$?\s*\d[\d.,\s]*$/.test(t)) return null;
  const digitos = t.replace(/\D/g, '');
  return digitos.length >= 3 ? Number(digitos) : null;
}

// ¿Lo escrito es una fecha parcial ISO (año, año-mes o año-mes-día)? Devuelve el prefijo o null.
export function fechaDeTexto(q) {
  const t = String(q || '').trim();
  return /^\d{4}(-\d{2}(-\d{2})?)?$/.test(t) ? t : null;
}

export const MIN_CARACTERES = 2;

export function buscar(S, texto, deps) {
  const q = norm(String(texto || '').trim());
  if (q.length < MIN_CARACTERES) return [];
  const montoQ = montoDeTexto(texto);
  const fechaQ = fechaDeTexto(texto);
  const { fmt, calcC, cuentas, ahorroTotal, colorCuenta, fuenteDeCuenta, esCuentaAhorro, esFuenteCuenta, fuenteTexto, Personas, Deudas, encargoSaldo } = deps;
  const resultados = [];

  // `principal` = el texto que se muestra como título (decide la relevancia); `otros` = más campos donde también se busca.
  // `monto`/`fecha` solo entran si el registro los tiene; `sinMonto` impide encontrarlo por monto (Alcancía).
  const agregar = (r, principal, otros, monto, fecha, sinMonto) => {
    const textoP = norm(principal);
    let rel = -1;
    if (textoP === q) rel = 0;
    else if (textoP.startsWith(q)) rel = 1;
    else if (textoP.includes(q) || (otros || []).some(o => norm(o).includes(q))) rel = 2;
    else if (!sinMonto && montoQ != null && monto != null && Math.round(Math.abs(monto)) === montoQ) rel = 3;
    else if (fechaQ && fecha && String(fecha).startsWith(fechaQ)) rel = 3;
    if (rel < 0) return;
    resultados.push({ ...r, fecha: fecha || '', rel });
  };

  (S.gastosVar || []).forEach(g => agregar(
    { tipo: 'Gasto variable', desc: g.desc || 'Sin descripción', meta: fmt(g.monto) + ' · ' + (g.cat || '') + ' · ' + (g.fecha || ''), color: 'var(--red)', navTipo: 'gastos', navId: null },
    g.desc, [g.cat, g.nota], g.monto, g.fecha));

  (S.gastosFijos || []).forEach(g => agregar(
    { tipo: 'Gasto fijo', desc: g.nombre, meta: fmt(g.monto) + ' / mes · ' + (g.cat || ''), color: 'var(--amber)', navTipo: 'gastos', navId: null },
    g.nombre, [], g.monto, ''));

  (S.ingresosFijos || []).forEach(i => agregar(
    { tipo: 'Ingreso fijo', desc: i.nombre, meta: fmt(i.monto) + ' / mes', color: 'var(--accent)', navTipo: 'gastos', navId: null },
    i.nombre, [], i.monto, ''));

  (S.subcuentas || []).forEach(c => agregar(
    { tipo: 'Cajita', desc: c.nombre, meta: fmt(calcC(c).val), color: 'var(--nu-light)', navTipo: 'subcuenta', navId: c.id },
    c.nombre, [], null, ''));

  cuentas.forEach(c => {
    const total = esCuentaAhorro(c) ? ahorroTotal(c.id) : (c.saldo || 0);
    agregar({ tipo: c.archivada ? 'Cuenta archivada' : 'Cuenta', desc: c.nombre, meta: fmt(total), color: colorCuenta(c), navTipo: 'cuenta', navId: fuenteDeCuenta(c.id) },
      c.nombre, [], total, '');
  });

  (S.encargos || []).forEach(e => {
    const quien = Personas.nombre(e.personaId);
    agregar({ tipo: 'Encargo', desc: e.nota, meta: quien + ' · ' + fmt(encargoSaldo(e)), color: 'var(--blue)', navTipo: 'encargo', navId: e.id },
      e.nota, [], null, '');
    (e.movimientos || []).forEach(m => agregar(
      { tipo: 'Mov. encargo', desc: m.desc || e.nota || quien, meta: fmt(m.monto) + (m.fecha ? ' · ' + m.fecha : ''), color: 'var(--blue)', navTipo: 'encargo_movimiento', navId: e.id },
      m.desc, [m.nota], m.monto, m.fecha));
  });

  // Me deben: los movimientos de cada préstamo (concepto, nota o desc) se abren en el deudor.
  Deudas.lista('favor').forEach(d => {
    const quien = Personas.nombre(d.personaId);
    (d.movimientos || []).forEach(m => {
      const t = m.concepto || m.nota || m.desc || '';
      agregar({ tipo: 'Mov. · ' + quien, desc: t || 'Movimiento', meta: fmt(m.monto) + (m.fecha ? ' · ' + m.fecha : ''), color: 'var(--blue)', navTipo: 'prestamo_movimiento', navId: d.id },
        t, [], m.monto, m.fecha);
    });
  });

  // Una sola entrada por persona; abre su perfil, que tiene una sección por relación. Las archivadas no salen:
  // se encuentran con «Ver archivadas» en Personas.
  (S.personas || []).forEach(p => {
    if (p.archivada) return;
    const relaciones = Personas.relaciones(p.id).map(r => (r.resumen ? r.resumen.tag : r.etiqueta)).join(' · ');
    agregar({ tipo: 'Persona', desc: p.nombre, meta: [relaciones, p.alias ? '@' + p.alias : '', p.notas || ''].filter(Boolean).join(' · ') || 'Sin actividad', color: p.color || 'var(--blue)', navTipo: 'persona', navId: p.id },
      p.nombre, [p.alias, p.notas], null, '');
  });

  // Yo debo
  Deudas.lista('contra').forEach(d => {
    const quien = Personas.nombre(d.personaId);
    (d.movimientos || []).forEach(m => agregar(
      { tipo: 'Mov. · ' + quien, desc: m.nota || 'Movimiento', meta: fmt(m.monto) + (m.fecha ? ' · ' + m.fecha : ''), color: 'var(--red)', navTipo: 'mi-deuda', navId: d.id },
      m.nota, [], m.monto, m.fecha));
  });

  // Spotify: historial de cobros y pagos
  ((S.spotify && S.spotify.historial) || []).forEach(h => {
    const t = h.tipo === 'pago' ? 'Pago a Spotify' : 'Cobro de ' + (h.nombre || '');
    agregar({ tipo: 'Mov. Spotify', desc: t, meta: fmt(h.monto || 0) + (h.fecha ? ' · ' + h.fecha : ''), color: '#1db954', navTipo: 'spotify', navId: null },
      t, [h.nota], h.monto, h.fecha);
  });

  // Movimientos generales (S.movimientos). Los ingresos neto-cero de Alcancía (`_esAlcanciaIngreso`) se agrupan como «Ahorro»,
  // con el monto oculto, y llevan a la pantalla de Alcancía (su `fuente` no es una cuenta). Los del destape (`_esAlcancia`) NO se ocultan.
  (S.movimientos || []).forEach(m => {
    const oculto = !!m._esAlcanciaIngreso;
    const fuente = (!oculto && m.fuente) ? ' · ' + fuenteTexto(m.fuente) : '';
    const resto = oculto ? ' · Ahorro · ' + (m.fecha || '') : (m.fecha ? ' · ' + m.fecha : '') + fuente;
    agregar({
      tipo: oculto ? 'Ahorro' : 'Movimiento', desc: m.desc || m.nota || 'Movimiento',
      meta: (oculto ? '' : fmt(m.monto)) + resto, oculto, restoOculto: oculto ? resto : '',
      color: 'var(--accent)',
      navTipo: oculto ? 'alcancia' : (esFuenteCuenta(m.fuente) ? 'cuenta' : 'movimiento_general'),
      navId: oculto ? null : (m.fuente || null)
    }, m.desc || m.nota, [m.nota], m.monto, m.fecha, oculto);
  });

  // Depósitos a la alcancía desde una cuenta real (S.transferencias, destino:'alcancia'): monto siempre oculto.
  (S.transferencias || []).forEach(t => {
    if (t.destino !== 'alcancia') return;
    const resto = ' · Ahorro · ' + (t.fecha || '');
    agregar({ tipo: 'Ahorro', desc: t.desc || 'Depósito en alcancía', meta: resto, oculto: true, restoOculto: resto, color: 'var(--accent)', navTipo: 'alcancia', navId: null },
      t.desc || '', [t.nota], null, t.fecha, true);
  });

  // Mejor coincidencia primero; a igualdad, lo más reciente (sin fecha, al final). Array.sort es estable.
  resultados.sort((a, b) => (a.rel - b.rel) || (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
  return resultados;
}

// Agrupa por tipo (lo que va antes de « · »), respetando el orden en que aparece cada grupo por su mejor resultado.
export function agruparResultados(resultados) {
  const grupos = new Map();
  resultados.forEach((r, i) => {
    const g = r.tipo.split(' · ')[0];
    if (!grupos.has(g)) grupos.set(g, []);
    grupos.get(g).push({ ...r, _idx: i });
  });
  return [...grupos.entries()].map(([titulo, items]) => ({ titulo, items }));
}

exponerGlobales({ norm, montoDeTexto, fechaDeTexto, buscar, agruparResultados, MIN_CARACTERES });
