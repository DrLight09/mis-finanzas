// Qué pantalla de arranque se ve: la de carga o la de inicio de sesión. Es el único sitio que las muestra y las oculta.
// La de carga también tapa la app mientras se cierra la sesión o se borran los datos. La del PIN la maneja pin-bio.js.
// Lo importan firebase-init.js (que puede ejecutarse antes que js/main.js) y los módulos de la app.
import { exponerGlobales } from './puente.js';
exponerGlobales({ mostrarPantallaCarga, ocultarPantallaCarga, mostrarPantallaLogin });

function ponerEnPantalla(id, visible) {
  const pantalla = document.getElementById(id);
  if (pantalla) pantalla.style.display = visible ? 'flex' : 'none';
}
export function mostrarPantallaCarga() { ponerEnPantalla('fb-login-screen', false); ponerEnPantalla('fb-loading-screen', true); }
export function ocultarPantallaCarga() { ponerEnPantalla('fb-loading-screen', false); }
export function mostrarPantallaLogin() { ponerEnPantalla('fb-loading-screen', false); ponerEnPantalla('fb-login-screen', true); }
