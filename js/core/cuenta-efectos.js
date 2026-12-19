/* ═══════════════════════════════════════════════════════════════
   js/core/cuenta-efectos.js

   Plata que un módulo mueve dentro de una cuenta — un solo lugar.

   Regla del proyecto: todo dinero que un módulo mueve dentro de una cuenta (Nequi, efectivo, cajita, cuenta personalizada) deja una fila
   visible en el historial de esa cuenta, marcada como automática (_secundario) y protegida contra borrado directo desde ahí.

   M-11 (2026-12-05): esa fila ya NO es una copia en S.movimientos (el «espejo»). La pata del libro lleva `desc`, `etiqueta` (la sección) y
   `fecha`, y el historial de la cuenta las lee con Libro.filasPropias(). Hay una sola verdad: el libro. Los espejos ya no existen.

     moverEnCuenta({cuenta, flujo, monto, fecha, desc, origen, origenLibro, ref?})
        → mueve el saldo (entrada o salida) con su pata del libro; devuelve el ref (null si la cuenta no es rastreable).
     entrarEnCuenta(...) / sacarDeCuenta(...)  → atajos de entrada y de reversión (Mesada, Ingresos fijos, Spotify).
     filaPropiaViva(cuenta, ref)  → guarda contra revertir dos veces.

   El ingreso real (extra de un abono, extra de Spotify, perdón recibido, margen) NO depende de la fila de la cuenta: lo cuenta Periodo desde
   su propio registro (el historial de Spotify, un ingreso sin cuenta `_prestadoDirectamente`, etc.).

   El saldo sigue pasando por la puerta única (sumarFuente/descontarFuente de js/core/cuentas-fuentes.js).

   Carga de entrada (js/main.js), después del núcleo: usa uid(),
   getCuentaDeFuente() y S. Por ser núcleo, lo pueden usar módulos lazy
   (prestado, mesada, alcancia, encargos) sin depender del orden de carga.
   ═══════════════════════════════════════════════════════════════ */

import { exponerGlobales } from './puente.js';
import { Fuente, Libro, descontarFuente, esFuenteCuenta, getCuentaDeFuente, sumarFuente } from './cuentas-fuentes.js';
import { S, uid } from './estado.js';
// Puente global (js/core/puente.js): las funciones se hoistean, así que quedan en window desde el principio.
exponerGlobales({ cuentaRastreable, entrarEnCuenta, moverEnCuenta, filaPropiaViva, sacarDeCuenta });

// ¿La cuenta se puede rastrear en el historial? (existe y es una cuenta o una cajita; una TC, «ganancia», vacía o ya borrada, no.)
export function cuentaRastreable(cuenta) {
  if (!cuenta || typeof cuenta !== 'string') return false;
  return (esFuenteCuenta(cuenta) && !!getCuentaDeFuente(cuenta))
    || (Fuente.esSubcuenta(cuenta) && !!(S.subcuentas || []).find(x => x.id === cuenta.split(':')[1]));
}

// Mover plata en una cuenta. Desde M-11 NO deja un espejo en S.movimientos: la pata del libro lleva la descripción y la sección (`etiqueta`), y
// el historial de la cuenta la lee de ahí (Libro.filasPropias). `ref` es el id que une las patas con el registro dueño: si no se pasa, se crea
// uno nuevo (el dueño lo guarda como `_movimientoSecId`). `origenLibro(ref, rev?)` es la fábrica de origen del módulo (`Libro.origen('modulo')`).
// Devuelve el ref (null si la cuenta no es rastreable: TC, cuenta borrada...).
export function moverEnCuenta({ cuenta, flujo, monto, fecha, desc, origen, origenLibro, ref: refDado }) {
  if (!cuenta || !monto) return null;
  const rastreable = cuentaRastreable(cuenta);
  const ref = refDado || (rastreable ? uid() : null);
  const origenPata = { ...origenLibro(ref || undefined), ...(rastreable ? { desc, etiqueta: origen, fecha } : {}) };
  if (flujo === 'salida') descontarFuente(cuenta, monto, origenPata); else sumarFuente(cuenta, monto, origenPata);
  return rastreable ? ref : null;
}
export function entrarEnCuenta(o) { return moverEnCuenta({ ...o, flujo: 'entrada' }); }

// ¿Hay algo que devolver en (cuenta, ref)? Guarda contra revertir dos veces: si el libro ya tiene patas de ese ref en esa cuenta y su neto es cero,
// ya se devolvió. Un registro antiguo sin patas en el libro sí se revierte (como antes).
export function filaPropiaViva(cuenta, ref) {
  const hayPatas = (S.libro || []).some(l => l && l.cuenta === cuenta && l.origen && l.origen.ref === ref);
  return !hayPatas || Libro.filasPropias(S, cuenta).some(f => f.ref === ref);
}

// Inverso de entrarEnCuenta. `descontar: false` no hace nada (solo existía para borrar el espejo, que ya no hay).
export function sacarDeCuenta({ cuenta, monto, movimientoId, origenLibro, descontar = true }) {
  if (!cuenta || !descontar) return;
  descontarFuente(cuenta, monto, origenLibro(movimientoId, true));
}
