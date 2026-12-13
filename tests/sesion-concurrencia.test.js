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
const { codigoPin: codigoDelPin, codigoPantallas } = require('./support/codigo-pin');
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
    const avisos = []; w.toast = (m) => avisos.push(m);
    const reloj = w.setTimeout.bind(w);
    w.setTimeout = (fn, ms, ...a) => reloj(fn, ms === 3000 || ms === 4000 || ms === 15000 ? 5 : ms, ...a);   // «Cancelar» (3 s), el margen tras volver de Google (4 s) y el tope del guardado final (15 s): en la prueba, 5 ms
    w._firebase = { auth: {}, provider: {}, popupResolver: {}, signInWithPopup };
    w.eval(codigoPantallas() + bloque);
    const login = w.document.getElementById('fb-login-screen'), carga = w.document.getElementById('fb-loading-screen');
    login.style.display = 'flex'; carga.style.display = 'none';
    return { w, login, carga, avisos, cancelar: w.document.querySelector('[data-action="authgate:cancelarInicio"]') };
  }

  test('el primer toque pasa a la pantalla de carga y un segundo toque (incluso tras terminar el popup) no abre otra ventana', async () => {
    let llamadas = 0;
    const { w, login, carga } = entorno(async () => { llamadas++; });
    w._firebaseSignIn(); await espera(10);
    assert.equal(llamadas, 1);
    assert.equal(login.style.display, 'none', 'la pantalla de login ya no debe estar a la vista mientras llega la sesión');
    assert.equal(carga.style.display, 'flex');
    w._firebaseSignIn(); await espera(10); w._firebaseSignIn(); await espera(10);
    assert.equal(llamadas, 1, 'mientras llega la sesión los toques se ignoran');
  });

  test('dos toques seguidos con el popup todavía abierto: solo uno llega a Google', async () => {
    let llamadas = 0, soltar;
    const { w } = entorno(() => { llamadas++; return new Promise(r => { soltar = r; }); });
    w._firebaseSignIn(); w._firebaseSignIn();
    assert.equal(llamadas, 1);
    soltar(); await espera(10);
    assert.equal(llamadas, 1);
  });

  test('si se cierra el popup o falla, vuelve la pantalla de login y se puede reintentar', async () => {
    let llamadas = 0;
    const { w, login, carga } = entorno(async () => { llamadas++; const e = new Error('cerrado'); e.code = 'auth/popup-closed-by-user'; throw e; });
    w._firebaseSignIn(); await espera(10);
    assert.equal(login.style.display, 'flex');
    assert.equal(carga.style.display, 'none');
    w._firebaseSignIn(); await espera(10);
    assert.equal(llamadas, 2, 'tras cancelar se puede volver a intentar');
  });

  test('al volver de la ventana de Google sin que llegue la sesión, regresa solo al login; si la sesión llega, no', async () => {
    const { w, login, carga } = entorno(() => new Promise(() => {}));
    w._firebaseSignIn();
    w.dispatchEvent(new w.Event('focus')); await espera(30);
    assert.equal(login.style.display, 'flex', 'cerró la ventana de Google y volvió: debe verse el botón de nuevo');
    assert.equal(carga.style.display, 'none');
    w._firebaseSignIn();
    w.dispatchEvent(new w.Event('focus')); w._firebaseUser = { uid: 'u' }; await espera(30);
    assert.equal(login.style.display, 'none', 'si la sesión llegó, no se vuelve al login');
  });

  test('«Cancelar» aparece pasado un rato sin sesión y devuelve al login de inmediato; luego se puede reintentar', async () => {
    let llamadas = 0;
    const { w, login, carga, cancelar } = entorno(() => { llamadas++; return new Promise(() => {}); });   // el popup se cerró pero Firebase aún no lo nota
    assert.equal(cancelar.hidden, true);
    w._firebaseSignIn();
    assert.equal(cancelar.hidden, true, 'al principio no se ofrece cancelar');
    await espera(30);
    assert.equal(cancelar.hidden, false, 'pasado el rato sin sesión se ofrece cancelar');
    w._cancelarInicioSesion();
    assert.equal(login.style.display, 'flex');
    assert.equal(carga.style.display, 'none');
    assert.equal(cancelar.hidden, true);
    w._firebaseSignIn();
    assert.equal(llamadas, 2, 'tras cancelar se puede volver a intentar');
  });

  test('el intento cancelado que falla tarde (cancelled-popup-request) no deshace el intento nuevo ni avisa', async () => {
    let rechazarViejo; let n = 0;
    const { w, login, carga, avisos } = entorno(() => { n++; return n === 1 ? new Promise((_, rej) => { rechazarViejo = rej; }) : new Promise(() => {}); });
    w._firebaseSignIn();
    w._cancelarInicioSesion();
    w._firebaseSignIn();                                   // segundo intento, ya en marcha
    rechazarViejo(Object.assign(new Error('otra ventana'), { code: 'auth/cancelled-popup-request' }));
    await espera(20);
    assert.equal(login.style.display, 'none', 'el segundo intento sigue en marcha: no vuelve el login');
    assert.equal(carga.style.display, 'flex');
    assert.equal(avisos.length, 0, 'el error del intento viejo no se muestra');
    w._firebaseSignIn();
    assert.equal(n, 2, 'y los toques siguen bloqueados');
  });

  test('si el popup cancelado a mano termina bien igualmente, no rompe nada', async () => {
    let resolverViejo; let n = 0;
    const { w, avisos } = entorno(() => { n++; return new Promise((res) => { resolverViejo = res; }); });
    w._firebaseSignIn(); w._cancelarInicioSesion();
    resolverViejo(); await espera(20);
    assert.equal(avisos.length, 0);
    w._firebaseUser = { uid: 'x' };                        // la sesión llegó por onAuthStateChanged
    w._firebaseSignIn();
    assert.equal(n, 1);
  });

  test('si la sesión llega antes del rato, «Cancelar» no se muestra', async () => {
    const { w, cancelar } = entorno(() => new Promise(() => {}));
    w._firebaseSignIn();
    w._firebaseUser = { uid: 'x' };
    await espera(30);
    assert.equal(cancelar.hidden, true);
  });

  test('con la sesión ya iniciada no hace nada', async () => {
    let llamadas = 0;
    const { w } = entorno(async () => { llamadas++; });
    w._firebaseUser = { uid: 'x' };
    w._firebaseSignIn(); await espera(10);
    assert.equal(llamadas, 0);
  });
});

describe('PIN + huella: el que gana cancela al otro', () => {
  const codigoPin = 'var Events = { registerAll() {} }; var Refresh = { registrar() {} };\n' + codigoDelPin();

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
    e.escribir('1234'); await espera(950);              // tras cancelar la huella, el PIN espera un margen (MARGEN_TRAS_HUELLA_MS)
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
    assert.equal(e.huella.pedidas, 0, 'si ya se escribió el PIN, la huella automática ni se pide');
    assert.equal(e.huella.pedidas, e.huella.abortadas, 'toda huella pedida debe haberse cancelado: ninguna pendiente dentro de la app');
    assert.equal(e.lanzamientos(), 1);
  });

  test('huella cancelada, PIN completo y, al instante, el botón de la huella: no se pide la huella y se entra una sola vez', async () => {
    const e = entorno();
    const original = e.w.navigator.credentials.get; let primera = true;
    e.w.navigator.credentials.get = (o) => primera ? (primera = false, Promise.reject(Object.assign(new Error('cancelada'), { name: 'NotAllowedError' }))) : original(o);
    e.w._pinGate();
    await espera(450);                                  // la huella automática se canceló: queda el PIN
    e.escribir('123'); e.escribir('4');                 // 4.º dígito: el envío queda pendiente 80 ms
    await e.w._pinBioTrigger();                         // el botón de la huella justo en ese hueco
    assert.equal(e.huella.pedidas, 0, 'con el PIN completo no se debe pedir la huella');
    await espera(200);
    assert.equal(e.lanzamientos(), 1);
    assert.ok(!e.pantalla.classList.contains('open'));
    await e.w._pinBioTrigger();                         // ya dentro: tampoco
    assert.equal(e.huella.pedidas, 0);
  });

  test('3 dígitos, botón de la huella y el último dígito de una: no se entra a la app mientras sale la hoja de la huella', async () => {
    const e = entorno();
    e.w._pinGate();
    e.escribir('123');                                  // se escribe a medias (la huella automática ni sale)
    assert.equal(e.huella.pedidas, 0);
    e.w._pinBioTrigger(); await espera(10);             // y se toca el botón de la huella (la petición queda esperando)
    assert.equal(e.huella.pedidas, 1, 'el toque explícito sí pide la huella');
    assert.equal(e.w.document.querySelectorAll('.pin-dot.filled').length, 0, 'lo escrito a medias se descarta al pedir la huella');
    e.escribir('4');                                    // el «último dígito» llega con la hoja saliendo: ya es el primero de un PIN nuevo
    await espera(1100);
    assert.ok(e.pantalla.classList.contains('open'), 'sin PIN completo no se entra: la hoja de la huella no puede quedar encima de la app');
    assert.equal(e.lanzamientos(), 0);
    assert.equal(e.huella.abortadas, 1, 'la huella se cancela con el primer dígito');
    e.w._pinDel(); e.escribir('1234'); await espera(150);   // ya pasó el margen: el PIN entra enseguida y sin pedir otra huella
    assert.ok(!e.pantalla.classList.contains('open'));
    assert.equal(e.lanzamientos(), 1);
    assert.equal(e.huella.pedidas, 1);
  });

  test('PIN escrito de golpe con la huella ya pedida: espera el margen antes de entrar y entra una sola vez', async () => {
    const e = entorno();
    e.w._pinGate();
    await espera(120);
    assert.equal(e.huella.pedidas, 1);
    e.escribir('1234'); await espera(300);
    assert.ok(e.pantalla.classList.contains('open'), 'dentro del margen todavía no se entra (la hoja podría estar saliendo)');
    assert.equal(e.lanzamientos(), 0);
    await e.w._pinBioTrigger();                         // un toque en la huella en ese hueco tampoco pide nada
    assert.equal(e.huella.pedidas, 1);
    await espera(700);
    assert.ok(!e.pantalla.classList.contains('open'));
    assert.equal(e.lanzamientos(), 1);
    assert.equal(e.huella.abortadas, 1);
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

  test('un fallo de la huella tras tocar el botón muestra «Intenta de nuevo» y deja el PIN disponible', async () => {
    const e = entorno();
    e.w.navigator.credentials.get = () => Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' }));
    e.w._pinGate();
    await espera(500);                                  // la huella automática falló: sin rojo (ver la prueba siguiente)
    await e.w._pinBioTrigger();                         // la persona toca el botón y falla: ahora sí
    assert.equal(e.etiqueta(), 'Intenta de nuevo');
    assert.ok(e.pantalla.classList.contains('open'));
    e.escribir('1234'); await espera(150);
    assert.equal(e.lanzamientos(), 1);
  });

  test('la huella que la app pide sola al abrir y no se completa NO se pinta en rojo', async () => {
    const e = entorno();
    e.w.navigator.credentials.get = () => Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' }));
    e.w._pinGate();
    await espera(500);
    assert.notEqual(e.etiqueta(), 'Intenta de nuevo');
    assert.ok(e.pantalla.classList.contains('open'));
  });
});

describe('cerrar sesión: nunca deja la pantalla cargando para siempre', () => {
  const fuente = leer('js', 'core', 'firebase-sync.js');
  const bloque = fuente.slice(fuente.indexOf('window._firebaseSignOut = async function'), fuente.indexOf('// ── Eliminar cuenta'));

  function entorno({ enLinea, escribir }) {
    const dom = new JSDOM(htmlClasico(leer('index.html')), { runScripts: 'outside-only', url: 'http://localhost/' });
    const w = dom.window;
    const reloj = w.setTimeout.bind(w);
    w.setTimeout = (fn, ms, ...a) => reloj(fn, ms === 15000 ? 5 : ms, ...a);
    const avisos = []; w.toast = (m) => avisos.push(m);
    let salidas = 0;
    Object.defineProperty(w.navigator, 'onLine', { value: enLinea, configurable: true });
    w.dialogo = async () => true;
    w.codificarPayload = async () => 'x';
    w._escribirNube = escribir;
    w._resolverConflicto = async () => {};
    w._firebase = { auth: {}, signOut: async () => { salidas++; } };
    w._firebaseUser = { uid: 'u' }; w.S = {}; w._dataLoaded = true;
    w.eval(codigoPantallas() + bloque);
    return { w, avisos, carga: w.document.getElementById('fb-loading-screen'), salidas: () => salidas };
  }

  test('sin conexión avisa, no cierra la sesión y libera la pantalla', async () => {
    const e = entorno({ enLinea: false, escribir: () => new Promise(() => {}) });
    await e.w._firebaseSignOut();
    assert.equal(e.carga.style.display, 'none');
    assert.equal(e.salidas(), 0);
    assert.match(e.avisos[0] || '', /Sin conexión/);
  });

  test('con red mala (el guardado final no responde) se libera la pantalla en vez de esperar para siempre', async () => {
    const e = entorno({ enLinea: true, escribir: () => new Promise(() => {}) });
    await e.w._firebaseSignOut();
    assert.equal(e.carga.style.display, 'none');
    assert.equal(e.salidas(), 0, 'sin guardado confirmado no se cierra la sesión');
    assert.equal(e.avisos.length, 1);
  });
});

describe('arranque adelantado: PIN y huella sin esperar a Firebase', () => {
  const codigoPin = 'var Events = { registerAll() {} }; var Refresh = { registrar() {} };\n' + codigoDelPin();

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
    e.escribir('1234'); await espera(950);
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
    e.escribir('34'); await espera(950);                    // con los dos dígitos de antes, 1234 desbloquea (tras cancelar la huella, el PIN espera el margen)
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
    e.escribir('1234'); await espera(950);
    e.w._pinPrearranqueAbortar();
    e.w._firebaseUser = { uid: 'otra' }; e.w._pinGate();    // otro inicio de sesión posterior: debe pedir el PIN, no arrancar sola
    assert.equal(e.lanzamientos(), 0);
  });
});
