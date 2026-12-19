/* ═══════════════════════════════════════════════════════════════
   js/core/lazy-loader.js

   Carga bajo demanda de las pantallas: Loader.ensure(grupo) baja con import() los archivos del grupo la primera vez que se entra a su
   pantalla. Al terminar la primera carga de datos, ensureAll() precarga en segundo plano todos los grupos que la persona puede abrir
   (ver más abajo), porque el patrimonio, la salud y las alertas de Inicio usan funciones de cuentas, préstamos y encargos.

   Dentro de un grupo los archivos cargan en orden (uno puede registrar ganchos sobre otro); entre grupos no hay orden.
   Un módulo lazy puede importar de forma estática a otro lazy mientras no formen ciclo (tests/modulos-es.test.js): al cargar el primero el navegador trae también el
   segundo, y un ensure() posterior de ese grupo no lo vuelve a evaluar. El grupo `cierre` no se importa desde fuera: solo baja con ensure('cierre').
   Las pantallas que no aparecen en GROUPS cargan de entrada desde js/main.js.
   ═══════════════════════════════════════════════════════════════ */

import { exponerGlobales, exponerVariables } from './puente.js';
import { S } from './estado.js';
import { refresh } from './refresh.js';
import { applyModulos } from './modulos-activos.js';

export const Loader = (function () {
  // false hasta que ensureAll() (precarga en segundo plano de todos los
  // grupos lazy) termine — ver _iniciarEnsureAll() más abajo. La lee
  // inicio.js (renderAttencion) para no comparar un fingerprint parcial.
  window._appFullyLoaded = false;

  // pantalla → archivos que hay que cargar, EN ESTE ORDEN, la primera
  // vez que se visita. Pantallas que no aparecen acá siguen cargando
  // de entrada (comportamiento actual, sin cambios).
  const GROUPS = {
    alcancia: ['js/modules/alcancia.js'],
    comprometida: ['js/modules/plata-comprometida.js'],
    config: ['js/modules/configuracion.js'],
    historial: ['js/modules/actividad-reciente.js'],
    mesada: ['js/modules/mesada.js'],
    tarjetas: ['js/modules/tarjetas-credito.js'],
    spotify: ['js/modules/spotify.js'],
    prestamos: ['js/modules/prestado.js'],
    // Cuentas son dos archivos que no se usan entre sí al cargar; nu.js va primero por convención.
    cuentas: ['js/modules/subcuentas.js', 'js/modules/cuentas.js'],
    analisis: ['js/modules/analisis.js'],
    encargos: ['js/modules/encargos.js'],
    // Bienvenida: solo la primera vez (o desde Configuración); la pide js/core/bienvenida-arranque.js.
    bienvenida: ['js/modules/bienvenida.js'],
    // Wrapped solo está disponible en enero (js/core/wrapped-gate.js): fuera de esa ventana ensureAll() no lo precarga.
    wrapped: ['js/modules/wrapped.js'],
    // Huella de invariantes y cierre de períodos: solo bajo demanda (ensure('cierre')), nunca precargado. huella.js antes que cierre.js.
    cierre: ['js/core/huella.js', 'js/core/cierre.js'],
  };

  const loaded = new Set();   // grupos ya cargados (no se vuelven a pedir)
  const loading = new Map();  // grupo → Promise en curso (evita pedidos duplicados)

  // Los módulos lazy se cargan con import() la primera vez que se entra a su pantalla; al cargar dejan sus nombres en `window` (puente global,
  // js/core/puente.js) para que el núcleo, que no puede importarlos de forma estática, los siga llamando por nombre.
  // `window.__cargarModulo` es un gancho solo para los humos de jsdom (que no soporta import()): ahí cada archivo se inyecta como script clásico.
  function _loadScript(src) {
    const url = new URL(src, document.baseURI).href;
    const cargar = window.__cargarModulo || (u => import(u));
    return Promise.resolve(cargar(url)).catch(() => { throw new Error('No se pudo cargar ' + src); });
  }

  function ensure(group) {
    if (loaded.has(group)) return Promise.resolve();
    if (loading.has(group)) return loading.get(group);
    const files = GROUPS[group];
    if (!files) return Promise.resolve(); // grupo desconocido = no es lazy, no hay nada que cargar

    const p = files
      .reduce((chain, src) => chain.then(() => _loadScript(src)), Promise.resolve())
      .then(() => { loaded.add(group); loading.delete(group); })
      .catch(err => { loading.delete(group); throw err; });

    loading.set(group, p);
    return p;
  }

  // Puro a propósito: solo dice si ESE grupo específico ya cargó. La pregunta
  // "¿esta pantalla es lazy?" es responsabilidad de quien llama (showScreen
  // chequea Loader.GROUPS[name] aparte, antes de llamar a esto).
  function isLoaded(group) {
    return loaded.has(group);
  }

  // ── Precarga total en segundo plano ───────────────────────────────────────
  // Por qué existe: cuentas.js (calcC, calcCDT, ahorroTotal) y prestado.js (saldos de deudores) alimentan cálculos que corren fuera de sus
  // pantallas: el historial de patrimonio (snapshotPatrimonio, en cada save()), la salud financiera y la alerta de gasto alto de Inicio.
  // Sin la precarga, esas cifras quedarían con un valor de respaldo hasta que la persona visite esa pantalla.
  // Se precargan en paralelo y solo después de que la app pintó y cargó datos reales, para no competir con el primer pintado.
  //
  // No se precargan los grupos que la persona no puede abrir ahora: 'wrapped' fuera de enero, y 'mesada'/'spotify' con su módulo apagado
  // (S.modulos.<x> === false; al reactivarlo, showScreen() llama a Loader.ensure() como con cualquier grupo).
  const _MODULO_DE_GRUPO = { mesada: 'mesada', spotify: 'spotify' };

  // Grupos que NUNCA se precargan: se piden solo cuando se necesitan (ensure('cierre')).
  const SOLO_BAJO_DEMANDA = new Set(['cierre', 'bienvenida']);

  function ensureAll() {
    const grupos = Object.keys(GROUPS).filter(g => {
      if (SOLO_BAJO_DEMANDA.has(g)) return false;
      if (g === 'wrapped') {
        return typeof window._wrappedDisponible === 'function' && window._wrappedDisponible();
      }
      const modulo = _MODULO_DE_GRUPO[g];
      if (modulo && typeof S !== 'undefined' && S && S.modulos && S.modulos[modulo] === false) {
        return false;
      }
      return true;
    });
    return Promise.all(grupos.map(g => ensure(g).catch(() => {})));
  }

  // La precarga de todos los grupos corre en requestIdleCallback (timeout 5000 para que igual ocurra si el hilo nunca queda libre; setTimeout
  // en navegadores sin soporte), no al instante: así no compite con el primer pintado ni con la primera interacción.
  function _iniciarEnsureAll() {
    ensureAll().then(() => {
      // Bandera global: marca que la precarga terminó. inicio.js
      // (renderAttencion) la lee para no comparar/guardar el fingerprint de
      // "Necesita atención" antes de ese punto (ver changelog/sheets-ui.md).
      window._appFullyLoaded = true;
      refresh();
      applyModulos();
    });
  }

  // Disparo automático, una sola vez por carga de página: cuando termina la primera carga de datos (evento 'appDataLoaded' de firebase-sync.js,
  // que se emite también en el camino sin conexión). Al terminar, un refresh()/applyModulos() actualiza lo de Inicio que dependía de un módulo lazy.
  window.addEventListener('appDataLoaded', function () {
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(_iniciarEnsureAll, { timeout: 5000 });
    } else {
      setTimeout(_iniciarEnsureAll, 2000);
    }
  }, { once: true });

  return { ensure, ensureAll, isLoaded, GROUPS };
})();

// Puente global (js/core/puente.js): constantes y clases ya inicializadas, y variables que otros archivos leen por nombre.
exponerGlobales({ Loader });
