'use strict';
// tests/sesion-concurrencia.test.js — Dos carreras al abrir la app con sesión y con PIN/huella:
//  1. Entrar con Google: entre que el popup termina y onAuthStateChanged fija la sesión, la pantalla de login seguía tocable y un
//     segundo toque abría otra ventana de Google (js/core/firebase-sync.js, _firebaseSignIn).
//  2. PIN + huella: la huella tarda en salir; si se escribía el PIN primero, la petición WebAuthn seguía viva y pedía la huella ya
//     dentro de la app (y podía lanzar la app dos veces) (js/core/pin-bio.js, _pinBioTrigger).
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const { htmlClasico } = require('./support/html-clasico');

const RAIZ = path.join(__dirname, '..');
const leer = (...p) => fs.readFileSync(path.join(RAIZ, ...p), 'utf8').replace(/\r/g, '');
const espera = ms => new Promise(r => setTimeout(r, ms));

describe('entrar con Google: un solo inicio de sesión a la vez', () => {
  const fuente = leer('js', 'core', 'firebase-sync.js');
  const bloque = fuente.slice(fuente.indexOf('let _signInEnCurso'), fuente.indexOf('// ── Cerrar sesión'));

  function entorno(signInWithPopup) {
    const dom = new JSDOM(htmlClasico(leer('index.html')), { runScripts: 'outside-only', url: 'http://localhost/' });
    const w = dom.window;
    w.toast = () => {};
    w._firebase = { auth: {}, provider: {}, popupResolver: {}, signInWithPopup };
    w.eval(bloque);
    const login = w.document.getElementById('fb-login-screen'), carga = w.document.getElementById('fb-loading-screen');
    login.style.display = 'flex'; carga.style.display = 'none';
    return { w, login, carga };
  }

  test('el primer toque pasa a la pantalla de carga y un segundo toque (incluso tras terminar el popup) no abre otra ventana', async () => {
    let llamadas = 0;
    const { w, login, carga } = entorno(async () => { llamadas++; });
    await w._firebaseSignIn();
    assert.equal(llamadas, 1);
    assert.equal(login.style.display, 'none', 'la pantalla de login ya no debe estar a la vista mientras llega la sesión');
    assert.equal(carga.style.display, 'flex');
    await w._firebaseSignIn(); await w._firebaseSignIn();
    assert.equal(llamadas, 1, 'mientras llega la sesión los toques se ignoran');
  });

  test('dos toques seguidos con el popup todavía abierto: solo uno llega a Google', async () => {
    let llamadas = 0, soltar;
    const { w } = entorno(() => { llamadas++; return new Promise(r => { soltar = r; }); });
    const a = w._firebaseSignIn(), b = w._firebaseSignIn();
    assert.equal(llamadas, 1);
    soltar(); await Promise.all([a, b]);
    assert.equal(llamadas, 1);
  });

  test('si se cierra el popup o falla, vuelve la pantalla de login y se puede reintentar', async () => {
    let llamadas = 0;
    const { w, login, carga } = entorno(async () => { llamadas++; const e = new Error('cerrado'); e.code = 'auth/popup-closed-by-user'; throw e; });
    await w._firebaseSignIn();
    assert.equal(login.style.display, 'flex');
    assert.equal(carga.style.display, 'none');
    await w._firebaseSignIn();
    assert.equal(llamadas, 2, 'tras cancelar se puede volver a intentar');
  });

  test('con la sesión ya iniciada no hace nada', async () => {
    let llamadas = 0;
    const { w } = entorno(async () => { llamadas++; });
    w._firebaseUser = { uid: 'x' };
    await w._firebaseSignIn();
    assert.equal(llamadas, 0);
  });
});

describe('PIN + huella: el que gana cancela al otro', () => {
  const codigoPin = 'var Events = { registerAll() {} }; var Refresh = { registrar() {} };\n' + leer('js', 'core', 'pin-bio.js').replace(/^import .*$/gm, '');

  // La huella simulada: get() queda esperando hasta que el test la complete o hasta que se aborte la señal (como el navegador real).
  function entorno() {
    const dom = new JSDOM(htmlClasico(leer('index.html')), { runScripts: 'outside-only', url: 'http://localhost/' });
    const w = dom.window;
    w.localStorage.setItem('mf_pin', '1234');
    w.localStorage.setItem('mf_bio_enabled', 'true'); w.localStorage.setItem('mf_bio_ver', '2'); w.localStorage.setItem('mf_bio_cred', 'AAAA');
    w.PublicKeyCredential = function () {}; w.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = async () => true;
    const huella = { pedidas: 0, abortadas: 0, completar: null };
    Object.defineProperty(w.navigator, 'credentials', { configurable: true, value: { get: (opts) => new Promise((res, rej) => {
      huella.pedidas++;
      huella.completar = () => res({});
      opts.signal && opts.signal.addEventListener('abort', () => { huella.abortadas++; const e = new Error('abortado'); e.name = 'AbortError'; rej(e); });
    }) } });
    w.toast = () => {};
    let lanzamientos = 0;
    w._firebaseLoadData = () => { lanzamientos++; };
    w.eval(codigoPin);
    const pantalla = w.document.getElementById('pin-screen');
    const tecla = k => w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    return { w, pantalla, huella, escribir: t => [...t].forEach(tecla), lanzamientos: () => lanzamientos, etiqueta: () => w.document.getElementById('pin-bio-label').textContent };
  }

  test('si se escribe el PIN mientras la huella espera, la huella se cancela y la app arranca una sola vez', async () => {
    const e = entorno();
    e.w._pinGate();
    await espera(450);                                  // la huella ya salió (auto-disparo a los 400 ms)
    assert.equal(e.huella.pedidas, 1);
    e.escribir('1234'); await espera(150);
    assert.ok(!e.pantalla.classList.contains('open'));
    assert.equal(e.huella.abortadas, 1, 'la petición de la huella debe cancelarse al desbloquear con el PIN');
    assert.equal(e.lanzamientos(), 1);
    e.huella.completar();                               // aunque el sistema la terminara tarde, no debe pasar nada
    await espera(500);
    assert.equal(e.lanzamientos(), 1, 'la huella tardía no debe lanzar la app otra vez');
    assert.ok(!e.pantalla.classList.contains('open'));
  });

  test('si se escribe el PIN enseguida, la huella que alcanzó a salir se cancela y no queda ninguna pendiente', async () => {
    const e = entorno();
    e.w._pinGate();
    e.escribir('1234'); await espera(150);
    await espera(500);
    assert.equal(e.huella.pedidas, e.huella.abortadas, 'toda huella pedida debe haberse cancelado: ninguna pendiente dentro de la app');
    assert.equal(e.lanzamientos(), 1);
  });

  test('si la huella gana, la app arranca una sola vez y un PIN escrito después no la repite', async () => {
    const e = entorno();
    e.w._pinGate();
    await espera(450);
    e.huella.completar(); await espera(500);
    assert.ok(!e.pantalla.classList.contains('open'));
    assert.equal(e.lanzamientos(), 1);
    e.escribir('1234'); await espera(150);
    assert.equal(e.lanzamientos(), 1);
  });

  test('un fallo real de la huella muestra «Intenta de nuevo» y deja el PIN disponible', async () => {
    const e = entorno();
    e.w.navigator.credentials.get = () => Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' }));
    e.w._pinGate();
    await espera(500);
    assert.equal(e.etiqueta(), 'Intenta de nuevo');
    assert.ok(e.pantalla.classList.contains('open'));
    e.escribir('1234'); await espera(150);
    assert.equal(e.lanzamientos(), 1);
  });
});

describe('arranque adelantado: PIN y huella sin esperar a Firebase', () => {
  const codigoPin = 'var Events = { registerAll() {} }; var Refresh = { registrar() {} };\n' + leer('js', 'core', 'pin-bio.js').replace(/^import .*$/gm, '');

  async function entorno({ recordada = true } = {}) {
    const dom = new JSDOM(htmlClasico(leer('index.html')), { runScripts: 'outside-only', url: 'http://localhost/' });
    const w = dom.window;
    w.localStorage.setItem('mf_pin', '1234');
    w.localStorage.setItem('mf_bio_enabled', 'true'); w.localStorage.setItem('mf_bio_ver', '2'); w.localStorage.setItem('mf_bio_cred', 'AAAA');
    if (recordada) w.localStorage.setItem('mf_auth_hint', '1');
    w.PublicKeyCredential = function () {}; w.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = async () => true;
    const huella = { pedidas: 0, abortadas: 0, completar: null };
    Object.defineProperty(w.navigator, 'credentials', { configurable: true, value: { get: (opts) => new Promise((res, rej) => {
      huella.pedidas++;
      huella.completar = () => res({});
      opts.signal && opts.signal.addEventListener('abort', () => { huella.abortadas++; rej(Object.assign(new Error('abortado'), { name: 'AbortError' })); });
    }) } });
    w.toast = () => {};
    let lanzamientos = 0;
    w._firebaseLoadData = () => { lanzamientos++; };
    w.document.getElementById('fb-loading-screen').style.display = 'flex';   // como en el index.html real: la carga arranca visible y tapa al PIN si no se quita
    w.eval(codigoPin);
    await espera(120);                       // lo que tarda el arranque adelantado (50 ms de la huella + margen)
    const pantalla = w.document.getElementById('pin-screen');
    const tecla = k => w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    return { w, pantalla, huella, escribir: t => [...t].forEach(tecla), lanzamientos: () => lanzamientos,
      carga: () => w.document.getElementById('fb-loading-screen').style.display };
  }

  test('con sesión recordada y PIN, la pantalla del PIN y la huella salen al cargar, sin que Firebase haya respondido', async () => {
    const e = await entorno();
    assert.ok(e.pantalla.classList.contains('open'), 'el PIN debe estar a la vista sin esperar a Firebase');
    assert.equal(e.huella.pedidas, 1, 'la huella debe pedirse enseguida');
    assert.equal(e.lanzamientos(), 0, 'la app no arranca sin sesión confirmada');
    assert.equal(e.carga(), 'none', 'la pantalla de carga no debe tapar al PIN');
  });

  test('sin sesión recordada no se abre nada por adelantado', async () => {
    const e = await entorno({ recordada: false });
    assert.ok(!e.pantalla.classList.contains('open'));
    assert.equal(e.huella.pedidas, 0);
  });

  test('desbloquear antes de que Firebase confirme: queda en carga y la app arranca UNA vez al confirmar la sesión', async () => {
    const e = await entorno();
    e.escribir('1234'); await espera(150);
    assert.ok(!e.pantalla.classList.contains('open'));
    assert.equal(e.lanzamientos(), 0, 'todavía no hay sesión: _firebaseLoadData no puede arrancar');
    assert.equal(e.carga(), 'flex', 'mientras tanto se ve la pantalla de carga, no una pantalla vacía');
    e.w._firebaseUser = { uid: 'x' }; e.w._pinGate();       // lo que hace firebase-init.js al confirmar la sesión
    assert.equal(e.lanzamientos(), 1);
    assert.ok(!e.pantalla.classList.contains('open'), 'no se vuelve a pedir el PIN');
    e.w._pinGate();
    assert.equal(e.lanzamientos(), 1, 'una segunda confirmación no relanza la app');
  });

  test('Firebase confirma antes de desbloquear: la pantalla del PIN no se reinicia (lo escrito se conserva y la huella no se repite)', async () => {
    const e = await entorno();
    e.escribir('12');
    e.w._firebaseUser = { uid: 'x' }; e.w._pinGate();
    assert.ok(e.pantalla.classList.contains('open'));
    assert.equal(e.huella.pedidas, 1, 'la huella en marcha no se reinicia');
    e.escribir('34'); await espera(150);                    // con los dos dígitos de antes, 1234 desbloquea
    assert.ok(!e.pantalla.classList.contains('open'));
    assert.equal(e.lanzamientos(), 1);
  });

  test('Firebase dice que no hay sesión: se quita el PIN adelantado y se cancela la huella', async () => {
    const e = await entorno();
    e.w._pinPrearranqueAbortar();
    assert.ok(!e.pantalla.classList.contains('open'));
    assert.equal(e.huella.abortadas, 1);
    e.huella.completar(); await espera(500);
    assert.equal(e.lanzamientos(), 0);
  });

  test('si desbloqueó antes y luego Firebase dice que no hay sesión, no queda un arranque pendiente', async () => {
    const e = await entorno();
    e.escribir('1234'); await espera(150);
    e.w._pinPrearranqueAbortar();
    e.w._firebaseUser = { uid: 'otra' }; e.w._pinGate();    // otro inicio de sesión posterior: debe pedir el PIN, no arrancar sola
    assert.equal(e.lanzamientos(), 0);
  });
});
