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
}

const _opcion = (clave, valor, actual, nombre, nota) => html`<button type="button" class="apar-opcion" data-apariencia="${clave}" data-valor="${valor}" aria-pressed="${String(actual === valor)}" ${raw(Events.attr('apariencia:barra', valor))}><span class="apar-dibujo apar-dibujo-${valor}" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="apar-nombre">${nombre}</span><span class="apar-nota">${nota}</span></button>`;

export function htmlApariencia(){
  const a = S.apariencia || {};
  const barra = a.barra || 'centro';
  return html`<div class="apar-grupo apar-grupo-barra"><div class="apar-titulo">Barra de abajo (en el celular)</div><div class="apar-opciones">${_opcion('barra', 'centro', barra, '+ al centro', '«Más» arriba')}${_opcion('barra', 'flotante', barra, 'Botón flotante', '«Más» abajo')}</div></div>`;
}

Events.registerAll('apariencia', {
  barra: v => elegirApariencia('barra', v),
});
