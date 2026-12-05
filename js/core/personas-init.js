// js/core/personas-init.js
//
// Inyecta (una vez) el HTML de los sheets de personas al cargar los datos. personas.js carga de entrada, antes que este archivo, así
// que _inyectarPersonaSheets() ya existe (import estático): se llama directo.
import { exponerGlobales, exponerVariables } from './puente.js';
import { _inyectarPersonaSheets } from '../modules/personas.js';
// Puente global (js/core/puente.js): las funciones se hoistean, así que quedan en window desde el principio.
exponerGlobales({ _intentarInyectarPersonaSheets });

export function _intentarInyectarPersonaSheets() { _inyectarPersonaSheets(); }

window.addEventListener('appDataLoaded', _intentarInyectarPersonaSheets);
if (document.readyState !== 'loading' && window.S) _intentarInyectarPersonaSheets();
