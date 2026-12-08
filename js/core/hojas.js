// js/core/hojas.js
//
// Las hojas (sheets: formularios y menús que suben desde abajo) son ~48 bloques de HTML cerrados que ocupan más de la mitad de index.html.
// Viven allí como texto inerte (<script type="text/html" id="hojas-plantilla">): el navegador no construye sus elementos al leer la página.
// Este módulo las inserta en el mismo lugar y orden, antes de que corra cualquier otro módulo que las toque (va el primero en js/main.js,
// tras el puente). Insertar una segunda vez no hace nada.
import { exponerGlobales } from './puente.js';
exponerGlobales({ insertarHojas });

export function insertarHojas() {
  const plantilla = document.getElementById('hojas-plantilla');
  if (!plantilla) return false;
  plantilla.insertAdjacentHTML('beforebegin', plantilla.textContent);
  plantilla.remove();
  return true;
}

insertarHojas();
