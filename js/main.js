// js/main.js — punto de entrada ÚNICO de la app (módulos ES nativos, sin bundler).
//
// Importa los archivos del núcleo y de las pantallas de carga inmediata. EL ORDEN SALE DEL GRAFO DE IMPORTS: cada archivo va después de todos los
// que importa (orden topológico, desempatando por el orden anterior para mover lo mínimo); tests/modulos-es.test.js lo exige. Un archivo importa de
// forma explícita lo que usa de los que cargan antes; lo que no puede importar (módulos lazy, llamadas que cerrarían un ciclo) se resuelve por el
// puente global (js/core/puente.js) o por registros (Refresh.registrar, Ui.en). Los módulos de pantallas lazy (Loader.GROUPS en lazy-loader.js)
// NO van aquí: se cargan con import() la primera vez que se entra a su pantalla.
// nube-rev.js, invariantes.js, umbrales.js, reglas.js, salud.js y plan-deudas.js son lógica pura que también carga Node (notificaciones y tests): no importan el puente; globales-logica.js los deja en `window`.

import './core/puente.js';
import './core/fecha.js';
import './core/hojas.js'; // inserta las hojas (texto inerte en index.html) antes de que cualquier módulo las toque
import './core/resumen-datos.js'; // resumen puro de un estado (importar / restaurar / ver respaldo)
import './core/registro-errores.js'; // lo antes posible (tras puente y fecha, que la prueba de orden exige primero): así también queda registrado un error al arrancar el resto
import './core/umbrales.js';
import './core/reglas.js';
import './core/gmf.js'; // cálculo del 4x1000 (aún sin conectar)
import './core/salud.js';
import './core/plan-deudas.js';
import './core/nube-rev.js'; // escritura con revisión (rev) de finanzas; la prueban las pruebas del emulador (npm run nube)
import './core/invariantes.js'; // registro único de comprobaciones de integridad; cada dueño del dato registra la suya (lógica pura, sin puente)
import './core/globales-logica.js';
import './core/async-css.js';
import './core/ui.js';
import './core/sw-registro.js';
import './core/estado.js';
import './core/secciones.js';
import './core/events.js';
import './core/cuentas-fuentes.js';
import './core/dialogos.js';
import './core/cuenta-efectos.js';
import './core/html-tag.js';
import './core/catalogo-entidades.js';
import './core/catalogo-iconos.js';
import './core/iconos-cuenta.js';
import './core/calc-helpers.js';
import './core/personas-core.js';
import './core/rendimiento.js';
import './core/patrimonio.js';
import './core/persistencia.js';
import './core/split.js';
import './core/formulario.js';
import './core/ingresos.js';
import './core/periodo.js';
import './core/refresh.js';
import './core/utilidades-ui.js';
import './core/cobros.js';
import './core/fuentes-filtro.js';
import './core/reordenable.js';
import './core/color-picker.js';
import './core/wait-for.js';
import './core/navegacion.js';
import './core/wrapped-gate.js';
import './core/modulos-activos.js';
import './core/apariencia.js';
import './core/disposicion-pc.js';
import './core/lazy-loader.js';
import './core/bienvenida-arranque.js';
import './core/money-input.js';
import './core/historia.js'; // contrato de historia (M-02): dónde vive cada registro de plata
import './core/movimientos.js';
import './core/bootstrap.js';
import './core/mas-menu.js';
import './core/sheet-teclado.js';
import './modules/personas.js';
import './core/diferencial.js';
import './core/sheet-behavior.js';
import './core/diagnostico-foco.js'; // solo anota en «Errores recientes» cuando un campo pierde el foco; no cambia nada
import './core/gastos-fijos-progress.js';
import './core/saldos-ocultos.js';
import './core/formularios-ui.js';
import './core/exportar-csv.js';
import './core/busqueda.js';
import './core/busqueda-global.js';
import './core/personas-init.js';
import './core/notificaciones-push.js';
import './modules/inicio.js';
import './modules/gastos.js';
import './core/eventos-base.js';
import './core/pantallas-arranque.js'; // carga e inicio de sesión: quién se ve
import './core/arranque-ui.js';
import './core/firebase-sync.js'; // sync con Firestore: antes un <script async> aparte (orden no garantizado frente a este archivo); ahora va al final, con todo ya cargado
import './core/pin-seguridad.js'; // hash, bloqueo y almacenamiento del PIN
import './core/pin-huella.js'; // huella (WebAuthn)
import './core/pin-bio.js'; // PIN y huella (misma razón)
