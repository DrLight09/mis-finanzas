#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════
   scripts/preparar-despliegue.js — arma la carpeta que se publica (por defecto dist/) y sella su Service Worker

   Qué hace: copia SOLO lo desplegable (index.html, manifest, css/, js/, icons/ — la misma lista que usa sellar-sw.js para la huella) y
   sw.js a la carpeta destino, empaqueta el JS con esbuild (code-splitting: entradas main.js, firebase-init.js y los módulos lazy, más chunks compartidos; cada
   .js sale con su .js.map para leer los errores de producción), minifica cada .css y sella `sw.js` (BUILD = huella del contenido
   ya empaquetado, PRECACHE = todos esos archivos, sin los .map). El repo no se toca.
   Así GitHub Pages publica únicamente la app (no docs/, tests/, scripts/…) y la caché del Service Worker cambia de nombre
   exactamente cuando cambia algún archivo, sin pasos manuales.

   Uso:   npm run build                           → dist/
          node scripts/preparar-despliegue.js X   → X/   (los tests lo usan con una carpeta temporal)
   El job «deploy» de .github/workflows/ci.yml lo corre y publica la carpeta resultante.
   ═══════════════════════════════════════════════════════════════ */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { archivosDesplegables } = require('./sellar-sw.js');
const esbuild = require('esbuild');

const RAIZ = path.resolve(__dirname, '..');
const destino = path.resolve(process.argv.find((a, i) => i >= 2 && !a.startsWith('-')) || path.join(RAIZ, 'dist'));

if (destino === RAIZ || RAIZ.startsWith(destino + path.sep)) {
  console.error('El destino no puede ser la raíz del repo ni una carpeta que la contenga: ' + destino);
  process.exit(1);
}

fs.rmSync(destino, { recursive: true, force: true });
fs.mkdirSync(destino, { recursive: true });

const { archivos, rel } = archivosDesplegables(RAIZ);
const copiar = (origen, relativa) => {
  const a = path.join(destino, relativa);
  fs.mkdirSync(path.dirname(a), { recursive: true });
  fs.copyFileSync(origen, a);
};
archivos.forEach(f => copiar(f, rel(f)));
copiar(path.join(RAIZ, 'sw.js'), 'sw.js');
// La carpeta se ignora a sí misma en git (el `*` incluye este mismo archivo): `git add -A` nunca la sube por accidente.
fs.writeFileSync(path.join(destino, '.gitignore'), '*\n');

// Empaquetado + minificación. Puntos de entrada = los archivos que el navegador pide por URL: index.html (main.js, firebase-init.js) y los
// módulos lazy (los pide lazy-loader.js con import() y rutas fijas). esbuild con `splitting` junta todo lo que arranca junto y deja el código
// compartido entre entradas en trozos `chunk-*.js` (cada módulo existe UNA sola vez: no se duplica el estado). Los nombres de las entradas no
// cambian, así que el cargador lazy y el Service Worker siguen igual. Los .js sueltos que quedaron dentro de algún paquete se borran de dist/.
const ENTRADAS = ['js/main.js', 'js/core/firebase-init.js'].concat(
  (fs.readFileSync(path.join(RAIZ, 'js/core/lazy-loader.js'), 'utf8').match(/'js\/[a-z0-9\/-]+\.js'/g) || []).map(x => x.slice(1, -1)));
const entradas = [...new Set(ENTRADAS)].filter(e => fs.existsSync(path.join(RAIZ, e)));
let bytesAntes = 0, bytesDespues = 0;
const jsAntes = archivos.filter(f => /\.js$/i.test(f));
jsAntes.forEach(f => { bytesAntes += fs.statSync(f).size; });
// El SDK de Firebase: el código fuente lo importa de su CDN (así la app corre sin compilar, p. ej. en las pruebas y en local), pero lo que se
// publica lo lleva DENTRO del paquete, desde la dependencia fijada en package.json (misma versión que dice la URL; se comprueba). Así el
// arranque no abre una conexión nueva a www.gstatic.com ni espera 3 módulos sin minificar encadenados antes de poder pintar.
// (esbuild no admite URLs en `alias`: se resuelven con un plugin, que obliga a usar la API asíncrona.)
const versionFirebase = require('firebase/package.json').version;
const URL_FIREBASE = new RegExp('^https://www\\.gstatic\\.com/firebasejs/([0-9.]+)/firebase-(app|auth|firestore)\\.js$');
const pluginFirebase = {
  name: 'firebase-desde-npm',
  setup(build) {
    build.onResolve({ filter: URL_FIREBASE }, (args) => {
      const [, version, modulo] = args.path.match(URL_FIREBASE);
      if (version !== versionFirebase) throw new Error(`${args.importer} importa Firebase ${version} del CDN pero package.json fija ${versionFirebase}: súbelas juntas.`);
      return { path: require.resolve(`firebase/${modulo}`) };
    });
  },
};

(async () => {
const paquete = await esbuild.build({
  entryPoints: entradas.map(e => path.join(RAIZ, e)), outdir: path.join(destino, 'js'), outbase: path.join(RAIZ, 'js'),
  bundle: true, splitting: true, format: 'esm', target: 'es2022', minify: true, legalComments: 'none', sourcemap: 'external',
  chunkNames: 'chunks/[name]-[hash]', metafile: true, logLevel: 'warning',
  plugins: [pluginFirebase],
});
Object.keys(paquete.metafile.inputs).forEach(i => { // los fuentes ya empaquetados no se publican sueltos
  const r = i.split(path.sep).join('/');
  const abs = path.resolve(RAIZ, r), dentro = path.relative(RAIZ, abs).split(path.sep).join('/');
  if (/^js\/.*\.js$/.test(dentro) && !entradas.includes(dentro)) fs.rmSync(path.join(destino, dentro), { force: true });
});
(function mapas(d) { // esbuild no escribe el comentario del mapa con sourcemap externo: se agrega para que el navegador lo encuentre
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) mapas(p);
    else if (/\.js$/i.test(e.name) && fs.existsSync(p + '.map')) fs.appendFileSync(p, '//# sourceMappingURL=' + e.name + '.map\n');
  }
})(path.join(destino, 'js'));
for (const f of archivos) {
  const r = rel(f);
  if (!/\.css$/i.test(r)) continue;
  const copia = path.join(destino, r), fuente = fs.readFileSync(copia, 'utf8');
  const codigo = esbuild.transformSync(fuente, { loader: 'css', minify: true, legalComments: 'none' }).code;
  bytesAntes += Buffer.byteLength(fuente); fs.writeFileSync(copia, codigo);
}
(function sumar(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) sumar(p); else if (/\.(js|css)$/i.test(e.name)) bytesDespues += fs.statSync(p).size; } })(destino);
console.log(`Empaquetado y minificado: ${(bytesAntes / 1024).toFixed(0)} KB → ${(bytesDespues / 1024).toFixed(0)} KB (${entradas.length} entradas).`);

// Precarga de los trozos de arranque. main.js y firebase-init.js importan una veintena de chunks compartidos; sin ayuda el navegador solo
// los descubre cuando ya bajó y leyó main.js (HTML → main.js → chunks: un nivel entero de cascada, medido en Lighthouse con 4G lenta).
// Los nombres llevan hash, así que el `index.html` de dist/ los lista aquí, con el cierre de imports ESTÁTICOS de las dos entradas de arranque
// (los módulos lazy no: se bajan con import() cuando hacen falta). tests/minificado.test.js comprueba que no falte ninguno.
{
  const aAbs = (k) => path.resolve(process.cwd(), k);
  const salidas = new Map(Object.entries(paquete.metafile.outputs).map(([k, v]) => [aAbs(k), v]));
  const arranque = ['js/main.js', 'js/core/firebase-init.js'].map(e => path.join(destino, e));
  const vistos = new Set();
  const recorrer = (abs) => {
    const salida = salidas.get(abs);
    if (!salida || vistos.has(abs)) return;
    vistos.add(abs);
    salida.imports.filter(i => i.kind === 'import-statement' && !i.external).forEach(i => recorrer(aAbs(i.path)));
  };
  arranque.forEach(recorrer);
  const precargas = [...vistos].filter(a => !arranque.includes(a)).map(a => path.relative(destino, a).split(path.sep).join('/')).sort();
  const indice = path.join(destino, 'index.html');
  const html = fs.readFileSync(indice, 'utf8');
  if (!html.includes('</head>')) { console.error('index.html no tiene </head>: no se pueden insertar las precargas.'); process.exit(1); }
  const enlaces = precargas.map(h => `    <link rel="modulepreload" href="${h}">`).join('\n');
  fs.writeFileSync(indice, html.replace('</head>', `${enlaces}\n</head>`));
  console.log(`Precarga de arranque: ${precargas.length} trozos en dist/index.html.`);
}

const sellador = path.join(__dirname, 'sellar-sw.js');
const sellar = spawnSync(process.execPath, [sellador, destino], { encoding: 'utf8' });
process.stdout.write(sellar.stdout || ''); process.stderr.write(sellar.stderr || '');
if (sellar.status !== 0) { console.error('No se pudo sellar sw.js en ' + destino); process.exit(1); }
// Comprobación final: lo que se va a publicar está sellado y su PRECACHE cubre todo lo copiado.
const check = spawnSync(process.execPath, [sellador, '--check', destino], { encoding: 'utf8' });
if (check.status !== 0) { process.stderr.write(check.stderr || ''); console.error('El sw.js de ' + destino + ' no quedó sellado.'); process.exit(1); }
console.log(`Despliegue listo en ${path.relative(process.cwd(), destino) || '.'}: ${require('./sellar-sw.js').archivosDesplegables(destino).archivos.length + 1} archivos.`);
})().catch((e) => { console.error(e); process.exit(1); });
