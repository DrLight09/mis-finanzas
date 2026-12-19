#!/usr/bin/env node
/* Compone los logos de las marcas: recursos/logos-fuente/<marca>/ → img/entidades/<marca>.svg + catalogo.json.
   Fuente por marca: marca.json (nombre, color, producto, emisor, categoria), isotipo.svg y, si hay, un cuadro
   (logo|imagotipo)-claro.svg y -oscuro.svg. Salida: UN archivo con símbolos que se usan con
   <svg><use href="img/entidades/<marca>.svg#<símbolo>"/></svg>:
     #cuadro       el logo CON SU FONDO (el predeterminado de una cuenta); #isotipo solo el símbolo (se tiñe con --logo-forma).
     #claro        cuadro con fondo (--logo-fondo) y forma (--logo-forma), con los colores de la marca por defecto.
     #oscuro       solo si la versión oscura difiere de la clara.
   Las variables CSS pasan por <use>; con <img> o máscara el CSS de la página no llega.
   Además de un archivo por marca (lo único que pide la app para pintar una cuenta, y solo de las marcas que la persona usa) genera:
     img/entidades/catalogo.json        datos de cada marca (referencia; nadie lo pide en producción)
     img/entidades/_selector.svg        UN archivo con el `cuadro` (logo con su fondo) de todas las marcas: lo pide solo el selector de cuentas
     js/core/catalogo-entidades.js      ENTIDADES: los presets (nombre, color, producto, emisor, logo) para «Nueva cuenta» y la Bienvenida
   Fuente única: marca.json. Opcionales: id (si debe ser distinto de la carpeta), nombreCuenta (nombre con que nace la cuenta). */
const fs = require('node:fs'), path = require('node:path');
const RAIZ = path.join(__dirname, '..'), FUENTE = path.join(RAIZ, 'recursos/logos-fuente'), SALIDA = path.join(RAIZ, 'img/entidades');

const leer = f => fs.readFileSync(f, 'utf8').replace(/<\?xml[^>]*\?>/g, '').replace(/<!--[\s\S]*?-->/g, '');
const cuerpo = s => s.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<(title|metadata|desc)[\s\S]*?<\/\1>/g, '').trim();
const viewBox = s => (s.match(/viewBox="([^"]+)"/) || [])[1];
// Un isotipo que no es cuadrado (BBVA, Nequi…) se centra en un viewBox cuadrado: así todos se ven del mismo tamaño en el recuadro.
function cuadrar(vb) {
  const [x, y, w, h] = vb.trim().split(/[\s,]+/).map(Number);
  if (!(w > 0 && h > 0) || Math.abs(w - h) / Math.max(w, h) < 0.05) return vb;
  const l = Math.max(w, h), r = n => +n.toFixed(3);
  return [r(x - (l - w) / 2), r(y - (l - h) / 2), r(l), r(l)].join(' ');
}
const luminancia = hex => { const n = parseInt(hex.slice(1, 7), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => v / 255); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const quitar = f => fs.existsSync(f) ? f : null;

function parametrizarCuadro(body) {
  // El primer <rect> es el fondo; el resto de colores fijos es la forma.
  let primero = true;
  return body.replace(/<rect\b[^>]*>/, r => { primero = false; return r.replace(/fill="(#[0-9a-fA-F]{3,8})"/, 'fill="var(--logo-fondo,$1)"'); })
    .replace(/fill="(#[0-9a-fA-F]{3,8})"/g, (m, c) => m.includes('--logo') ? m : `fill="var(--logo-forma,${c})"`);
}
const parametrizarIsotipo = b => b.replace(/fill="currentColor"/g, 'fill="var(--logo-forma,currentColor)"').replace(/var\(--bg-logo,\s*([^)]+)\)/g, 'var(--logo-fondo,$1)').replace(/var\(--color-secundario,\s*([^)]+)\)/g, 'var(--logo-detalle,$1)');

// Varias marcas viajan juntas en _selector.svg (un solo documento): los id de degradados y las clases de <style> (.st0 de Illustrator) chocarían
// entre marcas (Mercado Pago salía con los colores de Nequi). Se les antepone la marca, así cada una se queda con lo suyo.
function aislar(marca, s) {
  const ids = [...s.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]).filter(i => i !== 'Layer_1');
  for (const i of ids) s = s.split(`id="${i}"`).join(`id="${marca}-${i}"`).split(`url(#${i})`).join(`url(#${marca}-${i})`).split(`href="#${i}"`).join(`href="#${marca}-${i}"`);
  // Las reglas de <style> (.st0{fill:#fff}) se pasan a atributos de presentación y el <style> se borra: así no hay clases que choquen
  // entre marcas ni CSS dentro del SVG (la prueba de archivos no admite <style>).
  const reglas = {};
  for (const [, css] of s.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g))
    for (const [, sels, decl] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      const attrs = decl.split(';').map(d => d.trim()).filter(Boolean).map(d => { const [a, ...v] = d.split(':'); return `${a.trim()}="${v.join(':').trim()}"`; }).join(' ');
      for (const sel of sels.split(',')) { const m = sel.trim().match(/^\.([\w-]+)$/); if (m) reglas[m[1]] = attrs; }
    }
  s = s.replace(/<style[^>]*>[\s\S]*?<\/style>/g, '');
  return s.replace(/<([a-zA-Z]+)([^>]*?)\sclass="([^"]*)"([^>]*?)(\/?)>/g, (m, tag, a, c, b, cierre) => `<${tag}${a}${b} ${c.split(/\s+/).map(x => reglas[x] || '').join(' ').trim()}${cierre}>`);
}
const catalogo = {}, selector = [], entidades = [];
for (const marca of fs.readdirSync(FUENTE).sort()) {
  const dir = path.join(FUENTE, marca), meta = quitar(path.join(dir, 'marca.json'));
  if (!meta || !fs.statSync(dir).isDirectory()) continue;
  const datos = JSON.parse(fs.readFileSync(meta, 'utf8')), simbolos = [], partes = [], cuadros = {};
  let isotipo = null;
  const L = f => aislar(marca, leer(f));
  const iso = quitar(path.join(dir, 'isotipo.svg'));
  if (iso) { const s = L(iso); const vb = cuadrar(viewBox(s)), cu = parametrizarIsotipo(cuerpo(s));
    partes.push(`<symbol id="isotipo" viewBox="${vb}">${cu}</symbol>`); simbolos.push('isotipo'); isotipo = { vb, cu }; }
  const hallar = tono => ['logo', 'imagotipo'].map(n => quitar(path.join(dir, `${n}-${tono}.svg`))).find(Boolean);
  const claro = hallar('claro'), oscuro = hallar('oscuro');
  if (!claro && oscuro) { const o = L(oscuro), b = parametrizarCuadro(cuerpo(o)); // marca con una sola versión (fondo oscuro)
    partes.push(`<symbol id="oscuro" viewBox="${viewBox(o)}">${b}</symbol>`); simbolos.push('oscuro'); cuadros.oscuro = { vb: viewBox(o), b }; }
  if (claro) {
    const s = L(claro), b = parametrizarCuadro(cuerpo(s));
    partes.push(`<symbol id="claro" viewBox="${viewBox(s)}">${b}</symbol>`); simbolos.push('claro'); cuadros.claro = { vb: viewBox(s), b };
    const igual = x => x.replace(/\s+/g, ' ').replace(/#[0-9a-fA-F]{3,8}/g, c => c.toLowerCase()).trim();
    if (oscuro && igual(parametrizarCuadro(cuerpo(L(oscuro)))) !== igual(b)) {
      const o = L(oscuro);
      partes.push(`<symbol id="oscuro" viewBox="${viewBox(o)}">${parametrizarCuadro(cuerpo(o))}</symbol>`); simbolos.push('oscuro'); cuadros.oscuro = { vb: viewBox(o), b: parametrizarCuadro(cuerpo(o)) };
    }
  }
  // `cuadro`: el logo CON SU FONDO, que es como se ve una cuenta por defecto (el isotipo suelto queda como variante). Sale del cuadro claro/oscuro
  // de la marca (marca.json «cuadro»: claro|oscuro, por defecto oscuro) o, si solo hay isotipo, se arma: fondo `fondo` (o `color`) y el isotipo
  // centrado en la tinta que contraste (`tinta`). Los logos de varios colores llevan fondo blanco.
  const elegido = cuadros[datos.cuadro || 'oscuro'] || cuadros.oscuro || cuadros.claro;
  const cuadro = elegido ? elegido : isotipo && (() => {
    const bg = datos.fondo || datos.color, tinta = datos.tinta || (luminancia(bg) > 0.55 ? '#111111' : '#ffffff');
    return { vb: '0 0 400 400', b: `<rect width="400" height="400" fill="var(--logo-fondo,${bg})"/><svg x="88" y="88" width="224" height="224" viewBox="${isotipo.vb}" color="${tinta}">${isotipo.cu}</svg>` };
  })();
  const tono = elegido && (elegido === cuadros.oscuro ? 'oscuro' : 'claro');
  if (cuadro) { partes.push(tono && simbolos.includes(tono) ? `<symbol id="cuadro" viewBox="${cuadro.vb}"><use href="#${tono}"/></symbol>` : `<symbol id="cuadro" viewBox="${cuadro.vb}">${cuadro.b}</symbol>`); simbolos.push('cuadro'); selector.push(`<symbol id="${marca}" viewBox="${cuadro.vb}">${cuadro.b}</symbol>`); }
  if (!simbolos.length) throw new Error(marca + ': falta isotipo.svg o un cuadro');
  fs.mkdirSync(SALIDA, { recursive: true });
  fs.writeFileSync(path.join(SALIDA, marca + '.svg'), `<svg xmlns="http://www.w3.org/2000/svg"><defs>${partes.join('')}</defs></svg>\n`);
  catalogo[marca] = { ...datos, simbolos };
  const e = { id: datos.id || marca, label: datos.nombre, color: datos.color, producto: datos.producto };
  if (datos.nombreCuenta) e.nombre = datos.nombreCuenta;
  if (datos.subcuentas) e.subcuentas = true;
  if (datos.maxSubcuentas) e.maxSubcuentas = datos.maxSubcuentas;
  if (datos.rindeEA) e.rindeEA = datos.rindeEA; // tasa EA con la que nace la cuenta si no tiene bolsillos (Nequi: 0,1 %)
  e.simbolos = simbolos; e.emisor = datos.emisor; e.logo = marca + '/' + (simbolos.includes('cuadro') ? 'cuadro' : simbolos[0]);
  entidades.push(e);
}
fs.writeFileSync(path.join(SALIDA, 'catalogo.json'), JSON.stringify(catalogo, null, 1) + '\n');
fs.writeFileSync(path.join(SALIDA, '_selector.svg'), `<svg xmlns="http://www.w3.org/2000/svg"><defs>${selector.join('')}</defs></svg>\n`);
entidades.sort((a, b) => a.label.localeCompare(b.label, 'es'));
fs.writeFileSync(path.join(RAIZ, 'js/core/catalogo-entidades.js'), `// GENERADO por scripts/logos-componer.js desde recursos/logos-fuente/*/marca.json — NO editar a mano.
// Presets de «Nueva cuenta» y de la Bienvenida. La cuenta que se crea copia lo que necesita (logo, emisor, color…): pintarla no pide este archivo.
import { exponerGlobales } from './puente.js';
export const ENTIDADES = ${JSON.stringify(entidades, null, 1).replace(/\n\s+/g, ' ').replace(/\[ /, '[\n  ').replace(/ \}, \{/g, ' },\n  {').replace(/ \]$/, '\n]')};
exponerGlobales({ ENTIDADES });
`);
console.log('logos:', Object.keys(catalogo).length, 'marcas →', path.relative(RAIZ, SALIDA));
