'use strict';
/* Única fuente del logo («M que sube»). Escribe icons/logo.svg, icons/logo-marca.svg y los PNG de la app.
   Para cambiar el logo: edita aquí y corre `npm run iconos`. */
const fs = require('fs');
const path = require('path');

const LIMA = '#c8f060', TINTA = '#14180a';
const marca = color => `<path d="M25 75 V43 L44 60 L66 39 V75" fill="none" stroke="${color}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><circle cx="75" cy="26" r="7.5" fill="${color}"/>`;
const svg = cuerpo => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${cuerpo}</svg>\n`;

// Icono con esquinas redondeadas (pestaña, menú lateral, «any» del manifest).
const ICONO = svg(`<rect width="100" height="100" rx="26" fill="${LIMA}"/>${marca(TINTA)}`);
// Solo el dibujo, para ponerlo dentro de las cajas oscuras de carga, login y PIN.
const MARCA = svg(marca(LIMA));
// Sin esquinas: Android (maskable) e iOS recortan ellos. El dibujo se encoge para caber en el círculo seguro.
const lleno = escala => svg(`<rect width="100" height="100" fill="${LIMA}"/><g transform="translate(50 50) scale(${escala}) translate(-50 -50)">${marca(TINTA)}</g>`);

const PNGS = [
  { archivo: 'favicon-32.png', lado: 32, dibujo: ICONO },
  { archivo: 'icon-192.png', lado: 192, dibujo: ICONO },
  { archivo: 'icon-512.png', lado: 512, dibujo: ICONO },
  { archivo: 'icon-maskable-512.png', lado: 512, dibujo: lleno(0.85) },
  { archivo: 'apple-touch-icon.png', lado: 180, dibujo: lleno(1) },
];
const SVGS = { 'logo.svg': ICONO, 'logo-marca.svg': MARCA };

async function generar(carpeta = path.join(__dirname, '..', 'icons')) {
  for (const [nombre, texto] of Object.entries(SVGS)) fs.writeFileSync(path.join(carpeta, nombre), texto);
  const { chromium } = require('playwright');
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage();
    for (const { archivo, lado, dibujo } of PNGS) {
      await pagina.setViewportSize({ width: lado, height: lado });
      await pagina.setContent(`<style>body{margin:0}svg{display:block;width:${lado}px;height:${lado}px}</style>${dibujo}`);
      await pagina.screenshot({ path: path.join(carpeta, archivo), omitBackground: true });
    }
  } finally { await navegador.close(); }
}

module.exports = { SVGS, PNGS, generar };
if (require.main === module) generar().then(() => console.log('Iconos generados en icons/')).catch(e => { console.error(e.message); process.exit(1); });
