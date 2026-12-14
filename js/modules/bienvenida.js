// Bienvenida (docs/guia-rediseno.md §10): pantalla completa de primer uso. No tiene formularios propios para tarjetas, préstamos,
// encargos ni Spotify: abre los de cada sección, así lo que se crea aquí es igual a lo que se crea después.
import { exponerGlobales } from '../core/puente.js';
import { S, fmt, hoy, uid } from '../core/estado.js';
import { Events } from '../core/events.js';
import { html, raw } from '../core/html-tag.js';
import { save, parseMoney } from '../core/persistencia.js';
import { refresh, Refresh } from '../core/refresh.js';
import { Loader } from '../core/lazy-loader.js';
import { applyModulos } from '../core/modulos-activos.js';
import { toast } from '../core/dialogos.js';
import { ICONOS_CUENTA, renderIconoCustom } from '../core/iconos-cuenta.js';
import { Libro, cuentasActivas, esCuentaAhorro, fuenteDeCuenta, getSaldoFuente, cajitasDeCuenta } from '../core/cuentas-fuentes.js';
import { ahorroAplicarTasaEscrita, ahorroTasaConfigurada } from '../core/nu-calc.js';
import { SECCIONES, seccionActiva, seccionConDatos } from '../core/secciones.js';
import { htmlApariencia } from '../core/apariencia.js';
import { leerPin } from '../core/pin-seguridad.js';
import { sinDatosPropios } from '../core/bienvenida-arranque.js';
exponerGlobales({ abrirBienvenida, cerrarBienvenida, renderBienvenida });

const PASOS = ['inicio','como','apariencia','cuentas','secciones','cargar','seguridad','listo'];
const NOMBRES = ['Bienvenida','Cómo funciona','Apariencia','Cuentas','Secciones','Déjalo listo','Seguridad','Listo'];
let _paso = 0;
let _borrador = {}; // lo escrito y aún no guardado, por id de campo: repintar no lo borra

const _el = () => document.getElementById('bienvenida');
const _fondo = () => document.querySelectorAll('.app > .menu-lateral, .app > .header, .app > #scrollArea, .app > footer');

export async function abrirBienvenida(){
  const el = _el();
  if(!el) return;
  await Promise.all(['cuentas','prestado','tarjetas','encargos','spotify','personas'].map(g => Loader.ensure(g).catch(() => {})));
  _paso = 0; _borrador = {};
  // Con datos cargados (p. ej. «Ver la bienvenida») no se toca lo que la persona ya eligió.
  if(!S.bienvenidaVista && !S.bienvenidaPendiente && sinDatosPropios()){
    // Persona nueva: las secciones arrancan como dice el registro (solo Tarjetas a la vista).
    S.modulos = { ...(S.modulos || {}), ...Object.fromEntries(SECCIONES.map(s => [s.id, s.porDefecto || seccionConDatos(s.id)])) };
    S.bienvenidaPendiente = true;
    save(); applyModulos();
  }
  el.hidden = false;
  document.body.classList.add('en-bienvenida');
  _fondo().forEach(n => n.setAttribute('inert', ''));
  renderBienvenida();
}

export function cerrarBienvenida(){
  S.bienvenidaVista = true;
  delete S.bienvenidaPendiente;
  save();
  _ocultar();
  applyModulos(); refresh();
}

// Quita la pantalla sin darla por terminada.
function _ocultar(){
  const el = _el();
  if(el){ el.hidden = true; el.innerHTML = ''; }
  document.body.classList.remove('en-bienvenida');
  _fondo().forEach(n => n.removeAttribute('inert'));
}

/* ---- piezas ---- */
const _btn = (accion, texto, clase, arg) => html`<button type="button" class="${clase}" ${raw(Events.attr(accion, ...(arg === undefined ? [] : [arg])))}>${texto}</button>`;
const _titulo = (t, sub) => html`<div class="bv-encabezado"><h1 class="bv-titulo" tabindex="-1">${t}</h1><p class="bv-sub">${sub}</p></div>`;
const _fila = (nombre, nota) => html`<div class="bv-fila"><span class="bv-fila-nombre">${nombre}</span><span class="bv-fila-nota">${nota}</span></div>`;
const _campo = (id, rotulo, ejemplo = '0') => html`<label class="bv-campo"><span>${rotulo}</span><input type="text" inputmode="decimal" id="${id}" class="money-input" data-bv-campo value="${_borrador[id] || ''}" placeholder="${ejemplo}"></label>`;

function _pasoInicio(){
  return html`${_titulo('Te damos la bienvenida', 'Toda tu plata en un solo lugar. Configurarla toma un momento.')}
    <div class="bv-lista">${_fila('Cuánto tienes', 'Tus cuentas, CDTs y préstamos en una sola cifra.')}${_fila('Qué atender', 'Vencimientos, cobros y alertas, sin buscarlos.')}${_fila('Cómo vas', 'Salud financiera y proyección con tus datos.')}</div>`;
}
function _pasoComo(){
  return html`${_titulo('Así funciona', 'Esto es lo que vas a encontrar.')}
    <div class="bv-lista">${_fila('Inicio', 'Cuánto tienes, qué necesita atención y cómo vas.')}${_fila('Cuentas', 'Tus bancos, billeteras y efectivo.')}${_fila('Gastos', 'Variables y fijos, con sus vencimientos.')}${_fila('Prestado', 'Lo que te deben y lo que debes.')}${_fila('Registrar (+)', 'Un gasto, una transferencia o plata que entra.')}${_fila('Más', 'Análisis, tarjetas, encargos, plata comprometida y alcancía.')}${_fila('Ocultar saldos', 'El ojo difumina los montos cuando no quieres que se vean.')}</div>`;
}
function _pasoApariencia(){
  return html`${_titulo('Hazla a tu gusto', 'Puedes cambiarlo después en Configuración.')}${htmlApariencia()}`;
}

// Cuentas del catálogo (sin «Otra», que abre el formulario completo).
const _deCatalogo = id => cuentasActivas().filter(c => c.icono === id);
function _pasoCuentas(){
  const tiles = ICONOS_CUENTA.filter(i => i.id !== 'otro').map(i => {
    const puesta = _deCatalogo(i.id).length > 0;
    return html`<button type="button" class="bv-banco" aria-pressed="${String(puesta)}" ${raw(Events.attr('bienvenida:banco', i.id))}>${renderIconoCustom({ icono: i.id, color: i.color, tipo: i.tipo, nombre: i.label }, 40)}<span>${i.label}</span></button>`;
  });
  const saldos = cuentasActivas().map(c => {
    const ahorro = esCuentaAhorro(c);
    const fuente = fuenteDeCuenta(c.id);
    const tieneSaldo = ahorro ? cajitasDeCuenta(c.id).length > 0 : getSaldoFuente(fuente) !== 0;
    if(tieneSaldo) return html`<div class="bv-cuenta">${renderIconoCustom(c, 34)}<span class="bv-cuenta-nombre">${c.nombre}</span><span class="bv-cuenta-nota">Ya tiene saldo</span></div>`;
    return html`<div class="bv-cuenta">${renderIconoCustom(c, 34)}<span class="bv-cuenta-nombre">${c.nombre}</span>${_campo('bv-saldo-' + c.id, 'Saldo de ' + c.nombre)}${ahorro ? _campo('bv-tasa-' + c.id, 'Tasa E.A. (%)', 'Ej: 9,25') : ''}</div>`;
  });
  return html`${_titulo('Tus cuentas', 'Elige las que usas y pon lo que tienen hoy.')}
    <div class="bv-bancos">${tiles}<button type="button" class="bv-banco" ${raw(Events.attr('bienvenida:otraCuenta'))}><span class="bv-banco-mas" aria-hidden="true">+</span><span>Otra</span></button></div>
    <h2 class="bv-h2">Saldo inicial</h2><p class="bv-nota">Lo que ya tenían antes de usar la app. No cuenta como ingreso.</p>
    <div class="bv-lista">${saldos}</div>`;
}

function _pasoSecciones(){
  return html`${_titulo('¿Qué vas a usar?', 'Activa solo lo que necesitas. Puedes cambiarlo después.')}
    <div class="bv-lista">${SECCIONES.map(s => html`<button type="button" role="switch" class="bv-interruptor" aria-checked="${String(seccionActiva(s.id))}" ${raw(Events.attr('bienvenida:seccion', s.id))}><span class="bv-fila"><span class="bv-fila-nombre">${s.nombre}</span><span class="bv-fila-nota">${s.sub}</span></span><span class="bv-palanca" aria-hidden="true"></span></button>`)}</div>`;
}

const _bloque = (nombre, nota, filas, acciones) => html`<section class="bv-bloque"><h2 class="bv-h2">${nombre}</h2><p class="bv-nota">${nota}</p>${filas}<div class="bv-acciones">${acciones}</div></section>`;
const _saldoDeuda = (d, dir) => dir === 'favor' ? window.getDeudorSaldo(d) : window.getMiDeudaSaldo(d);
function _deudas(lista, dir){
  return (lista || []).filter(d => !d.archivado).map(d => {
    const nombre = window.Personas.obtener(d.personaId)?.nombre || d.nombre || 'Persona';
    const saldo = _saldoDeuda(d, dir);
    return html`<div class="bv-dato"><span>${nombre} · ${dir === 'favor' ? 'te debe' : 'le debes'}</span>${saldo > 0 ? html`<b>${fmt(saldo)}</b>` : _btn(dir === 'favor' ? 'bienvenida:montoMeDeben' : 'bienvenida:montoYoDebo', 'Anotar monto', 'bv-enlace', d.id)}</div>`;
  });
}
function _pasoCargar(){
  const bloques = [];
  if(seccionActiva('tarjetas')) bloques.push(_bloque('Tarjetas de crédito', 'Cupo y lo que debes hoy.',
    (S.tarjetasCredito || []).map(tc => html`<div class="bv-dato"><span>${tc.nombre}</span><b>Debes ${fmt(tc.deuda || 0)}</b></div>`),
    _btn('bienvenida:tarjeta', '+ Agregar tarjeta', 'bv-enlace')));
  bloques.push(_bloque('Prestado', 'Quién te debe y a quién le debes.', [_deudas(S.deudores, 'favor'), _deudas(S.misDeudas, 'contra')],
    [_btn('bienvenida:meDeben', '+ Me deben', 'bv-enlace'), _btn('bienvenida:yoDebo', '+ Yo debo', 'bv-enlace')]));
  if(seccionActiva('encargos')) bloques.push(_bloque('Encargos', 'Plata ajena que ya estás guardando.',
    (S.encargos || []).map(e => html`<div class="bv-dato"><span>${e.nombre}</span></div>`),
    _btn('bienvenida:encargo', '+ Agregar encargo', 'bv-enlace')));
  if(seccionActiva('mesada')) bloques.push(_bloque('Mesada de papás', 'Cuánto te da cada uno al mes.',
    [_campo('bv-mesada-papa', 'Papá'), _campo('bv-mesada-mama', 'Mamá')], ''));
  if(seccionActiva('spotify')) bloques.push(_bloque('Spotify compartido', 'Costo del plan y quiénes pagan.',
    [_campo('bv-spotify', 'Costo mensual'), (S.spotify?.integrantes || []).map(i => html`<div class="bv-dato"><span>${window.spotifyNombreDe(i)}</span><b>${fmt(i.cuota || 0)}</b></div>`)],
    _btn('bienvenida:integrante', '+ Agregar persona', 'bv-enlace')));
  return html`${_titulo('Déjalo listo', 'Carga lo que ya tienes hoy. Lo que no, lo agregas después.')}${bloques}`;
}

function _pasoSeguridad(){
  const conPin = !!leerPin();
  return html`${_titulo('Protege tu información', 'Todo esto es opcional.')}
    <div class="bv-lista">
      <div class="bv-dato"><span class="bv-fila"><span class="bv-fila-nombre">Candado de pantalla</span><span class="bv-fila-nota">Un PIN de 4 dígitos al abrir la app.</span></span>${conPin ? html`<b>Activado</b>` : html`<button type="button" class="bv-enlace" data-action="pin:setNew">Activar</button>`}</div>
      <div class="bv-dato"><span class="bv-fila"><span class="bv-fila-nombre">Notificaciones</span><span class="bv-fila-nota">Avisos de Spotify, CDT y encargos por vencer.</span></span><button type="button" class="bv-enlace" data-action="notificaciones:activar">Activar</button></div>
    </div>
    <p class="bv-nota">El candado no cifra tus datos: evita que alguien curiosee si toma tu teléfono.</p>`;
}

function _pasoListo(){
  const a = S.apariencia || {};
  const dato = (n, v) => html`<div class="bv-dato"><span>${n}</span><b>${v}</b></div>`;
  return html`${_titulo('Todo listo', 'Puedes cambiar todo esto en Configuración.')}
    <div class="bv-lista">
      ${dato('Iconos de cuentas', a.iconosCuentas === 'iconos' ? 'Iconos' : 'Logos')}
      ${dato('Barra de abajo', a.barra === 'flotante' ? 'Botón flotante' : '+ al centro')}
      ${dato('Cuentas', cuentasActivas().map(c => c.nombre).join(', '))}
      ${dato('Secciones activas', SECCIONES.filter(s => seccionActiva(s.id)).map(s => s.corto).join(', ') || 'Solo lo básico')}
      ${dato('Candado de pantalla', leerPin() ? 'Activado' : 'Desactivado')}
    </div>`;
}

const _PINTORES = { inicio: _pasoInicio, como: _pasoComo, apariencia: _pasoApariencia, cuentas: _pasoCuentas, secciones: _pasoSecciones, cargar: _pasoCargar, seguridad: _pasoSeguridad, listo: _pasoListo };

export function renderBienvenida(){
  const el = _el();
  if(!el || el.hidden) return;
  const clave = PASOS[_paso];
  const numerado = _paso > 0 && clave !== 'listo';
  const total = PASOS.length - 2;
  const posicion = el.querySelector('.bv-cuerpo')?.dataset.paso === clave ? el.querySelector('.bv-cuerpo').scrollTop : 0;
  el.innerHTML = html`<ol class="bv-riel" aria-hidden="true">${NOMBRES.map((n, i) => html`<li class="${i === _paso ? 'actual' : i < _paso ? 'hecho' : ''}"><i>${i + 1}</i>${n}</li>`)}</ol>
    <div class="bv-panel">
      ${numerado ? html`<div class="bv-barra"><div class="bv-barra-fila">${_btn('bienvenida:atras', 'Volver', 'bv-enlace bv-atras')}<span>Paso ${_paso} de ${total}</span>${_btn('bienvenida:omitir', 'Omitir', 'bv-enlace')}</div><div class="bv-segmentos">${Array.from({ length: total }, (_, i) => html`<i class="${i < _paso ? 'on' : ''}"></i>`)}</div></div>` : ''}
      <div class="bv-cuerpo" data-paso="${clave}">${_PINTORES[clave]()}</div>
      <div class="bv-pie">
        ${_paso > 0 ? _btn('bienvenida:atras', 'Volver', 'bv-secundario bv-atras-pc') : ''}
        ${_btn('bienvenida:siguiente', _paso === 0 ? 'Empezar' : clave === 'listo' ? 'Ir a Inicio' : 'Continuar', 'bv-primario')}
        ${_paso === 0 ? _btn('bienvenida:importar', 'Importar un respaldo', 'bv-secundario') : ''}
      </div>
    </div>`;
  el.querySelector('.bv-cuerpo').scrollTop = posicion;
}

/* ---- guardar lo escrito ---- */
// Devuelve false si falta algo y hay que quedarse en el paso.
function _aplicarCuentas(){
  const pendientes = cuentasActivas().map(c => ({ c, saldo: parseMoney(_borrador['bv-saldo-' + c.id] || '') || 0, tasa: (_borrador['bv-tasa-' + c.id] || '').trim() }));
  const sinTasa = pendientes.find(p => p.saldo > 0 && esCuentaAhorro(p.c) && !p.tasa && !ahorroTasaConfigurada(p.c.id));
  if(sinTasa){ toast('Escribe la tasa E.A. de ' + sinTasa.c.nombre + ' para guardar su saldo (o bórralo y ponlo después).', 'err', 5000); return false; }
  for(const { c, saldo, tasa } of pendientes){
    if(tasa && ahorroAplicarTasaEscrita(c.id, tasa) === 'invalida'){ toast('La tasa de ' + c.nombre + ' no es válida.', 'err'); return false; }
    if(saldo <= 0) continue;
    let fuente = fuenteDeCuenta(c.id);
    if(esCuentaAhorro(c)){
      const cajita = { id: uid(), cuentaId: c.id, nombre: 'Cajita 1', cdts: [] };
      (S.cajitas || (S.cajitas = [])).push(cajita);
      Libro.hidratar(S);
      fuente = 'cajita:' + cajita.id;
    }
    window.registrarEntradaConApertura(fuente, saldo, hoy(), 'Saldo inicial', true);
    delete _borrador['bv-saldo-' + c.id];
  }
  return true;
}
function _aplicarCarga(){
  const anio = hoy().slice(0, 4);
  for(const p of ['papa', 'mama']){
    const v = parseMoney(_borrador['bv-mesada-' + p] || '') || 0;
    if(v > 0){ window._ensureMesadas(); S.mesadas[p].cuotas[anio] = v; }
  }
  const costo = parseMoney(_borrador['bv-spotify'] || '') || 0;
  if(costo > 0){ window._ensureSpotify(); S.spotify.costo = costo; }
  return true;
}

function _ir(n){
  _paso = Math.max(0, Math.min(PASOS.length - 1, n));
  renderBienvenida();
  _el()?.querySelector('.bv-titulo')?.focus({ preventScroll: true });
}

function _siguiente(){
  const clave = PASOS[_paso];
  if(clave === 'listo'){ cerrarBienvenida(); window.showScreen('inicio'); return; }
  if(clave === 'cuentas' && !_aplicarCuentas()) return;
  if(clave === 'cargar') _aplicarCarga();
  save(); refresh();
  _ir(_paso + 1);
}

// Tocar un banco lo agrega; volver a tocarlo lo quita, pero solo si nunca se usó. Efectivo es permanente.
function _banco(id){
  const puestas = _deCatalogo(id);
  if(!puestas.length){ window.crearCuentaDeCatalogo(id); }
  else if(id === 'efectivo'){ toast('Efectivo siempre está: es tu cuenta base.', 'info'); return; }
  else {
    const c = puestas[puestas.length - 1];
    if(!window.cuentaSePuedeEliminar(c.id)){ toast(c.nombre + ' ya tiene movimientos: se administra desde Cuentas.', 'info'); return; }
    S.cuentas = S.cuentas.filter(x => x.id !== c.id);
  }
  save(); refresh();
  renderBienvenida();
}

Events.registerAll('bienvenida', {
  siguiente: _siguiente,
  atras: () => _ir(_paso - 1),
  omitir: () => _ir(_paso + 1),
  // Solo se quita al elegir un archivo (cancelar el selector deja todo como estaba). Si la importación no llega a hacerse,
  // vuelve a salir al abrir la app, porque no se marca como terminada.
  importar: () => {
    const archivo = document.getElementById('importFileInput');
    if(!archivo) return;
    archivo.addEventListener('change', _ocultar, { once: true });
    archivo.click();
  },
  banco: _banco,
  otraCuenta: () => window.abrirNuevaCuenta(),
  seccion: id => {
    if(seccionActiva(id) && seccionConDatos(id)){ toast('Ya tiene datos guardados: no se puede ocultar.', 'err'); return; }
    S.modulos = { ...(S.modulos || {}), [id]: !seccionActiva(id) };
    save(); applyModulos(); renderBienvenida();
  },
  tarjeta: () => window.abrirNuevaTarjeta(),
  meDeben: () => window._abrirSheetNuevaPersona(),
  yoDebo: () => window._abrirSheetNuevaDeuda(),
  montoMeDeben: id => { window.abrirDeudor(id); window._abrirSheetNuevoPrestamo(); },
  montoYoDebo: id => { window.abrirMiDeuda(id); window._abrirMovimientoMiDeudaRecibido(); },
  encargo: () => window.abrirNuevoEncargo(),
  integrante: () => window.openSheet('spotify'),
});

document.addEventListener('input', e => {
  if(e.target?.matches?.('[data-bv-campo]')) _borrador[e.target.id] = e.target.value;
});
// Al guardar en el formulario de una sección, el resumen se repinta solo (nunca mientras se escribe en un campo de aquí).
Refresh.registrar('bienvenida', () => {
  if(!document.activeElement?.matches?.('[data-bv-campo]')) renderBienvenida();
});
