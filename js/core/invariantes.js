// js/core/invariantes.js — registro ÚNICO de las comprobaciones de integridad de los datos.
//
// Qué resuelve: las reglas que los datos deben cumplir (el saldo de cada cuenta es la suma de su libro, cada pata del libro apunta a un registro
// que existe, cada relación apunta a una persona real, la forma básica del estado, cada movimiento tiene clase) estaban dispersas: cada módulo
// tenía su `verificar` y cada uno avisaba (o no) a su manera. Aquí cada dueño REGISTRA la suya y hay un solo lugar para ejecutarlas todas:
//   · Invariantes.verificar(estado?)  → informe completo (lo usa «Integridad de tus datos» en Configuración y las pruebas).
//   · Invariantes.vigilar(estado?)    → solo las baratas (`vigilar: true`), las que save() corre en cada guardado; avisa UNA vez por sesión y por regla en consola.
// Contrato de una regla: { id, titulo, gravedad: 'grave' | 'aviso', ayuda, vigilar?, verificar(estado) → lista de problemas }, donde cada problema es un
// texto o { texto, ...detalle }. Lista vacía = en orden. `ayuda` dice qué significa y qué hacer, en palabras de la persona que usa la app.
// Sin dependencias ni DOM (también lo cargan Node y las pruebas); no toca `window`: globales-logica.js lo deja disponible por nombre. Una regla nueva: registrarla en el archivo dueño del dato, con su prueba.

const _reglas = new Map();
const _avisadas = new Set();

function registrar(regla) {
  if (!regla || !regla.id || typeof regla.verificar !== 'function') throw new Error('Invariantes.registrar: falta id o verificar');
  if (regla.gravedad !== 'grave' && regla.gravedad !== 'aviso') throw new Error('Invariantes.registrar: gravedad debe ser «grave» o «aviso» (' + regla.id + ')');
  _reglas.set(regla.id, Object.assign({ titulo: regla.id, ayuda: '', vigilar: false }, regla)); // registrar de nuevo la misma id la reemplaza
  return regla.id;
}

const _estadoGlobal = () => (typeof globalThis !== 'undefined' ? /** @type {any} */ (globalThis).S : undefined); // en la app, window.S
const _normalizar = p => (p && typeof p === 'object' ? Object.assign({}, p, { texto: String(p.texto || '') }) : { texto: String(p) });

function _correr(regla, estado) {
  const base = { id: regla.id, titulo: regla.titulo, gravedad: regla.gravedad, ayuda: regla.ayuda };
  try {
    const problemas = (regla.verificar(estado) || []).map(_normalizar);
    return Object.assign(base, { ok: problemas.length === 0, problemas });
  } catch (e) {
    // Una regla que falla no tumba a las demás ni a save(): se reporta como problema de la propia comprobación.
    return Object.assign(base, { ok: false, problemas: [{ texto: 'La comprobación falló: ' + (e && e.message || e) }], fallo: true });
  }
}

function verificar(estado) {
  const resultados = [..._reglas.values()].map(r => _correr(r, estado || _estadoGlobal()));
  const conProblemas = resultados.filter(r => !r.ok);
  return {
    ok: conProblemas.length === 0,
    graves: conProblemas.filter(r => r.gravedad === 'grave').length,
    avisos: conProblemas.filter(r => r.gravedad === 'aviso').length,
    resultados,
  };
}

function vigilar(estado) {
  const salida = [];
  _reglas.forEach(regla => {
    if (!regla.vigilar) return;
    const r = _correr(regla, estado || _estadoGlobal());
    salida.push(r);
    if (!r.ok && !_avisadas.has(r.id)) {
      _avisadas.add(r.id);
      console.warn('[integridad] ' + r.titulo + ': ' + r.problemas.length + ' problema(s)', r.problemas);
    }
  });
  return salida;
}

// Texto plano del informe, para copiarlo y reportarlo.
function aTexto(informe) {
  return informe.resultados.map(r => (r.ok ? 'OK    ' : r.gravedad === 'grave' ? 'GRAVE ' : 'AVISO ') + r.titulo +
    (r.ok ? '' : '\n' + r.problemas.slice(0, 20).map(p => '  - ' + p.texto).join('\n') + (r.problemas.length > 20 ? '\n  … y ' + (r.problemas.length - 20) + ' más' : ''))).join('\n');
}

export const Invariantes = { registrar, verificar, vigilar, aTexto, reglas: () => [..._reglas.values()], _reiniciarAvisos: () => _avisadas.clear() };
