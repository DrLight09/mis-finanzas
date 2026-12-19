/* ═══════════════════════════════════════════════════════════════
   js/modules/configuracion.js

   Módulo de Configuración: categorías personalizadas, copia de
   seguridad (exportar/importar JSON, exportar CSV), módulos activos
   y borrado de datos.

   Documentación del módulo: configuracion.md.

   Funciones que NO viven acá a propósito, por ser núcleo compartido con
   otras pantallas:
     - applyModulos() (js/core/navegacion.js): además de reflejar los toggles en esta pantalla,
       oculta/muestra la pestaña de Spotify en el nav, la pantalla de
       Mesada, los banners de saldo inicial en Cuentas y dispara
       renderAttencion() en Inicio. toggleModulo() (acá abajo) la llama.
     - _firebaseSignOut() / _abrirEliminarCuenta() / _firebaseDeleteAccount(): viven
       en el módulo de autenticación de Firebase (núcleo — gestiona toda
       la sesión, no solo esta pantalla). Este archivo solo las invoca.
     - pin-config-container / bio-config-container: el gate de PIN y
       biometría es de toda la app (se muestra al abrir Mis Finanzas,
       no solo desde acá) — fuera de alcance de esta sesión.
     - getCatsVar()/getCatsFijo()/CATS_VAR_DEFAULT/CATS_FIJO_DEFAULT:
       compartidas con el módulo de Gastos (selectores de categoría).

   Respaldos automáticos (renderRespaldos/verRespaldos/restaurarRespaldo): listan y restauran lo que crea js/core/firebase-sync.js
   con js/core/respaldos.js; restaurar reutiliza _validarEstructuraJSON y _reemplazarDatos (la misma ruta que importar un JSON).

   leerArchivoImport() valida la estructura del JSON (_validarEstructuraJSON) y pide
   confirmación antes de reemplazar nada; solo recarga la página cuando el guardado
   en la nube se confirmó.
   ═══════════════════════════════════════════════════════════════ */

import { exponerGlobales, exponerVariables } from '../core/puente.js';
import { html, raw } from '../core/html-tag.js';
import { Events } from '../core/events.js';
import { CATS_FIJO_DEFAULT, CATS_VAR_DEFAULT, S, fmt, getCatsFijo, getCatsVar, hoy } from '../core/estado.js';
import { compararResumenes, resumirDatos } from '../core/resumen-datos.js';
import { _fechaSafe, avisarNoSePuede, confirmarEliminar, dialogo, toast } from '../core/dialogos.js';
import { botonEliminarFila, pedirPinAntesDe } from '../core/utilidades-ui.js';
import { SCHEMA_BASE, SCHEMA_VERSION_ACTUAL, aplicarMigraciones, hidratarEstado, save } from '../core/persistencia.js';
import { Loader } from '../core/lazy-loader.js';
import { refresh } from '../core/refresh.js';
import { _esGastoVarNoReal } from '../core/ingresos.js';
import { fuenteLabel, fuenteTexto } from '../core/cuentas-fuentes.js';
import { aCSV, descargarCSV, filasLibro } from '../core/exportar-csv.js';
import { UMBRALES } from '../core/umbrales.js';
import { Periodo } from '../core/periodo.js';
import { saldosNegativosEnEstado } from '../core/calc-helpers.js';
import { Fecha } from '../core/fecha.js';
import { applyModulos } from '../core/modulos-activos.js';
import { SECCIONES, seccionActiva, seccionConDatos } from '../core/secciones.js';
import { htmlApariencia } from '../core/apariencia.js';
import { showScreen } from '../core/navegacion.js';
import { Ui } from '../core/ui.js';
import { erroresATexto, limpiarErrores, listarErrores } from '../core/registro-errores.js';
import { mostrarPantallaCarga } from '../core/pantallas-arranque.js';
// Puente global (js/core/puente.js): las funciones se hoistean, así que quedan en window desde el principio.
exponerGlobales({ _respPintarLista, activarSeleccionRespaldos, cancelarSeleccionRespaldos, alternarSeleccionRespaldo, eliminarRespaldosSeleccionados, _avisosDelRespaldo, _textoImpacto, verContenidoRespaldo, eliminarRespaldo, renderCatsConfig, renderMisWrapped, eliminarWrapped, renderTamanoDatos, renderIntegridad, renderErroresRecientes, renderCierrePeriodos, cerrarPeriodosAntiguos, agregarCat, eliminarCat, exportarJSON, importarJSON, _validarEstructuraJSON, _reemplazarDatos, leerArchivoImport, _respFechaLarga, _respDescripcion, renderRespaldos, _respBotonVer, verRespaldos, restaurarRespaldo, exportarCSV, exportarCSVMovimientos, toggleModulo, borrarTodo });

/* ---- CATEGORÍAS PERSONALIZADAS ---- */
// Migrado a html`` (js/core/html-tag.js, ver auditoria-tecnica.md "Auditoría
// exhaustiva de .innerHTML"): `c` (nombre de categoría, texto libre creado por
// el usuario en agregarCat()) ya no depende de que alguien se acuerde de
// envolverlo en escHtml() a mano — html`` lo escapa por defecto.
// Events.attr(...) se deja envuelto en raw(): ya devuelve el atributo armado y
// escapado (serializa los argumentos a JSON y los pasa por escHtml() dentro de
// events.js), así que un nombre de categoría con comillas o HTML no rompe el
// atributo `data-action`.
export function renderCatsConfig(){
  // Render lista de categorías variables
  const elVar=document.getElementById('cats-var-list');
  const elFijo=document.getElementById('cats-fijo-list');
  if(!elVar||!elFijo)return;

  const renderCatChips=(cats,defaults,tipo)=>cats.map(c=>{
    const esDefault=defaults.includes(c);
    return html`<span class="cat-chip">
      ${c}
      ${!esDefault?html`<button type="button" class="cat-chip-del" title="Eliminar" ${raw(Events.attr('config:eliminarCat',tipo,c))}>
        <svg aria-hidden="true" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>`:''}
    </span>`;
  });

  elVar.innerHTML=html`<div class="cat-chips">${renderCatChips(getCatsVar(),CATS_VAR_DEFAULT,'var')}</div>`;
  elFijo.innerHTML=html`<div class="cat-chips">${renderCatChips(getCatsFijo(),CATS_FIJO_DEFAULT,'fijo')}</div>`;
  const apariencia=document.getElementById('cfg-apariencia');
  if(apariencia)apariencia.innerHTML=htmlApariencia();
  renderTamanoDatos();
  renderCierrePeriodos();
  renderIntegridad();
  renderErroresRecientes();
  renderRespaldos();
  renderMisWrapped();
}

// «Mis Wrapped»: los años que el usuario guardó con el botón «Guardar este Wrapped» (S.wrappedAnios, ver wrapped.js). Solo lee datos: se ve
// aunque el módulo de Wrapped no haya cargado y se puede abrir un año en cualquier momento del año. Cada año se puede eliminar.
export function renderMisWrapped(){
  const el=document.getElementById('cfg-mis-wrapped');
  if(!el)return;
  const guardados=S.wrappedAnios||{};
  const anios=Object.keys(guardados).sort().reverse();
  if(!anios.length){el.innerHTML='';return;}
  el.innerHTML=html`<div class="sec-title ix-mt4">Mis Wrapped</div>
    <div class="card cfg-wrapped-lista">
      ${anios.map(a=>html`<div class="cfg-wrapped-fila">
        <button type="button" class="cfg-wrapped-abrir" ${raw(Events.attr('config:abrirWrapped',a))}>
          <span class="cfg-wrapped-anio">${a}</span>
          <span class="cfg-wrapped-estado">${guardados[a]&&guardados[a].generadoEn?'Guardado el '+_fechaSafe(guardados[a].generadoEn, 12).toLocaleDateString('es-CO',{day:'numeric',month:'long',year:'numeric'}):'Guardado'}</span>
          <svg aria-hidden="true" class="cfg-wrapped-chevron" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
        ${botonEliminarFila('config:eliminarWrapped',[a],'Eliminar el Wrapped de '+a)}
      </div>`)}
    </div>`;
}

// Eliminar un Wrapped guardado: confirmación y PIN (como «Borrar todos los datos»). Si el año sigue siendo el que se puede generar —enero—
// se puede volver a generar y guardar; fuera de la ventana, no: por eso el aviso es distinto.
export async function eliminarWrapped(anio){
  const info=typeof window._wrappedVentanaInfo==='function'?window._wrappedVentanaInfo():null;
  const regenerable=!!(info&&info.disponible&&String(info.anioObjetivo)===String(anio));
  const aviso=regenerable
    ?'Esta acción no se puede deshacer, pero mientras sea enero podrás generarlo de nuevo.'
    :'Esta acción no se puede deshacer y no podrás generarlo otra vez.';
  const ok=await confirmarEliminar({titulo:'Eliminar Wrapped '+anio,objeto:'el Wrapped de '+anio,detalle:aviso});
  if(!ok)return;
  if(!await pedirPinAntesDe('Para eliminar tu Wrapped de '+anio))return;
  if(S.wrappedAnios)delete S.wrappedAnios[anio];
  save();
  renderMisWrapped();
  toast('Wrapped de '+anio+' eliminado','ok');
}

// «Tamaño de tus datos» (Configuración → Datos). SOLO LECTURA: mide con Cierre.tamano (js/core/cierre.js, mismo códec del guardado) y
// muestra cuánto del límite de la nube se usa y, con la historia que hay, cuándo se llegaría al aviso. No archiva ni borra nada:
// cerrar períodos antiguos es la etapa siguiente (docs/cierre-de-periodos.md) y solo se plantea al pasar del disparador. El aviso no ofrece
// ningún botón porque esa función aún no existe: solo dice que ya toca revisarla.
export let _tamanoSeq=0;
// «Integridad de tus datos»: corre TODAS las reglas del registro único (js/core/invariantes.js) sobre los datos de ahora. Solo lee; no corrige nada
// (un dato descuadrado se reporta, no se «arregla» a ciegas). Se calcula al abrir Configuración y con «Revisar de nuevo».
export function renderIntegridad(){
  const el=document.getElementById('cfg-integridad');
  if(!el)return;
  const informe=Invariantes.verificar(S);
  const malas=informe.resultados.filter(r=>!r.ok);
  const resumen=informe.ok?'Todo en orden.':(informe.graves?informe.graves+(informe.graves===1?' problema grave':' problemas graves'):'')+(informe.graves&&informe.avisos?' y ':'')+(informe.avisos?informe.avisos+(informe.avisos===1?' aviso':' avisos'):'')+'.';
  el.innerHTML=html`<div class="cfg-tamano-titulo">Integridad de tus datos</div>
    <div class="${informe.graves?'cfg-tamano-alerta':'cfg-tamano-nota'}">${resumen} ${informe.resultados.length} comprobaciones.</div>
    ${malas.map(r=>html`<div class="cfg-tamano-nota"><strong>${r.titulo}</strong> (${r.gravedad==='grave'?'grave':'aviso'}, ${r.problemas.length}): ${r.ayuda}${r.problemas.slice(0,3).map(p=>html`<br>${p.texto}`)}</div>`)}
    <div class="backup-row">
      <button type="button" class="btn" data-integridad="revisar">Revisar de nuevo</button>
      ${informe.ok?'':html`<button type="button" class="btn" data-integridad="copiar">Copiar para reportar</button>`}
    </div>`;
  el.querySelector('[data-integridad="revisar"]').addEventListener('click',()=>{renderIntegridad();toast('Datos revisados','ok');});
  const copiar=el.querySelector('[data-integridad="copiar"]');
  if(copiar)copiar.addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(Invariantes.aTexto(informe));toast('Informe copiado','ok');}
    catch(_){toast('No se pudo copiar','err');}
  });
}

// Errores no atrapados de este dispositivo (js/core/registro-errores.js): qué falló y un botón para copiarlo y reportarlo.
export function renderErroresRecientes(){
  const el=document.getElementById('cfg-errores');
  if(!el)return;
  const lista=typeof listarErrores==='function'?listarErrores():[];
  if(!lista.length){
    el.innerHTML=html`<div class="cfg-tamano-titulo">Errores recientes</div><div class="cfg-tamano-nota">Ninguno registrado en este dispositivo.</div>`;
    return;
  }
  el.innerHTML=html`<div class="cfg-tamano-titulo">Errores recientes (${lista.length})</div>
    ${lista.slice(-3).reverse().map(e=>html`<div class="cfg-tamano-nota">${(e.ultima||e.primera||'').slice(0,16).replace('T',' ')} · ${e.mensaje}${e.veces>1?' (×'+e.veces+')':''}</div>`)}
    <div class="backup-row">
      <button type="button" class="btn" data-errores="copiar">Copiar para reportar</button>
      <button type="button" class="btn" data-errores="limpiar">Limpiar</button>
    </div>`;
  el.querySelector('[data-errores="copiar"]').addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(erroresATexto(lista));toast('Errores copiados','ok');}
    catch(_){toast('No se pudo copiar; mantén pulsado el texto o expórtalo desde la consola','err');}
  });
  el.querySelector('[data-errores="limpiar"]').addEventListener('click',()=>{limpiarErrores();renderErroresRecientes();});
}

// ---- CIERRE DE PERÍODOS (docs/cierre-de-periodos.md §5.8) ----
const MOTIVOS_CIERRE = {
  'corte-reciente': 'El mes elegido es más reciente de lo permitido: se cierran meses con más de 24 meses de antigüedad.',
  'huella-incompleta': 'No se pudieron cargar todas las verificaciones. No se tocó nada; inténtalo de nuevo en un momento.',
  'componente-grande': 'Hay un grupo de movimientos enlazados demasiado grande para cerrarlo con seguridad. No se tocó nada.',
  'wrapped-sin-guardar': 'El Wrapped de algún año no está guardado y no se aceptó cerrar sin él. No se tocó nada.',
  'huella-distinta': 'La verificación encontró una diferencia entre tus datos de antes y de después del cierre, así que no se guardó nada: tus datos siguen exactamente como estaban.',
  'error-al-transformar': 'Algo falló al preparar el cierre. No se tocó nada.',
  'espejo-roto': 'El cierre habría dejado un movimiento sin su registro (o al revés). No se tocó nada; tus datos siguen como estaban.',
};
const _nombreMes = mes => _fechaSafe(mes + '-15', 12).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
let _cierreSeq = 0;
export async function renderCierrePeriodos(){
  const el=document.getElementById('cfg-cierre');
  if(!el)return;
  const mi=++_cierreSeq;
  try{
    if(typeof Loader!=='undefined'&&typeof Loader.ensure==='function')await Loader.ensure('cierre');
    if(typeof Cierre==='undefined'||typeof Cierre.ejecutarCompleto!=='function')return;
    const corte=Cierre.corteMasReciente();
    const informe=await Cierre.analizarCompleto(corte,S);
    if(mi!==_cierreSeq)return;
    const cerradoHasta=S.cierre&&S.cierre.corte;
    const n=informe.archivables.registros;
    const revisar=(S.cierre&&S.cierre.revisar)||0;
    if(!n&&!cerradoHasta){el.innerHTML='';return;}
    el.innerHTML=html`<div class="cfg-tamano-titulo">Cierre de períodos</div>
      ${revisar?html`<div class="cfg-tamano-alerta">Llegaron ${revisar} registro(s) de meses ya cerrados desde otro dispositivo. Su monto no está en el resumen de esos meses: no se reflejan en los totales y conviene corregirlos. <button type="button" class="btn" data-cierre="revisado">Ya los revisé</button></div>`:''}
      ${cerradoHasta?html`<div class="cfg-tamano-nota">Meses cerrados hasta ${_nombreMes(cerradoHasta)}: de cada uno queda su resumen y sus movimientos ya no se editan.</div>`:''}
      ${n?html`<div class="cfg-tamano-nota">Hay ${n} registros de meses anteriores a ${_nombreMes(corte)} que se pueden archivar para aligerar tus datos. Tus saldos no cambian.</div>
        <div class="backup-row"><button type="button" class="btn" data-cierre="cerrar">Cerrar períodos antiguos</button></div>`:''}`;
    const boton=el.querySelector('[data-cierre="cerrar"]');
    if(boton)boton.addEventListener('click',cerrarPeriodosAntiguos);
    const revisado=el.querySelector('[data-cierre="revisado"]');
    if(revisado)revisado.addEventListener('click',()=>{delete S.cierre.revisar;save();renderCierrePeriodos();});
  }catch(e){
    if(mi===_cierreSeq)el.innerHTML='';
    console.warn('[config] No se pudo preparar el cierre de períodos:',e);
  }
}

// Flujo completo y deliberadamente lento: resumen → (Wrapped) → respaldo descargado → PIN → ejecutar (que verifica con la huella antes de escribir).
export async function cerrarPeriodosAntiguos(){
  if(typeof Cierre==='undefined'||typeof Cierre.ejecutarCompleto!=='function')return;
  const corte=Cierre.corteMasReciente();
  let informe;
  try{informe=await Cierre.analizarCompleto(corte,S);}
  catch(e){console.warn('[cierre] análisis:',e);toast('No se pudo preparar el cierre','err');return;}
  const n=informe.archivables.registros;
  if(!n){toast('No hay nada que cerrar todavía','info');return;}
  const mes=_nombreMes(corte);
  if(!await dialogo('Cerrar períodos antiguos','Se cerrarán los meses hasta '+mes+': '+n+' registros viejos se archivan y de cada mes queda su resumen (ingresos, gastos, balance y gasto por categoría). Tus saldos no cambian. Después no podrás editar ni eliminar movimientos de esos meses.','Continuar',false))return;
  const sinWrapped=informe.advertencias.includes('wrapped-sin-guardar');
  if(sinWrapped&&!await dialogo('Wrapped sin guardar','El Wrapped de '+informe.wrapped.sinGuardar.join(', ')+' no está guardado y, al cerrar esos meses, ya no se podrá generar. ¿Cerrar de todos modos?','Cerrar igual',true))return;
  exportarJSON(); // el respaldo es lo único que permite recuperar el detalle de esos meses
  if(!await dialogo('Respaldo descargado','Se descargó una copia de tus datos antes del cierre. Guárdala en un lugar seguro: es lo único que permite recuperar el detalle de esos meses. ¿Ya la guardaste?','Ya la guardé',false))return;
  if(!await pedirPinAntesDe('Cerrar períodos antiguos'))return;
  let r;
  try{r=await Cierre.ejecutarCompleto(corte,{aceptarWrappedSinGuardar:sinWrapped});}
  catch(e){console.warn('[cierre] ejecución:',e);await avisarNoSePuede('No se pudo cerrar','Algo falló y no se tocó nada. Tus datos siguen como estaban.');return;}
  if(!r.ok){await avisarNoSePuede('No se pudo cerrar',MOTIVOS_CIERRE[r.motivo]||'No se tocó nada.');return;}
  refresh();renderTamanoDatos();renderCierrePeriodos();
  // Paso 5: se escribe ya en la nube y se RELEE lo guardado para comprobar que quedó igual a lo que se verificó.
  const guardado=typeof window._firebaseFlushSave==='function'?await window._firebaseFlushSave():{ok:false,reason:'no-disponible'};
  const releido=guardado&&guardado.ok?await Cierre.verificarGuardado(window._firebaseReleerEstado):null;
  if(releido&&releido.ok){toast('Períodos cerrados hasta '+mes+' y guardados en la nube','ok');return;}
  await avisarNoSePuede('Cierre hecho, pero revisa el guardado','Los períodos se cerraron en este dispositivo, pero no se pudo confirmar que quedaran guardados en la nube'+(guardado&&!guardado.ok?' (motivo: '+(guardado.reason||'desconocido')+')':'')+'. No cierres la app todavía: espera a que aparezca «Guardado en la nube». Si algo se ve mal, el respaldo que descargaste antes del cierre lo recupera todo.');
}

export async function renderTamanoDatos(){
  const el=document.getElementById('cfg-tamano');
  if(!el)return;
  const mi=++_tamanoSeq; // si se reabre la pantalla mientras mide, solo pinta la última medición
  try{
    // Cierre y Huella se cargan bajo demanda (Loader, grupo 'cierre'): solo se descargan al abrir Configuración, no al arrancar la app.
    if(typeof Loader!=='undefined'&&typeof Loader.ensure==='function')await Loader.ensure('cierre');
    if(typeof Cierre==='undefined'||typeof Cierre.tamano!=='function')return;
    const t=await Cierre.tamano(S);
    if(mi!==_tamanoSeq)return;
    const kb=b=>Math.round(b/1000).toLocaleString('es-CO')+' KB';
    const pct=Math.min(100,t.porcentajeDelLimite);
    const p=t.proyeccion, d=Cierre.disparador(t);
    let proy='Aún no hay historia suficiente para proyectar el crecimiento.';
    if(p.diasHastaAviso!=null&&p.fechaAviso){
      const cuando=_fechaSafe(p.fechaAviso, 12).toLocaleDateString('es-CO',{month:'long',year:'numeric'});
      proy=p.confianza==='baja'?'Con tan poca historia aún no se puede proyectar con fiabilidad.':'Al ritmo actual llegarías al aviso de tamaño hacia '+cuando+'.';
    }
    el.innerHTML=html`<div class="cfg-tamano-titulo">Tamaño de tus datos</div>
      <progress class="cfg-tamano-barra" max="100" value="${pct.toFixed(1)}"></progress>
      <div class="cfg-tamano-cifra">${kb(t.comprimido)} de ${kb(t.limites.limite)} (${pct.toFixed(1).replace('.',',')} %)${t.comprimidoEstimado?' · estimado':''}</div>
      <div class="cfg-tamano-nota">${proy}</div>
      ${d.recomendado?html`<div class="cfg-tamano-alerta">Tus datos ya pesan bastante; es momento de revisar el cierre de períodos.</div>`:''}
      ${d.avisos.map(a=>html`<div class="cfg-tamano-nota">${a}</div>`)}`;
  }catch(e){
    if(mi===_tamanoSeq)el.innerHTML='';
    console.warn('[config] No se pudo medir el tamaño de los datos:',e);
  }
}

export function agregarCat(tipo){
  const inputId=tipo==='var'?'nueva-cat-var':'nueva-cat-fijo';
  const val=document.getElementById(inputId).value.trim();
  if(!val){toast('Escribe el nombre de la categoría','err');return;}
  if(val.length>30){toast('Máximo 30 caracteres','err');return;}
  const cats=tipo==='var'?getCatsVar():getCatsFijo();
  if(cats.map(c=>c.toLowerCase()).includes(val.toLowerCase())){toast('Esa categoría ya existe','err');return;}
  cats.push(val);
  if(tipo==='var')S.catsVar=cats;
  else S.catsFijo=cats;
  document.getElementById(inputId).value='';
  save();renderCatsConfig();
  toast(`Categoría "${val}" agregada`,'ok');
}

export async function eliminarCat(tipo,cat){
  const defaults=tipo==='var'?CATS_VAR_DEFAULT:CATS_FIJO_DEFAULT;
  if(defaults.includes(cat)){toast('Las categorías predeterminadas no se pueden eliminar','err');return;}
  // Verificar si está en uso
  let enUso=false;
  if(tipo==='var') enUso=(S.gastosVar||[]).some(g=>g.cat===cat);
  else enUso=(S.gastosFijos||[]).some(g=>g.cat===cat);
  if(enUso){toast(`"${cat}" está siendo usada en gastos existentes. Cámbiala primero.`,'err',4000);return;}
  const ok=await confirmarEliminar({titulo:'Eliminar categoría',objeto:'la categoría "'+cat+'"',detalle:'Ningún gasto la usa. Si la necesitas más adelante, puedes volver a crearla.',irreversible:false});
  if(!ok) return;
  const cats=tipo==='var'?getCatsVar():getCatsFijo();
  const nuevas=cats.filter(c=>c!==cat);
  if(tipo==='var')S.catsVar=nuevas;
  else S.catsFijo=nuevas;
  save();renderCatsConfig();
  toast(`Categoría "${cat}" eliminada`,'ok');
}

/* ---- COPIA DE SEGURIDAD: EXPORTAR / IMPORTAR JSON ---- */
export function exportarJSON(){
  save();
  const data=JSON.stringify(S,null,2);
  const blob=new Blob([data],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  const fecha=hoy();
  a.href=url;a.download=`mis-finanzas-backup-${fecha}.json`;
  a.click();URL.revokeObjectURL(url);
  toast('Copia de seguridad exportada','ok');
}

// Texto con lo que CAMBIARÍA reemplazar los datos actuales por `nuevo` (un archivo importado o un respaldo), para el diálogo de confirmación.
// `S` se pasa tal cual: sus cuentas ya traen el saldo derivado, igual que lo mostrará la app tras cargar `nuevo`.
// Cosas raras de un respaldo que NO impiden importarlo (la estructura ya la validó _validarEstructuraJSON): se muestran junto al impacto para que la persona
// decida con los ojos abiertos. Pura sobre el estado a revisar; nunca lanza (un respaldo viejo o raro simplemente no aporta avisos).
//  · puntos del historial de patrimonio con fecha futura (un reloj mal puesto al guardar: distorsionan la gráfica y la conciliación);
//  · meses cuyo cambio de patrimonio queda sin explicar por encima del umbral de la conciliación (Periodo.conciliar): señal de datos a medias.
export function _avisosDelRespaldo(data){
  const avisos=[];
  try{
    const puntosHistorial=(data&&Array.isArray(data.patrimonioHistorial)?data.patrimonioHistorial:[]).filter(h=>h&&typeof h.fecha==='string');
    const hoyStr=hoy();
    const futuros=puntosHistorial.filter(h=>h.fecha.slice(0,10)>hoyStr).map(h=>h.fecha.slice(0,10)).sort();
    if(futuros.length){
      avisos.push(futuros.length+(futuros.length===1?' punto':' puntos')+' del historial de patrimonio tienen fecha futura (hasta el '+futuros[futuros.length-1]+'): revisa el reloj del dispositivo donde se guardó.');
    }
    const meses=[...new Set(puntosHistorial.map(h=>h.fecha.slice(0,7)))].sort().slice(-36); // los últimos 3 años bastan y acotan el costo
    const raros=[];
    meses.forEach(mes=>{
      let c=null;
      try{ c=Periodo.conciliar(mes,data); }catch(_){ c=null; }
      if(c&&Math.abs(c.sinExplicar)>=UMBRALES.conciliacion.minimo)raros.push(mes+' ('+fmt(Math.abs(c.sinExplicar))+')');
    });
    if(raros.length){
      avisos.push('En '+(raros.length===1?'este mes':'estos meses')+' el cambio del patrimonio no cuadra con los ingresos y gastos registrados (sin explicar): '+raros.slice(-3).join(', ')+(raros.length>3?' y '+(raros.length-3)+' más':'')+'.');
    }
  }catch(_){ /* un respaldo raro no debe impedir ver el impacto */ }
  return avisos;
}

export function _textoImpacto(nuevo,deDonde){
  const resumen=resumirDatos(nuevo);
  const valor=(f,x)=>f.dinero?fmt(x):String(x);
  const lineas=compararResumenes(resumirDatos(S),resumen).map(f=>f.etiqueta+': ahora '+valor(f,f.actual)+', '+deDonde+' '+valor(f,f.nuevo));
  if(resumen.primeraFecha)lineas.push('Movimientos de '+resumen.primeraFecha+' a '+resumen.ultimaFecha+' ('+deDonde+')');
  const avisos=_avisosDelRespaldo(nuevo);
  if(avisos.length)lineas.push('\nAvisos (no impiden continuar):',...avisos.map(a=>'• '+a));
  return lineas.join('\n');
}

export function importarJSON(){
  document.getElementById('importFileInput').click();
}

// Validación de estructura al importar un backup JSON. Devuelve la lista de
// errores (vacía = válido). Deliberadamente laxa: exige al menos un campo
// conocido y el tipo correcto de los que estén presentes.
export function _validarEstructuraJSON(data){
  const errores=[];
  if(typeof data!=='object'||Array.isArray(data)){
    return ['El archivo no tiene el formato esperado (debe ser un objeto JSON).'];
  }
  // Verificar campos clave
  const camposOpcionales=['subcuentas','cuentas',
    'deudores','gastosFijos','gastosVar','modulos'];
  const tieneAlgunCampo=camposOpcionales.some(c=>c in data);
  if(!tieneAlgunCampo){
    errores.push('El archivo no parece ser un backup de Mis Finanzas (no se encontraron campos conocidos).');
  }
  // Verificar tipos básicos
  // Un backup anterior a la unificación de cuentas trae nequiSaldo / efectivoSaldo /
  // cuentasPersonalizadas en vez de 'cuentas'. Ya no se convierte: importarlo dejaría Nequi,
  // Efectivo y las personalizadas en cero sin avisar, así que se rechaza con un mensaje claro.
  if(!('cuentas' in data)&&('nequiSaldo' in data||'efectivoSaldo' in data||'cuentasPersonalizadas' in data)){
    return ['Este backup usa el formato anterior de cuentas y ya no se puede importar.'];
  }
  if('cuentas' in data&&!Array.isArray(data.cuentas)){
    errores.push('El campo "cuentas" debe ser un array.');
  }
  if('subcuentas' in data&&!Array.isArray(data.subcuentas)){
    errores.push('El campo "subcuentas" debe ser un array.');
  }
  if('spotify' in data&&(!data.spotify||typeof data.spotify!=='object'||Array.isArray(data.spotify))){
    errores.push('El campo "spotify" debe ser un objeto { integrantes, costo, fuenteId, historial }.');
  }
  if('gastosVar' in data&&!Array.isArray(data.gastosVar)){
    errores.push('El campo "gastosVar" debe ser un array.');
  }
  if('deudores' in data&&!Array.isArray(data.deudores)){
    errores.push('El campo "deudores" debe ser un array.');
  }
  // Cada cuenta lleva id, clase conocida y nombre; la tasa EA de una cuenta de ahorro es un número o null (sin configurar: un
  // backup exportado así debe poder importarse). Una cajita apunta a una cuenta de ahorro que exista (cuentaId).
  if(Array.isArray(data.cuentas)){
    const ids=new Set();
    data.cuentas.forEach((c,i)=>{
      if(!c||typeof c!=='object'||!c.id||typeof c.nombre!=='string'||!['ahorros','deposito','corriente','efectivo'].includes(c.producto)){
        errores.push('La cuenta #'+(i+1)+' no tiene id, nombre o tipo válidos.');return;
      }
      ids.add(c.id);
      if(c.subcuentas&&c.tasaEA!=null&&typeof c.tasaEA!=='number')errores.push('La tasa EA de "'+c.nombre+'" debe ser un número (o null si no se configuró).');
    });
    if(Array.isArray(data.subcuentas)&&data.subcuentas.some(k=>!k||!ids.has(k.cuentaId)))errores.push('Hay cajitas que no pertenecen a ninguna cuenta de ahorro del archivo.');
  }
  ['gastosFijos','ingresosFijos','movimientos','misDeudas','encargos','tarjetasCredito','personas','libro','bienes'].forEach(k=>{
    if(k in data&&!Array.isArray(data[k]))errores.push('El campo "'+k+'" debe ser un array.');
  });
  ['pagosGastosFijos','mesadas','presupuestos','wrappedAnios','resumenMeses','cierre'].forEach(k=>{
    if(k in data&&(data[k]===null||typeof data[k]!=='object'))errores.push('El campo "'+k+'" debe ser un objeto.');
  });
  // Una deuda o un encargo con saldo negativo no existe en esta app (cada operación que lo causaría se rechaza): un archivo que lo trae
  // está dañado o editado a mano, y al importarlo inflaría el patrimonio. Se rechaza diciendo cuáles son.
  saldosNegativosEnEstado(data).forEach(t=>errores.push('Saldo imposible en el archivo — '+t));
  // Un backup de una versión más nueva del modelo de datos que esta app no sabe leer: importarlo lo dejaría a medio
  // interpretar. Uno anterior a la versión base tampoco se puede importar: esta versión nació limpia y no migra datos viejos.
  const _sv=Number(data.schemaVersion);
  if(_sv>SCHEMA_VERSION_ACTUAL){
    errores.push('Este backup es de una versión más nueva de la app. Actualiza la app antes de importarlo.');
  } else if(_sv>0&&_sv<SCHEMA_BASE){
    errores.push('Este backup es de una versión anterior (esquema '+_sv+'): esta versión de la app empieza de cero y no importa datos de versiones anteriores.');
  }
  return errores;
}

// Reemplaza TODOS los datos por `data` (ya validado) y lo sube a la nube. Lo comparten «Importar JSON» y «Restaurar respaldo».
// Antes de pisar la nube, el guardado forzado conserva un respaldo 'previo' de lo que había (js/core/firebase-sync.js), así que
// importar o restaurar por error también se puede deshacer. Devuelve false si la persona canceló en el PIN.
export async function _reemplazarDatos(data,motivoPin,msgOk){
  if(!await pedirPinAntesDe(motivoPin))return false;
  // Llevar el backup al modelo de datos actual (si falla, el catch del llamador avisa y NO se reemplaza nada).
  aplicarMigraciones(data);
  // Reemplazar CONTENIDO de S sin romper la referencia de window.S
  Object.keys(S).forEach(k => delete S[k]);
  Object.assign(S, data);
  hidratarEstado(S); // un respaldo viejo con `saldo` guardado queda explicado en el libro (ajuste «Saldo importado»); una persona archivada con plata se reabre
  // Repintar YA la pantalla activa con los datos recién importados — sin esto,
  // S ya tiene los datos nuevos pero la UI sigue mostrando lo que había antes
  // de importar hasta que el location.reload() de más abajo confirme el guardado.
  refresh();
  // Marcar timestamp ANTES del debounce de guardado
  const _impTs = Date.now();
  window._lastSavedAt = _impTs;
  try { localStorage.setItem('mf_lastSavedAt', String(_impTs)); } catch(_){}
  window._importing = true;
  setTimeout(() => { window._importing = false; }, 5000);
  // El toast de éxito y el reload dependen del resultado REAL del guardado:
  // _firebaseSaveToCloud() devuelve una promesa {ok, reason}. Si no llegó a escribir
  // (p.ej. window._dataLoaded todavía en false), recargar traería de vuelta el
  // dato viejo de la nube y el aviso de éxito habría mentido.
  if(!window._firebaseSaveToCloud){
    toast('Los datos se cargaron en la app pero no se pudo confirmar el guardado en la nube (función de guardado no disponible). No recargues la página todavía — avisa antes de seguir.','err',7000);
    return;
  }
  toast('Guardando en la nube…','info',3000);
  const _saveResult = await window._firebaseSaveToCloud({ forzar: true }); // pisa la nube a propósito (no se trata como conflicto)
  if(_saveResult && _saveResult.ok){
    // La página va a recargarse: su `beforeunload` NO debe volver a escribir (escribiría rev+1 sin actualizar `_revNube` y el guardado
    // de arranque de la página nueva chocaría con esa escritura: falso «Otro dispositivo guardó antes que tú»).
    window._locallyModified = false;
    window._recargandoPorImport = true;
    toast(msgOk,'ok');
    // Recargar solo una vez confirmado el guardado (ya no hace falta
    // esperar un tiempo fijo — el await de arriba ya cubrió el debounce
    // de 1.5s y el setDoc()).
    setTimeout(() => { location.reload(); }, 800);
  } else {
    const _motivo = (_saveResult && _saveResult.reason) || 'desconocido';
    toast('No se pudo guardar en la nube (motivo: '+_motivo+'). Los datos quedaron cargados localmente, pero NO recargues la página — se perderían. Reintenta en unos segundos.','err',8000);
  }
}

export function leerArchivoImport(e){
  const file=e.target.files[0];
  if(!file)return;
  const reader=new FileReader();
  reader.onload=async function(ev){
    try{
      const data=JSON.parse(ev.target.result);
      // Validar estructura antes de reemplazar nada.
      const errores=_validarEstructuraJSON(data);
      if(errores.length>0){
        toast('Archivo inválido: '+errores[0],'err');
        setTimeout(()=>{
          if(errores.length>1)toast(errores.slice(1).join(' · '),'err');
        },1200);
        e.target.value='';
        return;
      }
      const ok=await dialogo('Importar datos','¿Reemplazar todos los datos actuales con el archivo importado?\n\n'+_textoImpacto(data,'en el archivo')+'\n\nAntes de reemplazar se guarda una copia de lo que tienes ahora (la encuentras en Respaldos automáticos).','Importar',true);
      if(!ok)return;
      const _r=await _reemplazarDatos(data,'Para reemplazar todos tus datos con el backup','Datos importados correctamente — recargando…');
      if(_r===false){e.target.value='';return;}
    }catch(err){
      if(err instanceof SyntaxError){
        toast('El archivo no es un JSON válido','err');
      }else{
        toast('Error al procesar el archivo: '+err.message,'err');
      }
    }
    e.target.value='';
  };
  reader.readAsText(file);
}

/* ---- RESPALDOS AUTOMÁTICOS (js/core/respaldos.js, docs/respaldos-automaticos.md) ---- */
// La app conserva sola una copia del estado de cada día (30 en la nube, 7 en este dispositivo) y una copia «previa» antes de importar o
// restaurar. Acá solo se listan y se restauran; crearlos es cosa del guardado (js/core/firebase-sync.js).
export let _respaldosFilas=[];
export const _MESES_RESP=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
export function _respFechaLarga(fila){
  const [a,m,d]=String(fila.fecha||'').split('-').map(Number);
  if(!a||!m||!d)return 'Fecha desconocida';
  const base=d+' de '+_MESES_RESP[m-1]+' de '+a;
  if(fila.tipo!=='previo'&&fila.tipo!=='conflicto')return base;
  const h=new Date(fila.creadoEn||0);
  return base+', '+String(h.getHours()).padStart(2,'0')+':'+String(h.getMinutes()).padStart(2,'0');
}
export function _respDescripcion(fila){
  const donde=fila.fuentes.length===2?'nube y este dispositivo':(fila.fuentes[0]==='nube'?'nube':'este dispositivo');
  const que=fila.tipo==='previo'?'Antes de importar o restaurar':fila.tipo==='conflicto'?'Lo que habías cambiado aquí cuando otro dispositivo guardó antes':'Así quedó todo al empezar el día';
  return que+' · '+Math.max(1,Math.round((fila.bytes||0)/1000))+' KB · '+donde;
}
export function renderRespaldos(){
  const el=document.getElementById('cfg-respaldos');
  if(!el)return;
  const api=window._firebaseRespaldos;
  if(!api){el.innerHTML='';return;}
  const est=api.estado();
  let linea='Todavía no se ha creado ningún respaldo en este dispositivo.';
  if(est.error==='permisos')linea='La nube no deja crear respaldos todavía (hay que ajustar las reglas de Firestore, ver docs/respaldos-automaticos.md). La copia en este dispositivo sí funciona.';
  else if(est.ultimo&&est.ultimo.creadoEn){
    const d=new Date(est.ultimo.creadoEn);
    linea='Último respaldo creado: '+d.getDate()+' de '+_MESES_RESP[d.getMonth()]+' de '+d.getFullYear()+'.';
  }
  el.innerHTML=html`<div class="cfg-resp-estado${est.error==='permisos'?' cfg-resp-aviso':''}">${linea}</div>
    <div id="cfg-respaldos-lista"></div>
    <button type="button" id="cfg-resp-ver-btn" class="btn cfg-resp-ver" aria-expanded="false" ${raw(Events.attr('config:verRespaldos'))}>Ver respaldos</button>`;
  _respaldosVisibles=false; // el render deja la lista vacía y cerrada
}
// El mismo botón abre y cierra la lista: «Ver respaldos» ⇄ «Ocultar respaldos».
export let _respaldosVisibles=false;
export function _respBotonVer(abierto){
  _respaldosVisibles=abierto;
  const b=document.getElementById('cfg-resp-ver-btn');
  if(!b)return;
  b.textContent=abierto?'Ocultar respaldos':'Ver respaldos';
  b.setAttribute('aria-expanded',abierto?'true':'false');
}
export async function verRespaldos(){
  const api=window._firebaseRespaldos, contenedor=document.getElementById('cfg-respaldos-lista');
  if(!api||!contenedor)return;
  if(_respaldosVisibles){contenedor.innerHTML='';_respBotonVer(false);return;}
  _respBotonVer(true);
  contenedor.innerHTML=html`<div class="cfg-resp-estado">Cargando respaldos…</div>`;
  let r;
  try{r=await api.listar();}catch(e){r={filas:[],errorNube:String((e&&e.message)||e)};}
  _respaldosFilas=r.filas; _respErrorNube=r.errorNube||'';
  _respModoSeleccion=false; _respSeleccion=new Set();
  _respPintarLista();
}
// Pinta la lista según el modo: normal (Ver / Restaurar / Eliminar por fila) o «Eliminar varios» (casillas + acciones abajo).
let _respErrorNube='', _respSeleccion=new Set();
export let _respModoSeleccion=false;
export function _respPintarLista(){
  const contenedor=document.getElementById('cfg-respaldos-lista');
  if(!contenedor)return;
  const filas=_respaldosFilas;
  if(!filas.length){
    contenedor.innerHTML=html`<div class="cfg-resp-estado">${_respErrorNube?'No se pudo leer la lista de la nube ('+_respErrorNube+') y en este dispositivo todavía no hay copias.':'Aún no hay respaldos. El primero se crea la próxima vez que se guarden tus datos.'}</div>`;
    return;
  }
  const aviso=_respErrorNube?html`<div class="cfg-resp-estado cfg-resp-aviso">No se pudo leer la lista de la nube (${_respErrorNube}); se muestran solo las copias de este dispositivo.</div>`:'';
  if(!_respModoSeleccion){
    contenedor.innerHTML=html`${aviso}
    <div class="cfg-resp-lista">${filas.map(f=>html`<div class="cfg-resp-fila">
      <div class="cfg-resp-info"><div class="cfg-resp-fecha">${_respFechaLarga(f)}</div><div class="cfg-resp-meta">${_respDescripcion(f)}</div></div>
      <button type="button" class="btn cfg-resp-btn" ${raw(Events.attr('config:verContenidoRespaldo',f.id))}>Ver</button>
      <button type="button" class="btn cfg-resp-btn" ${raw(Events.attr('config:restaurarRespaldo',f.id))}>Restaurar</button>
      <button type="button" class="btn cfg-resp-btn" ${raw(Events.attr('config:eliminarRespaldo',f.id))}>Eliminar</button>
    </div>`)}</div>${filas.length>1?html`<button type="button" class="btn cfg-resp-ver" ${raw(Events.attr('config:activarSeleccionRespaldos'))}>Eliminar varios</button>`:''}`;
    return;
  }
  const masReciente=filas[0].id; // la lista viene de más nueva a más vieja: la primera nunca se borra desde aquí
  const n=_respSeleccion.size;
  contenedor.innerHTML=html`${aviso}<div class="cfg-resp-estado">Marca los respaldos que quieres eliminar. El más reciente se conserva siempre.</div>
    <div class="cfg-resp-lista">${filas.map(f=>{
      const conservado=f.id===masReciente, marcado=_respSeleccion.has(f.id);
      return html`<div class="cfg-resp-fila">
        <button type="button" role="checkbox" aria-checked="${marcado?'true':'false'}" aria-label="Seleccionar el respaldo del ${_respFechaLarga(f)}" class="configuracion-respaldo-casilla${marcado?' on':''}"${conservado?raw(' disabled'):''} ${raw(Events.attr('config:alternarSeleccionRespaldo',f.id))}></button>
        <div class="cfg-resp-info"><div class="cfg-resp-fecha">${_respFechaLarga(f)}</div><div class="cfg-resp-meta">${conservado?'Se conserva (es el más reciente) · ':''}${_respDescripcion(f)}</div></div>
      </div>`;
    })}</div>
    <div class="configuracion-respaldo-acciones">
      <button type="button" class="btn cfg-resp-ver" id="cfg-resp-borrar-sel"${n?'':raw(' disabled')} ${raw(Events.attr('config:eliminarRespaldosSeleccionados'))}>${n?'Eliminar '+n+(n===1?' respaldo':' respaldos'):'Elige qué eliminar'}</button>
      <button type="button" class="btn cfg-resp-ver" ${raw(Events.attr('config:cancelarSeleccionRespaldos'))}>Cancelar</button>
    </div>`;
}
export function activarSeleccionRespaldos(){ _respModoSeleccion=true; _respSeleccion=new Set(); _respPintarLista(); }
export function cancelarSeleccionRespaldos(){ _respModoSeleccion=false; _respSeleccion=new Set(); _respPintarLista(); }
export function alternarSeleccionRespaldo(id){
  if(!_respModoSeleccion||!_respaldosFilas.length||id===_respaldosFilas[0].id||!_respaldosFilas.some(f=>f.id===id))return;
  if(_respSeleccion.has(id))_respSeleccion.delete(id); else _respSeleccion.add(id);
  _respPintarLista();
}
// «Eliminar varios»: borra de una vez los respaldos marcados (nube, equipo o ambos, cada uno donde esté), con UNA confirmación. Nunca borra el más reciente. Es real y sin
// deshacer. Si lo marcado incluye todos los respaldos «previos» (los que se crean justo antes de importar o restaurar) se advierte. Un fallo en uno no frena a los demás:
// al final se dice cuántos se borraron y cuántos no.
export async function eliminarRespaldosSeleccionados(){
  const api=window._firebaseRespaldos;
  if(!api||typeof api.borrar!=='function'){toast('No se pudo acceder a los respaldos. Vuelve a abrir la lista.','err');return;}
  if(window._importing){toast('Hay una importación o restauración en curso: espera a que termine para eliminar respaldos.','err');return;}
  const masReciente=_respaldosFilas.length?_respaldosFilas[0].id:null;
  const filas=_respaldosFilas.filter(f=>_respSeleccion.has(f.id)&&f.id!==masReciente);
  if(!filas.length){toast('Marca al menos un respaldo para eliminar.','err');return;}
  const enNube=filas.filter(f=>(f.fuentes||[]).includes('nube')).length, enEquipo=filas.filter(f=>(f.fuentes||[]).includes('equipo')).length;
  const previosTotales=_respaldosFilas.filter(f=>f.tipo==='previo').length;
  const previosBorrados=filas.filter(f=>f.tipo==='previo').length;
  const detalle='Se borran '+filas.length+(filas.length===1?' respaldo':' respaldos')+' ('+enNube+' de la nube, '+enEquipo+' de este dispositivo). Tus datos actuales no cambian.'
    +(previosTotales>0&&previosBorrados===previosTotales?' Entre ellos están todos tus respaldos de seguridad previos (los que se crean antes de importar o restaurar): sin ellos, un error al importar no se podría deshacer.':'');
  const ok=await confirmarEliminar({titulo:'Eliminar respaldos',objeto:filas.length+(filas.length===1?' respaldo':' respaldos'),detalle,etiqueta:'Eliminar'});
  if(!ok)return;
  let borrados=0; const fallos=[];
  for(const fila of filas){
    try{ const r=await api.borrar(fila); if(r&&r.ok)borrados++; else fallos.push(...((r&&r.errores)||['desconocido'])); }
    catch(e){ fallos.push(String((e&&e.message)||e)); }
  }
  _respaldosVisibles=false; await verRespaldos(); // vuelve a leer y pintar la lista, ya fuera del modo de selección
  if(!fallos.length)toast(borrados+(borrados===1?' respaldo eliminado':' respaldos eliminados'),'ok');
  else toast('Se eliminaron '+borrados+' de '+filas.length+'. No se pudo con el resto ('+fallos.slice(0,2).join('; ')+'). Inténtalo de nuevo más tarde.','err',6000);
}
// «Eliminar»: borra UN respaldo (de la nube, del equipo o de ambos). Es un borrado real, sin deshacer: la confirmación es la defensa. Si es el único
// respaldo «previo» (el que se crea justo antes de importar o restaurar) se advierte, porque sin él un error al importar no se podría deshacer.
export async function eliminarRespaldo(id){
  const api=window._firebaseRespaldos;
  const fila=_respaldosFilas.find(f=>f.id===id);
  if(!api||!fila||typeof api.borrar!=='function'){toast('No se encontró ese respaldo. Vuelve a abrir la lista.','err');return;}
  if(window._importing){toast('Hay una importación o restauración en curso: espera a que termine para eliminar respaldos.','err');return;}
  const unicoPrevio=fila.tipo==='previo'&&_respaldosFilas.filter(f=>f.tipo==='previo').length===1;
  const donde=(fila.fuentes||[]).map(x=>x==='nube'?'la nube':'este dispositivo').join(' y ');
  const ok=await confirmarEliminar({titulo:'Eliminar respaldo',objeto:'el respaldo del '+_respFechaLarga(fila),
    detalle:'Se borra de '+donde+'. Tus datos actuales no cambian.'+(unicoPrevio?' Es tu único respaldo de seguridad previo (el que se crea antes de importar o restaurar): sin él, un error al importar no se podría deshacer.':''),etiqueta:'Eliminar'});
  if(!ok)return;
  let r;
  try{r=await api.borrar(fila);}
  catch(e){toast('No se pudo eliminar el respaldo: '+((e&&e.message)||e),'err');return;}
  _respaldosVisibles=false;await verRespaldos(); // vuelve a leer y pintar la lista
  if(r.ok)toast('Respaldo eliminado','ok');
  else toast('El respaldo solo se eliminó en parte ('+r.errores.join('; ')+'). Inténtalo de nuevo más tarde.','err',6000);
}

// «Ver»: qué contiene un respaldo y en qué se diferencia de lo que tienes ahora, SIN cargarlo ni validarlo ni migrarlo (solo lectura).
export async function verContenidoRespaldo(id){
  const api=window._firebaseRespaldos;
  const fila=_respaldosFilas.find(f=>f.id===id);
  if(!api||!fila){toast('No se encontró ese respaldo. Vuelve a abrir la lista.','err');return;}
  let data;
  try{data=JSON.parse(await api.leer(fila));}
  catch(_){toast('No se pudo leer este respaldo (está dañado o no hay conexión).','err');return;}
  const resumen=resumirDatos(data);
  const encabezado=_respFechaLarga(fila)+' · '+_respDescripcion(fila)+(resumen.esquema?' · esquema '+resumen.esquema:'');
  await dialogo('Contenido del respaldo',encabezado+'\n\n'+(_textoImpacto(data,'en el respaldo')||'Está vacío.'),'Cerrar',false);
}
export async function restaurarRespaldo(id){
  const api=window._firebaseRespaldos;
  const fila=_respaldosFilas.find(f=>f.id===id);
  if(!api||!fila){toast('No se encontró ese respaldo. Vuelve a abrir la lista.','err');return;}
  try{
    let data;
    try{data=JSON.parse(await api.leer(fila));}
    catch(_){toast('No se pudo leer ese respaldo (está dañado o no hay conexión).','err');return;}
    // La misma validación que al importar un archivo: un respaldo que no pasa no reemplaza nada.
    const errores=_validarEstructuraJSON(data);
    if(errores.length>0){toast('Ese respaldo no es válido: '+errores[0],'err');return;}
    const cuando=_respFechaLarga(fila);
    const ok=await dialogo('Restaurar respaldo','¿Reemplazar todos tus datos actuales por el respaldo del '+cuando+'?\n\n'+_textoImpacto(data,'en el respaldo')+'\n\nAntes de reemplazar se guarda una copia de lo que tienes ahora, así que también podrás deshacerlo.','Restaurar',true);
    if(!ok)return;
    await _reemplazarDatos(data,'Para restaurar el respaldo del '+cuando,'Respaldo restaurado — recargando…');
  }catch(err){
    toast('Error al restaurar: '+err.message,'err');
  }
}

/* ---- EXPORTAR CSV (gastos) ---- */
export function exportarCSV(){
  const rows = [['Fecha','Descripción','Categoría','Monto','Tipo','Cuenta']];
  // Mismo criterio de "gasto real" que el resto de la app (el núcleo + periodo.js): los pagos
  // de gasto fijo salen como filas "Fijo" (con el monto realmente pagado), no también como variables.
  (S.gastosVar||[]).filter(g=>!_esGastoVarNoReal(g)).sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||'')).forEach(g=>{
    rows.push([g.fecha||'',g.desc||'',g.cat||'',-(g.monto||0),'Variable',fuenteLabel?fuenteLabel(g.fuente):(g.fuente||'')]);
  });
  Periodo.pagosFijos().sort((a,b)=>b.mes.localeCompare(a.mes)).forEach(p=>{
    rows.push([p.mes+'-01',p.nombre||'Gasto fijo',p.cat||'',-p.monto,'Fijo','']);
  });
  // Meses cerrados (docs/cierre-de-periodos.md): su detalle se archivó, así que el CSV trae su RESUMEN por categoría. Ese resumen ya incluye las
  // filas del mismo mes que se hayan conservado arriba: se avisa en la descripción para no sumarlas dos veces.
  Object.keys(S.resumenMeses||{}).sort().reverse().forEach(mes=>{
    Object.entries(S.resumenMeses[mes].porCategoria||{}).forEach(([cat,v])=>rows.push([mes+'-01','Resumen del mes cerrado (ya incluye las filas de ese mes)',cat,-v,'Resumen','']));
  });
  // Todo el historial (no solo el mes actual): el nombre lleva la fecha de la descarga, no un mes.
  descargarCSV(`gastos-historial-${hoy()}.csv`,aCSV(rows,[3]));
  toast('CSV exportado','ok');
}

/* ---- EXPORTAR CSV (movimientos de todas las cuentas, desde el libro) ---- */
export function exportarCSVMovimientos(){
  descargarCSV(`movimientos-cuentas-${hoy()}.csv`,aCSV(filasLibro(S,fuenteTexto),[4]));
  toast('CSV exportado','ok');
}

/* ---- MÓDULOS ACTIVOS ---- */
export function toggleModulo(nombre){
  if(!S.modulos)S.modulos={mesada:true,spotify:true,corregirSaldo:true};
  const el=document.getElementById('cfg-'+nombre);
  const activar=el?el.checked:!seccionActiva(nombre);
  if(!activar&&seccionConDatos(nombre)){
    const s=SECCIONES.find(x=>x.id===nombre);
    if(el)el.checked=true;
    toast('No se puede ocultar '+s.nombre+': ya tienes datos guardados ahí.','err',5000);
    return;
  }
  S.modulos[nombre]=activar;
  save();applyModulos();
}

/* ---- BORRAR TODOS LOS DATOS ---- */
// Entre la confirmación y el location.reload() final la app queda bloqueada con el
// overlay #fb-loading-screen (cubre toda la pantalla, z-index 99999). Es obligatorio:
// borrarTodo() no vacía window.S en memoria, solo escribe {} en Firestore; si en esa
// ventana se pudiera tocar "Cerrar sesión", el guardado final de _firebaseSignOut() volvería
// a subir el S viejo y pisaría el borrado. Mismo criterio en _firebaseSignOut/_firebaseDeleteAccount
// (firebase-sync.js).
export async function borrarTodo(){
  const ok=await confirmarEliminar({titulo:'Borrar todos los datos',verbo:'Borrar',etiqueta:'Borrar todo',objeto:'TODOS tus datos',detalle:'Perderás toda tu información financiera, incluidos los respaldos automáticos.'});
  if(!ok)return;
  if(!await pedirPinAntesDe('Para borrar todos los datos'))return;
  // Los respaldos automáticos se borran junto con los datos: esta es la última forma de conservar algo. Si se pide la copia y no se puede
  // descargar, NO se borra (borrar sin la copia que la persona pidió sería peor que no borrar).
  if(await dialogo('Antes de borrar','¿Quieres descargar una copia de tus datos (archivo JSON)? Después de borrar no se podrá recuperar nada, ni siquiera los respaldos automáticos.','Descargar copia',false,'Borrar sin copia')){
    try{exportarJSON();}
    catch(err){toast('No se pudo descargar la copia, así que no se borró nada: '+err.message,'err',6000);return;}
  }
  window._borrandoTodo = true; // el listener de firebase-sync no debe tratar el eco de este borrado como «lo borró otro dispositivo»
  mostrarPantallaCarga('Borrando tus datos…');
  // Borrar en Firebase: payload "{}" a propósito — la carga lo lee como "vacío", lo verifica
  // contra el servidor y arranca con el estado por defecto de S (ver firebase-sync.js).
  let _borradoFirebaseOk = true;
  if(window._firebaseUser && window._firebase){
    try{
      const resetTs = Date.now();
      try { localStorage.setItem('mf_lastSavedAt', String(resetTs)); } catch(_){}
      window._lastSavedAt = resetTs;
      // Escritura intencional (forzar): sube la revisión sobre la que haya en la nube, así los otros dispositivos la ven como nueva.
      await window._firebaseEscribirDoc(JSON.stringify({}), resetTs, true, { sinRespaldo: true }); // los respaldos se borran justo después: es «borrar TODO»
      // Recién con el documento ya vacío se borran los respaldos (si fallara antes, no se perdería la red de seguridad). Nunca lanza.
      try { if(window._firebaseRespaldos) await window._firebaseRespaldos.borrarTodos(); } catch(_) {}
    }catch(e){
      console.error('Error borrando en Firebase:',e);
      _borradoFirebaseOk = false;
    }
  }
  // El PIN y la huella son locales a este dispositivo y protegían datos que ya no existen. Solo se
  // quitan si el borrado en la nube se confirmó: si falló, los datos viejos pueden volver al reabrir
  // y tienen que seguir protegidos. Al recargar, _pinGate() ya no encuentra PIN y no lo pide.
  if(_borradoFirebaseOk && typeof window._pinReset==='function') window._pinReset();
  if(!_borradoFirebaseOk){
    // No se pudo confirmar el borrado en la nube (ej. sin conexión). Avisar antes de
    // recargar para que el usuario sepa que debe reintentar — si no, al reabrir con
    // conexión, el snapshot viejo de Firestore podría volver a sincronizarse.
    toast('Se borró localmente, pero no se pudo confirmar el borrado en la nube. Revisa tu conexión y vuelve a intentarlo si el problema persiste.', 'err', 6000);
    await new Promise(r=>setTimeout(r, 2500));
  }
  location.reload();
}

/* ---- EVENTOS: acciones con data-action="config:..." ---- */
Events.registerAll('config', {
  agregarCat: agregarCat,
  eliminarCat: eliminarCat,
  signOut: () => window._firebaseSignOut(),
  abrirEliminarCuenta: () => window._abrirEliminarCuenta(),
  // Accesos directos de "Herramientas" (Personas, Actividad reciente)
  irA: (screen) => showScreen(screen),
  // «Mis Wrapped»: abre un año guardado (wrapped-gate.js lo deja listo para renderWrapped)
  abrirWrapped: (anio) => window._wrappedAbrir(anio),
  eliminarWrapped: (anio) => eliminarWrapped(anio),
  // Respaldos automáticos (Configuración → Datos)
  verRespaldos: verRespaldos,
  restaurarRespaldo: (id) => restaurarRespaldo(id),
  verContenidoRespaldo: (id) => verContenidoRespaldo(id),
  eliminarRespaldo: (id) => eliminarRespaldo(id),
  activarSeleccionRespaldos: activarSeleccionRespaldos,
  cancelarSeleccionRespaldos: cancelarSeleccionRespaldos,
  alternarSeleccionRespaldo: (id) => alternarSeleccionRespaldo(id),
  eliminarRespaldosSeleccionados: eliminarRespaldosSeleccionados,
});

/* ---- WIRING de controles que no son clicks simples (change/keydown/inputs de archivo) ---- */
// Toggles de "Módulos activos": son <input type="checkbox">, Events solo
// despacha clicks — se quedan con addEventListener('change', ...) directo,
// igual que ya estaban (no eran onclick inline, no había violación de CSP acá).
document.querySelectorAll('[data-modulo]').forEach(el => {
  el.addEventListener('change', () => toggleModulo(el.dataset.modulo));
});

// Backup: botones con id fijo, sin argumentos variables — addEventListener
// directo es más simple que envolverlos en data-action para este caso.
export const _btnExportarJSON = document.getElementById('btn-exportar-json');
if (_btnExportarJSON) _btnExportarJSON.addEventListener('click', exportarJSON);
export const _btnImportarJSON = document.getElementById('btn-importar-json');
if (_btnImportarJSON) _btnImportarJSON.addEventListener('click', importarJSON);
export const _btnExportarCSV = document.getElementById('btn-exportar-csv');
if (_btnExportarCSV) _btnExportarCSV.addEventListener('click', exportarCSV);
export const _btnExportarCSVMovimientos = document.getElementById('btn-exportar-csv-movimientos');
if (_btnExportarCSVMovimientos) _btnExportarCSVMovimientos.addEventListener('click', exportarCSVMovimientos);
export const _btnBorrarTodo = document.getElementById('btn-borrar-todo');
if (_btnBorrarTodo) _btnBorrarTodo.addEventListener('click', borrarTodo);
export const _importFileInput = document.getElementById('importFileInput');
if (_importFileInput) _importFileInput.addEventListener('change', leerArchivoImport);

// Enter en los inputs de nueva categoría
['nueva-cat-var','nueva-cat-fijo'].forEach(id=>{
  const el=document.getElementById(id);
  if(el) el.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();agregarCat(id.includes('var')?'var':'fijo');}});
});

Ui.pantalla('config', () => {
  renderCatsConfig();
  if (typeof window._pinRenderBtn === 'function') window._pinRenderBtn();
}, { key: 'config-render' });

// Puente global (js/core/puente.js): constantes y clases ya inicializadas, y variables que otros archivos leen por nombre.
exponerGlobales({ _MESES_RESP, _btnExportarJSON, _btnImportarJSON, _btnExportarCSV, _btnExportarCSVMovimientos, _btnBorrarTodo, _importFileInput });
