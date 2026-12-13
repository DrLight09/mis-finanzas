// Qué pantalla de arranque se ve: la de carga o la de inicio de sesión. Es el único sitio que las muestra y las oculta.
// La de carga también tapa la app mientras se cierra la sesión o se borran los datos. La del PIN la maneja pin-bio.js.
// Lo importan firebase-init.js (que puede ejecutarse antes que js/main.js) y los módulos de la app.
import { exponerGlobales } from './puente.js';
exponerGlobales({ mostrarPantallaCarga, ocultarPantallaCarga, mostrarPantallaLogin, esperarPantallaDelPin, abrirConPin, pantallaDelPinLista });

const TEXTO_CARGA = 'Cargando Mis Finanzas';
const TEXTO_DEMORA = 'Está tardando más de lo normal. Revisa tu conexión y toca Reintentar';
function escribirTextoDeCarga(texto) {
  const linea = document.querySelector('#fb-loading-screen .fb-loading-text');
  if (linea) linea.textContent = texto;
}

function ponerEnPantalla(id, visible) {
  const pantalla = document.getElementById(id);
  if (pantalla) pantalla.style.display = visible ? 'flex' : 'none';
}
function verReintentar(visible) {
  const boton = document.querySelector('.reintentar-carga');
  if (!boton) return;
  boton.hidden = !visible;
  boton.onclick = () => location.reload();
}
// `texto` dice lo que está pasando: cargar, cerrar sesión, borrar…
export function mostrarPantallaCarga(texto = TEXTO_CARGA) { escribirTextoDeCarga(texto); verReintentar(false); ponerEnPantalla('fb-login-screen', false); ponerEnPantalla('fb-loading-screen', true); }
export function ocultarPantallaCarga() { ponerEnPantalla('fb-loading-screen', false); }
export function mostrarPantallaLogin() { ponerEnPantalla('fb-loading-screen', false); ponerEnPantalla('fb-login-screen', true); }

// Hay sesión pero pin-bio.js todavía no cargó: queda anotado y él abre el PIN al llegar. Pasado el plazo, la app solo arranca
// sin él si en este dispositivo NO hay PIN; con PIN nunca se muestran los datos sin pedirlo, por lento o roto que esté.
export function esperarPantallaDelPin(plazo = 5000) {
  window._pendingPinGate = true;
  window._pinGateTimeout = setTimeout(() => {
    if (!window._pendingPinGate) return;
    let hayPin = true;
    try { hayPin = !!localStorage.getItem('mf_pin'); } catch (e) { /* sin almacenamiento no se puede saber: se trata como con PIN */ }
    if (!hayPin && typeof window._firebaseLoadData === 'function') { window._pendingPinGate = false; window._firebaseLoadData(); return; }
    escribirTextoDeCarga(TEXTO_DEMORA);
    verReintentar(true);
  }, plazo);
}

// Los dos lados del saludo entre firebase-init.js (hay sesión) y pin-bio.js (pantalla del PIN), que pueden cargar en cualquier orden.
export function abrirConPin() {
  if (typeof window._pinGate === 'function') window._pinGate();
  else esperarPantallaDelPin();
}
export function pantallaDelPinLista() {
  if (!window._pendingPinGate) return;
  clearTimeout(window._pinGateTimeout);
  window._pendingPinGate = false;
  window._pinGate();
}
