// Secciones que cada persona puede ocultar. Un solo registro: lo leen el menú (mas-menu.js), Configuración, la Bienvenida y las
// listas de «de dónde sale la plata». Ocultar nunca borra, y una sección con datos propios no se puede ocultar (quedaría plata
// contando en el patrimonio sin dónde verla). Lo guardado vive en S.modulos; una clave ausente significa «visible».
import { exponerGlobales } from './puente.js';
import { S } from './estado.js';
exponerGlobales({ seccionActiva, seccionConDatos });

export function seccionActiva(id){
  return !S.modulos || S.modulos[id] !== false;
}

const _conDatos = {
  tarjetas: () => (S.tarjetasCredito || []).some(tc => Math.abs(tc.deuda || 0) > 0.5 || (tc.compras || []).length > 0 || (tc.pagos || []).length > 0),
  encargos: () => (S.encargos || []).length > 0,
  comprometida: () => (S.plataComprometida || []).length > 0,
  alcancia: () => !!S.alcancia && (S.alcancia.saldoRegistrado > 0 || S.alcancia.depositos > 0 || (S.alcancia.movimientos || []).length > 0 || (S.alcancia.historial || []).length > 0),
};
// Mesada y Spotify no tocan saldos por sí solas: se pueden ocultar siempre (comportamiento que ya tenían).
export function seccionConDatos(id){
  return !!(_conDatos[id] && _conDatos[id]());
}

// `ocultar` es lo que se le dice a quien la apaga; `porDefecto`, cómo llega a una persona nueva.
export const SECCIONES = Object.freeze([
  { id:'tarjetas', nombre:'Tarjetas de crédito', corto:'Tarjetas', sub:'Gestiona tus deudas en TC', porDefecto:true },
  { id:'encargos', nombre:'Encargos', corto:'Encargos', sub:'Plata que administras (no es tuya)', porDefecto:false },
  { id:'comprometida', nombre:'Plata comprometida', corto:'Comprometida', sub:'Ingresos futuros con destino', porDefecto:false },
  { id:'alcancia', nombre:'Alcancía', corto:'Alcancía', sub:'Ahorro oculto', porDefecto:false },
  { id:'mesada', nombre:'Mesada de papás', corto:'Mesada', sub:'Tracker de pagos mensuales', porDefecto:false },
  { id:'spotify', nombre:'Spotify compartido', corto:'Spotify', sub:'Cobros y gestión del plan', porDefecto:false },
]);

exponerGlobales({ SECCIONES });
