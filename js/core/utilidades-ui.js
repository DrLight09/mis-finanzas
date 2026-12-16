// js/core/utilidades-ui.js
//
// Utilidades de interfaz compartidas: Reversibles, debounceSave, estados vacíos, filaMovimiento, pedirPinAntesDe, mostrarSi y los guards de carga lazy de cuentas.js.
// Parte del antiguo core-state.js (dividido por responsabilidad). Módulo ES. El orden de carga lo fija js/main.js y sale del grafo de imports: cada archivo carga después de los que importa.

import { exponerGlobales, exponerVariables } from './puente.js';
import { avisarMovimientoBloqueado, confirmarBorrarMovimientoViejo, confirmarEliminar, nivelAntiguedadMovimiento, toast } from './dialogos.js';
import { Events } from './events.js';
import { escHtml } from './estado.js';
import { saveAndRefresh } from './refresh.js';
import { html, raw } from './html-tag.js';
// Puente global (js/core/puente.js): las funciones se hoistean, así que quedan en window desde el principio.
exponerGlobales({ debounceSave, emptyState, emptyInline, botonEliminarFila, filaMovimiento, pedirPinAntesDe, mostrarSi, apagarBoton });

// CONTRATO DE ELIMINAR (opcional, además de `proteccion`): un tipo que declara `revertir` se elimina con UN solo flujo, `Reversibles.eliminar(tipo, id, ctx)`:
//   buscar(id, ctx) → ref | null          el registro vivo (null: ya no existe; se avisa con `noEncontrado` y no se toca nada)
//   validar(ref, ctx) → { ok, motivo? }   (opcional) impedimentos propios del tipo, ANTES de la protección y sin tocar nada (p. ej. «quedaría en negativo»);
//                                         quien lo declara avisa a la persona; si no ok se corta con { ok:false, motivo: motivo || 'bloqueado' }
//   proteccion(ref, ctx)                  (ya existía) la protección por antigüedad: 'bloqueado' avisa y corta; 'viejo' pide SU confirmación (una sola)
//   simular(ref, ctx) → { ok, confirmado? }  (opcional) comprobación exacta sobre el libro, solo cuando NO se pidió la confirmación de «viejo»; si no ok, se corta;
//                                         `confirmado: true` = la persona ya aceptó en el aviso de la simulación y no se repite `confirmacion`
//   confirmacion(ref, ctx) → { titulo, objeto, detalle, irreversible? }   el diálogo normal, solo si no se pidió ya el de «viejo»
//   revertir(ref, ctx)                    deshace TODO el efecto del registro (saldos, libro, espejos); síncrona o async; sin guardar. Si devuelve `false`
//                                         sin haber tocado nada (algo necesario no cargó), el flujo termina sin terminar ni avisar: { ok:false, motivo:'no-revertido' }
//   terminar(ref, ctx)                    guardar, repintar y lo propio de la pantalla (si no lo declara, no se guarda: el tipo debe declararlo)
//   aviso: texto del toast al terminar    noEncontrado: texto del toast si ya no existe
// Devuelve { ok:true } o { ok:false, motivo:'no-existe'|'bloqueado'|'cancelado'|'no-revertido' }. La regla de oro («eliminar lo creado lo deshace todo») se prueba para
// todos los tipos con contrato en tests/reversibles-contrato.test.js; un tipo nuevo se integra declarando estos campos, no escribiendo otro flujo.
export var Reversibles = (() => {
  const _registro = new Map();
  return {
    registrar(def) { [].concat(def.tipo).forEach(t => _registro.set(t, def)); },
    tiene(tipo) { return _registro.has(tipo); },
    // Tipos que declaran el contrato completo de eliminar (los que la prueba genérica debe cubrir).
    conContrato() { return [..._registro.entries()].filter(([, d]) => typeof d.revertir === 'function').map(([t]) => t); },
    async eliminar(tipo, id, ctx) {
      const def = _registro.get(tipo);
      if (!def || typeof def.revertir !== 'function') throw new Error('Reversibles.eliminar: el tipo «' + tipo + '» no declara revertir');
      const ref = typeof def.buscar === 'function' ? def.buscar(id, ctx) : id;
      if (!ref) { if (def.noEncontrado) toast(def.noEncontrado, 'err'); return { ok: false, motivo: 'no-existe' }; }
      if (typeof def.validar === 'function') {
        const v = await def.validar(ref, ctx);
        if (!v || !v.ok) return { ok: false, motivo: (v && v.motivo) || 'bloqueado' };
      }
      const prot = await this.proteger(tipo, ref, ctx);
      if (!prot.ok) return { ok: false, motivo: prot.motivo || 'cancelado' };
      let confirmado = prot.confirmado;
      if (!confirmado && typeof def.simular === 'function') {
        const sim = await def.simular(ref, ctx);
        if (!sim || !sim.ok) return { ok: false, motivo: 'cancelado' };
        confirmado = sim.confirmado === true;
      }
      if (!confirmado) {
        const c = typeof def.confirmacion === 'function' ? def.confirmacion(ref, ctx) : null;
        if (c && !(await confirmarEliminar(c))) return { ok: false, motivo: 'cancelado' };
      }
      if ((await def.revertir(ref, ctx)) === false) return { ok: false, motivo: 'no-revertido' };
      if (typeof def.terminar === 'function') await def.terminar(ref, ctx);
      if (def.aviso) toast(typeof def.aviso === 'function' ? def.aviso(ref, ctx) : def.aviso, 'ok');
      return { ok: true };
    },
    async proteger(tipo, ref, ctx) {
      const def = _registro.get(tipo);
      const p = def && def.proteccion ? def.proteccion(ref, ctx) : null;
      if (!p) return { ok: true, confirmado: false };
      const nivel = nivelAntiguedadMovimiento(p.fecha, p.operaciones, p.modulo);
      if (nivel === 'bloqueado') { await avisarMovimientoBloqueado(); return { ok: false, confirmado: false, motivo: 'bloqueado' }; }
      if (nivel === 'viejo') {
        const si = p.dialogo ? await p.dialogo() : await confirmarBorrarMovimientoViejo(p.nombre, p.monto, p.direccion, p.campo || 'saldo');
        return si ? { ok: true, confirmado: true } : { ok: false, confirmado: false, motivo: 'cancelado' };
      }
      return { ok: true, confirmado: false };
    }
  };
})();

/* ---- DEBOUNCE SAVE ---- */
export var _saveTimer=null;
// Flag: true solo si este dispositivo hizo cambios reales en esta sesión.
// Evita que un dispositivo que solo abrió y leyó datos pise Firestore al cerrar.
window._locallyModified = false;
export function debounceSave(delay=800){
  window._locallyModified = true; // El usuario tocó algo en este dispositivo
  clearTimeout(_saveTimer);
  _saveTimer=setTimeout(()=>saveAndRefresh(),delay);
  // Exponer en window para que el módulo Firebase (scope de módulo) pueda cancelarlo en signOut
  window._debounceTimer=_saveTimer;
}

/* ---- GUARDADO DE EMERGENCIA al cerrar pestaña ---- */
// Evita pérdida de datos si el usuario cierra antes de que el debounce dispare.
window.addEventListener('beforeunload', function() {
  if (!window._dataLoaded) return; // Nunca guardar si los datos no se cargaron
  // CRÍTICO: Solo guardar si este dispositivo realmente modificó algo en esta sesión.
  // Si el dispositivo solo abrió y leyó datos (sin editar), NO sobreescribir Firestore.
  // Esto evita que abrir la app en PC/otra pestaña con datos desactualizados pise
  // los cambios recientes hechos desde otro dispositivo (ej: celular todo el día).
  if (!window._locallyModified) return;
  // Importar/restaurar ya guardó y recarga a propósito: escribir otra vez aquí chocaría con el guardado de la página nueva.
  if (window._recargandoPorImport) return;
  // Siempre intentar guardar al cerrar si hay datos cargados, haya o no timer pendiente
  if (window._firebaseUser && window._firebase && window.S) {
    try {
      clearTimeout(_saveTimer); _saveTimer = null;
      clearTimeout(window._firebaseSaveTimer); window._firebaseSaveTimer = null;
      const {db, doc, setDoc} = window._firebase;
      const data = JSON.parse(JSON.stringify(window.S));
      const closingTs = Date.now();
      // Persistir el timestamp ANTES de cerrar para que al reabrir
      // la página sepa que "yo fui el último en guardar" y no deje
      // que un snapshot antiguo de otro dispositivo pise estos datos.
      try { localStorage.setItem('mf_lastSavedAt', String(closingTs)); } catch(_){}
      window._lastSavedAt = closingTs;
      // Al cerrar no se puede esperar una transacción: se escribe con la revisión siguiente. Si otro dispositivo guardó en medio,
      // el próximo guardado de ese dispositivo lo detecta como conflicto y no se pierde nada sin aviso.
      setDoc(doc(db,'usuarios',window._firebaseUser.uid,'data','finanzas'),
        {payload: JSON.stringify(data), updatedAt: closingTs, rev: (window._revNube || 0) + 1}
      ).catch(()=>{});
    } catch(e) {}
  }
});

/* ---- CATEGORÍAS PERSONALIZADAS, BACKUP JSON: migrado a js/modules/configuracion.js ---- */

/* ---- EMPTY STATES ACCIONABLES ---- */
// btnFn siempre usa el despachador central de eventos (js/core/events.js):
// {action, args}. La forma vieja que esta función aceptaba por compatibilidad
// hacia atrás (string con onclick="..." crudo, para Gastos/Tarjetas de
// crédito mientras migraban) se sacó esta sesión: se revisaron TODAS las
// llamadas a emptyState() en toda la app (gastos.js ×2, spotify.js ×1 — las
// únicas 3 que existen) y las 3 ya usaban la forma nueva. El comentario
// viejo había quedado desactualizado — Gastos ya había migrado sin que
// nadie lo actualizara. Se saca la rama entera (no solo el comentario) para
// que ningún módulo futuro pueda reintroducir un onclick inline acá por
// costumbre. Ver auditoria-tecnica.md #1 y changelog/infraestructura-seguridad.md.
export const ICONO_VACIO_CUENTAS = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text3)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2"/><circle cx="16" cy="14" r="1.2"/></svg>';
// ÚNICO estado vacío de la app. Dos formas, según el sitio:
//   emptyState(icon, title, sub, btnLabel, btnFn, opts)  bloque con icono, título, texto y botón opcional (listas y pantallas
//       completas: «Sin tarjetas», «Nadie te debe por ahora»). `icon`, `title` y `sub` se insertan como HTML (iconos SVG y entidades);
//       lo que venga del usuario hay que escaparlo antes. Las partes vacías no se dibujan. opts.compacto reduce el relleno (dentro de
//       una tarjeta o de un historial).
//   emptyInline(texto, opts)  una línea de aviso dentro de una tarjeta o historial («Sin movimientos aún»). El texto se ESCAPA aquí.
//       opts: centro (centrado), grande (feeds de pantalla: más aire), clase (extra, p. ej. 'card card-sm').
// Ningún módulo debe armar su propio <div class="...-vacio">: los tests lo vigilan (tests/estados-vacios.test.js).
export function emptyState(icon, title, sub, btnLabel, btnFn, opts){
  const o = opts || {};
  let btnHtml = '';
  if (btnLabel && btnFn && btnFn.action) {
    btnHtml = `<button type="button" class="empty-state-btn" ${Events.attr(btnFn.action, ...(btnFn.args || []))}>${btnLabel}</button>`;
  }
  return `<div class="empty-state${o.compacto ? ' empty-state-compacto' : ''}">
    ${icon ? `<div class="empty-state-icon">${icon}</div>` : ''}
    ${title ? `<div class="empty-state-title">${title}</div>` : ''}
    ${sub ? `<div class="empty-state-sub">${sub}</div>` : ''}
    ${btnHtml}
  </div>`;
}
export function emptyInline(texto, opts){
  const o = opts || {};
  const cls = 'empty-inline' + (o.centro ? ' empty-inline-centro' : '') + (o.grande ? ' empty-inline-grande' : '') + (o.clase ? ' ' + o.clase : '');
  return `<div class="${cls}">${escHtml(texto)}</div>`;
}

/* ---- FILA DE MOVIMIENTO COMPARTIDA ----
   Una sola plantilla para las filas de historial de Tarjetas, Encargos, Gastos y Cuentas (antes cada módulo
   armaba el mismo esqueleto a mano con sus propios envoltorios). Estructura: .gasto-item > .gasto-item-top
   (nombre + fecha | monto + acciones) > bloques de meta. El aspecto (borde, color) sigue siendo una clase
   que pasa el módulo en `clase` (tc-item-b-*, enc-item-b-*): nunca estilos en línea.
   Opciones: clase, attrs (atributos ya escapados, p. ej. data-mov-*), nombre, nombreClase, nombreExtra (html),
   icono + iconoClase (ficha con ícono a la izquierda, opcional), sub, subClase, monto + montoClase (o montoHtml para un monto propio), acciones (html), antesMeta (html),
   meta (contenido de .gasto-item-meta; sin él no se dibuja), metaClase, despues (html). Va en el núcleo,
   igual que emptyState(): html/raw se resuelven al llamar. */
export function botonEliminarFila(accion, args, titulo) {
  return html`<button type="button" class="btn-delete-hover" data-stop-propagation="true" ${raw(Events.attr(accion, ...(args || [])))} title="${titulo || 'Eliminar'}"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg></button>`;
}

export function filaMovimiento(o) {
  const nombreClase = o.nombreClase || 'row-name row-name-13';
  const monto = o.montoHtml !== undefined ? o.montoHtml : html`<span class="row-amount ${o.montoClase || ''}">${o.monto}</span>`;
  return html`<div class="gasto-item${o.clase ? ' ' + o.clase : ''}" ${raw(o.attrs || '')}>
    <div class="gasto-item-top">
      ${o.icono ? html`<span class="gasto-item-icono ${o.iconoClase || ''}" aria-hidden="true">${o.icono}</span>` : ''}
      <div class="gasto-item-info">
        <div class="${nombreClase}">${o.nombre}${o.nombreExtra || ''}</div>
        <div class="row-sub${o.subClase ? ' ' + o.subClase : ''}">${o.sub}</div>
      </div>
      <div class="gasto-acciones">${monto}${o.acciones || ''}</div>
    </div>
    ${o.antesMeta || ''}${o.meta !== undefined ? html`<div class="gasto-item-meta${o.metaClase ? ' ' + o.metaClase : ''}">${o.meta}</div>` : ''}${o.despues || ''}
  </div>`;
}

// Segundo candado de las acciones destructivas (mejora 13): con PIN activo, vuelve a pedirlo ANTES de ejecutar la acción.
// Devuelve true si se puede seguir: no hay PIN (todo como antes) o se escribió el correcto; false si se canceló o con un PIN
// activo no se pudo verificar (módulo del PIN sin cargar): en ese caso no se ejecuta nada. Se llama justo después de la
// confirmación propia de cada acción: `if (!await pedirPinAntesDe('Para borrar todos los datos')) return;`
// Acciones que lo piden: borrarTodo, importar un backup, eliminar la cuenta, quitar el PIN y quitar la huella.
export async function pedirPinAntesDe(motivo) {
  let hayPin = false;
  try { hayPin = !!localStorage.getItem('mf_pin'); } catch (e) { /* sin acceso a localStorage: no hay PIN que pedir */ }
  if (!hayPin) return true;
  if (typeof window._pinVerificar !== 'function') return false;
  const ok = await window._pinVerificar(motivo);
  if ((!ok)) toast('Acción cancelada', 'info');
  return ok;
}

// Muestra u oculta un elemento según el estado de la pantalla (JS, no CSS):
// lo usan los botones de pie de lista que sobran cuando el estado vacío ya
// trae su propio botón de acción (un solo botón por estado vacío).
export function mostrarSi(el, visible) {
  if (el) el.style.display = visible ? '' : 'none';
}

// Atenúa un botón que ahora no se puede usar (p. ej. «Registrar abono» con la deuda en $0). NO usa `disabled` a propósito: en móvil un botón
// deshabilitado no explica nada; atenuado sigue recibiendo el toque y su acción muestra por qué no se puede (toast). Mismo criterio que
// «Préstamo con TC» sin cupo (prestado.js).
export function apagarBoton(el, apagado) {
  if (!el) return;
  el.setAttribute('aria-disabled', apagado ? 'true' : 'false');
  el.style.opacity = apagado ? '.45' : '';
}

// renderAttencion() migrada a js/modules/inicio.js — ver auditoria-tecnica.md.
// De paso se corrigió un caso más de .innerHTML sin escapar (spotifyNombreDe()
// interpolado directo, mismo patrón ya visto 5 veces en otros módulos).

// ── Guards de carga bajo demanda para cuentas.js (FIX:) ──────────

/* ---- REFRESH: un registro en vez de una cadena de parches ----
   Antes `window.refresh` se envolvía a mano en inicio.js, encargos.js, actividad-reciente.js y (con hookGlobal) en otros cuatro
   archivos: un error en un parche cortaba a los siguientes y el resultado dependía del orden de carga. Ahora cada módulo registra su
   parte con Refresh.registrar(id, fn, { pantalla, orden }) y refresh() las recorre en orden, cada una en su try/catch con log:
   una que falle no silencia a las demás.
     · id        — único: registrar otra vez el mismo id REEMPLAZA la anterior (un módulo lazy que se carga dos veces no se duplica).
     · pantalla  — opcional, 'encargos' o ['encargos','historial']: la parte solo corre si esa pantalla (#screen-<nombre>) está activa.
                   Es lo que permite no renderizar pantallas que nadie está viendo; sin `pantalla` corre siempre (como antes).
     · orden     — opcional (100 por defecto): menor corre antes; a igual orden, el orden de registro.
   El cuerpo de refresh() de siempre (hero, cuentas, listas) vive en _refreshNucleo() y corre primero. */

// «Sin dato» (reemplaza el guion largo «—» que se mostraba como texto copiable en tarjetas y estadísticas). Es un ícono SVG: no se
// selecciona ni se copia, hereda el color de la tarjeta y lleva aria-label para lectores de pantalla.
// En html`` va como raw(SIN_DATO); en una plantilla normal o en innerHTML, directo.
export const SIN_DATO = '<svg class="sin-dato" role="img" aria-label="Sin datos" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="7" y1="12" x2="17" y2="12"/></svg>';

// Puente global (js/core/puente.js): constantes y clases ya inicializadas, y variables que otros archivos leen por nombre.
exponerGlobales({ ICONO_VACIO_CUENTAS, SIN_DATO });
