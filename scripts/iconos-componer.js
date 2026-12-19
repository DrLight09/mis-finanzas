#!/usr/bin/env node
/* Compone la biblioteca de iconos genéricos de las cuentas: recursos/iconos/*.svg + iconos.json → img/iconos.svg (UNA sprite) y
   js/core/catalogo-iconos.js (ICONOS_BIBLIOTECA: id, nombre, categoria, palabras para buscar).
   Cada icono es un SVG 24×24 de trazo (currentColor, grosor 2). Se usa con <svg><use href="img/iconos.svg#<id>"/></svg> (`glifoSvg(id)`).
   NOMBRES ESTABLES: el id es el nombre del archivo y es lo que la cuenta guarda (`glifo`). Nunca se renombra ni se borra: si un icono se
   retira, se deja el archivo (o un alias en `reemplazadoPor` de iconos.json). Agregar uno: archivo nuevo + entrada en iconos.json + este script. */
const fs = require('node:fs'), path = require('node:path');
const RAIZ = path.join(__dirname, '..'), FUENTE = path.join(RAIZ, 'recursos/iconos');
const meta = JSON.parse(fs.readFileSync(path.join(FUENTE, 'iconos.json'), 'utf8'));
const archivos = fs.readdirSync(FUENTE).filter(f => f.endsWith('.svg')).map(f => f.slice(0, -4)).sort();
const sinMeta = archivos.filter(i => !meta[i]), sinArchivo = Object.keys(meta).filter(i => !archivos.includes(i));
if (sinMeta.length || sinArchivo.length) throw new Error('iconos.json y los .svg no coinciden: ' + JSON.stringify({ sinMeta, sinArchivo }));
const simbolos = [], lista = [];
for (const id of Object.keys(meta)) {   // el orden de iconos.json es el del selector
  const s = fs.readFileSync(path.join(FUENTE, id + '.svg'), 'utf8').replace(/<!--[\s\S]*?-->/g, '').trim();
  const vb = (s.match(/viewBox="([^"]+)"/) || [])[1], cuerpo = s.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
  simbolos.push(`<symbol id="${id}" viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${cuerpo}</symbol>`);
  lista.push({ id, nombre: meta[id].nombre, categoria: meta[id].categoria, palabras: meta[id].palabras || '' });
}
fs.mkdirSync(path.join(RAIZ, 'img'), { recursive: true });
fs.writeFileSync(path.join(RAIZ, 'img/iconos.svg'), `<svg xmlns="http://www.w3.org/2000/svg"><defs>${simbolos.join('')}</defs></svg>\n`);
fs.writeFileSync(path.join(RAIZ, 'js/core/catalogo-iconos.js'), `// GENERADO por scripts/iconos-componer.js desde recursos/iconos/ — NO editar a mano. Los ids son estables (la cuenta guarda \`glifo\`).
import { exponerGlobales } from './puente.js';
export const ICONOS_BIBLIOTECA = ${JSON.stringify(lista, null, 1).replace(/\n\s+/g, ' ').replace(/\[ /, '[\n  ').replace(/ \}, \{/g, ' },\n  {').replace(/ \]$/, '\n]')};
exponerGlobales({ ICONOS_BIBLIOTECA });
`);
console.log('iconos:', lista.length, '→ img/iconos.svg');
