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
import { Libro, cuentasActivas, esCuentaAhorro, fuenteDeCuenta, getSaldoFuente, subcuentasDeCuenta } from '../core/cuentas-fuentes.js';
import { ahorroAplicarTasaEscrita, ahorroTasaConfigurada } from '../core/rendimiento.js';
import { SECCIONES, seccionActiva, seccionConDatos } from '../core/secciones.js';
import { htmlApariencia } from '../core/apariencia.js';
import { leerPin } from '../core/pin-seguridad.js';
import { huellaDisponible, huellaActivada, huellaCredencial } from '../core/pin-huella.js';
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
// Iconos de línea de la bienvenida (mismo trazo que el menú). Cada uno va en una caja tintada: `tono` elige el color.
const _TRAZOS = {
  inicio: '<path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H5a1 1 0 01-1-1z"/><rect x="9" y="13" width="6" height="8" rx="1"/>',
  cartera: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M7 15h3"/>',
  alerta: '<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17.2v.1"/>',
  pulso: '<path d="M3 12h4l3 8 4-16 3 8h4"/>',
  recibo: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  personas: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.2a3.2 3.2 0 010 5.6M18.5 14.3c1.6.8 2.5 2.7 2.5 5.7"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  cuadros: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  ojo: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  ojoOculto: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/>',
  tarjeta: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>',
  caja: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  musica: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  candado: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  huella: '<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10.5 18h3"/>',
  derecha: '<path d="M9 5l7 7-7 7"/>',
  campana: '<path d="M6 17V11a6 6 0 0112 0v6l1.5 2h-15z"/><path d="M10 21h4"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  equis: '<path d="M6 6l12 12M18 6L6 18"/>',
  atras: '<path d="M15 5l-7 7 7 7"/>',
};
const _svg = (nombre, tam = 20, trazo = 1.8) => raw(`<svg aria-hidden="true" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${trazo}" stroke-linecap="round" stroke-linejoin="round">${_TRAZOS[nombre]}</svg>`);
const _ico = (nombre, tono) => html`<span class="bv-ico bv-ico-${tono}" aria-hidden="true">${_svg(nombre)}</span>`;
const _marca = () => html`<span class="bv-marca" aria-hidden="true"><img src="icons/logo.svg" alt="" width="64" height="64"></span>`;
const _btn = (accion, texto, clase, arg) => html`<button type="button" class="${clase}" ${raw(Events.attr(accion, ...(arg === undefined ? [] : [arg])))}>${texto}</button>`;
const _titulo = (t, sub) => html`<div class="bv-encabezado"><h1 class="bv-titulo" tabindex="-1">${t}</h1><p class="bv-sub">${sub}</p></div>`;
const _texto = (nombre, nota) => html`<span class="bv-fila-txt"><span class="bv-fila-nombre">${nombre}</span><span class="bv-fila-nota">${nota}</span></span>`;
const _fila = (nombre, nota, icono, tono) => html`<div class="bv-fila">${_ico(icono, tono)}${_texto(nombre, nota)}</div>`;
const _campo = (id, rotulo, ejemplo = '0', oculto = false) => html`<label class="bv-campo"><span class="${oculto ? 'bv-solo-lector' : ''}">${rotulo}</span><input type="text" inputmode="decimal" id="${id}" class="money-input" data-bv-campo value="${_borrador[id] || ''}" placeholder="${ejemplo}"></label>`;

function _pasoInicio(){
  return html`<div class="bv-centrado">${_marca()}${_titulo('Te damos la bienvenida', 'Toda tu plata en un solo lugar. Configurarla toma un momento.')}</div>
    <div class="bv-lista bv-lista-3">${_fila('Cuánto tienes', 'Tus cuentas, CDTs y préstamos en una sola cifra.', 'cartera', 'verde')}${_fila('Qué atender', 'Vencimientos, cobros y alertas, sin buscarlos.', 'alerta', 'ambar')}${_fila('Cómo vas', 'Salud financiera y proyección con tus datos.', 'pulso', 'azul')}</div>`;
}
function _pasoComo(){
  return html`${_titulo('Así funciona', 'Esto es lo que vas a encontrar.')}
    <div class="bv-lista bv-lista-3">${_fila('Inicio', 'Cuánto tienes, qué necesita atención y cómo vas.', 'inicio', 'verde')}${_fila('Cuentas', 'Tus bancos, billeteras y efectivo.', 'cartera', 'azul')}${_fila('Gastos', 'Variables y fijos, con sus vencimientos.', 'recibo', 'rojo')}${_fila('Prestado', 'Lo que te deben y lo que debes.', 'personas', 'ambar')}${_fila('Registrar (+)', 'Un gasto, una transferencia o plata que entra.', 'mas', 'verde')}${_fila('Más', 'Análisis, tarjetas, encargos, plata comprometida y alcancía.', 'cuadros', 'gris')}${_fila('Ocultar saldos', 'El ojo difumina los montos cuando no quieres que se vean.', 'ojo', 'azul')}</div>`;
}
function _pasoApariencia(){
  return html`${_titulo('Hazla a tu gusto', 'Puedes cambiarlo después en Configuración.')}${htmlApariencia()}`;
}

// Cuentas del catálogo (sin «Otra», que abre el formulario completo).
const _deCatalogo = id => cuentasActivas().filter(c => c.icono === id);
function _pasoCuentas(){
  // Arriba, las que faltan por sumar; abajo, las que ya están con su saldo (y una equis para quitar las del catálogo).
  const fichas = ICONOS_CUENTA.filter(i => i.id !== 'otro' && !_deCatalogo(i.id).length).map(i =>
    html`<button type="button" class="bv-banco" ${raw(Events.attr('bienvenida:banco', i.id))}>${renderIconoCustom({ icono: i.id, color: i.color, nombre: i.label }, 26, { catalogo: true })}<span>${i.label}</span><span class="bv-banco-mas" aria-hidden="true">${_svg('mas', 14, 2.2)}</span></button>`);
  const saldos = cuentasActivas().map(c => {
    const ahorro = esCuentaAhorro(c);
    const fuente = fuenteDeCuenta(c.id);
    const tieneSaldo = ahorro ? subcuentasDeCuenta(c.id).length > 0 : getSaldoFuente(fuente) !== 0;
    const quitar = ICONOS_CUENTA.some(i => i.id === c.icono && i.id !== 'otro' && i.id !== 'efectivo')
      ? html`<button type="button" class="bv-quitar" aria-label="Quitar ${c.nombre}" ${raw(Events.attr('bienvenida:banco', c.icono))}>${_svg('equis', 16, 2)}</button>` : '';
    const cab = html`<div class="bv-cuenta-cab">${renderIconoCustom(c, 34)}<span class="bv-cuenta-nombre">${c.nombre}</span>${tieneSaldo ? html`<span class="bv-cuenta-nota">Ya tiene saldo</span>` : quitar}</div>`;
    if(tieneSaldo) return html`<div class="bv-cuenta">${cab}</div>`;
    return html`<div class="bv-cuenta">${cab}<div class="bv-cuenta-campos${ahorro ? ' bv-con-tasa' : ''}">${_campo('bv-saldo-' + c.id, 'Saldo de ' + c.nombre, 'Saldo', true)}${ahorro ? _campo('bv-tasa-' + c.id, 'Tasa E.A. (%)', 'Tasa % E.A.', true) : ''}</div></div>`;
  });
  return html`<div class="bv-centrado-pc">${_titulo('Tus cuentas', 'Elige las que usas y pon lo que tienen hoy.')}
    <div class="bv-bancos">${fichas}<button type="button" class="bv-banco bv-banco-nueva" ${raw(Events.attr('bienvenida:otraCuenta'))}><span class="bv-banco-mas" aria-hidden="true">${_svg('mas', 14, 2.2)}</span><span>Nueva cuenta</span></button></div>
    <h2 class="bv-h2">Saldo inicial</h2><p class="bv-nota">Lo que ya tenían antes de usar la app. No cuenta como ingreso.</p>
    <div class="bv-lista bv-lista-3">${saldos}</div></div>`;
}

const _SECCION_ICONO = { tarjetas: ['tarjeta', 'rojo'], encargos: ['caja', 'verde'], comprometida: ['reloj', 'ambar'], alcancia: ['ojoOculto', 'morado'], mesada: ['calendario', 'azul'], spotify: ['musica', 'verde'] };
function _pasoSecciones(){
  return html`${_titulo('¿Qué vas a usar?', 'Activa solo lo que necesitas. Puedes cambiarlo después.')}
    <div class="bv-lista bv-lista-2">${SECCIONES.map(s => html`<button type="button" role="switch" class="bv-interruptor" aria-checked="${String(seccionActiva(s.id))}" ${raw(Events.attr('bienvenida:seccion', s.id))}>${_ico(..._SECCION_ICONO[s.id])}${_texto(s.nombre, s.sub)}<span class="bv-palanca" aria-hidden="true"></span></button>`)}</div>`;
}

const _bloque = (nombre, nota, filas, acciones, icono, tono) => html`<section class="bv-bloque"><div class="bv-bloque-cab">${_ico(icono, tono)}<div><h2 class="bv-h2">${nombre}</h2><p class="bv-nota">${nota}</p></div></div><div class="bv-filas">${filas}</div><div class="bv-acciones">${acciones}</div></section>`;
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
  const tarjetas = S.tarjetasCredito || [];
  if(seccionActiva('tarjetas')) bloques.push(_bloque('Tarjetas de crédito', tarjetas.length ? tarjetas.length + (tarjetas.length === 1 ? ' tarjeta' : ' tarjetas') : 'Cupo y lo que debes hoy.',
    tarjetas.map(tc => html`<button type="button" class="bv-dato bv-tarjeta" aria-label="Editar ${tc.nombre}" ${raw(Events.attr('bienvenida:tarjetaEditar', tc.id))}><span class="bv-fila-txt"><span class="bv-fila-nombre">${tc.nombre}</span><span class="bv-fila-nota">${tc.cupo ? 'Cupo ' + fmt(tc.cupo) : 'Sin cupo anotado'}</span></span><b>Debes ${fmt(tc.deuda || 0)}</b><span class="bv-chevron" aria-hidden="true">${_svg('derecha', 16, 2)}</span></button>`),
    _btn('bienvenida:tarjeta', '+ Agregar tarjeta', 'bv-enlace'), 'tarjeta', 'rojo'));
  bloques.push(_bloque('Prestado', 'Quién te debe y a quién le debes.', [_deudas(S.deudores, 'favor'), _deudas(S.misDeudas, 'contra')],
    [_btn('bienvenida:meDeben', '+ Me deben', 'bv-enlace'), _btn('bienvenida:yoDebo', '+ Yo debo', 'bv-enlace')], 'personas', 'ambar'));
  if(seccionActiva('encargos')) bloques.push(_bloque('Encargos', 'Plata ajena que ya estás guardando.',
    (S.encargos || []).map(e => html`<div class="bv-dato"><span>${e.nombre}</span></div>`),
    _btn('bienvenida:encargo', '+ Agregar encargo', 'bv-enlace'), 'caja', 'verde'));
  if(seccionActiva('mesada')) bloques.push(_bloque('Mesada de papás', 'Cuánto te da cada uno al mes.',
    html`<div class="bv-par">${_campo('bv-mesada-papa', 'Papá')}${_campo('bv-mesada-mama', 'Mamá')}</div>`, '', 'calendario', 'azul'));
  if(seccionActiva('spotify')) bloques.push(_bloque('Spotify compartido', (S.spotify?.integrantes || []).length ? (S.spotify.integrantes.length === 1 ? '1 integrante' : S.spotify.integrantes.length + ' integrantes') : 'Costo del plan e integrantes.',
    [_campo('bv-spotify', 'Costo mensual'), (S.spotify?.integrantes || []).map(i => html`<div class="bv-dato"><span>${window.spotifyNombreDe(i)}</span><b>${fmt(i.cuota || 0)}</b></div>`)],
    _btn('bienvenida:integrante', '+ Agregar persona', 'bv-enlace'), 'musica', 'verde'));
  return html`${_titulo('Déjalo listo', 'Carga lo que ya tienes hoy. Lo que no, lo agregas después.')}<div class="bv-bloques">${bloques}</div>`;
}

const _pushActivo = () => { try { return !!window._firebaseUser && localStorage.getItem('mf_push_ok') === window._firebaseUser.uid; } catch(_) { return false; } };
const _interruptor = (icono, tono, nombre, nota, activo, accion, fijo = false) => {
  const cuerpo = html`${_ico(icono, tono)}${_texto(nombre, nota)}<span class="bv-palanca" aria-hidden="true"></span>`;
  return fijo
    ? html`<div role="switch" aria-checked="${String(activo)}" aria-disabled="true" class="bv-interruptor">${cuerpo}</div>`
    : html`<button type="button" role="switch" aria-checked="${String(activo)}" class="bv-interruptor" data-action="${accion}">${cuerpo}</button>`;
};
function _pasoSeguridad(){
  const conPin = !!leerPin();
  const push = _pushActivo();
  const esIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const huella = huellaDisponible() ? _interruptor('huella', conPin ? 'azul' : 'gris', esIOS ? 'Face ID / Huella' : 'Huella dactilar',
    conPin ? 'Desbloquea la app con tu biometría en lugar del PIN.' : 'Primero activa el candado de pantalla.',
    conPin && huellaActivada() && !!huellaCredencial(), huellaActivada() ? 'pin:bioDisable' : 'pin:bioSetup', !conPin) : '';
  return html`${_titulo('Protege tu información', 'Todo esto es opcional.')}
    <div class="bv-lista">
      ${conPin ? _interruptor('candado', 'verde', 'Candado de pantalla', 'Pide un PIN de 4 dígitos cada vez que abres la app.', true, 'pin:disable') : _interruptor('candado', 'ambar', 'Candado de pantalla', 'Pide un PIN de 4 dígitos cada vez que abres la app.', false, 'pin:setNew')}
      ${huella}
      ${push ? _interruptor('campana', 'verde', 'Notificaciones', 'Avisos de Spotify, CDT y encargos por vencer.', true, '', true) : _interruptor('campana', 'ambar', 'Notificaciones', 'Avisos de Spotify, CDT y encargos por vencer.', false, 'notificaciones:activar')}
    </div>
    <p class="bv-nota">El candado no cifra tus datos: evita que alguien curiosee si toma tu teléfono.</p>`;
}

function _pasoListo(){
  const a = S.apariencia || {};
  const conPin = !!leerPin();
  const tarjeta = (icono, tono, rotulo, valor) => html`<div class="bv-resumen-card">${_ico(icono, tono)}<span class="bv-fila-txt"><span class="bv-fila-nota">${rotulo}</span><span class="bv-fila-nombre">${valor}</span></span></div>`;
  return html`<div class="bv-centrado bv-centrado-listo"><span class="bv-chulo" aria-hidden="true">${_svg('check', 30, 2.6)}</span>${_titulo('Todo listo', 'Puedes cambiar todo esto en Configuración.')}</div>
    <div class="bv-lista bv-lista-2 bv-resumen">
      ${tarjeta('cuadros', 'azul', 'Barra de abajo', a.barra === 'flotante' ? 'Botón flotante' : '+ al centro')}
      ${tarjeta('cartera', 'verde', 'Cuentas', cuentasActivas().map(c => c.nombre).join(', '))}
      ${tarjeta('caja', 'morado', 'Secciones activas', SECCIONES.filter(s => seccionActiva(s.id)).map(s => s.corto).join(', ') || 'Solo lo básico')}
      ${tarjeta('candado', conPin ? 'verde' : 'gris', 'Candado de pantalla', conPin ? 'Activado' : 'Desactivado')}
    </div>
    <p class="bv-nota bv-nota-listo">Empieza anotando tu primer gasto con el botón +.</p>`;
}

const _PINTORES = { inicio: _pasoInicio, como: _pasoComo, apariencia: _pasoApariencia, cuentas: _pasoCuentas, secciones: _pasoSecciones, cargar: _pasoCargar, seguridad: _pasoSeguridad, listo: _pasoListo };

export function renderBienvenida(){
  const el = _el();
  if(!el || el.hidden) return;
  const clave = PASOS[_paso];
  const numerado = _paso > 0 && clave !== 'listo';
  const total = PASOS.length - 2;
  const posicion = el.querySelector('.bv-cuerpo')?.dataset.paso === clave ? el.querySelector('.bv-cuerpo').scrollTop : 0;
  el.innerHTML = html`<aside class="bv-riel" aria-hidden="true"><div class="bv-riel-marca"><img src="icons/logo.svg" alt="" width="32" height="32"><span>Mis finanzas</span></div><ol>${NOMBRES.map((n, i) => html`<li class="${i === _paso ? 'actual' : i < _paso ? 'hecho' : ''}"><i>${i < _paso ? _svg('check', 13, 3) : i + 1}</i>${n}</li>`)}</ol></aside>
    <div class="bv-panel">
      ${numerado ? html`<div class="bv-barra"><div class="bv-barra-fila"><button type="button" class="bv-atras" aria-label="Volver" ${raw(Events.attr('bienvenida:atras'))}>${_svg('atras', 20, 2.2)}</button><span class="bv-paso">Paso ${_paso} de ${total}</span>${_btn('bienvenida:omitir', 'Omitir', 'bv-enlace')}</div><div class="bv-segmentos">${Array.from({ length: total }, (_, i) => html`<i class="${i < _paso ? 'on' : ''}"></i>`)}</div></div>` : ''}
      <div class="bv-cuerpo" data-paso="${clave}"><div class="bv-contenido">${_PINTORES[clave]()}</div></div>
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
      const subcuenta = { id: uid(), cuentaId: c.id, nombre: 'Cajita 1', cdts: [] };
      (S.subcuentas || (S.subcuentas = [])).push(subcuenta);
      Libro.hidratar(S);
      fuente = 'subcuenta:' + subcuenta.id;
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
  tarjetaEditar: id => window.abrirEditarTC(id),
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
// El PIN y las notificaciones se activan en otras pantallas: al terminar, el paso de Seguridad se repinta para mostrar «Activado».
window.addEventListener('seguridadcambio', () => renderBienvenida());
Refresh.registrar('bienvenida', () => {
  if(!document.activeElement?.matches?.('[data-bv-campo]')) renderBienvenida();
});
