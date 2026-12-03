// scripts/pruebas-teclado.js (npm run teclado) — el motor de sheets + teclado (js/core/sheet-teclado.js) dentro de la app REAL, en un Chromium
// que imita un celular y con un teclado simulado que reproduce navigator.virtualKeyboard (la API avisa el alto y el layout NO se achica).
// Comprueba: el campo enfocado nunca queda bajo el teclado; un sheet pequeño sube hasta quedar justo encima; al cerrar el teclado todo vuelve
// al reposo exacto sin saltos ni rebotes; la barra de abajo no se mueve; el buscador, los diálogos y los campos de pantalla siguen accesibles;
// y en PC el modo «teclado encima» no se activa. Sale con código 1 si algo falla. Detalle del motor: docs/sheets-teclado.md.
// Límite: el teclado es simulado (anima de golpe), no un teclado real; para eso está el panel #sheetdebug en el celular.
'use strict';
const { chromium, devices } = require('playwright');
const { iniciar } = require('./lib/navegador.js');

const W = 412, H = 839, KB = 320;
const dormir = ms => new Promise(r => setTimeout(r, ms));

// Teclado falso: imita navigator.virtualKeyboard (la página lo pone en overlaysContent; el alto lo fija __vkSet).
function simularTeclado() {
  const vk = new EventTarget(); vk.overlaysContent = false; vk.boundingRect = { x: 0, y: 0, width: 0, height: 0, top: 0 };
  window.__vkSet = h => {
    vk.boundingRect = { x: 0, y: innerHeight - h, width: innerWidth, height: h, top: innerHeight - h };
    for (let i = 0; i < 3; i++) vk.dispatchEvent(new Event('geometrychange'));
  };
  Object.defineProperty(navigator, 'virtualKeyboard', { value: vk, configurable: true });
}

async function listo(page) {
  await page.waitForFunction(() => window._appFullyLoaded === true, null, { timeout: 60000 }).catch(() => {});
  await page.evaluate(async () => {
    for (const g of Object.keys(Loader.GROUPS)) { try { await Loader.ensure(g); } catch (e) { /* grupo no cargable en la prueba */ } }
    const l = document.getElementById('fb-loading-screen'); if (l) l.remove(); localStorage.removeItem('sheetKb.barra');
  });
  await dormir(300);
}

// Muestreador por fotograma de lo que se ve: borde de abajo del sheet abierto y de la barra de navegación.
const muestrear = page => page.evaluate(() => {
  window.__S = []; window.__go = true;
  (function f() {
    if (!window.__go) return;
    const ov = document.querySelector('.overlay.open:not(.sheet-background)'), sh = ov && ov.querySelector('.sheet'), nav = document.querySelector('.bottom-nav');
    window.__S.push({ t: performance.now(), bot: sh ? sh.getBoundingClientRect().bottom : null, nav: nav ? nav.getBoundingClientRect().bottom : null });
    requestAnimationFrame(f);
  })();
});

// Escenarios de celular: qué sheet se abre y cuánto tarda el aviso del teclado. «Pequeño» y «mediano» salen de las alturas reales medidas en un
// teléfono de 839 px (Crear persona 335, Editar apertura 408, Agregar dinero más de 500); si el sheet cabe sobre el teclado, debe quedar justo encima.
// OJO: cada `abrir` se serializa y corre DENTRO de la página: no puede usar nada de este archivo.
const PEQUENO = () => { openSheet('crear-persona-global'); focusSheetField('cpg_nombre'); };
const GRANDE = () => { openSheet('registrar-movimiento'); focusSheetField('mov_monto'); };
const ESCENARIOS = [
  { n: 'pequeño (Crear persona) · aviso 0 ms', abrir: PEQUENO, lat: 0 },
  { n: 'pequeño (Crear persona) · aviso 150 ms', abrir: PEQUENO, lat: 150 },
  { n: 'pequeño (Crear persona) · aviso 400 ms', abrir: PEQUENO, lat: 400 },
  { n: 'pequeño numérico (Editar apertura) · aviso 150 ms', abrir: () => { openSheet('editar-apertura'); focusSheetField('eaMonto'); }, lat: 150 },
  { n: 'mediano (Agregar dinero) · aviso 150 ms', abrir: () => abrirAgregarDinero('efectivo', 'Efectivo'), lat: 150 },
  { n: 'grande (Registrar movimiento) · aviso 150 ms', abrir: GRANDE, lat: 150 },
  { n: 'grande (Registrar movimiento) · aviso 400 ms', abrir: GRANDE, lat: 400 },
  // Modo «ventana que se encoge»: algunos navegadores achican la ventana por su cuenta y VirtualKeyboard informa h=0 (el teclado queda bajo el borde nuevo).
  { n: 'ventana que se encoge · pequeño (Crear persona) · cambia a 150 ms', abrir: PEQUENO, lat: 150, modo: 'res' },
  { n: 'ventana que se encoge · grande (Registrar movimiento) · cambia a 400 ms', abrir: GRANDE, lat: 400, modo: 'res' },
  { n: 'pila: un sheet pequeño encima de uno grande', abrir: () => { openSheet('registrar-movimiento'); openSheet('crear-persona-global'); focusSheetField('cpg_nombre'); }, lat: 150 },
];

async function escenarioCelular(h, sc) {
  const p = h.page; const fallos = [];
  await p.evaluate(() => { document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open', 'sheet-background')); document.activeElement && document.activeElement.blur(); __vkSet(0); });
  await dormir(500);
  await muestrear(p);
  const navReposo = await p.evaluate(() => document.querySelector('.bottom-nav').getBoundingClientRect().bottom);
  const t0 = await p.evaluate(() => performance.now());
  await p.evaluate(sc.abrir);
  await dormir(sc.lat);
  const alto = await p.evaluate(() => document.querySelector('.overlay.open:not(.sheet-background) .sheet').getBoundingClientRect().height);
  if (sc.modo === 'res') await p.setViewportSize({ width: W, height: H - KB }); else await p.evaluate(h => __vkSet(h), KB);
  await dormir(1500);
  const abierto = await p.evaluate(() => {
    const ov = document.querySelector('.overlay.open:not(.sheet-background)'), sh = ov.querySelector('.sheet'), a = document.activeElement;
    return { bot: sh.getBoundingClientRect().bottom, top: sh.getBoundingClientRect().top, campo: a && a !== document.body ? a.getBoundingClientRect().bottom : null,
      campoTop: a && a !== document.body ? a.getBoundingClientRect().top : null, id: a && a.id, lift: ov.style.getPropertyValue('--lift') };
  });
  const kbTop = H - KB;   // en el modo «ventana que se encoge» el teclado empieza donde termina la ventana: también H − KB
  if (abierto.campo == null) fallos.push('el campo no quedó enfocado');
  else if (abierto.campo > kbTop + 1) fallos.push(`campo tapado: su borde de abajo ${Math.round(abierto.campo)} > teclado ${kbTop}`);
  if (abierto.campoTop != null && abierto.campoTop < abierto.top - 1) fallos.push('el campo quedó por encima del sheet (cortado arriba)');
  const cabe = alto <= H - KB - 12 - 4;   // el sheet entero cabe sobre el teclado (con el hueco de 12 px de --sheet-gap)
  if (cabe && Math.abs(abierto.bot - kbTop) > 2) fallos.push(`el sheet (${Math.round(alto)} px) cabe sobre el teclado pero su borde de abajo está en ${Math.round(abierto.bot)} ≠ techo del teclado ${kbTop}`);
  const tc = await p.evaluate(() => performance.now());
  if (sc.modo === 'res') await p.setViewportSize({ width: W, height: H }); else await p.evaluate(() => __vkSet(0));
  await dormir(1900);
  const cerrado = await p.evaluate(() => {
    const ov = document.querySelector('.overlay.open:not(.sheet-background)'), sh = ov.querySelector('.sheet');
    return { bot: sh.getBoundingClientRect().bottom, lift: ov.style.getPropertyValue('--lift'), pad: ov.style.getPropertyValue('--pad') };
  });
  if (Math.abs(cerrado.bot - H) > 2) fallos.push(`al cerrar el teclado el sheet quedó en ${Math.round(cerrado.bot)} ≠ ${H}`);
  if (cerrado.lift && cerrado.lift !== '0px') fallos.push(`--lift = ${cerrado.lift} tras cerrar el teclado`);
  const S = await p.evaluate(() => { window.__go = false; return window.__S; });
  const navMin = Math.min(...S.filter(s => s.nav != null).map(s => s.nav));
  if (navMin < navReposo - 2) fallos.push(`la barra de abajo subió a ${Math.round(navMin)} (reposo ${Math.round(navReposo)})`);
  const act = S.filter(s => s.bot != null && s.t >= t0 + 350);
  let salto = 0; for (let i = 1; i < act.length; i++) salto = Math.max(salto, Math.abs(act[i].bot - act[i - 1].bot));
  if (salto > 150) fallos.push(`salto de ${Math.round(salto)} px en un fotograma`);
  const ap = S.filter(s => s.bot != null && s.t >= t0 + sc.lat && s.t < tc); let inv = 0, dir = 0;
  for (let i = 1; i < ap.length; i++) { const dy = ap[i].bot - ap[i - 1].bot; if (Math.abs(dy) > 3) { const d = Math.sign(dy); if (dir && d !== dir) inv++; dir = d; } }
  if (inv > 0) fallos.push(`${inv} inversiones (sube y baja) al abrir`);
  const ci = S.filter(s => s.bot != null && s.t >= tc); let inv2 = 0, d2 = 0, paso = 0;
  for (let i = 1; i < ci.length; i++) { const dy = ci[i].bot - ci[i - 1].bot; if (Math.abs(dy) > 3) { const d = Math.sign(dy); if (d2 && d !== d2) inv2++; d2 = d; } paso = Math.max(paso, ci[i].bot - H); }
  if (inv2 > 0) fallos.push(`${inv2} inversiones al cerrar el teclado`);
  if (paso > 2) fallos.push(`el sheet pasó ${Math.round(paso)} px por debajo del fondo`);
  return fallos;
}

(async () => {
  const srv = await iniciar();
  const fallos = []; let n = 0;
  const anotar = (nombre, lista) => { n++; if (lista.length) { fallos.push(nombre); lista.forEach(f => fallos.push('     · ' + f)); } console.log((lista.length ? '✖ ' : '✔ ') + nombre); };
  try {
    // ── Celular ──
    const movil = await srv.nueva('2026-11-30', { contexto: { ...devices['Pixel 7'], viewport: { width: W, height: H } }, initScripts: [simularTeclado] });
    try {
      await listo(movil.page);
      const modo = await movil.page.evaluate(() => ({ vk: document.documentElement.classList.contains('vk-svh'), meta: document.querySelector('meta[name=viewport]').content }));
      anotar('modo del teclado: overlaysContent activo y meta overlays-content', [...(modo.vk ? [] : ['falta la clase vk-svh (el motor no activó overlaysContent)']), ...(/interactive-widget=overlays-content/.test(modo.meta) ? [] : ['el meta viewport no pide overlays-content'])]);
      for (const sc of ESCENARIOS) anotar('celular · ' + sc.n, await escenarioCelular(movil, sc));

      // Fuera de los sheets
      let f = [];
      await movil.page.evaluate(() => { document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open', 'sheet-background')); document.activeElement && document.activeElement.blur(); __vkSet(0); });
      await dormir(400);
      await movil.page.evaluate(() => { const o = document.getElementById('busqueda-overlay'); o.classList.add('open'); document.getElementById('busqueda-input').focus(); });
      await movil.page.evaluate(h => __vkSet(h), KB); await dormir(900);
      const b = await movil.page.evaluate(() => ({ res: document.querySelector('.ix-busqueda-resultados').getBoundingClientRect().bottom, ov: document.getElementById('busqueda-overlay').style.paddingBottom }));
      if (b.res > H - KB + 1) f.push(`la lista del buscador llega hasta ${Math.round(b.res)}, bajo el teclado (${H - KB})`);
      anotar('celular · buscador global: la lista de resultados queda sobre el teclado', f);
      await movil.page.evaluate(() => { __vkSet(0); document.activeElement.blur(); document.getElementById('busqueda-overlay').classList.remove('open'); });
      await dormir(600);

      f = [];
      await movil.page.evaluate(() => { document.getElementById('del-account-overlay').classList.add('open'); document.getElementById('del-account-input').focus(); });
      await movil.page.evaluate(h => __vkSet(h), KB); await dormir(900);
      const d = await movil.page.evaluate(() => { const ov = document.getElementById('del-account-overlay'); const botones = [...ov.querySelectorAll('button')]; return { max: Math.max(...botones.map(x => x.getBoundingClientRect().bottom)), n: botones.length }; });
      if (!d.n) f.push('el diálogo no tiene botones'); else if (d.max > H - KB + 1) f.push(`los botones del diálogo de eliminar cuenta llegan a ${Math.round(d.max)}, bajo el teclado (${H - KB})`);
      anotar('celular · diálogo «Eliminar cuenta»: sus botones quedan sobre el teclado', f);
      await movil.page.evaluate(() => { __vkSet(0); document.activeElement.blur(); document.getElementById('del-account-overlay').classList.remove('open'); });
      await dormir(600);

      f = [];
      await movil.page.evaluate(() => { showScreen('config'); document.getElementById('nueva-cat-fijo').focus(); });
      await movil.page.evaluate(h => __vkSet(h), KB); await dormir(1300);
      const c = await movil.page.evaluate(() => document.getElementById('nueva-cat-fijo').getBoundingClientRect().bottom);
      if (c > H - KB + 1) f.push(`un campo de pantalla (Configuración) queda en ${Math.round(c)}, bajo el teclado (${H - KB})`);
      anotar('celular · campo dentro de .scroll-area se desplaza hasta quedar visible', f);
      await movil.page.evaluate(() => { __vkSet(0); document.activeElement.blur(); showScreen('inicio'); });
      await dormir(500);

      // focusSheetField: reintenta si aún no se muestra, y selecciona el contenido con {select:true}
      f = [];
      const r = await movil.page.evaluate(async () => {
        const i = document.createElement('input'); i.id = 'tmp-foco'; i.value = '12345'; i.style.display = 'none'; document.body.appendChild(i);
        focusSheetField('tmp-foco', { select: true });
        await new Promise(r => setTimeout(r, 120)); i.style.display = '';
        await new Promise(r => setTimeout(r, 400));
        const o = { enfocado: document.activeElement === i, seleccion: i.selectionEnd - i.selectionStart };
        i.blur(); i.remove(); return o;
      });
      if (!r.enfocado) f.push('focusSheetField no reintentó hasta que el campo se mostró');
      if (r.seleccion !== 5) f.push('focusSheetField con {select:true} no seleccionó el contenido');
      anotar('celular · focusSheetField: reintenta y selecciona', f);

      // Un sheet que se oculta con un campo enfocado suelta el foco (así el teclado se cierra con él)
      f = [];
      await movil.page.evaluate(() => { abrirAgregarDinero('efectivo', 'Efectivo'); });
      await dormir(500);
      const antes = await movil.page.evaluate(() => document.activeElement && document.activeElement.tagName);
      await movil.page.evaluate(() => { document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open')); });
      await dormir(400);
      const despues = await movil.page.evaluate(() => document.activeElement && document.activeElement.tagName);
      if (antes !== 'INPUT') f.push('el campo del sheet no quedó enfocado al abrirlo');
      if (despues === 'INPUT') f.push('el campo siguió enfocado tras ocultarse su sheet (el teclado no se cerraría)');
      anotar('celular · al ocultarse un sheet se suelta el foco', f);
      movil.errores.filter(e => /pageerror/.test(e)).forEach(e => fallos.push('error de la página (celular): ' + e));
    } finally { await movil.cerrar(); }

    // ── PC: el modo «teclado encima» no se activa y el overlay sigue el tamaño de la ventana ──
    const pc = await srv.nueva('2026-11-30', { contexto: { viewport: { width: 1280, height: 800 } }, initScripts: [simularTeclado] });
    try {
      await listo(pc.page);
      await pc.page.setViewportSize({ width: 1280, height: 1000 }); await dormir(400);
      const e = await pc.page.evaluate(async () => {
        abrirAgregarDinero('efectivo', 'Efectivo'); await new Promise(r => setTimeout(r, 600));
        const ov = document.querySelector('.overlay.open:not(.sheet-background)');
        return { vk: document.documentElement.classList.contains('vk-svh'), ovh: ov.getBoundingClientRect().height, inner: innerHeight, ovhVar: document.documentElement.style.getPropertyValue('--ovh') };
      });
      const f = [];
      if (e.vk) f.push('en PC se activó vk-svh (modo «teclado encima»)');
      if (Math.abs(e.ovh - e.inner) > 1) f.push(`el overlay mide ${Math.round(e.ovh)} y la ventana ${e.inner}: los modales de PC quedarían con el fondo corto`);
      anotar('PC: sin modo «teclado encima» y el overlay cubre toda la ventana (aunque crezca)', f);
      pc.errores.filter(x => /pageerror/.test(x)).forEach(x => fallos.push('error de la página (PC): ' + x));
    } finally { await pc.cerrar(); }
  } finally { await srv.cerrar(); }

  if (fallos.length) { console.error('\n✖ teclado — FALLÓ:\n' + fallos.join('\n')); process.exit(1); }
  console.log(`\n✔ teclado: ${n} comprobaciones OK (sheets pequeño, grande y apilado; buscador, diálogo y pantallas; PC)`);
})().catch(e => { console.error(e); process.exit(1); });
