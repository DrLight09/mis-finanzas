'use strict';
// El PIN está repartido en tres módulos ES. Los arneses lo evalúan como un solo script clásico: sin imports, sin `export` y sin exponerGlobales.
const fs = require('fs');
const path = require('path');
const ARCHIVOS = ['pantallas-arranque.js', 'pin-seguridad.js', 'pin-huella.js', 'pin-bio.js'];
const comoClasico = n => fs.readFileSync(path.join(__dirname, '..', '..', 'js', 'core', n), 'utf8')
  .replace(/\r/g, '').replace(/^import .*$/gm, '').replace(/^exponerGlobales\(.*$/gm, '').replace(/^export /gm, '');
const codigoPin = () => ARCHIVOS.map(comoClasico).join('\n');
// firebase-sync.js y sus recortes también muestran y ocultan las pantallas de arranque.
const codigoPantallas = () => comoClasico('pantallas-arranque.js') + '\n';
module.exports = { codigoPin, codigoPantallas };
