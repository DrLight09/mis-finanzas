/* ================================================================
   BÚSQUEDA GLOBAL (pantalla) — js/core/busqueda-global.js

   Extraído de index.html (auditoria-tecnica.md, punto 3). Vive en js/core/ porque es transversal: busca en casi todo el estado.
   Qué se busca y cómo se ordena está en busqueda.js (`buscar`, pura y probada); acá solo está la pantalla:
   · Escribir (con espera de 150 ms) → resultados agrupados por tipo, 8 por grupo y «Ver los N» para el resto.
   · Teclado y lector de pantalla: diálogo modal con nombre, resultados como botones en una lista, ↑/↓ para moverse,
     Enter para abrir, Esc para cerrar y devolver el foco al botón de buscar.
   · Abrir un resultado: cambia de pantalla, ESPERA a que cargue el módulo de esa pantalla (Loader) y recién ahí abre el detalle.
   ================================================================ */
import { showScreen } from './navegacion.js';
import { Loader } from './lazy-loader.js';
import { abrirPerfilPersona } from '../modules/personas.js';
import { colorCuenta, cuentasTodas, esCuentaAhorro, esFuenteCuenta, fuenteDeCuenta, fuenteTexto } from './cuentas-fuentes.js';
import { ahorroTotal } from './rendimiento.js';
import { Personas } from './personas-core.js';
import { Deudas, encargoSaldo } from './calc-helpers.js';
import { escHtml } from './estado.js';
import { buscar, agruparResultados, MIN_CARACTERES } from './busqueda.js';

(function(){
  const busquedaOverlay = document.getElementById('busqueda-overlay');
  const busquedaInput = document.getElementById('busqueda-input');
  const busquedaResultados = document.getElementById('busqueda-resultados');
  const botonAbrir = document.getElementById('btn-buscar-global');
  const POR_GRUPO = 8;
  const ESPERA_MS = 150;
  let resultadosActuales = [];
  const grupoAbierto = new Set(); // grupos expandidos con «Ver los N» (se reinicia al cambiar el texto)

  function _cerrar(devolverFoco) {
    busquedaOverlay.classList.remove('open');
    busquedaInput.value = '';
    busquedaResultados.innerHTML = '';
    resultadosActuales = [];
    if (devolverFoco) botonAbrir.focus();
  }
  botonAbrir.addEventListener('click', () => {
    busquedaOverlay.classList.add('open');
    busquedaInput.focus();
  });
  document.getElementById('btn-cerrar-busqueda').addEventListener('click', () => _cerrar(true));
  document.addEventListener('keydown', e => {
    if (!busquedaOverlay.classList.contains('open')) return;
    if (e.key === 'Escape') { e.preventDefault(); _cerrar(true); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const filas = [...busquedaResultados.querySelectorAll('button.busqueda-item, button.busqueda-ver-mas')];
    if (!filas.length) return;
    e.preventDefault();
    const i = filas.indexOf(document.activeElement);
    const sig = e.key === 'ArrowDown' ? i + 1 : i - 1;
    if (sig < 0) busquedaInput.focus(); else filas[Math.min(sig, filas.length - 1)].focus();
  });

  // Pantalla y módulo (grupo lazy) de cada destino. `abrir` se llama cuando el módulo ya cargó.
  const DESTINOS = {
    subcuenta: { pantalla: 'cuentas', abrir: r => window.abrirDetalleSubcuenta(r.navId) },
    encargo: { pantalla: 'encargos', abrir: r => window.abrirEncargoDetalle(r.navId) },
    encargo_movimiento: { pantalla: 'encargos', abrir: r => window.abrirEncargoDetalle(r.navId) },
    'mi-deuda': { pantalla: 'prestamos', abrir: r => { window.cambiarTabPrestamos('yo-debo'); window.abrirMiDeuda(r.navId); } },
    prestamo_movimiento: { pantalla: 'prestamos', abrir: r => window.abrirDeudor(r.navId) },
    cuenta: { pantalla: 'cuentas', abrir: r => window.abrirCuenta(r.navId) },
    movimiento_general: { pantalla: 'cuentas', abrir: r => { if (r.navId) window.abrirCuenta(r.navId); } },
    gastos: { pantalla: 'gastos' },
    spotify: { pantalla: 'spotify' },
    alcancia: { pantalla: 'alcancia' },
    persona: { abrir: r => abrirPerfilPersona(r.navId) },
  };

  async function _busquedaNavegar(r) {
    const d = DESTINOS[r.navTipo];
    _cerrar(false);
    if (!d) return;
    if (d.pantalla) showScreen(d.pantalla);
    if (!d.abrir) return;
    // Los módulos de Préstamos, Encargos y Cuentas se descargan la primera vez que se entra: sin esperar, la función no existe todavía.
    if (d.pantalla && Loader.GROUPS[d.pantalla]) await Loader.ensure(d.pantalla);
    d.abrir(r);
  }

  // ── Ícono por tipo de resultado ──────────────────────────────────────────
  function _busquedaIcono(navTipo, color) {
    const icons = {
      subcuenta: `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>`,
      prestamo_movimiento: `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`,
      encargo: `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>`,
      encargo_movimiento: `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>`,
      cuenta: `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>`,
      gastos: `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>`,
      persona: `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
      spotify: `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><circle cx="12" cy="12" r="10"/><path d="M8 11.8c2.5-1.1 5.5-1.1 8 0"/><path d="M7 15c2.9-1.2 6.1-1.2 9 0"/><path d="M9 8.6c2.1-.9 4.9-.9 7 0"/></svg>`,
      movimiento_general: `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>`,
      'mi-deuda': `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`,
      alcancia: `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
    };
    return icons[navTipo] || `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
  }

  // ── Flecha de navegación SVG ─────────────────────────────────────────────
  const _arrowRight = `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="var(--text3)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" width="14" height="14" class="busqueda-flecha"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`;

  const _iconoOculto = '<svg xmlns="http://www.w3.org/2000/svg" width="26" height="5" viewBox="0 0 26 5" fill="currentColor" role="img" aria-label="Monto oculto" class="busqueda-oculto"><circle cx="1.6" cy="2.5" r="1.6"/><circle cx="9.2" cy="2.5" r="1.6"/><circle cx="16.8" cy="2.5" r="1.6"/><circle cx="24.4" cy="2.5" r="1.6"/></svg>';
  const _fondoIcono = c => c.replace('var(--red)','rgba(var(--red-rgb),.12)').replace('var(--amber)','rgba(var(--amber-rgb),.12)').replace('var(--blue)','rgba(var(--blue-rgb),.12)').replace('var(--nu-light)','rgba(var(--nu-rgb),.12)').replace('var(--accent)','rgba(var(--accent-rgb),.12)').replace('#ff4da6','rgba(255,77,166,.12)').replace('#1db954','rgba(29,185,84,.12)');

  function _htmlItem(r) {
    const hint = `<div class="busqueda-nav-hint"><span>Ir ahí</span>${_arrowRight}</div>`;
    const cuerpo = `
          <div class="busqueda-fila">
            <div class="busqueda-icono" style="background:${_fondoIcono(r.color)};">${_busquedaIcono(r.navTipo, r.color)}</div>
            <div class="busqueda-cuerpo">
              <div class="busqueda-tipo" style="color:${r.color};">${escHtml(r.tipo)}</div>
              <div class="busqueda-desc-fila"><div class="busqueda-desc busqueda-desc-elipsis">${escHtml(r.desc)}</div></div>
              <div class="busqueda-meta">${r.oculto ? _iconoOculto + escHtml(r.restoOculto) : escHtml(r.meta)}</div>
              ${hint}
            </div>
            <div class="busqueda-ir">${_arrowRight}</div>
          </div>`;
    return `<button type="button" class="busqueda-item" role="option" data-bidx="${r._idx}">${cuerpo}</button>`;
  }

  function _pintar() {
    const q = busquedaInput.value.trim();
    if (q.length < MIN_CARACTERES) { resultadosActuales = []; busquedaResultados.innerHTML = '<div class="busqueda-aviso">Escribe al menos 2 caracteres</div>'; return; }
    resultadosActuales = buscar(window.S || {}, q, {
      fmt: window.fmt, calcC: window.calcC, cuentas: cuentasTodas(), ahorroTotal, colorCuenta, fuenteDeCuenta, esCuentaAhorro, esFuenteCuenta, fuenteTexto, Personas, Deudas, encargoSaldo,
    });
    window._busquedaResultados = resultadosActuales;
    if (!resultadosActuales.length) {
      busquedaResultados.innerHTML = '<div class="busqueda-sin-resultados"><div class="busqueda-sin-resultados-icono"><svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--text3)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></div><div class="busqueda-sin-resultados-txt">Sin resultados para <b>"'+escHtml(q)+'"</b></div></div>';
      return;
    }
    busquedaResultados.innerHTML = '<div role="listbox" aria-label="Resultados">' + agruparResultados(resultadosActuales).map(g => {
      const todos = grupoAbierto.has(g.titulo);
      const visibles = todos ? g.items : g.items.slice(0, POR_GRUPO);
      const verMas = (!todos && g.items.length > POR_GRUPO)
        ? `<button type="button" class="busqueda-ver-mas" data-grupo="${escHtml(g.titulo)}">Ver los ${g.items.length}</button>` : '';
      return `<div role="group" aria-label="${escHtml(g.titulo)}"><div class="busqueda-section-title">${escHtml(g.titulo)} (${g.items.length})</div>${visibles.map(_htmlItem).join('')}${verMas}</div>`;
    }).join('') + '</div>';
  }

  // Un solo oyente de clic para los resultados y los «Ver los N» (los botones se recrean en cada búsqueda).
  busquedaResultados.addEventListener('click', e => {
    const mas = e.target.closest('.busqueda-ver-mas');
    if (mas) {
      const titulo = mas.getAttribute('data-grupo');
      grupoAbierto.add(titulo); _pintar();
      // El botón pulsado ya no existe: el foco pasa al primer resultado que apareció (el siguiente a los 8 ya vistos).
      const grupo = [...busquedaResultados.querySelectorAll('[role="group"]')].find(g => g.getAttribute('aria-label') === titulo);
      const nuevo = grupo && grupo.querySelectorAll('button.busqueda-item')[POR_GRUPO];
      if (nuevo) nuevo.focus();
      return;
    }
    const item = e.target.closest('.busqueda-item[data-bidx]');
    if (!item) return;
    const r = resultadosActuales[parseInt(item.getAttribute('data-bidx'), 10)];
    if (r) _busquedaNavegar(r);
  });

  let _espera = null;
  busquedaInput.addEventListener('input', () => {
    grupoAbierto.clear();
    clearTimeout(_espera);
    _espera = setTimeout(_pintar, ESPERA_MS);
  });
  // Enter en el campo abre el primer resultado.
  busquedaInput.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    clearTimeout(_espera); _pintar();
    if (resultadosActuales[0]) _busquedaNavegar(resultadosActuales[0]);
  });
})();
