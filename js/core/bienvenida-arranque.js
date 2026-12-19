// Cuándo sale la Bienvenida: la primera vez que la nube (o el dispositivo) confirma que la persona no tiene nada cargado, y mientras
// no la haya terminado. También desde Configuración. La pantalla en sí es js/modules/bienvenida.js, que se descarga solo entonces.
import { exponerGlobales } from './puente.js';
import { S } from './estado.js';
import { Events } from './events.js';
import { Loader } from './lazy-loader.js';
exponerGlobales({ sinDatosPropios, debeMostrarBienvenida, mostrarBienvenida });

const _CLAVES = ['movimientos','gastosVar','gastosFijos','deudores','misDeudas','subcuentas','tarjetasCredito','encargos','transferencias','ingresosFijos'];
export function sinDatosPropios(){
  return _CLAVES.every(k => !(S[k] || []).length) && (S.cuentas || []).every(c => c.producto === 'efectivo' && !c.saldo);
}
export function debeMostrarBienvenida(){
  if(S.bienvenidaVista) return false;
  return !!S.bienvenidaPendiente || sinDatosPropios();
}
export function mostrarBienvenida(){
  return Loader.ensure('bienvenida').then(() => window.abrirBienvenida());
}

// Solo con datos confirmados (_dataLoaded): sin confirmar, una cuenta con historia se vería vacía.
window.addEventListener('appDataLoaded', () => {
  if(window._dataLoaded && debeMostrarBienvenida()) mostrarBienvenida().catch(e => console.error('[bienvenida]', e));
});
Events.registerAll('ayuda', { bienvenida: () => mostrarBienvenida() });
