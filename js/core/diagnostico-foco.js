// js/core/diagnostico-foco.js
//
// Diagnóstico del foco en los formularios (informe de pruebas, punto 7): a veces el teclado aparece pero el campo no queda seleccionado
// y no deja escribir. No se ha podido reproducir fuera del celular, así que esto NO arregla nada: anota en «Errores recientes»
// (Configuración → «Copiar para reportar») los casos en que un campo pierde el foco justo después de recibirlo, con el estado de la hoja,
// para saber qué lo quita. Solo lee el DOM; nunca lanza ni cambia el comportamiento de la app.
import { registrarError } from './registro-errores.js';

const ESPERA_TOQUE_MS = 350;      // un toque en un campo debería dejarlo enfocado antes de esto
const PERDIDA_INSTANTANEA_MS = 250; // perder el foco antes de esto, sin que la persona toque otra cosa, no es normal
const SIN_TECLADO = ['checkbox', 'radio', 'button', 'submit', 'range', 'file', 'color', 'hidden'];

const esCampo = el => !!el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && SIN_TECLADO.indexOf(el.type) === -1;

function describir(el) {
  const hoja = el.closest && el.closest('.sheet');
  const capa = el.closest && el.closest('.overlay');
  return 'campo=' + (el.id || el.name || el.tagName) + ' tipo=' + (el.type || '-') + ' hoja=' + ((hoja && hoja.id) || '-')
    + ' capa=' + (capa ? capa.className.replace(/\s+/g, '.') : '-') + ' visible=' + document.visibilityState
    + ' activo=' + (document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : '-');
}

function anotar(mensaje, el) { try { registrarError('foco', new Error(mensaje + ' · ' + describir(el))); } catch (_) { /* nada más que hacer */ } }

function instalarDiagnosticoFoco() {
  if (typeof document === 'undefined' || !document.addEventListener) return;
  // Caso A: toque en un campo y a los 350 ms no es el elemento activo ni la persona pasó a otro campo.
  document.addEventListener('pointerup', e => {
    const campo = e.target && e.target.closest && e.target.closest('input,textarea,select');
    if (!esCampo(campo)) return;
    setTimeout(() => {
      if (!campo.isConnected || document.activeElement === campo || esCampo(document.activeElement)) return;
      anotar('Tocaste un campo y no quedó con el foco', campo);
    }, ESPERA_TOQUE_MS);
  }, true);
  // Caso B: el campo recibe el foco (p. ej. al abrir una hoja) y lo pierde casi al instante sin que se toque nada más: sale el teclado
  // y el campo queda sin cursor.
  let ultimo = null;
  document.addEventListener('focusin', e => { if (esCampo(e.target)) ultimo = { campo: e.target, t: Date.now() }; }, true);
  document.addEventListener('focusout', e => {
    if (!ultimo || ultimo.campo !== e.target) return;
    const durante = Date.now() - ultimo.t;
    ultimo = null;
    if (durante < PERDIDA_INSTANTANEA_MS && !e.relatedTarget && document.visibilityState === 'visible') anotar('El campo perdió el foco a los ' + durante + ' ms de recibirlo', e.target);
  }, true);
}

instalarDiagnosticoFoco();
