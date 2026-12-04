// scripts/analizar-acoplamiento.js (npm run acoplamiento) — mide cuánto dependen los archivos de js/ unos de otros SIN importarse.
//
// La app migró a módulos ES pero varios archivos siguen llamando por nombre a funciones de otros (resueltas hoy por window vía
// exponerGlobales). Este análisis, por ámbitos (eslint-scope), responde tres preguntas:
//   1. ¿Cuántas referencias «sueltas» hay y a cuántos nombres distintos (y hacia archivos de carga inmediata o lazy)?
//   2. ¿Qué nombres no existen en ningún archivo (solo los publica window.X = … dentro de una IIFE)?
//   3. ¿Habría ciclos si todos esos nombres pasaran a `import` estático? (componentes fuertemente conexos del grafo)
// Solo lee: no modifica nada. `--detalle` lista cada referencia. Sale siempre con 0; es una herramienta de decisión, no una prueba.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const espree = require('espree');
const escope = require('eslint-scope');
const globals = require('globals');

const raiz = path.resolve(__dirname, '..');
const detalle = process.argv.includes('--detalle');

function listar(dir, acumulado = []) {
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const ruta = path.join(dir, entrada.name);
    if (entrada.isDirectory()) listar(ruta, acumulado);
    else if (ruta.endsWith('.js')) acumulado.push(path.relative(raiz, ruta).split(path.sep).join('/'));
  }
  return acumulado;
}

const archivos = listar(path.join(raiz, 'js'));
const nativos = new Set(Object.keys(globals.browser).concat(Object.keys(globals.es2021), ['firebase', 'module', 'require']));
const principal = fs.readFileSync(path.join(raiz, 'js', 'main.js'), 'utf8');
const inmediatos = new Set(['js/main.js', ...[...principal.matchAll(/import '\.\/([^']+)'/g)].map(m => 'js/' + m[1])]);

const definiciones = new Map();   // nombre -> archivos donde se define (sin contar imports)
const referenciasLibres = {};     // archivo -> { nombre: veces }
const importaciones = {};         // archivo -> archivos que importa hoy
for (const archivo of archivos) {
  const ast = espree.parse(fs.readFileSync(path.join(raiz, archivo), 'utf8'), { ecmaVersion: 2023, sourceType: 'module', range: true });
  const analisis = escope.analyze(ast, { ecmaVersion: 2023, sourceType: 'module' });
  const modulo = analisis.scopes.find(a => a.type === 'module');
  for (const variable of modulo.variables) {
    if (variable.defs.some(d => d.type === 'ImportBinding')) continue;
    if (!definiciones.has(variable.name)) definiciones.set(variable.name, []);
    definiciones.get(variable.name).push(archivo);
  }
  referenciasLibres[archivo] = {};
  for (const referencia of analisis.globalScope.through) {
    const nombre = referencia.identifier.name;
    referenciasLibres[archivo][nombre] = (referenciasLibres[archivo][nombre] || 0) + 1;
  }
  importaciones[archivo] = ast.body
    .filter(n => n.type === 'ImportDeclaration' && n.source.value.startsWith('.'))
    .map(n => path.posix.normalize(path.posix.join(path.posix.dirname(archivo), n.source.value)));
}

let total = 0, haciaInmediatos = 0, haciaLazy = 0;
const nombresUsados = new Set(), porArchivo = {}, sinDefinicion = new Set(), lineas = [];
const aristasNuevas = {};   // archivo -> archivos a los que pasaría a depender si los nombres sueltos fueran imports
for (const archivo of archivos) {
  aristasNuevas[archivo] = new Set(importaciones[archivo].filter(a => archivos.includes(a)));
  for (const [nombre, veces] of Object.entries(referenciasLibres[archivo])) {
    if (nativos.has(nombre)) continue;
    const dueños = definiciones.get(nombre);
    if (!dueños) { sinDefinicion.add(nombre); continue; }
    const destino = dueños[0];
    if (destino === archivo) continue;
    total += veces; nombresUsados.add(nombre);
    porArchivo[archivo] = (porArchivo[archivo] || 0) + veces;
    if (inmediatos.has(destino)) haciaInmediatos += veces; else haciaLazy += veces;
    aristasNuevas[archivo].add(destino);
    lineas.push(`${archivo} -> ${nombre} (${destino}${inmediatos.has(destino) ? '' : ', lazy'}) x${veces}`);
  }
}

function componentesCiclicos(grafo) {
  let indice = 0; const pila = [], enPila = new Set(), orden = {}, bajo = {}, resultado = [];
  function visitar(v) {
    orden[v] = bajo[v] = indice++; pila.push(v); enPila.add(v);
    for (const w of grafo[v] || []) {
      if (!(w in orden)) { visitar(w); bajo[v] = Math.min(bajo[v], bajo[w]); }
      else if (enPila.has(w)) bajo[v] = Math.min(bajo[v], orden[w]);
    }
    if (bajo[v] === orden[v]) { const componente = []; let w; do { w = pila.pop(); enPila.delete(w); componente.push(w); } while (w !== v); if (componente.length > 1) resultado.push(componente); }
  }
  for (const v of Object.keys(grafo)) if (!(v in orden)) visitar(v);
  return resultado;
}
const aObjeto = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, [...v]]));
const ciclosActuales = componentesCiclicos(aObjeto(Object.fromEntries(archivos.map(a => [a, new Set(importaciones[a])]))));
const ciclosPosibles = componentesCiclicos(aObjeto(aristasNuevas));

console.log(`Archivos analizados: ${archivos.length} (carga inmediata desde main.js: ${inmediatos.size})`);
console.log(`Referencias sueltas a nombres definidos en otro archivo: ${total} · nombres distintos: ${nombresUsados.size}`);
console.log(`  hacia archivos de carga inmediata: ${haciaInmediatos} · hacia módulos lazy: ${haciaLazy}`);
console.log(`Nombres usados que no define ningún archivo (solo los publica window.X = …): ${[...sinDefinicion].sort().join(', ') || 'ninguno'}`);
console.log('Archivos con más referencias sueltas:');
Object.entries(porArchivo).sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(([a, n]) => console.log(`  ${String(n).padStart(4)}  ${a}`));
console.log(`Ciclos con los import que existen hoy: ${ciclosActuales.length}`);
console.log(`Ciclos si TODOS los nombres sueltos pasaran a import estático: ${ciclosPosibles.length}`);
ciclosPosibles.forEach(c => console.log(`  componente de ${c.length} archivos: ${c.map(a => a.replace('js/', '')).join(', ')}`));
if (detalle) { console.log('\nDetalle:'); lineas.sort().forEach(l => console.log('  ' + l)); }
