/* 4x1000 (GMF): cálculo puro, sin estado. Reglas en reestructura_seccion_cuentas.md §6 bis.
   Nadie más calcula el 0,4 %. Todavía no está conectado a los movimientos. */
import { exponerGlobales } from './puente.js';

const TARIFA = 0.004;
// 2027 es el valor del PROYECTO de la DIAN: confirmar la resolución final.
const UVT = { 2026: 52374, 2027: 55673 };
const TOPE_UVT = { ahorros: 350, deposito: 65 };
const SIN_COBRO = ['misma-entidad', 'correccion'];
const DESTINOS = [...SIN_COBRO, 'otra-entidad', 'tercero', 'efectivo'];
const centavos = n => Math.round(n * 100) / 100;

/** Tope mensual exento en pesos. */
export function topeGmf({ producto, compartida = false, esCuentaMarcada = false, esquema = 'marcada', anio }) {
  if (compartida || !TOPE_UVT[producto]) return 0;
  if (producto === 'ahorros' && esquema === 'marcada' && !esCuentaMarcada) return 0;
  const conocidos = Object.keys(UVT).map(Number).filter(a => a <= anio);
  return TOPE_UVT[producto] * UVT[conocidos.length ? Math.max(...conocidos) : 2026];
}

/** `usado` = lo que ya consumió del tope este mes (lo suma quien llama, desde el libro).
    Devuelve { base (gravada), exento (consume tope), cobro }. */
export function calcularGmf({ monto, destino, usado = 0, bancoAsume = false, ...cuenta }) {
  if (!DESTINOS.includes(destino)) throw new Error('GMF: destino desconocido «' + destino + '»');
  if (!(monto > 0) || cuenta.producto === 'efectivo' || SIN_COBRO.includes(destino)) return { base: 0, exento: 0, cobro: 0 };
  const exento = centavos(Math.min(monto, Math.max(0, topeGmf(cuenta) - usado)));
  const base = centavos(monto - exento);
  return { base, exento, cobro: bancoAsume ? 0 : centavos(base * TARIFA) };
}

/** Mayor monto en pesos enteros que cabe en `saldo` junto con su cobro. */
export function maximoConGmf(saldo, datos) {
  let min = 0, max = Math.max(0, Math.floor(saldo));
  while (min < max) {
    const m = Math.ceil((min + max) / 2);
    if (m + calcularGmf({ ...datos, monto: m }).cobro <= saldo) min = m; else max = m - 1;
  }
  return min;
}

exponerGlobales({ calcularGmf, topeGmf, maximoConGmf });
