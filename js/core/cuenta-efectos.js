/* ═══════════════════════════════════════════════════════════════
   js/core/cuenta-efectos.js

   "Movimiento espejo" en el historial de una cuenta — un solo lugar.

   Regla del proyecto: todo dinero que un módulo mueve dentro de una cuenta
   (Nequi, efectivo, cajita, cuenta personalizada) deja un movimiento visible
   en el historial de esa cuenta, marcado como automático (_secundario) y
   protegido contra borrado directo desde ahí. Antes, cada módulo repetía a
   mano las tres ramas según el tipo de cuenta (prestado.js lo hacía en 22
   sitios). Ahora hay un solo código:

     registrarMovimientoEspejo({cuenta, flujo, monto, fecha, desc, origen, extra})
        → crea el espejo y devuelve su id (o null si no se pudo escribir:
          cuenta vacía, tipo desconocido o cuenta que ya no existe).
     borrarMovimientoEspejo(cuenta, id)
        → lo quita; devuelve true si lo encontró y lo quitó.

   M-11 (2026-12-05): `entrarEnCuenta`/`sacarDeCuenta` (Mesada e Ingresos fijos) YA NO crean espejo: la entrada del libro lleva `desc` y `etiqueta` y el
   historial de la cuenta las lee con Libro.filasPropias(). Los demás módulos (Préstamos, Spotify, Encargos, Alcancía) siguen con espejo hasta migrarlos.

   Estas funciones NO tocan saldos: el efecto sobre el saldo sigue siendo
   sumarFuente()/descontarFuente() de js/core/cuentas-fuentes.js. Solo escriben/borran el
   registro del historial.

   TODAS las cuentas guardan su historial en una sola lista, S.movimientos, con la cuenta en `fuente`:

        cuenta                 tipo entrada / salida    texto   fuente
        cuenta:<id>            'entrada' / 'salida'     desc    'cuenta:<id>'
        cajita:<id>            'entrada' / 'salida'     desc    'cajita:<id>'

   `extra` se mezcla en el registro (ej. { _esExtraIngreso: true }).
   Todo espejo nace con `_esEspejo: true` (2026-10-04): _esEntradaEspejoNoIngreso() lo
   excluye del ingreso sin depender del texto ni del prefijo de _origenSeccion. Las
   banderas de "sí es ingreso" de `extra` tienen prioridad sobre `_esEspejo`.

   Carga de entrada (js/main.js), después del núcleo: usa uid(),
   getCuentaDeFuente() y S. Por ser núcleo, lo pueden usar módulos lazy
   (prestado, mesada, alcancia, encargos) sin depender del orden de carga.
   ═══════════════════════════════════════════════════════════════ */

import { exponerGlobales, exponerVariables } from './puente.js';
import { Fuente, descontarFuente, esFuenteCuenta, getCuentaDeFuente, sumarFuente } from './cuentas-fuentes.js';
import { S, _claseValida, uid } from './estado.js';
// Puente global (js/core/puente.js): las funciones se hoistean, así que quedan en window desde el principio.
exponerGlobales({ _espejoLista, registrarMovimientoEspejo, borrarMovimientoEspejo, entrarEnCuenta, sacarDeCuenta });

// Resuelve dónde vive el espejo de esa cuenta (siempre S.movimientos) y el 'tipo' que corresponde al flujo.
// crear=true crea la lista si no existe. Devuelve null si la cuenta no es rastreable (vacía, tipo desconocido o ya no existe).
export function _espejoLista(cuenta, flujo, crear) {
  if (!cuenta || typeof cuenta !== 'string') return null;
  const entra = flujo !== 'salida';
  const existe = (esFuenteCuenta(cuenta) && !!getCuentaDeFuente(cuenta))
    || (Fuente.esCajita(cuenta) && !!(S.cajitas || []).find(x => x.id === cuenta.split(':')[1]));
  if (!existe) return null;
  if (!S.movimientos) { if (!crear) return null; S.movimientos = []; }
  return { lista: S.movimientos, tipo: entra ? 'entrada' : 'salida', campoTexto: 'desc', conFuente: true };
}

export function registrarMovimientoEspejo(o) {
  if (!o || !o.cuenta || !o.monto) return null;
  const destino = _espejoLista(o.cuenta, o.flujo, true);
  if (!destino) return null;
  const id = uid();
  const registro = { id, tipo: destino.tipo };
  if (destino.conFuente) registro.fuente = o.cuenta;
  registro.monto = o.monto;
  registro.fecha = o.fecha;
  registro[destino.campoTexto] = o.desc;
  registro._secundario = true;
  registro._esEspejo = true; // por defecto un espejo NO es ingreso; `extra` lo anula si es plata nueva (_esExtraIngreso, _esPerdonRecibido, _esDiferencialEncargo)
  registro._origenSeccion = o.origen;
  if (o.extra) Object.assign(registro, o.extra);
  // `clase` (docs/analisis-financiero.md, «La respuesta está guardada en el movimiento»): explícita si el módulo la pasa; si no, se deduce
  // de las banderas de "plata nueva" de `extra` (hasta que cada llamador pase `clase` a mano) y,
  // por defecto, un espejo es 'neutro'. Las salidas de un espejo también son 'neutro'.
  registro.clase = _claseValida(o.clase) ? o.clase
    : (o.flujo !== 'salida' && (registro._esExtraIngreso || registro._esPerdonRecibido || registro._esDiferencialEncargo)) ? 'ingreso'
    : 'neutro';
  destino.lista.push(registro);
  return id;
}

export function borrarMovimientoEspejo(cuenta, id) {
  if (!cuenta || !id) return false;
  const destino = _espejoLista(cuenta, 'entrada', false);
  if (!destino) return false;
  if (!destino.lista.some(x => x.id === id && x.fuente === cuenta)) return false;
  // La lista se reasigna en su dueño (como hacía el código original), no se muta en sitio.
  S.movimientos = destino.lista.filter(x => !(x.id === id && x.fuente === cuenta));
  return true;
}

// Entrar plata a una cuenta. Desde M-11 NO deja un espejo en S.movimientos: la entrada del libro lleva la descripción y la sección (`etiqueta`), y
// el historial de la cuenta la lee de ahí (Libro.filasPropias). `ref` es un id nuevo que el registro dueño guarda (`_movimientoSecId`).
// `origenLibro(ref, rev?)` es la fábrica de origen del módulo (`Libro.origen('modulo')`). Devuelve el ref (null si no hay cuenta rastreable).
export function entrarEnCuenta({ cuenta, monto, fecha, desc, origen, origenLibro }) {
  if (!cuenta || !monto) return null;
  const rastreable = !!_espejoLista(cuenta, 'entrada', false);
  const ref = rastreable ? uid() : null;
  sumarFuente(cuenta, monto, { ...origenLibro(ref || undefined), ...(rastreable ? { desc, etiqueta: origen, fecha } : {}) });
  return ref;
}

// Inverso de entrarEnCuenta. `descontar: false` no hace nada (solo existía para borrar el espejo, que ya no hay).
export function sacarDeCuenta({ cuenta, monto, movimientoId, origenLibro, descontar = true }) {
  if (!cuenta || !descontar) return;
  descontarFuente(cuenta, monto, origenLibro(movimientoId, true));
}
