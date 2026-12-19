#!/usr/bin/env node
// herramientas/migrar-iconos.js
//
// Migra los SVG inline repetidos (index.html + js/**) a una sola sprite de <symbol>, sin tocar tus archivos:
// escribe todo en una carpeta de salida y deja un reporte. Sin dependencias (solo Node 18+).
//
//   node herramientas/migrar-iconos.js --entrada . --salida ./migracion-iconos
//
// Opciones:
//   --entrada <carpeta>   raíz del proyecto (donde está index.html y la carpeta js/)      [.]
//   --salida <carpeta>    dónde escribir el resultado                                       [<entrada>/migracion-iconos]
//   --html <archivo>      HTML principal, relativo a la entrada                             [index.html]
//   --js <carpeta>        carpeta de JS, relativa a la entrada                              [js]
//   --excluir a.js,b.js   archivos JS que NO se tocan (por nombre)                          [iconos-cuenta.js]
//   --conservar-xmlns     no quitar xmlns="http://www.w3.org/2000/svg" de los SVG migrados
//   --nombres <json>      {"a1b2c3": "check", ...}: renombra iconos (id i-a1b2c3 → i-check) [<entrada>/nombres.json si existe]
//
// Qué hace con cada <svg ...>CONTENIDO</svg>:
//   - Lo deja como <svg ...mismos atributos...><use href="#i-xxxxxx"/></svg> y guarda CONTENIDO una sola vez como <symbol>.
//   - Los atributos del <svg> (width, height, fill, stroke, stroke-width, class, aria-*) se quedan donde están:
//     por eso un mismo dibujo con distinto grosor o tamaño comparte símbolo.
//   - La sprite va en index.html justo después de <body>, entre marcadores, y se puede volver a correr el script
//     (conserva los símbolos existentes y sus nombres).
//
// Qué NO migra (queda tal cual y el reporte lo lista con su motivo):
//   - SVG con partes dinámicas (${...}) en el contenido o sin viewBox fijo (gráficos de wrapped/alcancía, etc.)
//   - SVG con degradados, ids, class/style dentro, texto, animaciones, filtros o máscaras
//   - SVG que el código usa fuera del DOM (data:image/svg, Blob, canvas, XMLSerializer…): un <use> no funciona ahí
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
const flag = n => args.includes('--' + n);
if (flag('ayuda') || flag('help')) {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n'));
  process.exit(0);
}

const RAIZ = path.resolve(opt('entrada', '.'));
const SALIDA = path.resolve(opt('salida', path.join(RAIZ, 'migracion-iconos')));
const HTML = opt('html', 'index.html');
const CARPETA_JS = opt('js', 'js');
const EXCLUIR = opt('excluir', 'iconos-cuenta.js').split(',').map(s => s.trim()).filter(Boolean);
const QUITAR_XMLNS = !flag('conservar-xmlns');
const PREFIJO = 'i-';
const M_INI = '<!-- sprite-iconos:inicio -->';
const M_FIN = '<!-- sprite-iconos:fin -->';

const leer = p => fs.readFileSync(p, 'utf8');
const bytes = s => Buffer.byteLength(s, 'utf8');
const rel = p => path.relative(RAIZ, p).split(path.sep).join('/');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---------- entradas ----------
const rutaHtml = path.join(RAIZ, HTML);
if (!fs.existsSync(rutaHtml)) { console.error(`No encuentro ${rutaHtml}. Usa --entrada y --html.`); process.exit(1); }
function listarJs(dir) {
  const r = [];
  if (!fs.existsSync(dir)) return r;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) r.push(...listarJs(p));
    else if (/\.m?js$/.test(e.name)) r.push(p);
  }
  return r;
}
const archivosJs = listarJs(path.join(RAIZ, CARPETA_JS));
const rutaNombres = opt('nombres', path.join(RAIZ, 'nombres.json'));
const NOMBRES = fs.existsSync(rutaNombres) ? JSON.parse(leer(rutaNombres)) : {};

// ---------- sprite existente (para poder re-correr) ----------
const simbolos = new Map();   // id -> { vb, inner, key }
const keyAId = new Map();     // key -> id
const claveDe = (vb, inner) => vb + '|' + inner;
let html = leer(rutaHtml);
{
  const bloque = html.match(new RegExp(M_INI + '([\\s\\S]*?)' + M_FIN));
  if (bloque) {
    for (const m of bloque[1].matchAll(/<symbol id="([^"]+)" viewBox="([^"]+)">([\s\S]*?)<\/symbol>/g)) {
      const key = claveDe(m[2], m[3]);
      simbolos.set(m[1], { vb: m[2], inner: m[3], key });
      keyAId.set(key, m[1]);
    }
  }
}
function registrar(vb, inner) {
  const key = claveDe(vb, inner);
  if (keyAId.has(key)) return keyAId.get(key);
  const hash = crypto.createHash('sha1').update(key).digest('hex').slice(0, 6);
  let id = PREFIJO + (NOMBRES[hash] || hash);
  if (simbolos.has(id) && simbolos.get(id).key !== key) id += '-' + hash;
  simbolos.set(id, { vb, inner, key });
  keyAId.set(key, id);
  return id;
}

// ---------- localizar <svg> respetando ${...} y comillas en la etiqueta de apertura ----------
function cierreEtiqueta(src, desde) {
  let prof = 0, q = null;
  for (let j = desde; j < src.length; j++) {
    const ch = src[j];
    if (prof > 0) { if (ch === '{') prof++; else if (ch === '}') prof--; continue; }
    if (ch === '$' && src[j + 1] === '{') { prof = 1; j++; continue; }
    if (q) { if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'") { q = ch; continue; }
    if (ch === '>') return j;
  }
  return -1;
}
function* buscarSvgs(src) {
  let i = 0;
  while ((i = src.indexOf('<svg', i)) !== -1) {
    const c = src[i + 4];
    if (!(c === ' ' || c === '\n' || c === '\t' || c === '\r' || c === '>')) { i += 4; continue; }
    const fa = cierreEtiqueta(src, i + 4);
    if (fa < 0) { i += 4; continue; }
    const cierre = src.indexOf('</svg>', fa);
    if (cierre < 0) return;
    yield { ini: i, fa, cierre, fin: cierre + 6 };
    i = cierre + 6;
  }
}

const RIESGO_FUERA_DEL_DOM = /data:image\/svg|encodeURIComponent|new Blob|createObjectURL|XMLSerializer|serializeToString|btoa\(|drawImage|DOMParser/;
const NO_PORTABLE = /<(defs|style|linearGradient|radialGradient|clipPath|mask|filter|pattern|animate\w*|set|foreignObject|text|image|use|symbol|marker|svg)\b/i;
function noElegible(apertura, inner, src, m, esHtml) {
  if (/\/\s*>$/.test(apertura)) return 'autocerrado';
  if (!/\sviewBox="[^"$]+"/.test(apertura)) return 'sin viewBox fijo (dinámico o con comillas escapadas)';
  if (inner.includes('${')) return 'contenido dinámico (${...})';
  if (NO_PORTABLE.test(inner)) return 'degradados/texto/animación/filtros u otro elemento no portable';
  if (/\s(id|class|style)=/.test(inner) || /url\(#/.test(inner)) return 'tiene id/class/style o url(#) dentro';
  if (inner.trim().length < 12) return 'contenido vacío o mínimo';
  if (!esHtml && RIESGO_FUERA_DEL_DOM.test(src.slice(Math.max(0, m.ini - 400), Math.min(src.length, m.fin + 400)))) return 'cerca de código que lo usa fuera del DOM (data:/Blob/canvas…)';
  return null;
}
const lineaDe = (src, pos) => src.slice(0, pos).split('\n').length;

function procesar(src, nombre, esHtml) {
  const piezas = []; let cursor = 0, n = 0;
  const omitidos = [];
  for (const m of buscarSvgs(src)) {
    const apertura = src.slice(m.ini, m.fa + 1);
    const inner = src.slice(m.fa + 1, m.cierre);
    const motivo = noElegible(apertura, inner, src, m, esHtml);
    if (motivo) { omitidos.push({ archivo: nombre, linea: lineaDe(src, m.ini), motivo, muestra: apertura.replace(/\s+/g, ' ').slice(0, 90) }); continue; }
    const vb = apertura.match(/\sviewBox="([^"]+)"/)[1].trim().replace(/\s+/g, ' ');
    const id = registrar(vb, inner.replace(/>\s+</g, '><').trim());
    const ap = QUITAR_XMLNS ? apertura.replace(/\sxmlns="http:\/\/www\.w3\.org\/2000\/svg"/, '') : apertura;
    piezas.push(src.slice(cursor, m.ini), `${ap}<use href="#${id}"/></svg>`);
    cursor = m.fin; n++;
  }
  piezas.push(src.slice(cursor));
  return { out: piezas.join(''), migrados: n, omitidos };
}

// ---------- correr ----------
const resultados = [];   // { archivo, original, nuevo, migrados }
const omitidosTodos = [];
const textosSalida = new Map();

{
  const r = procesar(html, HTML, true);
  resultados.push({ archivo: HTML, original: html, nuevo: r.out, migrados: r.migrados });
  omitidosTodos.push(...r.omitidos);
  textosSalida.set(HTML, r.out);
}
for (const p of archivosJs) {
  const nombre = rel(p);
  if (EXCLUIR.includes(path.basename(p))) continue;
  const src = leer(p);
  const r = procesar(src, nombre, false);
  omitidosTodos.push(...r.omitidos);
  if (r.migrados > 0) {
    resultados.push({ archivo: nombre, original: src, nuevo: r.out, migrados: r.migrados });
    textosSalida.set(nombre, r.out);
  }
}

// ---------- sprite ----------
const ordenados = [...simbolos.entries()].sort((a, b) => a[0].localeCompare(b[0]));
const sprite = '<svg xmlns="http://www.w3.org/2000/svg" display="none" aria-hidden="true" focusable="false">\n' +
  ordenados.map(([id, s]) => `<symbol id="${id}" viewBox="${s.vb}">${s.inner}</symbol>`).join('\n') + '\n</svg>';
const bloqueSprite = `${M_INI}\n${sprite}\n${M_FIN}`;
{
  let h = textosSalida.get(HTML);
  if (h.includes(M_INI)) h = h.replace(new RegExp(M_INI + '[\\s\\S]*?' + M_FIN), () => bloqueSprite);
  else {
    const re = /(<\/head>\s*<body[^>]*>)/i;
    if (!re.test(h)) { console.error('No encontré </head><body> en el HTML para insertar la sprite.'); process.exit(1); }
    h = h.replace(re, (m0) => m0 + '\n' + bloqueSprite);
  }
  textosSalida.set(HTML, h);
}

// ---------- validaciones ----------
const problemas = [];
for (const [nombre, texto] of textosSalida) {
  if (/\.m?js$/.test(nombre)) {
    const c = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: texto, encoding: 'utf8' });
    if (c.status !== 0) problemas.push(`${nombre}: node --check falló → ${(c.stderr || '').split('\n').find(l => /Error/.test(l)) || 'error de sintaxis'}`);
  }
}
{
  const h = textosSalida.get(HTML);
  const ab = (h.match(/<svg\b/g) || []).length, ce = (h.match(/<\/svg>/g) || []).length;
  if (ab !== ce) problemas.push(`${HTML}: <svg> abiertos (${ab}) ≠ cerrados (${ce})`);
  for (const [, v] of textosSalida) {
    for (const m of v.matchAll(/<use href="#([^"]+)"/g)) if (!simbolos.has(m[1])) problemas.push(`referencia sin símbolo: #${m[1]}`);
  }
}

// ---------- advertencias del resto del proyecto ----------
const avisos = [];
{
  const fuentes = [[HTML, html], ...archivosJs.map(p => [rel(p), leer(p)])];
  const reDom = /(querySelector(All)?|closest|getElementsByTagName)\(\s*['"`][^'"`]*\b(path|circle|polyline|polygon|ellipse|rect|line)\b/;
  for (const [n, t] of fuentes) t.split('\n').forEach((l, i) => { if (reDom.test(l)) avisos.push(`JS que busca elementos internos de un SVG → ${n}:${i + 1}: ${l.trim().slice(0, 110)}`); });
  const dirCss = path.join(RAIZ, 'css');
  if (fs.existsSync(dirCss)) for (const f of fs.readdirSync(dirCss).filter(x => x.endsWith('.css'))) {
    const css = leer(path.join(dirCss, f));
    for (const m of css.matchAll(/([^{}]+)\{/g)) {
      if (/(^|[\s>+~,])(path|circle|polyline|polygon|ellipse|rect|line)\b/.test(m[1])) avisos.push(`CSS que estiliza el interior de un SVG → css/${f}: ${m[1].trim().replace(/\s+/g, ' ').slice(0, 100)}`);
    }
  }
}

// ---------- escribir ----------
fs.mkdirSync(SALIDA, { recursive: true });
for (const [nombre, texto] of textosSalida) {
  if (nombre !== HTML && !resultados.some(r => r.archivo === nombre)) continue;
  const destino = path.join(SALIDA, nombre);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, texto);
}
fs.writeFileSync(path.join(SALIDA, 'iconos-sprite.svg'), sprite + '\n');

const usos = new Map(), donde = new Map();
for (const [nombre, texto] of textosSalida) {
  for (const m of texto.matchAll(/<use href="#([^"]+)"\/>/g)) {
    usos.set(m[1], (usos.get(m[1]) || 0) + 1);
    (donde.get(m[1]) || donde.set(m[1], new Set()).get(m[1])).add(nombre);
  }
}
const catalogo = ordenados.map(([id, s]) => ({ id, viewBox: s.vb, usos: usos.get(id) || 0, archivos: [...(donde.get(id) || [])] }));
fs.writeFileSync(path.join(SALIDA, 'iconos-catalogo.json'), JSON.stringify(catalogo, null, 2));

const tarjetas = ordenados.map(([id, s]) =>
  `<figure><svg width="36" height="36" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><use href="#${id}"/></svg><figcaption><b>${esc(id)}</b><br>${usos.get(id) || 0} uso(s)</figcaption></figure>`).join('\n');
fs.writeFileSync(path.join(SALIDA, 'iconos-preview.html'), `<!DOCTYPE html><html lang="es"><meta charset="utf-8"><title>Iconos</title>
<style>body{font:13px system-ui;margin:20px;background:#111;color:#eee}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px}
figure{margin:0;padding:12px;background:#1b1b1b;border-radius:10px;text-align:center}figcaption{margin-top:8px;color:#aaa;word-break:break-all}b{color:#fff}</style>
<body>${sprite}<h1>${ordenados.length} iconos</h1><p>Se muestran con trazo (stroke). Los de relleno pueden verse vacíos aquí: es solo la vista previa.</p><main>${tarjetas}</main></body></html>`);

const total0 = resultados.reduce((a, r) => a + bytes(r.original), 0);
const total1 = resultados.reduce((a, r) => a + bytes(textosSalida.get(r.archivo)), 0);
const migrados = resultados.reduce((a, r) => a + r.migrados, 0);
const porMotivo = new Map();
for (const o of omitidosTodos) porMotivo.set(o.motivo, (porMotivo.get(o.motivo) || 0) + 1);

const L = [];
L.push(`MIGRACIÓN DE ICONOS — ${new Date().toISOString().slice(0, 10)}`);
L.push(`Entrada: ${RAIZ}`, `Salida:  ${SALIDA}`, '');
L.push(`SVG migrados a <use>: ${migrados}  →  ${simbolos.size} símbolos únicos en la sprite`);
L.push(`SVG que se dejaron inline: ${omitidosTodos.length}`);
for (const [m, c] of [...porMotivo].sort((a, b) => b[1] - a[1])) L.push(`   ${String(c).padStart(4)}  ${m}`);
L.push('', 'PESO (solo archivos modificados, incluida la sprite dentro del HTML)');
for (const r of resultados) L.push(`   ${r.archivo.padEnd(38)} ${String(bytes(r.original)).padStart(8)} → ${String(bytes(textosSalida.get(r.archivo))).padStart(8)} B   (${r.migrados} svg)`);
L.push(`   ${'TOTAL'.padEnd(38)} ${String(total0).padStart(8)} → ${String(total1).padStart(8)} B   (${total0 ? ((total1 - total0) / total0 * 100).toFixed(1) : 0}%)`);
L.push('', 'ARCHIVOS EXCLUIDOS A PROPÓSITO: ' + (EXCLUIR.join(', ') || '(ninguno)'));
L.push('', problemas.length ? 'PROBLEMAS (no uses la salida hasta resolverlos):' : 'Validaciones: node --check en cada JS modificado, SVG balanceados y todas las referencias #i-… tienen símbolo → OK');
problemas.forEach(p => L.push('   ✗ ' + p));
if (avisos.length) { L.push('', 'REVISAR A MANO (pueden depender de la estructura interna del SVG):'); avisos.slice(0, 40).forEach(a => L.push('   ! ' + a)); }
if (omitidosTodos.length) { L.push('', 'SVG NO MIGRADOS (archivo:línea — motivo):'); omitidosTodos.slice(0, 120).forEach(o => L.push(`   ${o.archivo}:${o.linea} — ${o.motivo}\n       ${o.muestra}`)); }
const reporte = L.join('\n');
fs.writeFileSync(path.join(SALIDA, 'reporte.txt'), reporte + '\n');
console.log(reporte.split('\n').slice(0, 40).join('\n'));
console.log(`\nReporte completo: ${path.join(SALIDA, 'reporte.txt')}\nVista previa:     ${path.join(SALIDA, 'iconos-preview.html')}`);
process.exit(problemas.length ? 2 : 0);
