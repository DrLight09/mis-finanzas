/* ═══════════════════════════════════════════════════════════════
   js/core/split.js

   MOTOR GENÉRICO "SPLIT DE FUENTES" (mismo patrón que diffRegistrarInstancia,
   ver js/core/diferencial.js)
   ───────────────────────────────────────────────────────────────
   Esto estaba triplicado: Mesada, MovEnc y UsarParte tenían cada
   uno su propio toggle / agregarRow / getData, casi idénticos.
   Ahora hay un solo motor parametrizado por instancia. Cada módulo
   registra su config con crearSplitWidget() y expone wrappers con
   el nombre de siempre (toggleMpSplit, _movEncSplitToggle, etc.)
   para no tener que tocar el resto del archivo ni el HTML, que
   siguen llamando a esas funciones por su nombre de toda la vida.

   crearSplitWidget(instanciaId, cfg):
     simpleId, splitId, toggleId, rowsId : ids de los elementos del DOM
     getModo()/setModo(v)  : leer/escribir el flag de modo split.
                              Es un closure sobre el `let` propio de
                              cada módulo (mesadaPagoSplitMode, etc.) — así el
                              resto del archivo, que lee esa variable
                              directamente, sigue funcionando sin tocar
                              una sola línea más.
     getFuentesFn(selectedVal) : HTML de <option>s — la única pieza
                              que de verdad difiere entre módulos.
     onPreview()            : se llama tras cualquier cambio (toggle,
                              agregar/borrar fila, escribir un monto).

   Nota: las filas ahora usan input type="text" + class="money-input"
   (igual que el resto de la app, parseMoney) en vez del type="number"
   + parseFloat que tenía Mesada — eso era una inconsistencia real
   preexistente (mesadaPagoMonto, el campo padre, ya usaba money-input), no
   un cambio de comportamiento que se inventa este refactor.

   ── QUÉ CAMBIÓ EN ESTA MIGRACIÓN (respecto a index.html) ─────────
   Igual que con el motor Diferencial: crearSplitWidget/splitToggle/
   splitGetData/splitPreview se movieron TAL CUAL (misma firma, mismos
   nombres globales) — los módulos externos (mesada.js, encargos.js,
   prestado.js) que llaman a estas funciones por nombre no necesitan
   ningún cambio de su lado.

   Lo único que sí se tocó es splitAgregarRow(): generaba una fila con
   onchange/oninput/onclick inline (el botón de borrar además mezclaba
   dos sentencias en un solo onclick). Como cada llamada crea UNA sola
   fila nueva vía document.createElement + innerHTML + appendChild (no
   reconstruye la lista entera cada vez, a diferencia de
   diffRenderPartes), alcanza con adjuntar los listeners una sola vez
   por fila, justo antes de insertarla — no hace falta re-adjuntar nada
   en renders posteriores.

   ── MÍNIMO 2 FILAS ─────────────────────────────────────────────
   Al activar el modo dividido siempre arrancan 2 filas (como ya
   pasaba). Ahora además esas filas (y cualquier otra mientras el
   total sea 2) no se pueden borrar: el botón de borrar se quita del
   layout (display:none, sin dejar hueco) y se deshabilita, y la
   grilla de la fila pasa de 3 a 2 columnas, todo desde
   splitActualizarBotones(). En cuanto hay una 3ª fila, TODAS quedan
   borrables de nuevo (botón visible, grilla de 3 columnas) — y si
   borrando se vuelve a caer a 2, el botón de las 2 restantes se
   vuelve a quitar. No importa cuáles 2 sean "las originales", la
   regla es sobre el conteo total de filas, no sobre filas marcadas.

   ── VALIDACIÓN: NO REPETIR CUENTA ENTRE FILAS ─────────────────────
   Se agregó splitOpcionesUsadas()/splitActualizarOpciones(): cada vez
   que una fila cambia de cuenta, se agrega una fila nueva o se borra
   una, se recalculan los <select> de TODAS las filas de esa instancia
   para sacar de cada uno las cuentas ya elegidas en las demás filas
   (dejando siempre disponible, en cada select, su propio valor actual
   más la opción vacía "elige cuenta"). Así no se puede repartir un
   mismo split dos veces sobre la misma cuenta (ej. 20 en Nequi y otros
   10 en Nequi otra vez) sin tener que tocar getFuentesFn ni el HTML de
   cada módulo — la exclusión se hace en runtime sobre las <option>
   que ya devuelve cfg.getFuentesFn.
   ═══════════════════════════════════════════════════════════════ */
import { exponerGlobales, exponerVariables } from './puente.js';
import { uid } from './estado.js';
import { opcionesCuenta } from './cuentas-fuentes.js';
import { parseMoney } from './persistencia.js';
import { toast } from './dialogos.js';
// Puente global (js/core/puente.js): las funciones se hoistean, así que quedan en window desde el principio.
exponerGlobales({ crearSplitWidget, splitCuentasValidas, splitToggle, splitAgregarRow, splitActualizarBotones, splitOpcionesUsadas, splitActualizarOpciones, splitReset, splitGetData, splitPreview });

export var _splitInstancias = _splitInstancias || {}; // `var`: cargarlo dos veces (tests con varios cargadores) no falla

// Devuelve la API completa de la instancia: { toggle, addRow, data, reset, preview }. Cada módulo la guarda en una constante
// (`const gastoVariableSplit = crearSplitWidget('gv', {...})`) y llama `gastoVariableSplit.toggle()` / `gastoVariableSplit.data()`, en vez de escribir (y registrar) 4–5
// envoltorios de una línea por instancia. Las instancias que aún tienen los envoltorios de siempre siguen funcionando igual: las funciones
// `splitToggle(instanciaId)` & co. no cambiaron.
// `cfg.fuentes` (declarativo, A2): objeto —o función que lo devuelve, para lo que cambia con la pantalla— con las opciones de
// opcionesCuenta(); reemplaza a `getFuentesFn` escrito a mano. `getFuentesFn` sigue valiendo para casos especiales.
export function crearSplitWidget(instanciaId, cfg){
  if (!cfg.getFuentesFn && cfg.fuentes) {
    const decl = cfg.fuentes;
    cfg.getFuentesFn = sel => opcionesCuenta({ ...(typeof decl === 'function' ? decl() : decl), selectedVal: sel });
  }
  _splitInstancias[instanciaId] = cfg;
  return {
    instanciaId,
    toggle: () => splitToggle(instanciaId),
    addRow: () => splitAgregarRow(instanciaId),
    data: () => splitGetData(instanciaId),
    reset: () => splitReset(instanciaId),
    preview: () => splitPreview(instanciaId),
  };
}

// Cuántas cuentas distintas ofrece la instancia: las <option> con valor que devuelve cfg.getFuentesFn.
// El motor no sabe de filtros (cada módulo decide qué cuentas valen para su sheet), así que cuenta lo
// que ese sheet ofrece de verdad. Es el tope de filas y el requisito (mínimo 2) para poder dividir.
export function splitCuentasValidas(instanciaId){
  const cfg = _splitInstancias[instanciaId]; if(!cfg) return 0;
  const tmp = document.createElement('select');
  tmp.innerHTML = cfg.getFuentesFn('');
  return Array.from(tmp.options).filter(o => o.value).length;
}

export function splitToggle(instanciaId){
  const cfg = _splitInstancias[instanciaId]; if(!cfg) return;
  const modo = !cfg.getModo();
  // Dividir pide al menos dos cuentas distintas: con una sola no hay nada que repartir.
  if(modo && splitCuentasValidas(instanciaId) < 2){ toast('Necesitas al menos dos cuentas para dividir', 'err'); return; }
  cfg.setModo(modo);
  const simple = document.getElementById(cfg.simpleId);
  const split  = document.getElementById(cfg.splitId);
  if(simple) simple.style.display = modo ? 'none' : '';
  if(split)  split.style.display  = modo ? '' : 'none';
  const btn = document.getElementById(cfg.toggleId);
  if(btn){
    btn.textContent   = modo ? 'Una sola cuenta' : 'Dividir';
    btn.style.background  = modo ? 'rgba(var(--amber-rgb),.1)' : 'rgba(var(--accent-rgb),.1)';
    btn.style.borderColor = modo ? 'rgba(var(--amber-rgb),.3)' : 'rgba(var(--accent-rgb),.3)';
    btn.style.color       = modo ? 'var(--amber)' : 'var(--accent)';
  }
  const rows = document.getElementById(cfg.rowsId);
  if(modo && rows && rows.children.length===0){
    splitAgregarRow(instanciaId);
    splitAgregarRow(instanciaId);
  }
  splitActualizarBotones(instanciaId);
  cfg.onPreview && cfg.onPreview();
}

export function splitAgregarRow(instanciaId){
  const cfg = _splitInstancias[instanciaId]; if(!cfg) return;
  const container = document.getElementById(cfg.rowsId);
  if(!container) return;
  // Tope: una fila por cuenta disponible (la misma cuenta no se puede elegir dos veces).
  if(container.children.length >= splitCuentasValidas(instanciaId)){ toast('Ya usaste todas las cuentas disponibles', 'err'); return; }
  const id = 'spr_'+uid();
  const div = document.createElement('div');
  div.id = id;
  div.className = 'split-fila';
  div.innerHTML = `
    <div class="select-wrap"><select class="split-select">${cfg.getFuentesFn('')}</select></div>
    <input type="text" inputmode="decimal" placeholder="monto" class="money-input split-monto">
    <button type="button" class="split-quitar">
      <svg aria-hidden="true" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
    </button>`;

  // onchange/oninput/onclick no pasan por Events (solo despacha clicks con
  // data-action) — como cada fila se crea UNA vez y no se reconstruye, alcanza
  // con adjuntar los listeners acá mismo, antes de insertar la fila en el DOM.
  const sel = div.querySelector('select');
  const inp = div.querySelector('input');
  const btn = div.querySelector('button');
  if (sel) sel.addEventListener('change', () => { splitActualizarOpciones(instanciaId); splitPreview(instanciaId); });
  if (inp) inp.addEventListener('input', () => splitPreview(instanciaId));
  if (btn) btn.addEventListener('click', () => {
    // Guarda de más: aunque el botón queda deshabilitado/oculto en <=2
    // filas (ver splitActualizarBotones), no confiamos solo en el CSS.
    if (container.children.length <= 2) return;
    div.remove();
    splitActualizarOpciones(instanciaId);
    splitActualizarBotones(instanciaId);
    splitPreview(instanciaId);
  });

  container.appendChild(div);
  // la fila nueva entra con la cuenta en blanco, pero de todos modos se
  // resincroniza acá para que respete cualquier cuenta ya usada en las
  // filas existentes (por si getFuentesFn cambia entre llamadas).
  splitActualizarOpciones(instanciaId);
  splitActualizarBotones(instanciaId);
}

// Con el total de filas de la instancia en 2 (el mínimo), el botón de borrar
// de CADA fila desaparece del layout por completo (display:none) y la grilla
// pasa a 2 columnas (cuenta + monto) — así no queda un hueco vacío de 28px
// (+ gap) a la derecha del input. En cuanto hay 3 o más filas, el botón vuelve
// y la grilla a 3 columnas. Se llama tras cualquier alta o baja de fila.
export function splitActualizarBotones(instanciaId){
  const cfg = _splitInstancias[instanciaId]; if(!cfg) return;
  const rows = document.getElementById(cfg.rowsId);
  if(!rows) return;
  const puedeBorrar = rows.children.length > 2;
  for(const row of rows.children){
    row.style.gridTemplateColumns = puedeBorrar ? '1fr auto auto' : '1fr auto';
    const btn = row.querySelector('button');
    if(!btn) continue;
    btn.disabled = !puedeBorrar;
    btn.style.display = puedeBorrar ? 'flex' : 'none';
  }
}

// Devuelve las cuentas (values) ya elegidas en las filas de la instancia,
// excluyendo la fila que se pasa en rowExcluir (para no autobloquearse).
export function splitOpcionesUsadas(instanciaId, rowExcluir){
  const cfg = _splitInstancias[instanciaId]; if(!cfg) return [];
  const rows = document.getElementById(cfg.rowsId);
  if(!rows) return [];
  const usadas = [];
  for(const row of rows.children){
    if(row === rowExcluir) continue;
    const sel = row.querySelector('select');
    if(sel && sel.value) usadas.push(sel.value);
  }
  return usadas;
}

// Reconstruye el <select> de cada fila quitando las cuentas que ya estén
// elegidas en OTRA fila de la misma instancia, conservando siempre la
// opción vacía ("elige cuenta") y el valor propio de cada fila.
export function splitActualizarOpciones(instanciaId){
  const cfg = _splitInstancias[instanciaId]; if(!cfg) return;
  const rows = document.getElementById(cfg.rowsId);
  if(!rows) return;
  for(const row of rows.children){
    const sel = row.querySelector('select');
    if(!sel) continue;
    const valorActual = sel.value;
    const usadasEnOtras = splitOpcionesUsadas(instanciaId, row);
    sel.innerHTML = cfg.getFuentesFn(valorActual);
    for(const opt of Array.from(sel.options)){
      if(opt.value && usadasEnOtras.includes(opt.value) && opt.value !== valorActual){
        opt.remove();
      }
    }
    sel.value = valorActual;
  }
}

// Devuelve un widget a su estado base: modo simple, sin filas, botón "Dividir".
// Se usa al reabrir un sheet (para que no quede un split viejo de la vez anterior).
export function splitReset(instanciaId){
  const cfg = _splitInstancias[instanciaId]; if(!cfg) return;
  cfg.setModo(false);
  const simple = document.getElementById(cfg.simpleId);
  const split  = document.getElementById(cfg.splitId);
  const rows   = document.getElementById(cfg.rowsId);
  const btn    = document.getElementById(cfg.toggleId);
  if(simple) simple.style.display = '';
  if(split)  split.style.display  = 'none';
  if(rows)   rows.innerHTML = '';
  if(btn){
    btn.textContent = 'Dividir';
    btn.style.background  = 'rgba(var(--accent-rgb),.1)';
    btn.style.borderColor = 'rgba(var(--accent-rgb),.3)';
    btn.style.color       = 'var(--accent)';
  }
}

export function splitGetData(instanciaId){
  const cfg = _splitInstancias[instanciaId]; if(!cfg) return [];
  const rows = document.getElementById(cfg.rowsId);
  if(!rows) return [];
  const result = [];
  for(const row of rows.children){
    const sel = row.querySelector('select');
    const inp = row.querySelector('input');
    const fuente = sel ? sel.value : '';
    const monto = parseMoney(inp ? inp.value : '') || 0;
    if(monto>0) result.push({fuente,monto});
  }
  return result;
}

export function splitPreview(instanciaId){
  const cfg = _splitInstancias[instanciaId]; if(!cfg) return;
  cfg.onPreview && cfg.onPreview();
}
