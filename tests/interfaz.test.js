'use strict';
const { htmlClasico } = require('./support/html-clasico');
const { leerEstado, REL: PARTES_ESTADO, esParte } = require('./support/nucleo-estado');

// tests/interfaz.test.js — Interfaz: estilos sin inline, innerHTML escapado, Refresh y filtros de Gastos.
// Un archivo por sección de la app. Cada bloque `describe` es lo que antes era un archivo suelto (estilos.test.js, innerhtml.test.js, refresh.test.js, gastos-filtros.test.js).
// Corre con:  node --test tests/interfaz.test.js   (o todo: npm test)
const { describe: _describe } = require('node:test');

_describe('estilos', () => {
// tests/estilos.test.js — Paso 5 (estilos inline → clases): guardia de lo ya convertido.
// Corre con:  node --test tests/estilos.test.js   (o todo: npm test)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const CSS = fs.readFileSync(path.join(RAIZ, 'css', 'styles.css'), 'utf8');
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');

// Archivos ya convertidos: { archivo, prefijos de clase propios, style="" que se permiten (texto exacto o RegExp: display:none que JS conmuta, o valores calculados) }
const CONVERTIDOS = [
  { f: 'js/core/diferencial.js', prefijos: ['diferencial-'], permitidos: ['display:none;'] },
  { f: 'js/core/split.js', prefijos: ['split-'], permitidos: [] },
  // búsqueda global: solo quedan el color del tipo y el fondo del ícono, que salen del resultado
  { f: 'js/core/busqueda-global.js', prefijos: ['busqueda-'], permitidos: [/^(background|color):\$\{/] },
  { f: 'js/modules/configuracion.js', prefijos: ['cat-chip', 'cfg-tamano', 'cfg-wrapped', 'cfg-resp'], permitidos: [] },
  { f: 'js/modules/gastos.js', prefijos: ['gasto-', 'badge-xs', 'row-name-13'], permitidos: [] },
  // inicio: solo queda el display:none del tooltip de la proyección, que JS conmuta (showTooltip)
  { f: 'js/modules/inicio.js', prefijos: ['inicio-'], armadas: ['inicio-estado-', 'inicio-pilar-', 'inicio-tono-'], permitidos: ['display:none;'] },
  // sueltos de 1-6 estilos
  { f: 'js/modules/mesada.js', prefijos: ['badge-xs'], permitidos: [] },
  { f: 'js/core/wrapped-gate.js', prefijos: ['wrapped-gate-'], permitidos: [] },
  { f: 'js/core/cuentas-fuentes.js', prefijos: ['ico-inline'], permitidos: [] },
  // caja del ícono de cada cuenta: tamaño y colores calculados (los elige el usuario)
  { f: 'js/core/iconos-cuenta.js', prefijos: ['cuenta-'], permitidos: [/^width:\$\{/, /^background:\$\{/, /^color:\$\{/] },
  { f: 'js/core/pin-bio.js', prefijos: ['pin-fila', 'btn-flex1', 'btn-block', 'btn-peligro'], permitidos: [] },
  { f: 'js/core/gastos-fijos-progress.js', prefijos: ['fijos-progress'], permitidos: [] },
  // feed de actividad: solo quedan el fondo del ícono y el color del monto, que salen de cada movimiento
  { f: 'js/modules/actividad-reciente.js', prefijos: ['feed-'], permitidos: [/^(background|color):\$\{/] },
  // cuentas: solo quedan valores calculados: tamaño/colores del ícono de cada cuenta (elegidos por el usuario), el fondo/color de cada
  // opción de la cuadrícula de íconos y las variables --cuenta/--cuenta-rgb de cada tarjeta del selector
  { f: 'js/modules/cuentas.js', prefijos: ['cuenta-', 'gasto-item-', 'gasto-nombre-fila', 'badge-xs', 'ico-inline', 'nc-icon-opt'],
    permitidos: [/^width:\$\{/, /^background:\$\{/, /^color:\$\{/, '${vars}'] },
  // analisis: solo quedan los anchos/alturas de las barras (porcentaje calculado) y el display:none del tooltip del patrimonio, que JS conmuta
  { f: 'js/modules/analisis.js', prefijos: ['an-', 'presup-bar-fill', 'presup-input'], armadas: ['an-t-', 'an-bg-'], permitidos: [/^width:\$\{/, /^height:\$\{/, 'display:none;'] },
  // spotify: solo quedan 3 display:none (avatares y aviso del selector de persona) que el JS conmuta
  { f: 'js/modules/spotify.js', prefijos: ['sp-', 'badge-xs', 'row-name-13', 'cuenta-flecha'], permitidos: ['display:none;'] },
  // prestado: solo queda el color/fondo del avatar de cada persona (lo elige el usuario)
  { f: 'js/modules/prestado.js', prefijos: ['pr-', 'badge-xs', 'ico-inline', 'cuenta-flecha', 'cuenta-svg-mid'], permitidos: [/^color:\$\{/] },
  // nu: solo queda el ancho (porcentaje calculado) de las barras de progreso de la meta; los colores por estado son clases nu-fill-/nu-estado-
  { f: 'js/modules/subcuentas.js', prefijos: ['nu-', 'subcuenta-meta-fill'], armadas: ['nu-estado-', 'nu-fill-'], permitidos: [/^width:\$\{/] },
  // alcancia: solo quedan 4 display:none que JS conmuta (bloque de origen dividido, grupo de deudor, desglose del historial); `sinCss`: ganchos
  // de JS que ya existían y no tienen regla. Colores por tipo/diferencia = clases alc-c-* y alc-dif-*
  { f: 'js/modules/alcancia.js', prefijos: ['alc-'], armadas: ['alc-c-', 'alc-dif-'], sinCss: ['alc-hist-chevron', 'alc-dep-monto'], permitidos: ['display:none;'] },
  // tarjetas: solo quedan los anchos de barra (porcentaje calculado) y el cursor del fragmento de atributos _tcAttrs (se inserta en etiquetas ajenas, no puede llevar class)
  { f: 'js/modules/tarjetas-credito.js', prefijos: ['tc-', 'badge-xs'], permitidos: [/^width:\$\{/, 'cursor:pointer;'] },
  // encargos: quedan el display:none del avatar del selector de persona (JS lo conmuta) y el cursor del fragmento de atributos _encargoAttrs (se inserta en etiquetas ajenas)
  { f: 'js/modules/encargos.js', prefijos: ['enc-'], permitidos: ['display:none;', 'cursor:pointer;', /^color:\$\{/] },
  // personas: quedan solo valores calculados — el ancho de las barras de progreso, el color elegido por el usuario para cada avatar (color/fondo/borde con ${color}) y el fondo de cada muestra de la paleta
  { f: 'js/modules/personas.js', prefijos: ['pe-'], permitidos: [/^width:\$\{/, /^(color|background):\$\{/] },
  // plata comprometida: quedan 11 display:none que JS conmuta (selects ocultos, bloques de origen/destino, ingreso libre y recordatorios) y el ancho calculado de la barra de comprometido (los estados del balance y de los botones de origen son clases is-…)
  { f: 'js/modules/plata-comprometida.js', prefijos: ['cp-'], armadas: ['cp-tbg-', 'cp-tc-', 'cp-c-'], permitidos: ['display:none;', /^width:\$\{/] },
  // index.html: quedan 110 style="". 98 son display:none que JS conmuta (style.display=''); 1 min-height y 1 avatar que JS vacía con ''; y el PRIMER PINTADO
  // (#fb-loading-screen, #fb-login-screen, #pin-screen, #toast-container: styles.css es async y eso se ve antes de que llegue; ver comentario del <head>)
  { f: 'index.html', prefijos: ['ix-'], permitidos: ['display:none;', 'display:flex;', 'display:flex', 'display:contents;', 'min-height:148px;', 'visibility:hidden;',
    'background:rgba(var(--blue-rgb),.15);color:var(--blue);border-color:rgba(var(--blue-rgb),.3);',
    /^display:none;position:absolute;inset:0;background:rgba\(0,0,0,\.75\)/, /^background:var\(--bg2\);border:1px solid var\(--border2\);border-radius:var\(--radius\);padding:22px/,
    /^font-size:15px;font-weight:600;margin-bottom:8px;$/, /^font-size:13px;color:var\(--text2\);margin-bottom:18px;line-height:1\.5;$/, 'display:flex;gap:8px;', /^flex:1;padding:10px;border-radius:var\(--radius-sm\);font-size:13px;font-weight:500;/] },
  // movimientos: detalle de un movimiento, sin ningún style="" (el color del monto sale de mdet-c-accent/red/amber)
  { f: 'js/core/movimientos.js', prefijos: ['mdet-', 'badge-xs'], permitidos: [] },
  // wrapped: su CSS vive en css/wrapped.css (cssEn), que enlaza el propio archivo. Solo queda el retraso de animación de cada punto de la línea,
  // un valor distinto por punto (i*0.09s) que no puede ser una clase.
  { f: 'js/modules/wrapped.js', prefijos: ['wrapped-'], cssEn: ['css/wrapped.css'], sinCss: ['wrapped-line-path', 'wrapped-mensual-svg', 'wrapped-mes-dot'], permitidos: [/^animation-delay:\$\{/] },
];

CONVERTIDOS.forEach(({ f, prefijos, permitidos, cssEn = [], armadas = [], sinCss = [] }) => {
  const css = CSS + cssEn.map(leer).join('\n');
  const src = leer(f);
  test(`${f} — no queda ningún style="" estático (solo lo permitido: display:none que JS conmuta o valores calculados)`, () => {
    const usados = [...src.matchAll(/style=\\?"([^"]*)"/g)].map(m => m[1]);
    const extra = usados.filter(v => !permitidos.some(p => (p instanceof RegExp ? p.test(v) : p === v)));
    assert.deepEqual(extra, [], 'estilo inline nuevo: muévelo a una clase en css/styles.css');
  });
  test(`${f} — toda clase ${prefijos.join('/')}* que usa existe en styles.css`, () => {
    const re = new RegExp(`\\b((?:${prefijos.map(p => p.replace('-', '\\-')).join('|')})[a-z0-9-]*)`, 'g');
    // solo lo que está dentro de class="…" / className = '…' (los ids de DOM con el mismo prefijo no cuentan)
    const trozos = [...src.matchAll(/class=\\?"([^"]*)"|className\s*=\s*'([^']*)'/g)].map(m => m[1] || m[2]).join(' ');
    // `armadas`: prefijos de clases que el código completa con una variable (p. ej. an-t-${tono}); se verifican aparte, valor por valor
    const clases = [...new Set([...trozos.matchAll(re)].map(m => m[1]))].filter(c => !armadas.includes(c) && !sinCss.includes(c));
    assert.ok(clases.length > 0);
    const faltan = clases.filter(c => !new RegExp('\\.' + c.replace(/-/g, '\\-') + '(?![\\w-])').test(css));
    assert.deepEqual(faltan, []);
  });
});

// La guardia de arriba solo mira la lista CONVERTIDOS. Esta vale para TODO js/: un archivo nuevo (o uno de la lista) no puede traer
// style="" estático ni armar estilos con .style.cssText = '…' (una clase de estado `is-…` en css/styles.css hace lo mismo y se puede revisar).
// Lo único permitido fuera de la lista: el panel de diagnóstico #sheetdebug (herramienta de desarrollo, no es interfaz).
const _archivosJs = (() => {
  const salida = [];
  (function recorrer(d) {
    for (const e of fs.readdirSync(path.join(RAIZ, d), { withFileTypes: true })) {
      const rel = d + '/' + e.name;
      if (e.isDirectory()) recorrer(rel); else if (e.name.endsWith('.js')) salida.push(rel);
    }
  })('js');
  return salida;
})();
const _CSSTEXT_PERMITIDO = new Set(['js/core/sheet-behavior.js']);

test('ningún archivo de js/ fuera de la lista trae style="" estático', () => {
  const cubiertos = new Set(CONVERTIDOS.map(c => c.f));
  const extra = _archivosJs.filter(f => !cubiertos.has(f) && /style=\\?["']/.test(leer(f)));
  assert.deepEqual(extra, [], 'style="" estático en un archivo sin guardia: usa una clase en css/styles.css (o agrégalo a CONVERTIDOS con lo permitido)');
});

test('ningún archivo de js/ arma estilos con .style.cssText (clase de estado is-… en su lugar)', () => {
  const extra = _archivosJs.filter(f => !_CSSTEXT_PERMITIDO.has(f) && /\.style\.cssText\b/.test(leer(f)));
  assert.deepEqual(extra, []);
});

test('las clases de estado que el JS pone por classList existen en styles.css', () => {
  const pares = [
    ['js/modules/plata-comprometida.js', ['is-origen-subcuenta', 'is-origen-tarjeta', 'is-origen-inactivo', 'is-exceso', 'is-libre', 'is-asignado', 'is-sin-comprometer']],
    ['js/modules/encargos.js', ['encargo-perfil-chip']],
    ['js/modules/analisis.js', ['analisis-barra-tooltip']],
    ['js/core/navegacion.js', ['screen-loading']],
  ];
  pares.forEach(([archivo, clases]) => clases.forEach(c => {
    assert.ok(leer(archivo).includes("'" + c + "'"), archivo + ' ya no usa ' + c);
    assert.match(CSS, new RegExp('\\.' + c.replace(/-/g, '\\-') + '(?![\\w-])'), 'falta .' + c + ' en styles.css');
  }));
});

test('el resumen vacío del diferencial se colapsa (antes lo hacía [style*="min-height"]:empty sobre el style inline)', () => {
  assert.match(CSS, /\.diferencial-resumen:empty\{min-height:0;?\}/);
});

test('wrapped: el mood de cada slide se lee de la clase de color del número grande (antes leía el style inline)', () => {
  const w = leer('js/modules/wrapped.js');
  assert.match(w, /_moodRegex = \/\(\?:\^\|\[\\s"\]\)\(c-purple\|c-blue\|c-amber\|c-red\|c-green\)/);
  // todo color que se le pasa a _wrappedSlideBignum tiene clase en _wrappedColorClase
  const mapa = /const mapa = \{([^}]*)\}/.exec(w)[1];
  const usados = new Set([...w.matchAll(/_wrappedSlideBignum\([\s\S]*?'(var\(--[a-z]+\))'\s*,\s*\{/g)].map(m => m[1]));
  assert.ok(usados.size >= 5);
  usados.forEach(c => assert.ok(mapa.includes(`'${c}'`), `color sin clase en wrapped: ${c}`));
});

test('analisis: los tonos que arma el código (an-t-X, an-bg-X) existen todos en styles.css', () => {
  const css = leer('css/styles.css'), src = leer('js/modules/analisis.js');
  // los tonos posibles salen de los arreglos/ternarios que arman `tono`
  const tonos = ['red', 'amber', 'accent', 'blue', 'purple', 'text2'];
  tonos.forEach(t => { ['an-t-', 'an-bg-'].forEach(p => assert.ok(new RegExp('\\.' + p + t + '(?![\\w-])').test(css), `falta .${p}${t}`)); });
  // y el código no usa un tono que no esté en la lista
  const usados = new Set([...src.matchAll(/'(red|amber|accent|blue|purple|text2)'/g)].map(m => m[1]));
  usados.forEach(t => assert.ok(tonos.includes(t), t));
});

test('spotify: los colores de cV() (c-green, c-red, sp-t-neu) existen en styles.css', () => {
  const css = leer('css/styles.css');
  ['c-green', 'c-red', 'sp-t-neu'].forEach(c => assert.ok(new RegExp('\\.' + c + '(?![\\w-])').test(css), c));
  assert.match(leer('js/modules/spotify.js'), /const cV=\(v\)=>v>0\?'c-green':v<0\?'c-red':'sp-t-neu'/);
});

test('prestado: las clases de color de los tipos de extra (clase: en _extTipos) existen en styles.css', () => {
  const css = leer('css/styles.css'), src = leer('js/modules/prestado.js');
  const clases = [...src.matchAll(/color: 'var\(--[a-z0-9]+\)', clase: '([a-z0-9-]+)'/g)].map(m => m[1]);
  assert.ok(clases.length === 4, 'debe haber 4 tipos de extra con clase');
  clases.forEach(c => assert.ok(new RegExp('\\.' + c + '(?![\\w-])').test(css), c));
});

test('nu: los estados que arma el código (nu-estado-X, nu-fill-X) existen en styles.css y no queda estadoColors', () => {
  const css = leer('css/styles.css'), src = leer('js/modules/subcuentas.js');
  ['ok', 'warn', 'late'].forEach(e => ['nu-estado-', 'nu-fill-'].forEach(p => assert.ok(new RegExp('\\.' + p + e + '(?![\\w-])').test(css), p + e)));
  assert.doesNotMatch(src, /estadoColors/);
  assert.match(src, /const estado\s*=\s*p\.diferencia\s*>=\s*0\s*\?\s*'ok'\s*:\s*\(p\.diferencia\s*>\s*-\(p\.cuotaMensual\*0\.5\)\s*\?\s*'warn'\s*:\s*'late'\)/);
});

test('alcancia: las clases de color que arma el código (alc-c-X, alc-dif-X) existen en styles.css', () => {
  const css = leer('css/styles.css');
  ['alc-c-accent', 'alc-c-amber', 'alc-c-red', 'alc-c-text3', 'alc-dif-0', 'alc-dif-pos', 'alc-dif-neg'].forEach(c => assert.ok(new RegExp('\\.' + c + '(?![\\w-])').test(css), c));
  const src = leer('js/modules/alcancia.js');
  // los mapas de color que alimentan class=\"…\" son clases (el hint.style.color y el fill del SVG sí siguen usando var(--x), por CSSOM/atributo SVG)
  for (const nombre of ['tipoColor', 'diferencialColor', 'diferencialMsgColor']) {
    const linea = src.split('\n').find(l => l.includes('const ' + nombre));
    assert.ok(linea && !/var\(--/.test(linea), nombre);
  }
});

test('plata comprometida: las clases por tipo (cp-tbg-X, cp-tc-X) y los colores que arma el código existen en styles.css', () => {
  const css = leer('css/styles.css'), src = leer('js/modules/plata-comprometida.js');
  ['reposicion', 'gasto', 'abono_deuda', 'otro'].forEach(t => ['cp-tbg-', 'cp-tc-'].forEach(p => {
    assert.ok(new RegExp('\\.' + p + t + '(?![\\w-])').test(css), p + t);
    assert.ok(new RegExp("k:'" + t + "'").test(src), 'falta k:' + t + ' en _PLATA_COMPROMETIDA_TIPO_LABELS');
  }));
  ['cp-c-red', 'cp-c-amber', 'cp-c-text3'].forEach(c => assert.ok(new RegExp('\\.' + c + '(?![\\w-])').test(css), c));
  assert.doesNotMatch(src, /ti\.(bg|border|color)\b/, 'los colores por tipo son clases, no ti.bg/border/color');
});

test('index.html: cada clase ix-* con min-height tiene su regla :empty (reemplaza a [style*="min-height"]:empty, que ya no ve el inline)', () => {
  const css = leer('css/styles.css');
  const reglas = [...css.matchAll(/(^|\n)([^{}\n]*\.(ix-[\w-]+)[^{}\n]*)\{([^}]*)\}/g)];
  const conMin = reglas.filter(m => /min-height/.test(m[4]) && !/:empty/.test(m[2])).map(m => m[3]);
  assert.ok(conMin.length >= 20, 'se esperaban ~29 clases con min-height; hay ' + conMin.length);
  conMin.forEach(c => assert.ok(new RegExp('\\.' + c + ':empty\\{min-height:0 !important;\\}').test(css), c + ' sin :empty'));
});

test('index.html: el primer pintado (carga, login, PIN, toasts) conserva sus style="" porque styles.css es async', () => {
  const html = htmlClasico(leer('index.html'));
  assert.match(html, /<div[^>]*id="fb-loading-screen"[^>]*style="display:flex;?"|<div[^>]*style="display:flex;?"[^>]*id="fb-loading-screen"/);
  assert.match(html, /id="fb-loading-screen"/);
  // un style="" de más aquí es intencional: si alguien lo mueve a styles.css, la pantalla de carga se vería sin estilo hasta que llegue el CSS
  const i = html.indexOf('id="pin-screen"');
  assert.ok(html.slice(i, i + 4000).includes('style="'), 'pin-screen conserva su estilo inline');
});

test('styles.css es CSS válido de punta a punta: llaves balanceadas y sin comillas escapadas (\\\' o \\") heredadas de cadenas JS', () => {
  const css = leer('css/styles.css').replace(/\/\*[\s\S]*?\*\//g, '');
  let d = 0; for (const c of css) { if (c === '{') d++; if (c === '}') d--; assert.ok(d >= 0, 'llave de cierre de más'); }
  assert.equal(d, 0, 'llaves sin cerrar');
  // una comilla escapada dentro de una declaración es CSS inválido y el navegador descarta también las reglas siguientes (pasó con .cp-dev-tag)
  assert.doesNotMatch(css, /\\['"]/);
});

test('alcancia: el margen inferior de la fila "Duración" solo existe cuando hay racha (era un style condicional, no fijo)', () => {
  const src = leer('js/modules/alcancia.js');
  assert.match(src, /<div class="row\$\{rachaMsg \? ' alc-fila-mb8' : ''\}">/);
  assert.doesNotMatch(src, /rachaMsg \? '' : ''/);
});

test('index.html: #gv_fuente_hint conserva visibility:hidden inline (styles.css lo usa como selector de atributo)', () => {
  assert.match(htmlClasico(leer('index.html')), /id="gv_fuente_hint"[^>]*style="visibility:hidden;"|style="visibility:hidden;"[^>]*id="gv_fuente_hint"/);
});

test('styles.css: un parser real (jsdom) lee tantas reglas como bloques de nivel superior (ninguna se pierde por un error de sintaxis)', { skip: (() => { try { require('jsdom'); return false; } catch { return 'jsdom no instalado'; } })() }, () => {
  const { JSDOM } = require('jsdom');
  const css = leer('css/styles.css');
  const limpio = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let d = 0, bloques = 0; for (const c of limpio) { if (c === '{') { if (d === 0) bloques++; d++; } if (c === '}') d--; }
  const estadoActual = new JSDOM('<style></style>').window.document.querySelector('style'); estadoActual.textContent = css;
  assert.equal(estadoActual.sheet.cssRules.length, bloques);
});

test('la app habla de tú en todo el texto (sin voseo) — index.html y js/', () => {
  // Formas voseantes inequívocas (no coinciden con ninguna forma de «tú»): tenés, podés, administrás, creá, registrá…
  const L = '[\\wáéíóúñÁÉÍÓÚÑ]'; // \b de JS no reconoce las tildes («registrándose» no es «registrá»)
  const VOSEO = new RegExp(`(?<!${L})(vos|tenés|podés|querés|sabés|usás|guardás|administrás|agregás|tocás|gastás|llevás|recibís|registrás|ganás|perdés|recuperás|entregás|acabás|abrís|elegí|ingresá|seleccioná|registrá|creá|agregá|escribí|confirmá|borrá|cargá|esperá|contá|ponelo|ponés|fijate|acordate|eliminá|editá|mirá|poné|pegá|usá|hacé|marcá|activá|desactivá|aceptá|cancelá|continuá|revisá|probá|intentá|volvé|dejá|completá|elegilo|mandá|cobrá|pagá|prestá|sumá|restá|tocá|deslizá|asigná|indicá|volvé)(?!${L})`);
  const archivos = ['index.html'];
  const recorrer = d => fs.readdirSync(path.join(__dirname, '..', d), { withFileTypes: true }).forEach(e => {
    const rel = d + '/' + e.name;
    if (e.isDirectory()) recorrer(rel); else if (e.name.endsWith('.js')) archivos.push(rel);
  });
  recorrer('js');
  const hallazgos = [];
  for (const f of archivos) {
    fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split('\n').forEach((l, i) => {
      const m = l.match(VOSEO); if (m) hallazgos.push(`${f}:${i + 1} «${m[0]}»`);
    });
  }
  assert.deepEqual(hallazgos, [], 'voseo: usa tuteo (tienes, puedes, crea…)');
});

test('sin símbolos de texto decorativos (› ‹ ← → ↑ ↓ ↔ ÷ ✓ ⚠): iconos solo con SVG o Font Awesome', () => {
  // Un símbolo de texto se puede seleccionar y copiar y no sigue la fuente de la app. Los comentarios no cuentan.
  const SIMBOLOS = /[›‹←→↑↓↔÷✓✔✕⚠]/;
  const archivos = ['index.html'];
  const recorrer = d => fs.readdirSync(path.join(__dirname, '..', d), { withFileTypes: true }).forEach(e => {
    const rel = d + '/' + e.name;
    if (e.isDirectory()) recorrer(rel); else if (e.name.endsWith('.js')) archivos.push(rel);
  });
  recorrer('js');
  const hallazgos = [];
  for (const f of archivos) {
    const sinComentarios = fs.readFileSync(path.join(__dirname, '..', f), 'utf8')
      .replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ''))
      .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ''));
    sinComentarios.split(/\r?\n/).forEach((l, i) => { // /\r?\n/: en archivos CRLF el `.` de JS no cruza el \r
      const codigo = l.replace(/(^|\s)\/\/.*$/, '$1');
      const m = codigo.match(SIMBOLOS);
      if (m) hallazgos.push(`${f}:${i + 1} «${m[0]}»`);
    });
  }
  assert.deepEqual(hallazgos, [], 'usa un SVG o una clase fa-solid fa-… en vez del símbolo de texto');
});

test('todo <svg> es decorativo (aria-hidden) o tiene nombre accesible (role / aria-label): el lector y «copiar» no leen «svg»', () => {
  const archivos = ['index.html'];
  const recorrer = d => fs.readdirSync(path.join(__dirname, '..', d), { withFileTypes: true }).forEach(e => {
    const rel = d + '/' + e.name;
    if (e.isDirectory()) recorrer(rel); else if (e.name.endsWith('.js')) archivos.push(rel);
  });
  recorrer('js');
  const sueltos = [];
  for (const f of archivos) {
    const t = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    (t.match(/<svg\b[^>]*>/g) || []).forEach(tag => { if (!/\baria-(hidden|label|labelledby)\b|\brole=/.test(tag)) sueltos.push(f + ': ' + tag.slice(0, 70)); });
  }
  assert.deepEqual(sueltos, [], 'agrega aria-hidden="true" al <svg> decorativo');
});

// Mejora 2: los círculos decorativos del héroe siguen el color de cada héroe (variable --hero-rgb), no un --accent fijo.
test('héroes: ::before/::after usan --hero-rgb y cada variante de color la redefine', () => {
  const regla = sel => (CSS.match(new RegExp('(?:^|\\n)' + sel.replace(/[.:]/g, '\\$&') + '\\{[^}]*\\}')) || [''])[0];
  for (const pseudo of ['.hero::before', '.hero::after']) {
    const r = regla(pseudo);
    assert.ok(r, 'existe ' + pseudo);
    assert.ok(/rgb\(var\(--hero-rgb\)\)/.test(r), pseudo + ' usa --hero-rgb');
    assert.ok(!/var\(--accent\)/.test(r), pseudo + ' no usa --accent fijo');
  }
  const html = htmlClasico(leer('index.html'));
  const variantes = new Set();
  for (const m of html.matchAll(/class="hero (hero-[a-z]+)[" ]/g)) variantes.add(m[1]);
  assert.ok(variantes.size >= 2, 'hay variantes de color en index.html');
  for (const v of variantes) {
    assert.ok(new RegExp('\\.hero\\.' + v + '\\{[^}]*--hero-rgb:\\d+,\\d+,\\d+').test(CSS), v + ' define --hero-rgb');
  }
});

// Mejora 8: el botón de confirmar «Eliminar cuenta» es rojo (y atenuado mientras está deshabilitado). Lleva #del-account-actions
// delante porque `#del-account-actions button` es más específico que `#del-account-confirm` y le pisaba el color.
test('eliminar cuenta: el botón de confirmar es rojo con una regla que gana a la genérica', () => {
  assert.ok(/#del-account-actions #del-account-confirm\{[^}]*background:var\(--red\)/.test(CSS));
  assert.ok(/#del-account-actions #del-account-confirm:disabled\{[^}]*opacity:\.4/.test(CSS));
  assert.ok(!/(^|\n)#del-account-confirm\{/.test(CSS), 'sin la regla suelta que perdía por especificidad');
});

// Mejora 9: en el detalle de TODA cuenta el orden es Encargos → Movimientos (título, filtros, lista en un solo bloque que se
// oculta sin movimientos, dejando solo el estado vacío).
test('detalle de cuenta: Encargos antes que el bloque de Movimientos, y el bloque se oculta sin movimientos', () => {
  const html = htmlClasico(leer('index.html'));
  for (const [encargo, titulo] of [['det-cuenta-encargos', 'Movimientos registrados</div>'], ['det-nu-encargos', 'Movimientos de la cuenta</div>']]) {
    const iEncargo = html.indexOf('id="' + encargo + '"'), iBloque = html.indexOf('class="cuenta-movs-bloque"', iEncargo);
    assert.ok(iEncargo > 0 && iBloque > iEncargo, encargo + ' va antes de su bloque de movimientos');
    assert.ok(html.slice(iBloque, iBloque + 400).includes(titulo), 'el título vive dentro del bloque');
  }
  assert.ok(/\.cuenta-movs-bloque-vacio > \.sec-title[^{]*\{display:none/.test(CSS));
  assert.ok(leer('js/modules/cuentas.js').includes("classList.toggle('cuenta-movs-bloque-vacio', !movimientos.length)"));
});
});

_describe('innerhtml', () => {
// A11: ningún `x.innerHTML = \`…${…}…\`` nuevo sin la etiqueta html``. Lo que ya había se revisó a mano: solo interpola números
// (fmt), clases/íconos internos o texto ya escapado con escHtml(); por eso se fija la cantidad por archivo. Si este test falla:
// usa html`…` (escapa solo) en vez de plantilla normal, o, si de verdad solo interpolas números o constantes, súbelo aquí.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..', 'js');
const REVISADOS = {
  'modules/plata-comprometida.js': 4,
  'modules/inicio.js': 3,
  'modules/analisis.js': 2,
  'core/diferencial.js': 1,
};
function archivos(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? archivos(path.join(dir, e.name)) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []);
}
test('innerHTML con interpolación sin html``: solo los casos revisados', () => {
  const hallados = {};
  for (const f of archivos(RAIZ)) {
    const rel = path.relative(RAIZ, f).split(path.sep).join('/');
    const n = fs.readFileSync(f, 'utf8').split('\n').filter(l => /innerHTML\s*\+?=\s*`[^`]*\$\{/.test(l) && !/html`/.test(l)).length;
    if (n) hallados[rel] = n;
  }
  assert.deepEqual(hallados, REVISADOS);
});
});

_describe('refresh', () => {
// tests/refresh.test.js — Refresh (js/core/refresh.js): registro de partes de refresh() en vez de una cadena de parches.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');

const RAIZ = path.join(__dirname, '..');
function nueva(activas = []) {
  const ctx = loadApp([path.join(RAIZ, 'js/core/core-state.js')], { permissive: true });
  ctx.document.getElementById = id => ({ classList: { contains: c => c === 'active' && activas.some(n => id === 'screen-' + n) } });
  ctx._refreshNucleo = () => {}; // el cuerpo de siempre (hero, listas) no es lo que se prueba aquí
  ctx.Periodo = { conMemoria: fn => fn(), invalidarMemoria() {} }; // refresh() lo abre alrededor del repintado (js/core/periodo.js)
  return ctx;
}
const silencio = fn => { const e = console.error; const l = []; console.error = (...a) => l.push(a); try { return [fn(), l]; } finally { console.error = e; } };

test('Refresh: corre las partes en orden de `orden` y, a igual orden, en orden de registro', () => {
  const { Refresh } = nueva(); const v = [];
  Refresh.registrar('c', () => v.push('c'), { orden: 200 });
  Refresh.registrar('a', () => v.push('a'));
  Refresh.registrar('b', () => v.push('b'));
  Refresh.registrar('z', () => v.push('z'), { orden: 1 });
  Refresh.ejecutar();
  assert.deepEqual(v, ['z', 'a', 'b', 'c']);
});

test('Refresh: una parte que falla no silencia a las siguientes, y deja rastro en consola con su id', () => {
  const { Refresh } = nueva(); const v = [];
  Refresh.registrar('rota', () => { throw new Error('boom'); });
  Refresh.registrar('sana', () => v.push('sana'));
  const [, log] = silencio(() => Refresh.ejecutar());
  assert.deepEqual(v, ['sana']);
  assert.equal(log.length, 1);
  assert.equal(log[0][0], '[Refresh:rota]');
});

test('Refresh: registrar el mismo id REEMPLAZA (un módulo lazy cargado dos veces no se duplica) y conserva su lugar', () => {
  const { Refresh } = nueva(); const v = [];
  Refresh.registrar('a', () => v.push('a1'));
  Refresh.registrar('b', () => v.push('b'));
  Refresh.registrar('a', () => v.push('a2'));
  Refresh.ejecutar();
  assert.deepEqual(v, ['a2', 'b']);
  assert.equal(Refresh.registrados().length, 2);
});

test('Refresh: `pantalla` limita la parte a cuando esa pantalla está activa (string o lista); sin `pantalla` corre siempre', () => {
  const { Refresh } = nueva(['encargos']); const v = [];
  Refresh.registrar('enc', () => v.push('enc'), { pantalla: 'encargos' });
  Refresh.registrar('hist', () => v.push('hist'), { pantalla: 'historial' });
  Refresh.registrar('varias', () => v.push('varias'), { pantalla: ['historial', 'encargos'] });
  Refresh.registrar('siempre', () => v.push('siempre'));
  Refresh.ejecutar();
  assert.deepEqual(v, ['enc', 'varias', 'siempre']);
});

test('Refresh: quitar() y validación de argumentos', () => {
  const { Refresh } = nueva(); const v = [];
  Refresh.registrar('a', () => v.push('a')); Refresh.quitar('a'); Refresh.ejecutar();
  assert.deepEqual(v, []);
  assert.throws(() => Refresh.registrar('', () => {}));
  assert.throws(() => Refresh.registrar('x', null));
});

test('refresh() corre primero el cuerpo de siempre y después las partes registradas', () => {
  const ctx = nueva(); const v = [];
  // refresh() llama a _refreshNucleo por nombre global: se reemplaza por una marca
  ctx._refreshNucleo = () => v.push('nucleo');
  ctx.Refresh.registrar('x', () => v.push('x'));
  ctx.refresh();
  assert.deepEqual(v, ['nucleo', 'x']);
});

test('guarda: ningún js/ vuelve a envolver window.refresh a mano ni con hookGlobal — se usa Refresh.registrar', () => {
  const sinComentarios = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  const archivos = ['core', 'modules'].flatMap(d => fs.readdirSync(path.join(RAIZ, 'js', d)).map(f => path.join(RAIZ, 'js', d, f))).filter(f => f.endsWith('.js'));
  const re = /window\.refresh\s*=[^=]|(?:^|[^.\w])refresh\s*=\s*function|hookGlobal\(\s*['"]refresh['"]/m;
  const malos = archivos.filter(f => re.test(sinComentarios(fs.readFileSync(f, 'utf8')))).map(f => path.relative(RAIZ, f));
  assert.deepEqual(malos, []);
});
});

_describe('gastos-filtros', () => {
// tests/gastos-filtros.test.js — Gastos: el filtro por mes y el «Total mensual fijo» solo aparecen cuando aportan algo.
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadApp } = require('./support/load-app');

const CORE_DIR = process.env.MIS_FINANZAS_CORE_DIR || path.join(__dirname, '..', 'js', 'core');
const MODULES_DIR = process.env.MIS_FINANZAS_MODULES_DIR || path.join(__dirname, '..', 'js', 'modules');

function app(S = {}) {
  const ctx = loadApp([
    path.join(CORE_DIR, 'core-state.js'), path.join(CORE_DIR, 'periodo.js'), path.join(CORE_DIR, 'rendimiento.js'),
    path.join(CORE_DIR, 'calc-helpers.js'), path.join(CORE_DIR, 'html-tag.js'), path.join(CORE_DIR, 'umbrales.js'), path.join(CORE_DIR, 'reglas.js'), path.join(CORE_DIR, 'salud.js'), path.join(CORE_DIR, 'plan-deudas.js'), path.join(CORE_DIR, 'split.js'), path.join(MODULES_DIR, 'gastos.js'),
  ], { permissive: true });
  Object.assign(ctx.S, S);
  // document que recuerda el estado de cada id (el stub normal devuelve un elemento nuevo en cada llamada)
  const els = {};
  const base = ctx.document;
  ctx.document = Object.assign({}, base, {
    getElementById(id) { return els[id] || (els[id] = Object.assign(base.getElementById(id), { innerHTML: '', textContent: '', style: {} })); },
    querySelector(sel) { return els[sel] || (els[sel] = Object.assign(base.querySelector(sel), { style: {} })); },
  });
  return { ctx, els };
}
const gasto = (id, fecha, monto = 1000) => ({ id, fecha, monto, desc: 'x', cat: 'Otros', fuente: 'nequi' });
const oculto = (el) => el.style.display === 'none';

describe('gastos — filtro por mes', () => {
  test('sin gastos o con un solo mes el filtro no aparece (filtrar por ese mes es lo mismo que «Todos»)', () => {
    for (const gastosVar of [[], [gasto('a', '2026-10-05'), gasto('b', '2026-10-20')]]) {
      const { ctx, els } = app({ gastosVar });
      ctx.renderMesFiltros();
      assert.ok(oculto(els.mesFilter), 'oculto');
      assert.equal(els.mesFilter.innerHTML, '');
    }
  });

  test('desde el segundo mes con gastos aparece, con «Todos» y un chip por mes', () => {
    const { ctx, els } = app({ gastosVar: [gasto('a', '2026-09-30'), gasto('b', '2026-10-05')] });
    ctx.renderMesFiltros();
    assert.ok(!oculto(els.mesFilter));
    assert.ok(String(els.mesFilter.innerHTML).includes('Todos'));
    assert.equal((String(els.mesFilter.innerHTML).match(/mf-chip/g) || []).length, 3);
  });

  test('un mes que solo tiene un retiro manual también cuenta como mes elegible', () => {
    const { ctx, els } = app({
      gastosVar: [gasto('a', '2026-10-05')],
      movimientos: [{ id: 'r1', tipo: 'salida_manual', clase: 'gasto', fecha: '2026-09-10', monto: 5000, fuente: 'nequi' }],
    });
    ctx.renderMesFiltros();
    assert.ok(!oculto(els.mesFilter));
  });

  test('si el mes filtrado deja de existir (se borraron sus gastos) el filtro vuelve a «todos» y la lista no queda vacía', () => {
    const { ctx, els } = app({ gastosVar: [gasto('a', '2026-09-30'), gasto('b', '2026-10-05')] });
    ctx.setMesFiltro('2026-09');
    ctx.S.gastosVar = ctx.S.gastosVar.filter((g) => g.id !== 'a'); // ya solo queda octubre
    ctx.renderMesFiltros();
    assert.ok(oculto(els.mesFilter));
    // La lista muestra el gasto de octubre (no queda filtrada a septiembre, que ya no tiene gastos).
    assert.equal(els.totalGVFilt.textContent, ctx.fmt(1000));
  });
});

describe('gastos — total mensual fijo', () => {
  test('sin gastos fijos el «Total mensual fijo» se oculta; con uno aparece', () => {
    const sin = app({ gastosFijos: [] });
    sin.ctx.renderGastosFijos();
    assert.ok(oculto(sin.els.gfTotalCard));
    const con = app({ gastosFijos: [{ id: 'g1', nombre: 'Arriendo', monto: 500000, cat: 'Hogar', dia: 1 }] });
    con.ctx.renderGastosFijos();
    assert.ok(!oculto(con.els.gfTotalCard));
  });
});
});
