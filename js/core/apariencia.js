// Apariencia que elige cada persona (S.apariencia): forma de la barra de abajo. Las mismas tarjetas de
// elección se usan en Configuración y en la Bienvenida; quien las pinta registra la acción `apariencia:barra`.
import { exponerGlobales } from './puente.js';
import { S } from './estado.js';
import { Events } from './events.js';
import { html, raw } from './html-tag.js';
import { save } from './persistencia.js';
import { refresh } from './refresh.js';
import { applyModulos } from './modulos-activos.js';
exponerGlobales({ htmlApariencia, elegirApariencia });

export function elegirApariencia(clave, valor){
  S.apariencia = { ...(S.apariencia || {}), [clave]: valor };
  save(); refresh(); applyModulos();
  document.querySelectorAll('[data-apariencia="' + clave + '"]').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.valor === valor));
  });
  document.querySelectorAll('.apar-grupo-barra').forEach(g => { g.dataset.barra = valor; });
}

// Iconos de línea de la vista previa (mismo trazo que la barra de la app).
const _P = {
  inicio: '<path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H5a1 1 0 01-1-1z"/><rect x="9" y="13" width="6" height="8" rx="1"/>',
  cuentas: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M7 15h3"/>',
  gastos: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  prestado: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.2a3.2 3.2 0 010 5.6M18.5 14.3c1.6.8 2.5 2.7 2.5 5.7"/>',
  mas: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  nuevo: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
};
const _i = (n, tam = 20, trazo = 1.8) => raw(`<svg aria-hidden="true" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${trazo}" stroke-linecap="round" stroke-linejoin="round">${_P[n]}</svg>`);
const _item = (n, texto, on) => html`<span class="apar-item${on ? ' on' : ''}">${_i(n)}<span>${texto}</span></span>`;
const _boton = (grande) => html`<span class="${grande ? 'apar-mas-grande' : 'apar-mas-centro'}">${_i('nuevo', 22, 2.4)}</span>`;

// Tarjeta de elección: dibujo pequeño de la barra, nombre y nota, y un círculo que se marca al elegirla.
const _opcion = (clave, valor, actual, nombre, nota, dibujo) => html`<button type="button" class="apar-opcion" data-apariencia="${clave}" data-valor="${valor}" aria-pressed="${String(actual === valor)}" ${raw(Events.attr('apariencia:barra', valor))}><span class="apar-dibujo" aria-hidden="true">${dibujo}</span><span class="apar-pie"><span class="apar-textos"><span class="apar-nombre">${nombre}</span><span class="apar-nota">${nota}</span></span><span class="apar-radio" aria-hidden="true">${_i('check', 12, 3.2)}</span></span></button>`;
const _dibCentro = html`<span class="apar-mini-barra"><i class="on"></i><i></i><b>${_i('nuevo', 12, 3)}</b><i></i><i></i></span>`;
const _dibFlot = html`<span class="apar-mini-flot">${_i('nuevo', 12, 3)}</span><span class="apar-mini-barra"><i class="on"></i><i></i><i></i><i></i><i></i></span>`;

// «Así queda»: Inicio con la barra como la verá la persona; la vista cambia con data-barra del grupo (ver elegirApariencia).
const _vistaPrevia = () => html`<div class="apar-previa"><span class="apar-previa-rotulo">Así queda</span>
  <div class="apar-marco"><b class="apar-marco-titulo">Inicio</b>
    <span class="apar-vista apar-vista-centro"><span class="apar-mas-cabecera">${_i('mas')}<span>Más</span></span></span>
    <span class="apar-vista apar-vista-flotante apar-flotante-btn">${_i('nuevo', 22, 2.4)}</span>
    <span class="apar-barra apar-vista-centro">${_item('inicio', 'Inicio', true)}${_item('cuentas', 'Cuentas')}${_boton(true)}${_item('gastos', 'Gastos')}${_item('prestado', 'Prestado')}</span>
    <span class="apar-barra apar-vista-flotante">${_item('inicio', 'Inicio', true)}${_item('cuentas', 'Cuentas')}${_item('gastos', 'Gastos')}${_item('prestado', 'Prestado')}${_item('mas', 'Más')}</span>
  </div></div>`;

export function htmlApariencia(){
  const a = S.apariencia || {};
  const barra = a.barra || 'centro';
  return html`<div class="apar-grupo apar-grupo-barra" data-barra="${barra}"><div class="apar-titulo">Barra de abajo (en el celular)</div><div class="apar-opciones">${_opcion('barra', 'centro', barra, '+ al centro', '«Más» arriba', _dibCentro)}${_opcion('barra', 'flotante', barra, 'Botón flotante', '«Más» abajo', _dibFlot)}</div>${_vistaPrevia()}</div>`;
}

Events.registerAll('apariencia', {
  barra: v => elegirApariencia('barra', v),
});
