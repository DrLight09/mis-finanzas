// js/core/navegacion.js
//
// Navegación: pila de hojas (openSheet/closeSheet) y cambio de pantalla (showScreen), con carga bajo demanda de las pantallas lazy
// (Loader). Esta es la ÚNICA pieza que conoce el ciclo; lo que cada hoja o pantalla hace al abrirse lo registra su módulo dueño:
//   · Ui.hoja(id, fn, {fase})     al abrir la hoja `id`;
//   · Ui.pantalla(nombre, fn)     cuando showScreen(nombre) terminó (re-pintar la lista, resetear un detalle…).
// Ver js/core/ui.js. Módulo ES, después del núcleo y antes de los módulos que llaman openSheet/showScreen.

import { exponerGlobales, exponerVariables } from './puente.js';
import { Ui } from './ui.js';
import { toast } from './dialogos.js';
// Puente global (js/core/puente.js): las funciones se hoistean, así que quedan en window desde el principio.
exponerGlobales({ _sheetAccesible, _sheetFondoInerte, openSheet, closeSheet, showScreen, _showScreenLoading, _hideScreenLoading });

/* ── Sheet stack manager ────────────────────────────────────────────────────
   Permite apilar sheets: cuando se abre uno sobre otro, el anterior se
   "empuja" hacia atrás con escala+opacidad reducida. Al cerrar el superior,
   el anterior recupera el foco automáticamente.
   ─────────────────────────────────────────────────────────────────────── */
export const _sheetStack = [];

// Accesibilidad de las hojas (sheets). Se hace aquí, una vez por hoja, en vez de repetirlo en las ~150 hojas del HTML:
//  · la hoja es un diálogo modal con nombre (el de su .sheet-title) para los lectores de pantalla;
//  · al abrir, el foco entra a la hoja (si ningún campo lo tomó ya) y al cerrar vuelve a lo que lo tenía, para que quien navega con teclado
//    no pierda el lugar. No se devuelve a un campo de texto: en el celular eso volvería a abrir el teclado.
export const _sheetOrigenFoco = {};
export function _sheetAccesible(overlay, id){
  const hoja = overlay.querySelector('.sheet');
  if(!hoja) return null;
  if(!hoja.hasAttribute('role')){
    hoja.setAttribute('role', 'dialog');
    hoja.setAttribute('aria-modal', 'true');
    hoja.setAttribute('tabindex', '-1');
    const titulo = hoja.querySelector('.sheet-title');
    if(titulo && !hoja.hasAttribute('aria-label')){
      if(!titulo.id) titulo.id = 'sheet-' + id + '-titulo';
      hoja.setAttribute('aria-labelledby', titulo.id);
    }
  }
  return hoja;
}

// Fondo inerte (M-18). Mientras haya una hoja abierta, lo que queda detrás (cabecera, menús, pantalla, barra de navegación y las hojas que ya
// están «al fondo» de la pila) no recibe foco ni toques y los lectores de pantalla no lo leen: con Tab no se sale de la hoja hacia el fondo.
// Se calcula del DOM (hojas con `.open`), no de _sheetStack, porque algunas hojas de Personas y Plata comprometida se abren con classList sin
// pasar por openSheet. Quedan fuera a propósito: #toast-container (los avisos tienen que anunciarse con la hoja abierta), el diálogo propio
// (#dialog-overlay), #del-account-overlay y la hoja de arriba. Solo se quita el `inert` que puso esta función.
const _FONDO_INERTE = '.app > .menu-lateral, .app > .header, .app > .ix-busqueda-overlay, .app > #scrollArea, .app > footer, .app > .bienvenida';
const _inertePuestoPorHojas = new Set();
export function _sheetFondoInerte(){
  const abiertas = Array.from(document.querySelectorAll('.overlay[id^="sheet-"].open'));
  const objetivos = abiertas.length
    ? Array.from(document.querySelectorAll(_FONDO_INERTE)).concat(abiertas.filter(el => el.classList.contains('sheet-background')))
    : [];
  _inertePuestoPorHojas.forEach(el => { if(objetivos.indexOf(el) === -1){ el.removeAttribute('inert'); _inertePuestoPorHojas.delete(el); } });
  objetivos.forEach(el => { if(!el.hasAttribute('inert')){ el.setAttribute('inert', ''); _inertePuestoPorHojas.add(el); } });
}

export function openSheet(id){
  // Antes de que la persona decida algo (registrar un abono, un gasto…) se relee la nube sin esperar: si otro dispositivo ya lo registró y este
  // no se enteró (canal suspendido, red caída un rato), llega ahora y no se registra dos veces. Tiene su propio freno de 3 s y no bloquea la hoja.
  if (typeof window._refrescarDesdeServidor === 'function') window._refrescarDesdeServidor();
  // Ganchos registrados por los módulos (Ui.hoja, fase 'antes'). Si alguno devuelve false, la hoja no se abre.
  if(Ui.antesDeAbrirHoja(id)===false) return;
  // Si ya estaba en la pila, sacarlo para reposicionarlo al tope
  const _ssExist = _sheetStack.indexOf(id);
  if(_ssExist !== -1) _sheetStack.splice(_ssExist, 1);
  // Empujar el sheet actual hacia atrás (escala + opacidad reducida)
  if(_sheetStack.length > 0){
    const _ssPrevId = _sheetStack[_sheetStack.length - 1];
    const _ssPrevEl = document.getElementById('sheet-' + _ssPrevId);
    if(_ssPrevEl) _ssPrevEl.classList.add('sheet-background');
  }
  _sheetStack.push(id);
  const _ssEl = document.getElementById('sheet-' + id);
  let _ssHoja = null;
  if(_ssEl){
    _ssHoja = _sheetAccesible(_ssEl, id);
    if(!_ssEl.classList.contains('open')) _sheetOrigenFoco[id] = document.activeElement; // si ya estaba abierta (se reposiciona) se conserva el origen
    _ssEl.classList.add('open'); _ssEl.classList.remove('sheet-background');
  }
  Ui.despuesDeAbrirHoja(id);
  _sheetFondoInerte();
  if(_ssHoja && !_ssHoja.contains(document.activeElement)) { try { _ssHoja.focus({ preventScroll: true }); } catch(_) {} }
}

export function closeSheet(id){
  const _csEl = document.getElementById('sheet-' + id);
  if(_csEl){
    // Si el foco (y con él el teclado) está dentro del sheet que se cierra, soltarlo
    // de forma explícita: así el teclado se cierra siempre a la vez que el sheet y
    // no depende de cuándo decida el navegador limpiar el foco de un nodo oculto.
    const _csElementoActivo = document.activeElement;
    if(_csElementoActivo && _csElementoActivo !== document.body && _csEl.contains(_csElementoActivo) && typeof _csElementoActivo.blur === 'function') _csElementoActivo.blur();
    _csEl.classList.remove('open'); _csEl.classList.remove('sheet-background');
  }
  // Quitar de la pila
  const _csIdx = _sheetStack.indexOf(id);
  if(_csIdx !== -1) _sheetStack.splice(_csIdx, 1);
  // Restaurar el sheet anterior si queda alguno en la pila
  if(_sheetStack.length > 0){
    const _csPrevId = _sheetStack[_sheetStack.length - 1];
    const _csPrevEl = document.getElementById('sheet-' + _csPrevId);
    if(_csPrevEl){ _csPrevEl.classList.remove('sheet-background'); }
  }
  _sheetFondoInerte(); // antes de devolver el foco: el origen puede estar en el fondo que acaba de volver a ser interactivo
  const _csOrigen = _sheetOrigenFoco[id]; delete _sheetOrigenFoco[id];
  if(_csOrigen && _csOrigen !== document.body && document.contains(_csOrigen) && typeof _csOrigen.focus === 'function'
     && !/^(INPUT|TEXTAREA|SELECT)$/.test(_csOrigen.tagName)) { try { _csOrigen.focus({ preventScroll: true }); } catch(_) {} }
}

export function showScreen(name){
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(b=>b.classList.remove('active'));
  document.getElementById('screen-'+name).classList.add('active');
  const navEl=document.getElementById('nav-'+name);
  if(navEl)navEl.classList.add('active');
  document.querySelectorAll('.menu-lateral-item').forEach(b=>b.classList.toggle('active',b.dataset.screen===name)); // menú lateral de PC
  document.getElementById('scrollArea').scrollTop=0;
  // Carga bajo demanda (docs/auditoria-tecnica.md #4, fase 1 de la
  // modularización — piloto: solo Alcancía por ahora, ver
  // js/core/lazy-loader.js). Si "name" es una pantalla lazy y todavía
  // no cargó, mostrar un estado de carga breve y volver a llamar a
  // showScreen(name) una vez que el script termine de bajar — así
  // cubre tanto a los módulos que se integran con una rama if(name===X)
  // acá abajo (Mesada, Encargos, ...) como a los que se integran
  // parchando showScreen() ellos mismos al cargar (Alcancía): en
  // cualquiera de los dos casos, volver a invocar showScreen(name)
  // desde cero dispara el camino correcto, sin que este archivo tenga
  // que saber cuál de los dos patrones usa cada módulo.
  if (typeof Loader !== 'undefined' && Loader.GROUPS[name] && !Loader.isLoaded(name)) {
    _showScreenLoading(name);
    Loader.ensure(name).then(() => {
      _hideScreenLoading(name);
      showScreen(name);
    }).catch(err => {
      _hideScreenLoading(name);
      toast('No se pudo cargar esta sección. Revisa tu conexión.', 'err');
      console.error('[Loader]', err);
    });
    return;
  }

  // Lo que cada pantalla hace al mostrarse lo registran sus módulos con Ui.pantalla().
  Ui.alMostrarPantalla(name);
}

// Estado de carga mínimo mientras se descarga el script de una pantalla
// lazy: un texto centrado, insertado/quitado del contenedor de la propia
// pantalla. A propósito no es más elaborado (spinner, skeleton) — con un
// solo grupo en el piloto (Alcancía, ~14 KiB) la descarga es rápida en la
// enorme mayoría de las conexiones; si el piloto se extiende a módulos más
// pesados (Cuentas, Encargos) vale la pena revisar si esto sigue alcanzando.
// Al acercar el cursor o apoyar el dedo en un botón de pantalla (menú lateral o barra de abajo) se empieza a bajar su código: cuando llega
// el toque ya está listo y casi nunca se ve el esqueleto. No repite pedidos (Loader.ensure comparte la descarga en curso).
function _precargarPorIntencion(e) {
  const boton = e.target && e.target.closest && e.target.closest('[data-screen]');
  const nombre = boton && boton.dataset.screen;
  if (!nombre || typeof Loader === 'undefined' || !Loader.GROUPS[nombre] || Loader.isLoaded(nombre)) return;
  Loader.ensure(nombre).catch(() => {}); // si falla, showScreen() muestra el aviso al abrirla
}
document.addEventListener('pointerover', _precargarPorIntencion, { passive: true });
document.addEventListener('touchstart', _precargarPorIntencion, { passive: true });

export function _showScreenLoading(name) {
  const scr = document.getElementById('screen-' + name);
  if (!scr || scr.querySelector('.screen-loading')) return;
  // Un esqueleto con la forma de la pantalla (columnas en PC, tarjetas apiladas en celular) en vez de un texto suelto: se ve igual que la
  // carga de Inicio y no «salta» al aparecer el contenido. Los bloques son decorativos; el lector de pantalla oye solo «Cargando».
  const el = document.createElement('div');
  el.className = 'screen-loading';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-label', 'Cargando');
  const bloques = ['lista', 'centro', 'detalle'];
  el.innerHTML = bloques.map(b => '<div class="esqueleto-bloque esqueleto-' + b + '" aria-hidden="true"><i></i><i></i><i></i><i></i></div>').join('');
  scr.appendChild(el);
}
export function _hideScreenLoading(name) {
  const scr = document.getElementById('screen-' + name);
  const el = scr && scr.querySelector('.screen-loading');
  if (el) el.remove();
}

// Puente global (js/core/puente.js): constantes y clases ya inicializadas, y variables que otros archivos leen por nombre.
exponerGlobales({ _sheetStack, _sheetOrigenFoco });
