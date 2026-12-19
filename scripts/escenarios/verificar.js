// scripts/escenarios/verificar.js (npm run escenarios) — carga cada escenario en la app REAL (Chromium, sin Firebase) y comprueba lo que muestra Inicio.
// Sale con código 1 si algún escenario falla. Uso: node scripts/escenarios/verificar.js [parte-del-id …]   ·   --control: el control negativo.
// Carga cada escenario en la app REAL (Chromium, sin Firebase) y comprueba lo que muestra Inicio.
const path = require('path');
const { iniciar } = require('../lib/navegador');
const { crearFechas } = require('./escenarios');
const { L } = require('./lista');
const norm = s => String(s || '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();

async function leer(page) {
  return page.evaluate(() => {
    const t = id => { const e = document.getElementById(id); return e ? e.textContent.replace(/ /g, ' ').replace(/\s+/g, ' ').trim() : ''; };
    const items = [...document.querySelectorAll('#s-attn-list .inicio-attn-item')];
    const vis = id => { const e = document.getElementById(id); return !!e && e.style.display !== 'none' && getComputedStyle(e).display !== 'none'; };
    return {
      heroTotal: t('heroTotal'), heroClase: document.getElementById('heroTotal').className, heroEstado: t('hero-estado'), heroLabel: t('hero-patrimonio-label'),
      formula: t('hero-formula'), alcancia: (document.getElementById('hero-alcancia-badge')||{style:{}}).style.visibility === 'visible' ? 'insignia de alcancía visible' : '',
      indicador: t('hero-change-indicator'), indicadorClase: document.getElementById('hero-change-indicator').className,
      cuentas: t('inicio-cuentas'), netoTC: t('s-disp-neto-tc'),
      atencion: vis('s-attn-section') ? items.map(i => i.textContent.replace(/\s+/g, ' ').trim()).join(' | ') : '',
      atencionTipos: items.map(i => i.classList.contains('inicio-attn-rojo') ? 'red' : 'amber').join(','),
      salud: t('health-score-card'), saludEtiqueta: t('health-score-card') && document.querySelector('#health-score-card .inicio-estado-etq') ? document.querySelector('#health-score-card .inicio-estado-etq').textContent.trim() : '',
      consejos: [...document.querySelectorAll('#health-score-card .inicio-tip')].map(p => p.textContent.replace(/\s+/g, ' ').trim()).join(' | '),
      consejosIr: [...document.querySelectorAll('#health-score-card .inicio-tip-accion')].map(b => (b.getAttribute('data-args') || '').replace(/&quot;/g, '"')).join(' | '),
      pilaresTitulos: [...document.querySelectorAll('#health-score-card .inicio-pilar-tit')].map(p => p.textContent.trim()).join(' | '),
      acciones: [...document.querySelectorAll('#health-score-card .inicio-estado-accion')].map(p => p.textContent.replace(/\s+/g, ' ').trim()).join(' | '),
      pilares: [...document.querySelectorAll('#health-score-card .inicio-pilar')].map(p => p.textContent.replace(/\s+/g, ' ').trim()).join(' | '),
      proyeccion: t('proyeccion-card'),
    };
  });
}

async function cargar(h, S) {
  return h.page.evaluate(async data => {
    try { localStorage.clear(); } catch (_) {}
    window.__valid = null;
    Object.keys(S).forEach(k => delete S[k]); Object.assign(S, JSON.parse(JSON.stringify(data)));
    aplicarMigraciones(S);
    window._appFullyLoaded = true;
    try { await Loader.ensureAll(); } catch (e) {}
    try { window.__valid = typeof _validarEstructuraJSON === 'function' ? _validarEstructuraJSON(JSON.parse(JSON.stringify(data))) : ['(sin validador)']; } catch (e) { window.__valid = ['validador falló: ' + e.message]; }
    refresh();
    await new Promise(r => setTimeout(r, 150));
    refresh();
    // Lo que hace la app al guardar: intereses de cajitas materializados y luego el invariante del libro (saldo guardado == suma del libro).
    (S.subcuentas || []).forEach(c => { if (typeof materializarIntereses === 'function') materializarIntereses(c); });
    const lv = Libro.verificar(); window.__libro = lv.ok ? [] : lv.descuadres.map(d => d.nombre + ' (guardado ' + Math.round(d.guardado) + ', libro ' + Math.round(d.libro) + ')');
    // Personas: todo registro de un módulo debe apuntar a una persona de S.personas (lo que garantizan los selectores de la app).
    // Personas: la verificación del propio núcleo (I1 huérfanos, I2 copias guardadas, I3 nombres, I4 relaciones únicas).
    const huerf = (typeof Personas !== 'undefined' ? Personas.verificar(S) : []).map(x => x.regla + ' ' + x.tipo + (x.relacion ? ' [' + x.relacion + ']' : '') + (x.id ? ' #' + x.id : ''));
    window.__personasHuerfanas = huerf;
    return true;
  }, S);
}

function comprobar(esp, snap) {
  const fallos = [];
  Object.keys(esp).forEach(k => {
    if (k === 'no' || k === 'noHeroEstado') return;
    const arr = esp[k];
    arr.forEach(txt => { if (!norm(snap[k]).includes(norm(txt))) fallos.push(`${k}: falta «${txt}»  (hay: «${norm(snap[k]).slice(0, 260)}»)`); });
  });
  if (esp.noHeroEstado && snap.heroEstado) fallos.push(`heroEstado debía estar vacío y dice «${snap.heroEstado}»`);
  Object.keys(esp.no || {}).forEach(k => esp.no[k].forEach(txt => { if (norm(snap[k]).includes(norm(txt))) fallos.push(`${k}: NO debía aparecer «${txt}»`); }));
  return fallos;
}

async function control() {
  // Control negativo: las expectativas de un escenario NO deben cumplirse al cargar el estado de otro (prueba que verificar.js discrimina).
  const b = await iniciar(); let raros = 0;
  const pares = [['hero-02-negativo', 'hero-01-sano'], ['salud-11-crisis', 'salud-04-estable'], ['atencion-19-cdt-vencido', 'atencion-18-cdt-por-vencer'], ['salud-05-creciendo', 'salud-04-estable']];
  for (const [a, c] of pares) {
    const esc = L.find(x => x.id === a), otro = L.find(x => x.id === c);
    const h = await b.nueva('2026-11-14'); await cargar(h, otro.build(crearFechas('2026-11-14')));
    const f = comprobar(esc.esperar, await leer(h.page)); await h.cerrar();
    console.log((f.length ? 'bien (discrimina)  ' : 'SOSPECHOSO         ') + `expectativas de ${a} sobre el estado de ${c}: ${f.length} fallos`); if (!f.length) raros++;
  }
  await b.cerrar(); process.exit(raros ? 1 : 0);
}
async function main() {
  if (process.argv[2] === '--control') return control();
  const solo = process.argv.slice(2);
  const hoyDef = process.env.HOY || '2026-11-14';
  const b = await iniciar();
  let mal = 0, ok = 0; const resultados = [];
  for (const sc of L) {
    if (solo.length && !solo.some(s => sc.id.includes(s))) continue;
    const fecha = sc.fecha || hoyDef;
    const h = await b.nueva(fecha);
    const F = crearFechas(fecha);
    const S = sc.build(F);
    await cargar(h, S);
    const snap = await leer(h.page);
    const valid = await h.page.evaluate(() => window.__valid);
    const libro = await h.page.evaluate(() => window.__libro || []);
    const fallos = comprobar(sc.esperar, snap);
    const huerf = await h.page.evaluate(() => window.__personasHuerfanas || []);
    if (huerf.length) fallos.push('Personas.verificar: ' + huerf.join(' / '));
    if (libro.length) fallos.push('EL LIBRO NO CUADRA: ' + libro.join(' / '));
    if (valid && valid.length) fallos.push('NO pasa la validación de importación: ' + valid.join(' / '));
    const errs = h.errores.filter(e => !/Failed to load resource/.test(e));
    if (errs.length) fallos.push('errores JS: ' + errs.slice(0, 3).join(' ; '));
    resultados.push({ id: sc.id, fallos, snap });
    console.log((fallos.length ? 'FALLA ' : 'ok    ') + sc.id + (sc.fecha ? ' [reloj ' + sc.fecha + ']' : ''));
    fallos.forEach(f => console.log('        - ' + f));
    fallos.length ? mal++ : ok++;
    if (process.env.VER) console.log(JSON.stringify(snap, null, 1));
    await h.cerrar();
  }
  console.log(`\n${ok} ok, ${mal} con fallas`);
  await b.cerrar();
  if (process.env.RESULTADO) require('fs').writeFileSync(process.env.RESULTADO, JSON.stringify(resultados, null, 1)); // opcional: RESULTADO=ruta.json
  process.exitCode = mal ? 1 : 0; // el CI debe fallar si algún escenario falla
}
main().catch(e => { console.error(e); process.exit(1); });
