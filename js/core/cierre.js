/* ═══════════════════════════════════════════════════════════════
   js/core/cierre.js

   CIERRE DE PERÍODOS — etapa 1: vista previa de SOLO LECTURA y medidor de tamaño (analizar, tamano, disparador): no modifican nada.
   Etapa 2 (sección 5, `ejecutar`): cierre con resumen congelado; verificado con la huella ANTES de escribir. Sin botón en la pantalla todavía.
   Diseño y decisión: docs/cierre-de-periodos.md. Esta etapa construye lo que cualquier estrategia posterior necesita
   (archivo por año en documentos aparte, o compactación): saber QUÉ historia existe, cuáles de sus partes se pueden mover
   como una unidad sin romper nada, y cuánto pesa. La verificación de que nada cambió es la huella (js/core/huella.js).

   ── Qué resuelve ────────────────────────────────────────────────────────────────────────────────────────────────────
   1. FUENTES de historia: dónde guarda S cada registro con fecha (libro, movimientos, gastos, bolsa de cada encargo, compras
      y pagos de cada tarjeta, movimientos de cada deuda…). Cada fuente se describe una vez (registrarFuente); un módulo con
      historia nueva se suma describiéndola. CLASIFICACION dice qué es cada clave de primer nivel de S, y una prueba exige que
      ninguna clave quede sin clasificar: una colección nueva no puede pasar desapercibida.
   2. GRAFO de enlaces POR VALOR. Los registros se apuntan entre sí con ~25 campos distintos (_encargoMovimientoId, _transfId, _tcCompraId,
      origen.ref del libro…). En lugar de listarlos (y quedar desactualizados), dos registros están enlazados si uno contiene,
      en cualquier campo, el id del otro. Las componentes conexas son la UNIDAD ATÓMICA: se mueven completas o ninguna. Eso
      cubre transferencias con una pata a cada lado del corte, reversiones, pagos divididos y copias (alcancía), sin tocar los
      módulos cuando aparece un campo de enlace nuevo.
   3. ENTIDADES. Una tarjeta, un encargo, una deuda o la alcancía solo se consideran cerradas si su saldo es 0 (lo dice la sonda
      de la huella: una sola fuente) y toda su historia es anterior al corte. Una entidad sin sonda (Spotify, mesada, ingresos
      fijos…) no se cierra: es conservador y se enciende solo al registrar su sonda.
   4. TAMAÑO: bruto por clave, comprimido (el mismo códec del guardado), proyección de cuándo se llegaría al aviso y al límite, y
      el disparador acordado para pasar de esta etapa a la siguiente.

   Todo es síncrono salvo lo que comprime. Sin DOM. Se carga BAJO DEMANDA (Loader, grupo 'cierre': huella.js y luego este archivo), solo al abrir
   Configuración; desde la consola, `await Loader.ensure('cierre')` antes de usar `Cierre` o `Huella`.
   ═══════════════════════════════════════════════════════════════ */
import { exponerGlobales, exponerVariables } from './puente.js';
import { S, hoy } from './estado.js';
import { conEstadoAislado, save } from './persistencia.js';
import { Fecha } from './fecha.js';
import { Periodo } from './periodo.js';
import { Libro } from './cuentas-fuentes.js';
import { Huella } from './huella.js';

export const Cierre = (() => {
  const VERSION = 1;
  // Política acordada (docs/cierre-de-periodos.md §4): el corte es un mes terminado con al menos 24 meses de antigüedad.
  // analizar() acepta cualquier mes terminado (hace falta para explorar y para probar con datos sintéticos); quien EJECUTE un
  // cierre debe exigir `corteMasReciente()` o anterior.
  const POLITICA = { mesesMinimos: 24 };
  // Umbrales por defecto = los de firebase-sync.js (una prueba vigila que no se desalineen). Ese archivo es un módulo ES y carga DESPUÉS
  // de este script, así que sus valores reales (window._payloadLimites) se leen al usarlos, no al cargar.
  const LIMITES = { aviso: 760000, limite: 940000 };
  const _limites = () => (typeof window !== 'undefined' && window._payloadLimites) || LIMITES;
  // Disparador para pasar a la etapa siguiente (archivo por año): payload comprimido sobre este valor.
  const DISPARADOR_BYTES = 500000, DISPARADOR_ANTIGUEDAD_DIAS = 730;
  // Una unidad atómica de más de esto registros es sospechosa (las legítimas son de 1 a ~10); ver `advertencias` en analizar().
  const COMPONENTE_GRANDE = 100;

  const _lst = x => (Array.isArray(x) ? x : []);
  const _obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const _fechaOk = f => typeof f === 'string' && /^\d{4}-\d{2}-\d{2}/.test(f);
  const _R = (obj, fecha, id, entidad) => ({ obj, fecha, id: (obj && obj.id) || id, entidad: entidad || null });

  /* ---- 1. FUENTES ---- */
  const _fuentes = new Map();
  // def: { clave, etiqueta, raiz:[claves de S que describe], sonda?:nombre de la sonda de huella que da el saldo de sus entidades,
  //        registros(estado) → [{ obj, fecha, id, entidad }] }   (`obj` es el registro real: se mide y se escanea en busca de enlaces)
  function registrarFuente(def) {
    if (!def || typeof def.clave !== 'string' || !Array.isArray(def.raiz) || typeof def.registros !== 'function') throw new Error('Cierre.registrarFuente: definición inválida');
    _fuentes.set(def.clave, def);
  }
  const _plana = (clave, etiqueta, raiz) => registrarFuente({ clave, etiqueta, raiz: [raiz], registros: estadoActual => _lst(estadoActual[raiz]).map((x, i) => _R(x, x && x.fecha, clave + '#' + i)) });
  _plana('libro', 'Libro de movimientos', 'libro');
  _plana('movimientos', 'Movimientos de cuentas', 'movimientos');
  _plana('gastosVar', 'Gastos variables', 'gastosVar');
  _plana('transferencias', 'Transferencias', 'transferencias');
  _plana('ingresosExtra', 'Ingresos extra', 'ingresosExtra');
  _plana('chequeosAhorro', 'Chequeos de ahorro', 'chequeosAhorro');
  _plana('patrimonioHistorial', 'Historial de patrimonio', 'patrimonioHistorial');
  registrarFuente({ clave: 'patrimonioCierres', etiqueta: 'Cierres mensuales de patrimonio', raiz: ['patrimonioCierres'], registros: estadoActual =>
    Object.keys(_obj(estadoActual.patrimonioCierres)).map(k => ({ obj: _obj(estadoActual.patrimonioCierres[k]), id: 'pc:' + k, entidad: null, fecha: k + '-01' })) });
  registrarFuente({ clave: 'pagosGastosFijos', etiqueta: 'Pagos de gastos fijos', raiz: ['pagosGastosFijos'], registros: estadoActual =>
    Object.keys(_obj(estadoActual.pagosGastosFijos)).map(k => { const p = _obj(estadoActual.pagosGastosFijos[k]); return { obj: p, id: 'gf:' + k, entidad: null, fecha: p.fecha || (k.split('_').pop() + '-01') }; }) });
  registrarFuente({ clave: 'tcMovimientos', etiqueta: 'Cargos de tarjetas', raiz: ['tcMovimientos'], sonda: 'tarjetas', registros: estadoActual =>
    _lst(estadoActual.tcMovimientos).map((m, i) => _R(m, m && m.fecha, 'tcm#' + i, m && m.tcId)) });
  registrarFuente({ clave: 'tarjetas', etiqueta: 'Compras y pagos de tarjetas', raiz: ['tarjetasCredito'], sonda: 'tarjetas', registros: estadoActual => {
    const out = [];
    _lst(estadoActual.tarjetasCredito).forEach(tc => {
      if (tc && tc.saldoInicial) out.push(_R(tc.saldoInicial, tc.saldoInicial.fecha, 'tcsi:' + tc.id, tc.id));
      _lst(tc && tc.compras).forEach((c, i) => out.push(_R(c, c && c.fecha, 'tcc:' + tc.id + i, tc.id)));
      _lst(tc && tc.pagos).forEach((p, i) => out.push(_R(p, p && p.fecha, 'tcp:' + tc.id + i, tc.id)));
    });
    return out;
  } });
  registrarFuente({ clave: 'deudas', etiqueta: 'Movimientos de deudas', raiz: ['deudores', 'misDeudas'], sonda: 'deudas', registros: estadoActual => {
    const out = [];
    [['favor', 'deudores'], ['contra', 'misDeudas']].forEach(([dir, k]) => _lst(estadoActual[k]).forEach(d =>
      _lst(d && d.movimientos).forEach((m, i) => out.push(_R(m, m && m.fecha, 'dm:' + d.id + i, dir + ':' + d.id)))));
    return out;
  } });
  registrarFuente({ clave: 'encargos', etiqueta: 'Movimientos de encargos', raiz: ['encargos'], sonda: 'encargos', registros: estadoActual => {
    const out = [];
    _lst(estadoActual.encargos).forEach(encargo => _lst(encargo && encargo.movimientos).forEach((m, i) => out.push(_R(m, m && m.fecha, 'em:' + encargo.id + i, encargo.id))));
    return out;
  } });
  registrarFuente({ clave: 'alcancia', etiqueta: 'Alcancía (depósitos y ciclos)', raiz: ['alcancia', 'alcanciaSaldoOfuscado'], sonda: 'alcancia', registros: estadoActual => {
    const a = _obj(estadoActual.alcancia), out = [];
    _lst(a.movimientos).forEach((m, i) => out.push(_R(m, m && m.fecha, 'alm#' + i, 'alcancia')));
    // Un ciclo destapado ya es historia cerrada (no pertenece a la entidad activa); si todavía comparte ids con un depósito activo,
    // el grafo los une y el ciclo queda retenido igual.
    _lst(a.historial).forEach((h, i) => out.push(_R(h, h && h.fechaFin, 'alh#' + i, null)));
    return out;
  } });
  // Fuentes SIN sonda de saldo: sus entidades se reportan pero no se cierran (ver 3. ENTIDADES).
  registrarFuente({ clave: 'spotify', etiqueta: 'Historial de Spotify', raiz: ['spotify'], registros: estadoActual =>
    _lst(_obj(estadoActual.spotify).historial).map((h, i) => _R(h, h && h.fecha, 'sp#' + i, 'spotify')) });
  registrarFuente({ clave: 'mesada', etiqueta: 'Pagos de mesada', raiz: ['mesadas'], registros: estadoActual => {
    const out = [];
    Object.keys(_obj(estadoActual.mesadas)).forEach(padre => { const pagos = _obj(_obj(estadoActual.mesadas[padre]).pagos);
      Object.keys(pagos).forEach(k => { const m = /^(\d{4})-(\d{1,2})$/.exec(k), p = _obj(pagos[k]);
        out.push({ obj: p, id: 'mes:' + padre + k, entidad: 'mesada:' + padre, fecha: p.fecha || (m ? m[1] + '-' + String(Number(m[2]) + 1).padStart(2, '0') + '-01' : '') }); }); });
    return out;
  } });
  registrarFuente({ clave: 'ingresosFijos', etiqueta: 'Cobros de ingresos fijos', raiz: ['ingresosFijos'], registros: estadoActual => {
    const out = [];
    _lst(estadoActual.ingresosFijos).forEach(ingreso => _lst(ingreso && ingreso.cobros).forEach((c, i) => out.push(_R(c, c && c.fecha, 'cf:' + ingreso.id + i, 'ingreso:' + ingreso.id))));
    return out;
  } });
  registrarFuente({ clave: 'cdts', etiqueta: 'CDTs de las cajitas', raiz: ['subcuentas'], registros: estadoActual => {
    const out = [];
    _lst(estadoActual.subcuentas).forEach(c => _lst(c && c.cdts).forEach((x, i) => out.push(_R(x, x && (x.inicio || x.fecha), 'cdt:' + c.id + i, 'subcuenta:' + c.id))));
    return out;
  } });

  /* Qué es cada clave de primer nivel de S. 'historica' y 'entidad-con-historia' DEBEN tener fuente (prueba); el resto no guarda
     registros con fecha que un cierre pueda mover. Una clave nueva sin clasificar hace fallar la prueba `clasificacion`. */
  const CLASIFICACION = {
    libro: 'historica', movimientos: 'historica', gastosVar: 'historica', transferencias: 'historica', ingresosExtra: 'historica',
    chequeosAhorro: 'historica', patrimonioHistorial: 'historica', patrimonioCierres: 'historica', pagosGastosFijos: 'historica', tcMovimientos: 'historica',
    tarjetasCredito: 'entidad-con-historia', deudores: 'entidad-con-historia', misDeudas: 'entidad-con-historia', encargos: 'entidad-con-historia',
    alcancia: 'entidad-con-historia', spotify: 'entidad-con-historia', mesadas: 'entidad-con-historia', ingresosFijos: 'entidad-con-historia', subcuentas: 'entidad-con-historia',
    alcanciaSaldoOfuscado: 'derivada',
    // Resultado ya calculado que NO se puede recalcular tras podar el detalle (Wrapped que el usuario guardó, HTML congelado): un cierre no lo
    // toca; si falta el de un año con datos suficientes, analizar() lo avisa (no lo bloquea).
    wrappedAnios: 'congelada', resumenMeses: 'congelada', cierre: 'meta',
    cuentas: 'estado-actual', personas: 'estado-actual', gastosFijos: 'estado-actual', bienes: 'estado-actual', plataComprometida: 'estado-actual',
    gmf: 'configuracion', catsVar: 'configuracion', catsFijo: 'configuracion', presupuestos: 'configuracion', modulos: 'configuracion', apariencia: 'configuracion', bienvenidaVista: 'configuracion', bienvenidaPendiente: 'configuracion', config: 'configuracion',
    schemaVersion: 'meta', _esquemaAnterior: 'meta', _ultimoMesVisto: 'meta', _ajustesBaseLog: 'meta', cdts: 'meta', mesadaAnio: 'meta' /* obsoleta: el año visible de Mesada ya no se guarda; se borra al cargar (mesadaAnioVista) */, nequiSaldo: 'meta', efectivoSaldo: 'meta', cuentasPersonalizadas: 'meta',
  };

  /* ---- 2. GRAFO DE ENLACES POR VALOR ---- */
  function _recorrerTextos(x, prof, fn) {
    if (typeof x === 'string') { if (x.length >= 6) fn(x); return; }
    if (prof <= 0 || !x || typeof x !== 'object') return;
    (Array.isArray(x) ? x : Object.keys(x).map(k => x[k])).forEach(v => _recorrerTextos(v, prof - 1, fn));
  }

  function _grafo(estadoActual) {
    const regs = [];
    _fuentes.forEach(f => f.registros(estadoActual).forEach(r => { if (r && r.obj && typeof r.obj === 'object') regs.push(Object.assign({ fuente: f.clave, sonda: f.sonda || null, bytes: JSON.stringify(r.obj).length }, r)); }));
    const padre = regs.map((_, i) => i);
    const raiz = i => { while (padre[i] !== i) { padre[i] = padre[padre[i]]; i = padre[i]; } return i; };
    const unir = (a, b) => { a = raiz(a); b = raiz(b); if (a !== b) padre[b] = a; };
    const porId = new Map();
    regs.forEach((r, i) => { if (r.id) { if (!porId.has(r.id)) porId.set(r.id, []); porId.get(r.id).push(i); } });
    porId.forEach(idx => { for (let k = 1; k < idx.length; k++) unir(idx[0], idx[k]); }); // el mismo id en dos sitios es el mismo registro (copias de la alcancía)
    regs.forEach((r, i) => _recorrerTextos(r.obj, 4, s => { if (s !== r.id && porId.has(s)) porId.get(s).forEach(j => unir(i, j)); }));
    regs.forEach((r, i) => { r.comp = raiz(i); });
    return regs;
  }

  /* ---- 3. VISTA PREVIA (dry-run) ---- */
  const _mesActual = () => hoy().slice(0, 7);
  // Último mes COMPLETO con al menos `mesesMinimos` de antigüedad: el mes cuyo último día cae en o antes de (hoy − 24 meses). La cuenta es
  // aritmética (sin Date.setMonth, que desborda el día: el 30-mar menos 25 meses caía en «feb 30» = marzo y daba un mes de más).
  // Consecuencia que aprovecha Wrapped: el corte nunca llega al año anterior al actual (siempre queda ≤ dic de año − 2); una prueba lo recorre.
  function corteMasReciente(hoyStr) {
    const [y, m, d] = (hoyStr || hoy()).split('-').map(Number);
    let idx = y * 12 + (m - 1) - POLITICA.mesesMinimos;               // mes de (hoy − 24 meses), contado desde el año 0
    const ultimoDia = new Date(Date.UTC(Math.floor(idx / 12), (idx % 12) + 1, 0)).getUTCDate();
    if (d < ultimoDia) idx -= 1;                                      // ese mes aún no estaba completo hace 24 meses
    return Math.floor(idx / 12) + '-' + String((idx % 12) + 1).padStart(2, '0');
  }

  // analizar(corte 'YYYY-MM', estado?, {huella?, mesActual?}) → informe. NO modifica nada. Si no se pasa `huella` la calcula con las
  // sondas registradas; `completo` indica si están TODAS las base y sin errores (si no, las entidades sin sonda quedan abiertas).
  function analizar(corte, estado, opciones) {
    const op = opciones || {}, estadoActual = estado || S;
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(corte))) throw new Error('Cierre.analizar: el corte debe ser un mes «AAAA-MM»');
    if (corte >= (op.mesActual || _mesActual())) throw new Error('Cierre.analizar: el corte debe ser un mes ya terminado');
    const fechaCorte = corte + '-31'; // comparación de texto: cualquier día de ese mes es ≤
    const huella = op.huella || Huella.calcular(estadoActual);
    const completo = Object.keys(huella.errores || {}).length === 0 && Huella.SONDAS_BASE.every(n => huella.sondas && n in huella.sondas);
    const regs = conEstadoAislado(estadoActual, () => _grafo(estadoActual));

    // Entidades: cerrada ⇔ saldo 0 (sonda) y ninguna fecha posterior ni ausente en su historia.
    const ents = new Map();
    regs.forEach(r => { if (r.entidad) { const e = ents.get(r.entidad) || { id: r.entidad, fuente: r.fuente, sonda: r.sonda, n: 0, tardio: false }; e.n++; if (!_fechaOk(r.fecha) || r.fecha.slice(0, 10) > fechaCorte) e.tardio = true; ents.set(r.entidad, e); } });
    ents.forEach(e => {
      const sd = e.sonda && huella.sondas && huella.sondas[e.sonda], dato = sd && sd.entidades && sd.entidades[e.id];
      if (!dato || typeof dato.saldo !== 'number') { e.cerrada = false; e.motivo = 'sin-sonda'; }
      else { e.valor = dato.saldo; if (Math.abs(dato.saldo) > Huella.TOL) { e.cerrada = false; e.motivo = 'saldo-pendiente'; } else if (e.tardio) { e.cerrada = false; e.motivo = 'registros-posteriores'; } else { e.cerrada = true; e.motivo = 'cerrada'; } }
    });

    // Estado individual de cada registro y propagación por componente.
    const comps = new Map();
    regs.forEach(r => {
      if (!_fechaOk(r.fecha)) r.estado = 'sin-fecha';
      else if (r.fecha.slice(0, 10) > fechaCorte) r.estado = 'posterior';
      else if (r.entidad && !ents.get(r.entidad).cerrada) r.estado = 'entidad-abierta:' + ents.get(r.entidad).motivo;
      else r.estado = 'libre';
      const c = comps.get(r.comp) || { n: 0, libre: 0 }; c.n++; if (r.estado === 'libre') c.libre++; comps.set(r.comp, c);
    });
    // Tamaño de las unidades atómicas sobre TODOS los registros (no solo los candidatos). Lo normal es de 1 a ~10 (un gasto y su pata del
    // libro, una transferencia = 5). Una componente enorme delata un enlace por valor falso (dos registros que comparten un texto largo): en
    // ese caso casi nada sería archivable y hay que investigar antes de confiar en el informe.
    const tam = new Map();
    regs.forEach(r => { const c = tam.get(r.comp) || { registros: 0, fuentes: {} }; c.registros++; c.fuentes[r.fuente] = (c.fuentes[r.fuente] || 0) + 1; tam.set(r.comp, c); });
    const mayores = Array.from(tam.values()).sort((a, b) => b.registros - a.registros).slice(0, 3);
    const advertencias = [];
    if (mayores.length && mayores[0].registros > COMPONENTE_GRANDE) advertencias.push('componente-grande');
    // Wrapped: el detalle es lo único de lo que se podría generar el Wrapped de un año. El Wrapped es una decisión del usuario (botón «Guardar»),
    // así que un año sin el suyo guardado NO bloquea el cierre: solo se AVISA («el Wrapped de este año no está guardado»). Un año sin datos
    // suficientes tampoco avisa: no habría tenido Wrapped (solo el mensaje «no alcanzó el tiempo», que no se guarda).
    const anioActual = (op.mesActual || _mesActual()).slice(0, 4);
    const tocados = new Set();
    regs.forEach(r => { if (_fechaOk(r.fecha) && r.fecha.slice(0, 10) <= fechaCorte && r.fecha.slice(0, 4) < anioActual) tocados.add(r.fecha.slice(0, 4)); });
    const hayWrapped = a => (typeof window !== 'undefined' && typeof window._wrappedDatosAnio === 'function' ? window._wrappedDatosAnio(a, estadoActual).tier === 'suficiente' : true);
    const conWrapped = Array.from(tocados).sort().filter(hayWrapped);
    const guardadosW = _obj(estadoActual.wrappedAnios);
    const wrappedSinGuardar = conWrapped.filter(a => !guardadosW[a]);
    if (wrappedSinGuardar.length) advertencias.push('wrapped-sin-guardar');
    const vacio = () => ({ registros: 0, bytes: 0 });
    const suma = (o, r) => { o.registros++; o.bytes += r.bytes; };
    const total = vacio(), candidatos = vacio(), archivables = vacio(), porFuente = {}, motivos = {}, detalle = [];
    const compsArchivables = new Set();
    regs.forEach(r => {
      r.archivable = r.estado === 'libre' && comps.get(r.comp).libre === comps.get(r.comp).n;
      suma(total, r);
      const pf = porFuente[r.fuente] || (porFuente[r.fuente] = { total: vacio(), candidatos: vacio(), archivables: vacio() });
      suma(pf.total, r);
      if (r.estado === 'posterior') return;
      suma(candidatos, r); suma(pf.candidatos, r);
      const c = comps.get(r.comp);
      if (r.estado === 'libre' && c.libre === c.n) { suma(archivables, r); suma(pf.archivables, r); compsArchivables.add(r.comp); return; }
      const motivo = r.estado === 'libre' ? 'enlazado-con-registro-bloqueado-o-posterior' : r.estado;
      motivos[motivo] = (motivos[motivo] || 0) + 1;
      if (detalle.length < 50) detalle.push({ motivo, fuente: r.fuente, id: r.id, fecha: r.fecha || null });
    });
    const informe = {
      version: VERSION, corte, fechaCorte, completo, huella: Huella.digest(huella), erroresHuella: huella.errores || {},
      advertencias, wrapped: { conWrapped, sinGuardar: wrappedSinGuardar }, componentes: { total: tam.size, maxRegistros: mayores.length ? mayores[0].registros : 0, mayores },
      total, candidatos, archivables: Object.assign(archivables, { unidades: compsArchivables.size }),
      bloqueados: { registros: candidatos.registros - archivables.registros, porMotivo: motivos, detalle },
      porFuente, entidades: Array.from(ents.values()).map(e => ({ id: e.id, fuente: e.fuente, registros: e.n, saldo: e.valor == null ? null : e.valor, estado: e.cerrada ? 'cerrada' : 'abierta', motivo: e.motivo })),
    };
    // Los registros reales (con su marca `archivable`) solo se entregan a quien ejecuta el cierre: no se enumeran ni se serializan.
    if (op.registros) Object.defineProperty(informe, '_regs', { value: regs });
    return informe;
  }

  // Igual que analizar pero carga antes los módulos diferidos y exige todas las sondas: es lo que debe usar la pantalla.
  async function analizarCompleto(corte, estado, opciones) {
    const huella = await Huella.completa(estado);
    return analizar(corte, estado, Object.assign({}, opciones, { huella }));
  }

  // En la app real algunas sondas de la huella se cargan bajo demanda: el flujo de pantalla debe esperar a que estén TODAS antes de ejecutar
  // (si no, ejecutar() se negaría por `huella-incompleta`). Las pruebas con datos sintéticos ya las tienen cargadas y usan ejecutar().
  async function ejecutarCompleto(corte, opciones) {
    await Huella.completa((opciones && opciones.estado) || S);
    return ejecutar(corte, opciones);
  }

  // Paso 5 de docs/cierre-de-periodos.md §5.9: tras guardar, se RELEE lo escrito y se compara con lo que tiene la app en memoria. `releer()` →
  // {ok, estado} (en la app: window._firebaseReleerEstado). Si no coincide, el respaldo descargado antes del cierre es la salida.
  async function verificarGuardado(releer, estadoActual) {
    let lectura;
    try { lectura = await releer(); } catch (e) { return { ok: false, motivo: 'no-se-pudo-releer', detalle: String((e && e.message) || e) }; }
    if (!lectura || !lectura.ok) return { ok: false, motivo: 'no-se-pudo-releer', detalle: lectura && lectura.reason };
    if (JSON.stringify(lectura.estado) !== JSON.stringify(estadoActual || S)) return { ok: false, motivo: 'distinto-al-releer' };
    return { ok: true, rev: lectura.rev };
  }

  // Riesgo de docs/diseno-saldo-derivado-y-cierre.md §4.2: un dispositivo atrasado (sin el cierre) puede haber creado, desde el último estado común
  // (`base`), registros con fecha de un mes ya cerrado. La fusión los conserva y su monto NO está en el resumen de ese mes. Esta función los
  // encuentra: registros de `lado` que no estaban en `base` con mes ≤ corte (sin contar las patas del libro, que los acompañan).
  function registrosDeMesesCerrados(base, lado, corte) {
    const ids = estado => new Map(conEstadoAislado(estado, () => _grafo(estado)).filter(r => PODABLES.includes(r.fuente) && r.fuente !== 'libro').map(r => [r.id, r]));
    const previos = ids(base);
    return Array.from(ids(lado).values()).filter(r => !previos.has(r.id) && _fechaOk(r.fecha) && r.fecha.slice(0, 7) <= corte).map(r => ({ id: r.id, fuente: r.fuente, fecha: r.fecha }));
  }

  /* ---- 4. TAMAÑO ---- */
  const _comprimirReal = async txt => { const m = await import('./payload-codec.js'); return (await m.codificarPayload(txt)).length; };

  // tamano(estado?, {hoy?, comprimir?}) → bruto (caracteres del JSON), por clave, comprimido (mismo códec del guardado), antigüedad y
  // proyección. `comprimir(texto) → Promise<bytes>` se puede inyectar (pruebas); por defecto usa js/core/payload-codec.js.
  async function tamano(estado, opciones) {
    const op = opciones || {}, estadoActual = estado || S, hoyStr = op.hoy || hoy();
    const texto = JSON.stringify(estadoActual), bruto = texto.length;
    const porClave = Object.keys(estadoActual).map(k => ({ clave: k, bytes: JSON.stringify(estadoActual[k] === undefined ? null : estadoActual[k]).length })).sort((a, b) => b.bytes - a.bytes);
    let comprimido = null, estimado = true;
    try { comprimido = await (op.comprimir || _comprimirReal)(texto); estimado = false; } catch (e) { /* sin códec (p. ej. navegador viejo): se estima abajo */ }
    if (comprimido == null) comprimido = Math.round(bruto * 0.14); // ≈ 7× (docs/libro-de-movimientos.md §6)
    const fechas = [];
    _fuentes.forEach(f => f.registros(estadoActual).forEach(r => { if (_fechaOk(r.fecha)) fechas.push(r.fecha.slice(0, 10)); }));
    fechas.sort();
    const masAntigua = fechas[0] || null;
    const dias = masAntigua ? Math.max(1, Fecha.diasEntre(masAntigua, hoyStr) + 1) : 0;
    const ratio = bruto ? comprimido / bruto : 0;
    // Lo que crece con el tiempo = las claves con historia (aproximación: incluye los campos fijos de cada entidad, que son pocos).
    const bytesHistoria = porClave.filter(k => ['historica', 'entidad-con-historia'].includes(CLASIFICACION[k.clave])).reduce((a, k) => a + k.bytes, 0);
    const lim = _limites();
    const porDia = dias ? bytesHistoria * ratio / dias : 0;
    const hasta = tope => (porDia > 0 ? Math.max(0, Math.round((tope - comprimido) / porDia)) : null);
    const fechaEn = d => (d == null ? null : Fecha.sumarDias(hoyStr, d));
    const dAviso = hasta(lim.aviso), dLimite = hasta(lim.limite);
    return {
      bruto, comprimido, comprimidoEstimado: estimado, porClave, limites: lim,
      porcentajeDelLimite: comprimido / lim.limite * 100,
      antiguedad: { masAntigua, dias },
      proyeccion: { bytesComprimidosPorDia: porDia, diasHastaAviso: dAviso, fechaAviso: fechaEn(dAviso), diasHastaLimite: dLimite, fechaLimite: fechaEn(dLimite), confianza: dias >= 90 ? 'media' : 'baja' },
    };
  }

  // ¿Toca pasar a la etapa siguiente? Solo el tamaño comprimido lo dispara. La antigüedad es solo un aviso, y la lentitud de las listas
  // (que no se puede medir desde aquí) es OTRO problema con otro remedio: paginar o cargar bajo demanda; cerrar/archivar períodos
  // no la arregla si el estado completo sigue en memoria.
  function disparador(t) {
    const motivos = [], avisos = [];
    if (t.comprimido > DISPARADOR_BYTES) motivos.push('El payload comprimido (' + t.comprimido + ' bytes) pasó de ' + DISPARADOR_BYTES + '.');
    if (t.antiguedad.dias >= DISPARADOR_ANTIGUEDAD_DIAS) avisos.push('Hay datos de más de 2 años. Si las listas se sienten lentas, el remedio es paginarlas; cerrar períodos no lo arregla.');
    return { recomendado: motivos.length > 0, motivos, avisos };
  }


  /* ---- 5. EJECUCIÓN (etapa 2): cierre con resumen congelado ---- */
  // Fuentes cuya historia ARCHIVABLE se poda. Nunca se tocan el historial/cierres de patrimonio (la huella los lee), Spotify, mesada, ingresos
  // fijos ni los CDT: no tienen sonda de saldo o crecen poco (docs/cierre-de-periodos.md §5.4).
  const PODABLES = ['libro', 'movimientos', 'gastosVar', 'transferencias', 'pagosGastosFijos', 'tcMovimientos', 'tarjetas', 'deudas', 'encargos', 'alcancia', 'ingresosExtra', 'chequeosAhorro'];
  const LIBRO_NO_SE_PLIEGA = ['rendimiento', 'ajuste', 'cdt']; // crecen poco y su historia propia es la que se muestra
  const _ultimoDiaDelMes = mes => { const [y, m] = mes.split('-').map(Number); return mes + '-' + String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0'); };

  // Lo que `Periodo` lee de un mes cerrado. Son los 10 campos que compara la sonda `periodos` MÁS lo que las pantallas usan además
  // (las variantes «sin extraordinarios», ingresos extra, total extraordinario): sin ellos esos meses darían otro resultado que hoy.
  function _resumenDelMes(mes, estadoActual, ingresosSinExtra, gastosSinExtra) {
    const b = Periodo.balanceDelMes(mes, estadoActual), g = b.gastos;
    return {
      mesada: b.ingresos.mesada, fijos: b.ingresos.fijos, spotify: b.ingresos.spotify, entradas: b.ingresos.entradas, ingresos: b.ingresos.total,
      gastoVariableTotal: g.gastoVariableTotal, gastoFijoTotal: g.gastoFijoTotal, gastos: g.total, balance: b.balance,
      porCategoria: Periodo.gastoPorCategoria(mes, estadoActual),
      extraTotal: g.extraTotal, recurrenteTotal: g.recurrenteTotal, ingresosExtra: b.ingresosExtra,
      ingresosSinExtra: ingresosSinExtra[mes] || 0, gastosSinExtra: gastosSinExtra[mes] || 0,
    };
  }

  // Aplica el cierre a `estadoActual` (una COPIA aislada, nunca el estado real). Devuelve cuánto se podó.
  function _transformar(estadoActual, informe, corte) {
    // 1. Resumen congelado de cada mes ≤ corte que aún no lo tiene, calculado con el detalle COMPLETO (antes de podar nada).
    const hasta = corte;
    const previo = _obj(estadoActual.resumenMeses);
    const ingresosSinExtra = Periodo.ingresosPorMes(estadoActual, { sinExtra: true }), gastosSinExtra = Periodo.gastosPorMes(estadoActual, { sinExtraordinarios: true });
    const meses = new Set(Object.keys(Periodo.ingresosPorMes(estadoActual)).concat(Object.keys(Periodo.gastosPorMes(estadoActual))));
    const resumen = Object.assign({}, previo);
    Array.from(meses).sort().forEach(mes => { if (mes <= hasta && !previo[mes]) resumen[mes] = _resumenDelMes(mes, estadoActual, ingresosSinExtra, gastosSinExtra); });

    // 2. Poda por componentes archivables.
    const porFuente = {};
    informe._regs.forEach(r => { if (r.archivable && PODABLES.includes(r.fuente)) (porFuente[r.fuente] || (porFuente[r.fuente] = new Set())).add(r.obj); });
    const vaciar = (lista, fuente) => (porFuente[fuente] ? _lst(lista).filter(x => !porFuente[fuente].has(x)) : _lst(lista));
    const quitados = { registros: 0 };
    const contar = antes => { quitados.registros += antes; };
    ['movimientos', 'gastosVar', 'transferencias', 'ingresosExtra', 'chequeosAhorro', 'tcMovimientos'].forEach(k => { if (!porFuente[k]) return; const n = _lst(estadoActual[k]).length; estadoActual[k] = vaciar(estadoActual[k], k); contar(n - estadoActual[k].length); });
    if (porFuente.pagosGastosFijos) {
      const pagos = _obj(estadoActual.pagosGastosFijos);
      informe._regs.forEach(r => { if (r.archivable && r.fuente === 'pagosGastosFijos') { delete pagos[r.id.slice(3)]; contar(1); } });
    }
    if (porFuente.tarjetas) _lst(estadoActual.tarjetasCredito).forEach(tc => {
      const n = _lst(tc.compras).length + _lst(tc.pagos).length + (tc.saldoInicial ? 1 : 0);
      tc.compras = vaciar(tc.compras, 'tarjetas'); tc.pagos = vaciar(tc.pagos, 'tarjetas');
      if (tc.saldoInicial && porFuente.tarjetas.has(tc.saldoInicial)) tc.saldoInicial = null;
      contar(n - (_lst(tc.compras).length + _lst(tc.pagos).length + (tc.saldoInicial ? 1 : 0)));
    });
    if (porFuente.deudas) ['deudores', 'misDeudas'].forEach(k => _lst(estadoActual[k]).forEach(d => { const n = _lst(d.movimientos).length; d.movimientos = vaciar(d.movimientos, 'deudas'); contar(n - d.movimientos.length); }));
    if (porFuente.encargos) _lst(estadoActual.encargos).forEach(e => { const n = _lst(e.movimientos).length; e.movimientos = vaciar(e.movimientos, 'encargos'); contar(n - e.movimientos.length); });
    if (porFuente.alcancia && estadoActual.alcancia) {
      const a = estadoActual.alcancia, n = _lst(a.movimientos).length + _lst(a.historial).length;
      a.movimientos = vaciar(a.movimientos, 'alcancia'); a.historial = vaciar(a.historial, 'alcancia');
      contar(n - (a.movimientos.length + a.historial.length));
    }

    // 3. Libro: las patas de las componentes podadas (y cualquier «Saldo anterior» de un cierre previo) se sustituyen por UNA entrada
    //    `cierre` por cuenta con su suma, en centavos enteros. El saldo de cada cuenta (suma del libro) no cambia.
    const aPlegar = porFuente.libro || new Set(), sumas = new Map(), conservadas = [];
    _lst(estadoActual.libro).forEach(l => {
      if (aPlegar.has(l) && !LIBRO_NO_SE_PLIEGA.includes(l.tipo)) { sumas.set(l.cuenta, (sumas.get(l.cuenta) || 0) + Math.round((Number(l.monto) || 0) * 100)); contar(1); } else conservadas.push(l);
    });
    sumas.forEach((centavos, cuenta) => {
      if (centavos === 0) return;
      // id determinista: repetir el cierre da la misma entrada, y dos dispositivos que cierren el mismo corte coinciden.
      conservadas.push({ id: 'cierre-' + corte + '-' + cuenta, cuenta, monto: centavos / 100, tipo: 'cierre', fecha: _ultimoDiaDelMes(corte), desc: 'Saldo anterior', origen: { modulo: 'cierre' } });
    });
    quitados.registros -= Array.from(sumas.values()).filter(c => c !== 0).length; // las entradas `cierre` creadas no cuentan como podadas
    estadoActual.libro = conservadas;

    estadoActual.resumenMeses = resumen;
    estadoActual.cierre = { corte, ejecutadoEn: new Date().toISOString() };
    return quitados;
  }

  // ejecutar(corte, {estado?, hoy?, mesActual?, simular?, guardar?, forzar?, aceptarWrappedSinGuardar?}) → { ok, ... }. SIEMPRE verifica con la huella antes de tocar nada:
  //   1. clona el estado y calcula la huella con TODAS las sondas base (si falta una o falla, se detiene);
  //   2. analiza el corte sobre el clon y, si hay una unidad atómica sospechosa (`componente-grande`), se detiene;
  //   3. aplica el cierre al clon (aislado) y vuelve a calcular la huella: cualquier diferencia aborta SIN escribir;
  //   4. solo entonces reemplaza el estado real por el verificado y lo guarda (una sola vez). Con `simular` hace 1–3 y no escribe.
  // La política (corte ≤ corteMasReciente) la exige esta función salvo `forzar` (pruebas con datos sintéticos).
  function ejecutar(corte, opciones) {
    const op = opciones || {}, original = op.estado || S;
    const fallo = (motivo, extra) => Object.assign({ ok: false, motivo }, extra || {});
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(corte))) return fallo('corte-invalido');
    if (!op.forzar && corte > corteMasReciente(op.hoy)) return fallo('corte-reciente', { corteMasReciente: corteMasReciente(op.hoy) });
    if (original.cierre && original.cierre.corte >= corte) return { ok: true, sinCambios: true, motivo: 'ya-cerrado', corte: original.cierre.corte };
    const requeridas = Huella.SONDAS_BASE;
    const copia = JSON.parse(JSON.stringify(original));
    const antes = Huella.calcular(copia, { requeridas });
    if (Object.keys(antes.errores).length) return fallo('huella-incompleta', { errores: antes.errores });
    const informe = analizar(corte, copia, { huella: antes, registros: true, mesActual: op.mesActual });
    if (informe.advertencias.includes('componente-grande')) return fallo('componente-grande', { componentes: informe.componentes });
    // Un año con Wrapped posible y sin guardar perdería para siempre la posibilidad de generarlo (necesita el detalle): hay que aceptarlo expresamente.
    if (informe.advertencias.includes('wrapped-sin-guardar') && !op.aceptarWrappedSinGuardar) return fallo('wrapped-sin-guardar', { anios: informe.wrapped.sinGuardar });
    if (!informe.archivables.registros) return { ok: true, sinCambios: true, motivo: 'nada-que-cerrar', corte, informe };
    // Red de seguridad extra: si el espejo y el libro estaban coherentes y el cierre los separa (podó un registro y dejó su pata, o al revés),
    // se aborta. Si ya venían incoherentes de antes no se bloquea el cierre por eso.
    const libroApi = (typeof window !== 'undefined' && window.Libro) || (typeof Libro !== 'undefined' ? Libro : null);
    const espejoAntes = libroApi && libroApi.verificarEspejo ? libroApi.verificarEspejo(copia) : null;
    let quitados;
    try { conEstadoAislado(copia, () => { quitados = _transformar(copia, informe, corte); }); }
    catch (e) { return fallo('error-al-transformar', { mensaje: String((e && e.message) || e) }); }
    const espejoDespues = espejoAntes && libroApi.verificarEspejo(copia);
    if (espejoAntes && espejoAntes.ok && !espejoDespues.ok) return fallo('espejo-roto', { huerfanas: espejoDespues.huerfanas.slice(0, 20) });
    const despues = Huella.calcular(copia, { requeridas });
    const comparacion = Huella.comparar(antes, despues);
    if (!comparacion.ok) return fallo('huella-distinta', { diferencias: comparacion.diferencias.slice(0, 20), errores: comparacion.errores });
    const resultado = { ok: true, corte, informe, quitados, huellaAntes: Huella.digest(antes), huellaDespues: Huella.digest(despues) };
    if (op.simular) return Object.assign(resultado, { simulado: true });
    // El estado verificado reemplaza al real. Se pasa por JSON para soltar las propiedades derivadas (saldo) atadas a la copia: el real se vuelve a hidratar.
    const verificado = JSON.parse(JSON.stringify(copia));
    Object.keys(original).forEach(k => { if (!(k in verificado)) delete original[k]; });
    Object.assign(original, verificado);
    if (typeof window !== 'undefined' && window.Libro) window.Libro.hidratar(original);
    const guardar = op.guardar || (original === S ? save : null);
    if (typeof guardar === 'function') guardar();
    return resultado;
  }

  return { VERSION, POLITICA, LIMITES, DISPARADOR_BYTES, CLASIFICACION, PODABLES, ejecutar, ejecutarCompleto, verificarGuardado, registrosDeMesesCerrados, registrarFuente, fuentes: () => Array.from(_fuentes.values()), corteMasReciente, analizar, analizarCompleto, tamano, disparador };
})();
if (typeof window !== 'undefined') window.Cierre = Cierre; // un `const` de nivel superior no cuelga de window: los tests lo leen como ctx.Cierre

// Puente global (js/core/puente.js): constantes y clases ya inicializadas, y variables que otros archivos leen por nombre.
exponerGlobales({ Cierre });
