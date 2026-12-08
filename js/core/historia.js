// js/core/historia.js — contrato de «historia» (M-02, etapa 1): UN solo lugar que sabe en qué colección vive un registro de plata.
//
// La plata deja rastro en varias colecciones con formas distintas (S.movimientos, S.gastosVar, S.transferencias, los movimientos de cada
// deudor, de cada encargo, el historial de Spotify, las filas propias del libro…). Antes cada lector las enumeraba por su cuenta; el borrado
// incluso decidía QUÉ borrar por atributos que la vista dejaba en el DOM (`data-movimiento-tipo`), es decir, por cómo la pantalla rotuló la fila.
// Ahora la verdad es `S`: Historia.ubicar(id) encuentra el registro y dice su rama; el borrado (movimientos.js) decide con eso.
//   · ubicar(id) → null | { rama, registro, tipoBorrado }
//       rama: 'movimiento' | 'fila-libro' | 'encargo' | 'prestamo' | 'gasto' | 'tc-compra' | 'tc-pago' | 'tc-movimiento' | 'spotify' | 'spotify-abono' | 'transferencia'
//       padre: el dueño que contiene al registro (el encargo, el deudor, la tarjeta o el ciclo de Spotify), si lo hay
//       tipoBorrado: la clave que entiende Reversibles / el borrado genérico ('entrada', 'apertura', 'salida_manual', 'gasto', 'transferencia',
//         'prestamo', 'abono'), o null si ese registro NO se borra desde el borrado genérico (Spotify, encargos: los borra su módulo dueño).
//   · existe(id) → boolean
// Lee el estado global `S` (como Deudas.lista). Los ids se generan con uid(): son únicos en todo el estado, por eso buscar por id solo es seguro. El orden de búsqueda es el que ya tenía el
// borrado (no cambia a quién gana un id repetido, si lo hubiera tras una fusión rara). Etapas siguientes (docs/pendientes-y-decisiones.md):
// que el detalle, la búsqueda y el feed lean de aquí y que cada módulo registre su propia capacidad `historia`.
import { exponerGlobales } from './puente.js';
import { S } from './estado.js';
import { Libro } from './cuentas-fuentes.js';
import { Deudas } from './calc-helpers.js';

const _listaHistoria = x => (Array.isArray(x) ? x : []);
const _hallarPorId = (lista, id) => _listaHistoria(lista).find(x => x && x.id === id) || null;

export const Historia = (() => {
  function ubicar(id) {
    if (!id) return null;
    const est = S;
    let r = _hallarPorId(est.movimientos, id);
    if (r) return { rama: 'movimiento', registro: r, tipoBorrado: ['entrada', 'apertura', 'salida_manual'].includes(r.tipo) ? r.tipo : null };
    const fila = Libro.filaPropiaPorRef(id, est); // Mesada e Ingresos fijos: la fila vive en el libro, no en S.movimientos
    if (fila) return { rama: 'fila-libro', registro: { id, _secundario: true, _origenSeccion: fila.etiqueta }, tipoBorrado: null };
    for (const encargo of _listaHistoria(est.encargos)) { r = _hallarPorId(encargo.movimientos, id); if (r) return { rama: 'encargo', registro: r, padre: encargo, tipoBorrado: null }; }
    for (const deudor of Deudas.lista('favor')) { r = _hallarPorId(deudor.movimientos, id); if (r) return { rama: 'prestamo', registro: r, padre: deudor, tipoBorrado: r.tipo === 'prestamo' ? 'prestamo' : 'abono' }; }
    r = _hallarPorId(est.gastosVar, id);
    if (r) return { rama: 'gasto', registro: r, tipoBorrado: 'gasto' };
    for (const tc of _listaHistoria(est.tarjetasCredito)) {
      r = _hallarPorId(tc.compras, id); if (r) return { rama: 'tc-compra', registro: r, padre: tc, tipoBorrado: null };
      r = _hallarPorId(tc.pagos, id); if (r) return { rama: 'tc-pago', registro: r, padre: tc, tipoBorrado: null };
    }
    r = _hallarPorId(est.tcMovimientos, id);
    if (r) return { rama: 'tc-movimiento', registro: r, tipoBorrado: null };
    const historial = _listaHistoria(est.spotify && est.spotify.historial);
    r = _hallarPorId(historial, id);
    if (r) return { rama: 'spotify', registro: r, tipoBorrado: null };
    for (const h of historial) { r = _hallarPorId(h.pendienteHistorial, id); if (r) return { rama: 'spotify-abono', registro: r, padre: h, tipoBorrado: null }; }
    r = _hallarPorId(est.transferencias, id);
    if (r) return { rama: 'transferencia', registro: r, tipoBorrado: 'transferencia' };
    return null;
  }
  const existe = id => !!ubicar(id);
  return { ubicar, existe };
})();

// Puente global (js/core/puente.js): constantes y clases ya inicializadas, y variables que otros archivos leen por nombre.
exponerGlobales({ Historia });
