// Sync con Firestore: setSyncStatus, _firebaseSaveToCloud (guardado con debounce),
// _firebaseLoadData, onSnapshot, registro de Events('authgate',...) + habilitación
// del botón de login — extraído de index.html (era <script type="module">
// inline). Ver auditoria-tecnica.md #2 y changelog/infraestructura-seguridad.md.
//
// Lo carga js/main.js al final (con el núcleo ya evaluado): importa lo que usa y no espera a nadie con waitFor ni reintentos.
import { mostrarPantallaCarga, ocultarPantallaCarga, mostrarPantallaLogin } from './pantallas-arranque.js';
import { escribirConBase, revDe } from './nube-rev.js';
import { S, getCatsFijo, getCatsVar, poblarCatSelect } from './estado.js';
import { Events } from './events.js';
import { dialogo, toast } from './dialogos.js';
import { raw } from './html-tag.js';
import { load, save } from './persistencia.js';
import { snapshotPatrimonio } from './patrimonio.js';
import { mesActual } from './ingresos.js';
import { Periodo } from './periodo.js';
import { refresh } from './refresh.js';
import { applyModulos } from './modulos-activos.js';
import { Loader } from './lazy-loader.js';
import { _initEventListeners } from './eventos-base.js';
import { codificarPayload, decodificarPayload } from './payload-codec.js';
import { fusionarEstados } from './fusion.js';
import { validarEstado } from './validar-estado.js';
import { respaldarEnNube, respaldarEnEquipo, listarEnNube, listarEnEquipo, fusionar, leerRespaldo, borrarRespaldosNube, borrarRespaldo, almacenIndexedDB, fechaLocal } from './respaldos.js';

  // ── Helpers de estado de sync ──────────────────────────────────────────────
  function setSyncStatus(state, text) {
    const dot = document.getElementById('fb-sync-dot');
    const txt = document.getElementById('fb-sync-text');
    if(dot) { dot.className = 'fb-sync-dot' + (state !== 'ok' ? ' '+state : ''); }
    if(txt) txt.textContent = text;
    // Mismo estado en el pie del menú lateral de PC.
    const dotLateral = document.getElementById('lateral-sync-dot');
    const txtLateral = document.getElementById('lateral-sync-text');
    if(dotLateral) { dotLateral.className = 'fb-sync-dot' + (state !== 'ok' ? ' '+state : ''); }
    if(txtLateral) txtLateral.textContent = text;
  }

  // ── Guardar en Firestore con debounce ─────────────────────────────────────
  // FIX: el autosave de bootstrap.js (cada 60s) y el snapshot
  // diario de patrimonio en _finishFirstLoad() llamaban a esto sin chequear
  // si algo había cambiado de verdad. Resultado real reportado por el
  // usuario: una pestaña olvidada abierta (en otro dispositivo, o una
  // segunda pestaña del mismo) seguía "guardando" cada 60s para siempre,
  // pisando `updatedAt` con la hora actual aunque el payload fuera idéntico
  // — y eso disparaba el toast "Datos actualizados desde otro dispositivo"
  // en la pestaña activa (más abajo, ver `remoteTs > localTs + 5000`) sin
  // que hubiera cambiado un solo dato. `window._lastSavedPayload` guarda el
  // JSON del último guardado real; si el nuevo payload es idéntico, se
  // aborta antes del `setDoc` — no se gasta escritura de Firestore ni se
  // dispara el toast en otras pestañas/dispositivos.
  let _temporizadorGuardadoNube = null;
  // _savePromise/_saveResolve: FIX — _firebaseSaveToCloud() era
  // "fire and forget": no había forma de saber, desde afuera, si el
  // guardado con debounce realmente terminó en un setDoc() exitoso, en
  // un "no hacía falta escribir nada" (payload idéntico), o si nunca
  // llegó a intentarlo (guards de _dataLoaded/_firebaseUser/_firebase). Eso permitía
  // que llamadores como leerArchivoImport() (configuracion.js) mostraran
  // "Datos importados correctamente" y recargaran la página sin haber
  // guardado nada de verdad si _firebaseSaveToCloud() se llamaba antes de que
  // _dataLoaded fuera true.
  // Ahora _firebaseSaveToCloud() siempre devuelve una Promise que resuelve con
  // {ok:boolean, reason:string}. Como varias llamadas seguidas comparten
  // el mismo debounce (clearTimeout de la anterior), todas comparten
  // también la misma promesa pendiente — así ninguna llamada se queda
  // esperando una promesa que el clearTimeout canceló.
  let _savePromise = null;
  let _saveResolve = null;
  let _forzarProximo = false; // lo pide _firebaseSaveToCloud({ forzar:true }): importar un backup pisa la nube a propósito
  // Las reglas de Firestore rechazan un payload de 950.000 caracteres o más (firestore.rules) y el documento admite 1 MiB: el límite del
  // cliente queda POR DEBAJO del de las reglas, así el aviso «no cabe» sale antes de que la escritura falle sin explicación.
  // Una prueba (tests/cierre-wrapped.test.js) vigila que sigan por debajo de lo que dicen las reglas.
  const PAYLOAD_AVISO_BYTES = 760000, PAYLOAD_LIMITE_BYTES = 940000;
  window._payloadLimites = { aviso: PAYLOAD_AVISO_BYTES, limite: PAYLOAD_LIMITE_BYTES }; // los lee js/core/cierre.js (medidor de tamaño)
  // Cada guardado toma su número al empezar. Comprimir es asíncrono: si mientras tanto arrancó un guardado más nuevo, este
  // ya quedó viejo y no debe escribir después (pisaría datos más recientes en la nube).
  let _saveSeq = 0;

  // ── Control de revisión (`rev`) — «último escribe gana» sin depender de relojes ────────────────────────────────────
  // El documento lleva `rev` (entero que sube de 1 en 1 en cada guardado). `_revNube` es la revisión de la nube que ESTE
  // dispositivo ya aplicó o escribió; un guardado solo se acepta si la nube sigue en esa revisión (se comprueba dentro de una
  // transacción de Firestore: lectura + escritura atómicas). Si otro dispositivo guardó en medio, NO se pisa: se carga su versión
  // y la copia local descartada queda en el almacén de respaldos del equipo (tipo `conflicto`; último recurso: `mf_conflicto` en localStorage). Un documento viejo sin `rev` cuenta como 0.
  // `_revEnVuelo` es la revisión que este dispositivo está escribiendo ahora: el eco de su propio guardado no es «otro dispositivo».
  window._revNube = null;
  window._revEnVuelo = 0;
  const _revDe = revDe; // js/core/nube-rev.js
  function _errorSinRed(e) {
    return !!e && (e.code === 'unavailable' || /offline|sin conexi/i.test(String(e.message || '')));
  }
  // ── Respaldos automáticos (js/core/respaldos.js, docs/respaldos-automaticos.md) ─────────────────────────────────────
  // Antes de sobrescribir la nube se conserva una copia de lo que había: 'diario' = la primera escritura de cada día (el estado con que
  // terminó el día anterior) y 'previo' = justo antes de una escritura intencional que pisa todo (importar, restaurar). Dos copias
  // independientes: en la nube (documentos hermanos en `data`) y en el equipo (IndexedDB, sirve sin conexión).
  // REGLA DE ORO: un respaldo que falla NUNCA impide guardar. Todo va en try/catch y en transacciones propias, separadas del guardado.
  let _almacenLocal = null, _respaldoNubeBloqueado = false, _avisoRespaldoMostrado = false;
  function _almacen() {
    if(window._almacenRespaldosPrueba) return window._almacenRespaldosPrueba; // los tests inyectan uno en memoria
    if(_almacenLocal === null) { try { _almacenLocal = typeof indexedDB !== 'undefined' ? almacenIndexedDB() : false; } catch(_) { _almacenLocal = false; } }
    return _almacenLocal || null;
  }
  const _lsGet = k => { try { return localStorage.getItem(k); } catch(_) { return null; } };
  const _lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch(_) {} };
  const _uidActual = () => (window._firebaseUser && window._firebaseUser.uid) || null;
  const _lsDel = k => { try { localStorage.removeItem(k); } catch(_) {} };
  function _errorRespaldo(e) {
    const permisos = !!e && (e.code === 'permission-denied' || /permission|insufficient/i.test(String(e.message || '')));
    console.warn('[Respaldos] No se pudo crear el respaldo en la nube:', e);
    if(permisos) {
      // Las reglas de seguridad de Firestore (se editan en la consola de Firebase) no dejan escribir esas rutas: no se insiste en esta sesión.
      _respaldoNubeBloqueado = true;
      _lsSet('mf_respaldoError', 'permisos');
      if(!_avisoRespaldoMostrado && typeof toast === 'function') {
        _avisoRespaldoMostrado = true;
        toast('No se pudo crear el respaldo automático en la nube: las reglas de Firestore todavía no lo permiten. Tus datos se siguen guardando normal; mira docs/respaldos-automaticos.md.', 'warn', 12000);
      }
    } else if(!_errorSinRed(e)) {
      _lsSet('mf_respaldoError', String((e && (e.code || e.message)) || 'desconocido').slice(0, 80));
    }
  }
  // `tipo`: 'diario' o 'previo'. Nunca lanza.
  async function _respaldarAntesDeEscribir(tipo) {
    const ahora = Date.now(), hoy = fechaLocal(new Date(ahora)), marcaDia = hoy + '|' + (_uidActual() || '');
    // En la nube (el «día» ya respaldado por este dispositivo se recuerda para no leer nada de más en cada guardado).
    if(!_respaldoNubeBloqueado && window._firebase && window._firebaseUser && typeof window._firebase.runTransaction === 'function'
       && (tipo === 'previo' || _lsGet('mf_respaldoDia') !== marcaDia)) {
      try {
        const r = await respaldarEnNube({ firebase: window._firebase, uid: window._firebaseUser.uid, tipo, ahora, decodificar: decodificarPayload });
        // 'sin-datos' no marca el día: el próximo guardado vuelve a intentarlo cuando ya haya algo que proteger.
        if(r.estado === 'creado' || r.estado === 'ya-existia') {
          if(tipo === 'diario') _lsSet('mf_respaldoDia', marcaDia);
          if(r.estado === 'creado') _lsSet('mf_respaldoUltimo', JSON.stringify({ id: r.id, tipo, creadoEn: ahora }));
          _lsDel('mf_respaldoError');
        }
      } catch(e) { _errorRespaldo(e); }
    }
    // En el equipo: copia del estado que este dispositivo sabe que está en la nube (aún no se ha pisado: _lastSavedPayload se
    // actualiza DESPUÉS de escribir). Funciona sin conexión.
    const almacen = _almacen();
    if(almacen && (tipo === 'previo' || _lsGet('mf_respaldoEquipoDia') !== marcaDia)) {
      try {
        const r = await respaldarEnEquipo({ almacen, plano: window._lastSavedPayload, tipo, ahora, codificar: codificarPayload });
        if(tipo === 'diario' && (r.estado === 'creado' || r.estado === 'ya-existia')) _lsSet('mf_respaldoEquipoDia', marcaDia);
      } catch(e) { console.warn('[Respaldos] No se pudo crear la copia en este dispositivo:', e); }
    }
  }
  // API para Configuración (js/modules/configuracion.js): listar, leer el contenido, estado y borrado total.
  window._firebaseRespaldos = {
    async listar() {
      const firebase = window._firebase, uid = _uidActual(), almacen = _almacen();
      let nube = [], equipo = [], errorNube = null;
      if(firebase && uid) { try { nube = await listarEnNube({ firebase, uid }); } catch(e) { errorNube = e; } }
      if(almacen) { try { equipo = await listarEnEquipo({ almacen }); } catch(_) {} }
      return { filas: fusionar(nube, equipo), errorNube: errorNube ? (errorNube.code || String(errorNube.message || errorNube)) : null };
    },
    leer(fila) { return leerRespaldo({ firebase: window._firebase, uid: _uidActual(), almacen: _almacen(), fila, decodificar: decodificarPayload }); },
    estado() {
      let ultimo = null; try { ultimo = JSON.parse(_lsGet('mf_respaldoUltimo') || 'null'); } catch(_) {}
      return { ultimo, error: _lsGet('mf_respaldoError'), bloqueado: _respaldoNubeBloqueado };
    },
    // Borra UN respaldo (lo que `fila.fuentes` diga). Nunca lanza por fallos de red: devuelve { ok, nube, equipo, errores }.
    borrar(fila) { return borrarRespaldo({ firebase: window._firebase, uid: _uidActual(), almacen: _almacen(), fila }); },
    async borrarTodos() {
      const firebase = window._firebase, uid = _uidActual(), almacen = _almacen();
      let r = { borrados: 0, errores: 0 };
      if(firebase && uid) r = await borrarRespaldosNube({ firebase, uid });
      if(almacen) { try { await almacen.vaciar(); } catch(_) { r.errores++; } }
      ['mf_respaldoDia', 'mf_respaldoEquipoDia', 'mf_respaldoUltimo', 'mf_respaldoError'].forEach(_lsDel);
      return r;
    },
  };

  // Escribe el payload ya codificado (antes, conserva el respaldo que toque). Devuelve {ok:true, rev} | {ok:false, reason:'conflict', snap}; lanza si falla de verdad.
  // `forzar` (importar un backup, borrar todo): escritura intencional que pisa la nube y sube la revisión.
  // `opciones.sinRespaldo`: no conservar copia de lo que se pisa (solo «borrar todos los datos», que además borra los respaldos).
  async function _escribirNube(payloadNube, ts, forzar, opciones) {
    const { db, doc, setDoc, runTransaction } = window._firebase;
    if(!(opciones && opciones.sinRespaldo)) await _respaldarAntesDeEscribir(forzar ? 'previo' : 'diario');
    const ref = doc(db, 'usuarios', window._firebaseUser.uid, 'data', 'finanzas');
    // `base` = la revisión sobre la que se calculó ESTE payload (se toma al serializar, no ahora): si mientras tanto llegó una
    // versión nueva de otro dispositivo, el payload ya está viejo y la comparación con la nube falla en vez de pisarla.
    const base = (opciones && 'base' in opciones) ? opciones.base : window._revNube;
    const directa = async (revBase) => {
      const rev = (revBase || 0) + 1;
      window._revEnVuelo = rev;
      window._ultimaEscrituraPropia = { rev, ts };
      await setDoc(ref, { payload: payloadNube, updatedAt: ts, rev });
      window._revNube = rev;
      return { ok: true, rev };
    };
    if (forzar || typeof runTransaction !== 'function' || base == null) {
      // Forzada: sube sobre la revisión que haya en la nube ahora (si se puede leer) para que los demás dispositivos la vean como nueva.
      let revBase = base;
      if (forzar && typeof runTransaction === 'function') {
        try { revBase = await runTransaction(db, async tx => { const s = await tx.get(ref); return s.exists() ? _revDe(s.data()) : 0; }); } catch (_) { /* sin red: se usa la que se conoce */ }
      }
      return directa(Math.max(revBase || 0, base || 0));
    }
    try {
      const res = await escribirConBase({ runTransaction, db, ref, payload: payloadNube, ts, base, alIntentar: rev => {
        window._revEnVuelo = rev;
        window._ultimaEscrituraPropia = { rev, ts };
      } });
      if (res.conflicto) return { ok: false, reason: 'conflict', snap: res.snap };
      window._revNube = res.rev;
      return { ok: true, rev: res.rev };
    } catch (e) {
      if (!_errorSinRed(e)) throw e;
      // La transacción dijo «sin conexión». Eso también pasa estando en línea (p. ej. una pestaña secundaria con varias pestañas
      // abiertas), y escribir a ciegas con setDoc pisaría lo de otra pestaña sin avisar. Primero se intenta leer la revisión
      // directo del servidor: si responde, se compara igual que en la transacción (queda una ventana de milisegundos, que el
      // listener cierra al detectar dos escrituras con la misma revisión). Solo si de verdad no hay red se encola con setDoc.
      const { getDocFromServer } = window._firebase;
      if (typeof getDocFromServer === 'function') {
        try {
          const s = await getDocFromServer(ref);
          const revNube = s.exists() ? _revDe(s.data()) : 0;
          if (revNube !== base) return { ok: false, reason: 'conflict', snap: s };
          return directa(base);
        } catch (e2) { if (!_errorSinRed(e2)) throw e2; }
      }
      return directa(base);
    }
  }
  window._firebaseEscribirDoc = _escribirNube;

  // Relee del SERVIDOR lo que hay guardado y lo devuelve ya decodificado, sin aplicarlo a S. Sirve para comprobar que un cambio grande (el
  // cierre de períodos) quedó escrito tal cual (Cierre.verificarGuardado).
  window._firebaseReleerEstado = async function() {
    try {
      const { db, doc, getDocFromServer } = window._firebase || {};
      if(!window._firebaseUser || typeof getDocFromServer !== 'function') return { ok: false, reason: 'no-disponible' };
      const snap = await getDocFromServer(doc(db, 'usuarios', window._firebaseUser.uid, 'data', 'finanzas'));
      if(!snap.exists()) return { ok: false, reason: 'sin-documento' };
      const datos = snap.data();
      if(!datos || typeof datos.payload !== 'string') return { ok: false, reason: 'sin-payload' };
      return { ok: true, rev: _revDe(datos), estado: JSON.parse(await decodificarPayload(datos.payload)) };
    } catch(e) { return { ok: false, reason: 'error', mensaje: String((e && e.message) || e) }; }
  };

  // Otro dispositivo guardó antes que este: se conserva una copia de lo local que se descarta y se carga la versión de la nube.
  // Guarda una copia de lo local que se va a descartar. Devuelve dónde quedó: 'equipo' (almacén de respaldos del dispositivo: IndexedDB,
  // comprimido, sin el tope de ~5 MB de localStorage; se ve y se restaura en Configuración → Respaldos), 'ls' (localStorage comprimido:
  // último recurso, solo recuperable a mano), 'vacio' (no había nada que proteger) o null (NO se pudo guardar). Nunca lanza.
  async function _guardarCopiaConflicto(plano) {
    if (typeof plano !== 'string' || !plano) return 'vacio';
    const almacen = _almacen();
    if (almacen) {
      try {
        const r = await respaldarEnEquipo({ almacen, plano, tipo: 'conflicto', ahora: Date.now(), codificar: codificarPayload });
        if (r.estado === 'creado') return 'equipo';
        if (r.estado === 'sin-datos') return 'vacio';
      } catch (e) { console.warn('[Sync] No se pudo guardar la copia del conflicto en el almacén de respaldos:', e); }
    }
    try { localStorage.setItem('mf_conflicto', JSON.stringify({ ts: Date.now(), payload: await codificarPayload(plano) })); return 'ls'; } catch (_) { /* sin cupo o sin almacenamiento */ }
    return null;
  }
  // Texto del aviso según dónde quedó la copia: si NO se pudo guardar, se dice claro (antes el aviso ni salía).
  function _textoAvisoConflicto(inicio, donde) {
    if (donde === 'equipo') return inicio + ' Lo que habías cambiado aquí quedó como copia en Respaldos (dentro de Configuración).';
    if (donde === 'ls') return inicio + ' Lo que habías cambiado aquí quedó como copia temporal en este dispositivo, pero no se puede restaurar desde la app.';
    if (donde === 'vacio') return inicio;
    return inicio + ' ATENCIÓN: no se pudo guardar copia de lo que habías cambiado aquí; esos cambios se perdieron.';
  }
  // Fusiona lo local con lo que hay en la nube (js/core/fusion.js). `baseTxt` = último estado común. Devuelve el texto JSON fusionado o
  // null si no se puede (sin base, o alguno ilegible): entonces vale lo de siempre, se carga la nube y lo local queda como copia.
  // ¿Dos textos de estado son el mismo estado (sin importar el orden de las claves)?
  function _mismoEstado(a, b) {
    const canon = (v) => Array.isArray(v) ? v.map(canon) : (v && typeof v === 'object' ? Object.keys(v).sort().reduce((o, k) => { o[k] = canon(v[k]); return o; }, {}) : v);
    try { return JSON.stringify(canon(JSON.parse(a))) === JSON.stringify(canon(JSON.parse(b))); } catch (_) { return false; }
  }
  function _fusionarConNube(baseTxt, localTxt, remotoTxt) {
    try {
      if (!baseTxt || !localTxt || !remotoTxt) return null;
      const base = JSON.parse(baseTxt), merged = fusionarEstados(base, JSON.parse(localTxt), JSON.parse(remotoTxt));
      return JSON.stringify(merged);
    } catch (e) { console.warn('[Sync] No se pudo fusionar con la nube:', e); return null; }
  }
  // Pone el estado fusionado en S (la nube ya se aplicó antes: `_lastSavedPayload` es la nube, así el siguiente guardado ve la diferencia).
  // `remotoTxt`: el texto de la nube. `_lastSavedPayload` debe ser ESO (no S tal como quedó tras _applyCloudData, que conserva las claves
  // que solo existían aquí): así el guardado siguiente ve la diferencia y sube lo combinado.
  function _aplicarFusion(textoFusionado, remotoTxt) {
    const f = JSON.parse(textoFusionado);
    Object.keys(window.S).forEach(k => { if (!(k in f)) delete window.S[k]; });
    Object.assign(window.S, f);
    if (window.hidratarEstado) window.hidratarEstado(window.S); // el saldo no viaja en el estado: sale del libro ya fusionado (y reabre personas archivadas con plata)
    window._lastSavedPayload = JSON.stringify(JSON.parse(remotoTxt));
  }
  // Tras fusionar: si el estado resultante tiene un cierre de períodos y algún lado no lo tenía, ese lado pudo crear registros de meses ya
  // cerrados (su monto no está en el resumen). Se cuentan y se deja la marca `S.cierre.revisar` para que Configuración lo avise.
  let _baseParaRevisarCierre = null; // base/local/remoto de la última fusión del listener, para _revisarMesesCerrados
  async function _revisarMesesCerrados(baseTxt, localTxt, remotoTxt) {
    try {
      const corte = window.S && window.S.cierre && window.S.cierre.corte;
      if (!corte || !baseTxt || !localTxt || !remotoTxt) return;
      if (typeof Loader !== 'undefined' && typeof Loader.ensure === 'function') await Loader.ensure('cierre');
      if (!window.Cierre || typeof window.Cierre.registrosDeMesesCerrados !== 'function') return;
      const base = JSON.parse(baseTxt);
      const sinCierre = [JSON.parse(localTxt), JSON.parse(remotoTxt)].filter(l => !(l.cierre && l.cierre.corte >= corte));
      const n = sinCierre.reduce((a, l) => a + window.Cierre.registrosDeMesesCerrados(base, l, corte).length, 0);
      if (!n) return;
      window.S.cierre = Object.assign({}, window.S.cierre, { revisar: ((window.S.cierre.revisar) || 0) + n });
      if (typeof toast === 'function') toast('Llegaron ' + n + ' registro(s) de meses ya cerrados desde otro dispositivo. Revísalos en Configuración, en Cierre de períodos.', 'info', 10000);
      if (typeof save === 'function') save();
    } catch (e) { console.warn('[Sync] No se pudo revisar los meses cerrados:', e); }
  }
  // ¿El documento de la nube es una escritura de ESTE dispositivo (misma revisión y misma hora que la última que mandó)?
  function _esEscrituraPropia(snap) {
    try {
      const mia = window._ultimaEscrituraPropia, d = snap && snap.exists() ? snap.data() : null;
      return !!(mia && d && typeof d.rev === 'number' && d.rev === mia.rev && d.updatedAt === mia.ts);
    } catch (_) { return false; }
  }
  async function _resolverConflicto(snapCrudo, payloadLocal) {
    const baseTxt = window._lastSavedPayload; // el último estado de la nube que este dispositivo vio, ANTES de aplicar la nueva
    const donde = await _guardarCopiaConflicto(payloadLocal); // la copia se guarda siempre, aunque después se fusione
    const snap = await _decodificarSnap(snapCrudo);
    const remotoTxt = snap.exists() ? (snap.data() || {}).payload : null;
    const fusion = _fusionarConNube(baseTxt, payloadLocal, remotoTxt);
    _applyCloudData(snap);
    if (fusion) { _aplicarFusion(fusion, remotoTxt); _revisarMesesCerrados(baseTxt, payloadLocal, remotoTxt); }
    const tsNube = (snap.data() || {}).updatedAt || 0;
    window._lastSavedAt = tsNube;
    try { localStorage.setItem('mf_lastSavedAt', String(tsNube)); } catch (_) {}
    (window.S && window.S.subcuentas || []).forEach(c => { window.Ui.emitir('materializar-intereses', c); }); window.Ui.emitir('liquidar-rendimientos');
    if (typeof load === 'function') load();
    if (typeof refresh === 'function') refresh();
    if (window.applyModulos) applyModulos();
    setSyncStatus('ok', 'Sincronizado con la nube');
    if (fusion) {
      if (typeof toast === 'function') toast('Otro dispositivo guardó al mismo tiempo: se combinaron los cambios de los dos.', 'info', 6000);
      if (typeof window._firebaseSaveToCloud === 'function') window._firebaseSaveToCloud(); // sube lo combinado
    } else if (typeof toast === 'function') {
      toast(_textoAvisoConflicto('Otro dispositivo guardó antes que tú: se cargó su versión.', donde), 'warn', donde === 'equipo' || donde === 'vacio' ? 10000 : 14000);
    }
  }
  // Copia de seguridad de lo local cuando una actualización de otro dispositivo llega con cambios locales sin guardar.
  // Solo existe la del último recurso (localStorage); la normal está en el almacén de respaldos. Devuelve { ts, payload } con el JSON ya en texto.
  window._firebaseConflictoGuardado = async function() {
    try {
      const c = JSON.parse(localStorage.getItem('mf_conflicto') || 'null');
      if (c && c.payload) c.payload = await decodificarPayload(c.payload);
      return c;
    } catch (_) { return null; }
  };

  // Cuerpo del guardado con debounce, extraído tal cual del setTimeout para
  // poder ejecutarlo también de inmediato (ver _firebaseFlushSave más abajo).
  // UN guardado a la vez. Antes, si la persona seguía editando mientras un guardado aún viajaba por la red (el primero del día, que además hace
  // el respaldo diario, o una conexión lenta), arrancaba un segundo guardado calculado sobre la revisión VIEJA: chocaba con el primero de este
  // mismo dispositivo y el choque se mostraba como «Otro dispositivo guardó al mismo tiempo». Ahora el segundo espera su turno y, al empezar,
  // serializa el estado ya actual sobre la revisión que dejó el primero.
  let _colaDeGuardados = Promise.resolve();
  function _ejecutarGuardado() {
    const resolve = _saveResolve || (() => {});
    _savePromise = null; _saveResolve = null; // los cambios nuevos abren una promesa nueva mientras este guardado espera su turno
    const turno = _colaDeGuardados.then(() => _guardarAhora(resolve));
    _colaDeGuardados = turno.catch(() => {});
    return turno;
  }
  async function _guardarAhora(resolve) {
      if(!window._firebaseUser || !window._firebase){ resolve({ok:false, reason:'no-auth'}); return; }
      try {
        const {db, doc, setDoc} = window._firebase;
        if(!window.S){setSyncStatus("error","Error: datos no inicializados");resolve({ok:false, reason:'no-data'});return;}
        // Se serializa UNA sola vez. Antes se clonaba con JSON.parse(JSON.stringify(S)) para «limpiar los undefined» y se volvía a
        // serializar: el clon costaba ~3/4 del tiempo de este paso y la cadena es idéntica (JSON.stringify ya descarta los undefined, y
        // lo que va a Firestore es una cadena, no un objeto). Una prueba de sync.test.js fija esa igualdad.
        // Antes de serializar: un número roto (NaN) se guardaría como null sin avisar. Si hay un problema grave no se escribe y la nube
        // conserva el último estado bueno; lo leve (ids repetidos) solo se deja en consola.
        const validacion = validarEstado(window.S);
        window._validacionEstado = validacion;
        if(validacion.leves.length) console.warn('[Validación] ' + validacion.leves.join('; '));
        if(!validacion.ok) {
          console.error('[Validación] el estado tiene problemas graves y NO se guardó:', validacion.graves);
          setSyncStatus('error', 'Datos inválidos: no se guardó');
          if(typeof toast === 'function' && !window._avisoValidacionMostrado) {
            window._avisoValidacionMostrado = true;
            toast('No se guardó en la nube: hay datos inválidos (' + validacion.graves[0] + '). La nube sigue con el último estado bueno; avisa para revisarlo.', 'err', 12000);
          }
          resolve({ok:false, reason:'invalid', problemas:validacion.graves});
          return;
        }
        const payloadStr = JSON.stringify(window.S);
        const baseAlSerializar = window._revNube; // la revisión sobre la que se calculó este payload (ver _escribirNube)
        const miSeq = ++_saveSeq; // antes del chequeo "¿cambió algo?": un guardado sin cambios también deja viejo a uno en vuelo
        // Nada cambió desde el último guardado real (ni local ni el que
        // acabamos de recibir de la nube) — no hay razón para escribir.
        if(payloadStr === window._lastSavedPayload) {
          setSyncStatus('ok', window._lastSavedAt
            ? 'Guardado en la nube · ' + new Date(window._lastSavedAt).toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'})
            : 'Sin cambios');
          resolve({ok:true, reason:'no-changes'});
          return;
        }
        // Tope de tamaño: todo el estado va en UN documento de Firestore (límite 1 MiB). Si se pasa, `setDoc`
        // falla y el catch de abajo diría "revisa conexión" mientras la nube se queda para siempre en el último guardado
        // bueno. Se mide antes de escribir: aviso a los 800 KB (una vez por sesión) y se detiene a 1.000.000 bytes con un
        // mensaje que dice la causa real.
        const payloadNube = await codificarPayload(payloadStr);
        if(miSeq !== _saveSeq) { resolve({ok:true, reason:'superseded'}); return; }
        const bytes = payloadNube.length; // base64 o JSON plano: todo ASCII salvo tildes del plano (≈ 1 byte por carácter)
        window._payloadBytes = bytes;
        if(bytes > PAYLOAD_LIMITE_BYTES) {
          setSyncStatus('error', 'Datos demasiado grandes para la nube (' + Math.round(bytes/1000) + ' KB de ' + Math.round(PAYLOAD_LIMITE_BYTES/1000) + ' KB)');
          if(typeof toast === 'function') toast('Tus datos ya no caben en la nube (' + Math.round(bytes/1000) + ' KB de ' + Math.round(PAYLOAD_LIMITE_BYTES/1000) + ' KB) y no se están guardando. Exporta un backup y avisa para archivar meses antiguos.', 'err', 10000);
          resolve({ok:false, reason:'too-large', bytes});
          return;
        }
        if(bytes > PAYLOAD_AVISO_BYTES && !window._avisoTamanoMostrado) {
          window._avisoTamanoMostrado = true;
          if(typeof toast === 'function') toast('Tus datos ocupan ' + Math.round(bytes/1000) + ' KB de ' + Math.round(PAYLOAD_LIMITE_BYTES/1000) + ' KB en la nube. Conviene archivar meses antiguos pronto.', 'warn', 8000);
        }
        const savedAt = Date.now();
        // FIX (2026-08-17, hallazgo #2 — el toast falso pasaba INCLUSO sin
        // ninguna otra pestaña/dispositivo real): `window._lastSavedAt` se
        // actualizaba acá abajo, DESPUÉS de que `await setDoc()` resolviera.
        // Pero `onSnapshot` (más abajo, con `includeMetadataChanges:true`)
        // dispara DOS VECES por cada escritura propia: una optimista
        // (`hasPendingWrites:true`, sí filtrada por el guard de esa función)
        // y otra cuando el servidor confirma (`hasPendingWrites:false` —
        // esa NO la filtra nada, cae directo a la rama `remoteTs > localTs +
        // 5000`). Esa segunda notificación y la resolución de este mismo
        // `await` los dispara el mismo viaje de red, pero no hay garantía
        // de en qué orden llegan a la cola de eventos de JS — carrera real.
        // Si la notificación de `onSnapshot` procesa primero, `localTs`
        // todavía tiene el valor del guardado ANTERIOR, y la confirmación
        // del guardado que la propia pestaña acaba de hacer se lee como
        // "actualización de otro dispositivo". Se soluciona fijando
        // `_lastSavedAt` ANTES de la escritura, no después: para cuando
        // llegue la confirmación de `onSnapshot` (venga en el orden que
        // venga), `remoteTs` va a ser exactamente igual a `localTs` — nunca
        // "más nuevo" — así que esta rama nunca dispara para el guardado
        // propio, sea cual sea el orden de las dos resoluciones async.
        window._lastSavedAt = savedAt;
        try { localStorage.setItem('mf_lastSavedAt', String(savedAt)); } catch(_){}
        const forzar = _forzarProximo; _forzarProximo = false;
        const r = await _escribirNube(payloadNube, savedAt, forzar, { base: baseAlSerializar });
        if (!r.ok && r.reason === 'conflict' && _esEscrituraPropia(r.snap)) {
          // El documento de la nube es lo que ESTE dispositivo acaba de escribir (la red falló después de que el servidor aceptó la escritura, o
          // fue el guardado anterior): no hay nada de otro dispositivo que fusionar ni que avisar.
          const propio = r.snap.data();
          window._revNube = propio.rev;
          if (propio.updatedAt === savedAt) { // era exactamente este guardado: quedó hecho
            window._baseAntesDeEscribir = window._lastSavedPayload;
            window._lastSavedPayload = payloadStr;
            setSyncStatus('ok', 'Guardado en la nube · ' + new Date().toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'}));
            resolve({ok:true});
          } else { // era uno anterior mío: se vuelve a guardar el estado actual encima
            window._firebaseSaveToCloud();
            resolve({ok:true, reason:'reintentando'});
          }
          return;
        }
        if (!r.ok) {
          // Conflicto: la nube cambió desde la última vez que este dispositivo la leyó. No se pisa.
          await _resolverConflicto(r.snap, payloadStr);
          resolve({ok:false, reason:'conflict'});
          return;
        }
        window._baseAntesDeEscribir = window._lastSavedPayload; // el estado común de partida de esta escritura (para fusionar si otro escribió la misma revisión)
        window._lastSavedPayload = payloadStr;
        setSyncStatus('ok', 'Guardado en la nube · ' + new Date().toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'}));
        resolve({ok:true});
      } catch(e) {
        console.error('Firebase save error:', e);
        setSyncStatus('error', 'Error al guardar — revisa conexión');
        resolve({ok:false, reason:'error', error:e});
      }
  }

  window._firebaseSaveToCloud = function(opts) {
    if(opts && opts.forzar) _forzarProximo = true;
    // Estado aislado (conEstadoAislado, js/core/persistencia.js): un estado de prueba jamás se escribe en la nube.
    if(window._estadoAislado) return Promise.resolve({ok:false, reason:'isolated'});
    // PROTECCIÓN CRÍTICA: nunca guardar si los datos no se han cargado
    // desde Firestore. Evita sobreescribir la nube con datos vacíos
    // si la app se reinicia abruptamente antes de terminar de cargar.
    if(!window._dataLoaded) return Promise.resolve({ok:false, reason:'not-loaded'});
    clearTimeout(_temporizadorGuardadoNube);
    setSyncStatus('syncing', 'Guardando…');
    if(!_savePromise){
      _savePromise = new Promise((resolve) => { _saveResolve = resolve; });
    }
    _temporizadorGuardadoNube = window._firebaseSaveTimer = setTimeout(_ejecutarGuardado, 1500);
    return _savePromise;
  };

  // FIX: guardado inmediato al salir de la app. Un cambio esperaba
  // hasta ~0,8 s (debounceSave, js/core/utilidades-ui.js) + 1,5 s (el debounce de acá)
  // antes de empezar a escribir; el único guardado de emergencia era
  // `beforeunload` (el núcleo), que en celulares casi nunca se dispara al
  // cambiar de app o cerrarla. `visibilitychange` (pasa a 'hidden') y
  // `pagehide` sí son confiables. Solo acelera un guardado que YA iba a
  // ocurrir: no escribe nada si este dispositivo no modificó nada, y respeta
  // _dataLoaded (modo lectura) igual que el resto.
  window._firebaseFlushSave = function() {
    if(!window._dataLoaded || !_savePromise) return Promise.resolve({ok:true, reason:'nothing-pending'});
    clearTimeout(_temporizadorGuardadoNube);
    const pendiente = _savePromise;
    _ejecutarGuardado(); // toma _saveResolve y resuelve la misma promesa compartida
    return pendiente;
  };

  let _ultimoFlushOculto = 0;
  function _guardarAlOcultar() {
    if(!window._dataLoaded || !window._firebaseUser) return;
    const ahora = Date.now();
    if(ahora - _ultimoFlushOculto < 1000) return; // visibilitychange + pagehide suelen llegar juntos
    _ultimoFlushOculto = ahora;
    // Si el usuario tocó algo en este dispositivo, asegurar que save() ya corrió
    // (puede que el debounce de 0,8 s todavía no haya disparado). Igual que el
    // guardado de beforeunload, no se fuerza nada si solo se abrió a leer.
    if(window._locallyModified && typeof save === 'function') { try { save(); } catch(_){} }
    if(_savePromise) console.log('[Sync] Página oculta — guardando de inmediato.');
    window._firebaseFlushSave();
  }
  document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'hidden') _guardarAlOcultar(); });

  // Al volver a la app (o recuperar red) NO se confía solo en el listener: en un celular con la app en segundo plano o la pantalla apagada
  // el canal de Firestore se suspende y, al despertar, puede tardar mucho en reconectar o quedarse con datos viejos. Se lee el documento
  // DIRECTO del servidor y se pasa por el mismo manejador de cambios (_alRecibirSnapshot): solo se aplica si de verdad es más nuevo.
  // `forzar`: salta el freno de 3 s (lo usa el borrado de movimientos para no actuar sobre datos viejos). Devuelve una promesa que termina cuando
  // el cambio ya se aplicó (o no había nada nuevo).
  async function _refrescarDesdeServidor(opciones) {
    try {
      if(!_manejarSnapshotNube || !_docRefNube || !window._dataLoaded || window._importing) return;
      const ahora = Date.now();
      if(!(opciones && opciones.forzar === true) && ahora - _ultimoRefrescoServidor < 3000) return; // visibilitychange + online + pageshow suelen llegar juntos
      _ultimoRefrescoServidor = ahora;
      const { getDocFromServer } = window._firebase || {};
      if(typeof getDocFromServer !== 'function') return;
      await _manejarSnapshotNube(await getDocFromServer(_docRefNube));
    } catch(_) { /* sin red o Firestore ocupado: el listener lo reintentará */ }
  }
  window._refrescarDesdeServidor = _refrescarDesdeServidor;
  document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible') _refrescarDesdeServidor(); });
  window.addEventListener('online', _refrescarDesdeServidor);
  window.addEventListener('pageshow', (e) => { if(e && e.persisted) _refrescarDesdeServidor(); });
  window.addEventListener('pagehide', _guardarAlOcultar);

  // ── Inicializar la app una sola vez tras la primera carga ─────────────────
  function _initAppUI() {
    _pintarApp();
    _runWhenEventListenersReady();
  }

  // Todo lo que PINTA la app con el estado actual (sin oyentes ni tareas de arranque que pidan datos confirmados).
  function _pintarApp() {
    load();
    // El campo de tasa EA de una cuenta de ahorro lo cablea su pantalla (nu.js), porque la tasa es de CADA cuenta.
    // Materializar intereses de todas las cajitas al arrancar la app.
    // Así la fecha base nunca queda muy atrás y los redondeos acumulados
    // respecto a Nu son mínimos (máx. 1 día de diferencia).
    (S.subcuentas||[]).forEach(c=>{ window.Ui.emitir('materializar-intereses', c); }); window.Ui.emitir('liquidar-rendimientos');
    refresh(); if(window.applyModulos) applyModulos();
    poblarCatSelect('gv_cat',getCatsVar());
    poblarCatSelect('gf_c',getCatsFijo());
    // FIX: _initEventListeners vive en otro <script defer>
    // (fuera de este archivo). firebase-sync.js carga como `type="module"
    // async` a propósito (ver index.html, comentario junto al <script> —
    // deja correr _firebaseLoadData/onSnapshot en paralelo con el parseo del
    // documento en vez de esperar a que termine). `async` no da NINGUNA
    // garantía de orden frente a los <script defer>. Normalmente igual
    // funciona porque Firestore tarda más en responder que en terminar
    // de ejecutarse los defer — pero onSnapshot(...,{includeMetadataChanges:
    // true}) dispara primero desde el caché local de IndexedDB
    // (persistentLocalCache), que con sesión ya "caliente" puede resolver
    // en milisegundos — bastante rápido para ganarle la carrera a la cola
    // de defer, incluido el script donde vive _initEventListeners. Cuando
    // eso pasa: ReferenceError acá, que interrumpe _initAppUI a la mitad
    // (nunca llega a verificarVencimientosCDT) → pantalla
    // en negro. Reportado por el usuario: PC suspendido con la pestaña
    // abierta, al reanudar la sesión/caché de Firestore ya estaban
    // calientes y ganaron la carrera.
    // Ya nos habíamos protegido contra llamar esto DOS VECES (ver
    // comentario en _finishFirstLoad más arriba) pero no contra llamarlo
    // ANTES DE TIEMPO. En vez de apostarle a un orden de <script> que no
    // está garantizado por el navegador, se espera activamente a que la
    // función exista — espera activa a que exista la función.
    // (la llamada vive en _initAppUI: tras una carga desde la copia local se hace recién al confirmar el servidor)
  }

  // Antes era un setTimeout recursivo propio, cada 20ms, sin tope de
  // intentos (ver changelog/infraestructura-seguridad.md, entrada de
  // consolidación de este patrón). Mismo intervalo de 20ms preservado —
  // se eligió corto a propósito para minimizar el retraso antes de pintar
  // tras resolver auth.
  function _runWhenEventListenersReady() {
    // _initEventListeners se importa de eventos-base.js: main.js carga este archivo DESPUÉS, así que ya existe (antes se esperaba con waitFor).
    _oyentesListos = true;
    _initEventListeners();
    // Corre en cada arranque de la app, no solo al visitar Cuentas (grupo lazy): por eso es un evento y no una llamada por nombre.
    window.Ui.emitir('vencimientos-cdt');
  }

  // ── Diagnóstico: consultar el log de errores de conexión de Firestore ─────
  // Uso desde la consola del navegador: _verSyncErrors()
  // Devuelve los últimos errores de onSnapshot (ver handler de error arriba),
  // con timestamp, código de error de Firestore y mensaje. Útil para
  // confirmar si volvió el problema de conexión sin tener que reproducirlo
  // en vivo con la consola abierta.
  window._verSyncErrors = function() {
    try {
      const log = JSON.parse(localStorage.getItem('mf_syncErrors') || '[]');
      return log.map(e => ({ cuando: new Date(e.t).toLocaleString('es-CO'), code: e.code, msg: e.msg }));
    } catch(_) { return []; }
  };

  // ── Cargar datos desde Firestore con escucha en tiempo real ───────────────
  // Usamos onSnapshot en lugar de getDoc para que cualquier cambio desde otro
  // dispositivo o pestaña se refleje automáticamente sin recargar la página.
  let _unsubscribeSnapshot = null; // Para poder cancelar el listener si hace falta
  let _manejarSnapshotNube = null, _docRefNube = null, _ultimoRefrescoServidor = 0; // ver _refrescarDesdeServidor

  window._firebaseLoadData = function() {
    if(!window._firebaseUser || !window._firebase) return;
    const {db, doc, onSnapshot} = window._firebase;
    const docRef = doc(db, 'usuarios', window._firebaseUser.uid, 'data', 'finanzas');
    _pintadoDesdeCache = false; _inicioCompleto = false; _oyentesListos = false;
    // Inicio aparece ya, con esqueleto, mientras llega el servidor (ver arranque-ui.js).
    if(typeof window.mostrarEsqueletoInicio === 'function') window.mostrarEsqueletoInicio();

    // Cancelar listener anterior si existía (ej: re-login)
    if(_unsubscribeSnapshot) { _unsubscribeSnapshot(); _unsubscribeSnapshot = null; }

    // Restaurar _lastSavedAt desde localStorage para sobrevivir recargas.
    // Esto evita que al recargar la página, un snapshot del servidor con
    // timestamp reciente sobreescriba datos que nosotros mismos acabamos de guardar.
    if(!window._lastSavedAt) {
      try {
        const saved = localStorage.getItem('mf_lastSavedAt');
        if(saved) window._lastSavedAt = parseInt(saved, 10);
      } catch(_){}
    }

    // (docs/auditoria-tecnica.md #4 — reestructuración del arranque, sesión
    // posterior). Antes: si la primera entrega venía del caché local
    // (fromCache=true), NO se pintaba nada — se esperaba hasta 8s la
    // confirmación del servidor "para no mostrar datos obsoletos" (ver
    // changelog/arranque.md). En la práctica esos 8s eran casi siempre
    // puro spinner: el caché de persistentLocalCache() es el mismo
    // dispositivo releyendo su propio último guardado (setDoc), así que
    // casi nunca es "obsoleto" — y aunque lo fuera, un snapshot del
    // servidor con datos más nuevos sigue llegando después y se reconcilia
    // igual que ya reconciliábamos actualizaciones en tiempo real de otro
    // dispositivo (misma rama `remoteTs > localTs + 5000` de abajo).
    //
    // _firstLoad: true hasta que cerramos la "primera carga" con datos
    // confirmados del servidor (o con error/sin conexión).
    // _firstPaintDone: true en cuanto mostramos la app por primera vez —
    // separado de _firstLoad porque ahora pueden llegar DOS eventos
    // "primera carga" (caché, después servidor): el primero pinta y llama
    // _finishFirstLoad() (inicializa listeners, UNA sola vez); si llega un
    // segundo con datos del servidor, solo debe reconciliar sin volver a
    // inicializar nada — mismo tipo de bug que ya se vio antes con
    // _initEventListeners() duplicando listeners si se llama dos veces.
    let _firstLoad = true;
    let _firstPaintDone = false;
    // Plazo de espera al servidor cuando el primer dato viene de la caché (ver el listener de abajo).
    let _esperaServidorAgotada = false, _temporizadorEsperaServidor = null;
    // `updatedAt` de la última versión de la nube que ya se aplicó (carga inicial o actualización en vivo). `_lastSavedAt` solo cambia
    // al guardar desde ESTE dispositivo, así que sin esto el mismo dato (caché → servidor → cambio de metadatos) seguía pareciendo
    // «más nuevo que lo local» y se re-aplicaba avisando «Datos actualizados desde otro dispositivo» sin que nada hubiera cambiado.
    let _remotoAplicadoTs = 0;

    // Manejador de CADA entrega de la nube. Está aparte del onSnapshot para que _refrescarDesdeServidor() (al volver a la app o a tener red)
    // pase una lectura directa del servidor por exactamente la misma lógica de revisiones, fusión y avisos que un cambio en vivo.
    const _alRecibirSnapshot = (snapCrudo) => { _colaSnapshots = _colaSnapshots.then(() => _decodificarSnap(snapCrudo)).then((snap) => {
        const fromCache = snap.metadata.fromCache;
        const hasPendingWrites = snap.metadata.hasPendingWrites;
        // Diagnóstico: qué tipo de evento llegó (caché o servidor) y en qué
        // estado está la carga. Permite ver en consola si la confirmación del
        // servidor llegó o no (fromCache=false) — clave para entender por qué
        // la app queda en modo lectura.
        console.log('[Sync] snapshot: fromCache=' + fromCache + ' exists=' + snap.exists() + ' pendingWrites=' + hasPendingWrites + ' firstLoad=' + _firstLoad + ' dataLoaded=' + !!window._dataLoaded);

        // Si tenemos escrituras locales pendientes Y la app ya está corriendo,
        // es un eco de nuestro propio guardado → ignorar para no hacer refresh
        // innecesario y no crear bucle.
        // CRÍTICO: durante _firstLoad NO ignorar — el celular que nunca abrió la app
        // no tiene caché local. Si el servidor manda el snapshot con hasPendingWrites
        // (porque otro dispositivo acaba de guardar) y lo ignoramos, el celular se
        // queda sin datos y muestra todo en cero.
        if(hasPendingWrites && !_firstLoad) return;
        // Si hay una importación en curso, ignorar snapshots de Firestore
        // para evitar que los datos viejos de la nube pisen los recién importados.
        if(window._importing && !_firstLoad) return;

        if(_firstLoad) {
          const estadoCarga = _applyCloudData(snap);
          if(snap.exists()) _remotoAplicadoTs = Math.max(_remotoAplicadoTs, (snap.data() || {}).updatedAt || 0);
          const confiable = _cargaConfiable(estadoCarga);
          console.log('[Sync] carga: estado=' + estadoCarga + ' confiable=' + confiable);
          // "Sin documento" / "payload vacío" no se cree tal cual (ver
          // _cargaConfiable): se verifica contra el servidor.
          if(!window._dataLoaded && !_verificandoSinDoc && (estadoCarga === 'nodoc' || estadoCarga === 'empty')) {
            _verificandoSinDoc = true;
            _verificarSinDocumento().finally(() => { _verificandoSinDoc = false; });
          }
          if(!_firstPaintDone && fromCache && !_esperaServidorAgotada) {
            if(confiable) {
              // La copia de este dispositivo trae un payload bien leído: la app se muestra YA (inerte y sin guardar) mientras el servidor
              // confirma; si trae algo distinto, se repinta (ver abajo). Sin conexión, pasada la espera se habilita con la copia.
              _firstPaintDone = true;
              _pintarDesdeCache();
              _temporizadorEsperaServidor = setTimeout(() => {
                _esperaServidorAgotada = true;
                if(_inicioCompleto || window._dataLoaded) return;
                window._dataLoaded = true;
                _cerrarPrimeraCarga();
              }, window._esperaServidorMs || 5000);
            } else if(!_temporizadorEsperaServidor) {
              // Copia vacía o ilegible: nada que mostrar todavía; se espera al servidor (con el esqueleto). Si no llega (sin conexión),
              // pasada la espera se pinta en modo lectura.
              _temporizadorEsperaServidor = setTimeout(() => {
                _esperaServidorAgotada = true;
                if(!_firstPaintDone) { _firstPaintDone = true; _finishFirstLoad(false); }
              }, window._esperaServidorMs || 5000);
            }
          } else if(!_firstPaintDone) {
            // Primer pintado real: ya llegó el dato del servidor (o la espera se agotó y esto es lo único que hay).
            clearTimeout(_temporizadorEsperaServidor);
            _firstPaintDone = true;
            _finishFirstLoad(confiable);
          } else if(!fromCache) {
            // Si el primer pintado fue en modo lectura, recién ahora que
            // llegó un payload leído bien se habilita el guardado.
            clearTimeout(_temporizadorEsperaServidor);
            if(confiable) { window._dataLoaded = true; clearTimeout(window._syncConfirmTimer); }
            else if(_pintadoDesdeCache) _modoLecturaTrasCache();
            // Ya pintamos con caché; esto es la confirmación del servidor
            // llegando después. Si trajo algo distinto ya se aplicó arriba
            // (_applyCloudData) — solo falta reflejarlo sin re-inicializar
            // listeners (_initAppUI ya corrió una vez, en el pintado de arriba).
            (window.S&&window.S.subcuentas||[]).forEach(c=>{ window.Ui.emitir('materializar-intereses', c); }); window.Ui.emitir('liquidar-rendimientos');
            if(window._dataLoaded) {
              load(); refresh();
              if(window.applyModulos) applyModulos();
              _cerrarPrimeraCarga();
              setSyncStatus('ok', 'Sincronizado con Firebase');
            }
          }
          // Solo cerramos "primera carga" con datos confirmados del servidor
          // (fromCache=false) — si lo que acabamos de pintar fue caché,
          // seguimos esperando esa confirmación en la próxima entrega.
          if(!fromCache) _firstLoad = false;
        } else {
          // Actualización en tiempo real desde otro dispositivo/pestaña.
          // Solo aplicar si los datos de la nube son más nuevos que los locales.
          // Esto evita que un dispositivo lento pise cambios recientes de otro.
          if(!snap.exists()) return;
          const remoteData = snap.data();
          const remoteTs = remoteData.updatedAt || 0;
          const localTs = window._lastSavedAt || 0;

          // Con `rev` (documentos guardados por esta versión) manda la revisión: es nueva si supera la que este dispositivo ya aplicó
          // o está escribiendo, sin importar los relojes. Sin `rev` (documento anterior) queda la regla de siempre por hora, con margen
          // de 5 s para latencia de red y desfase de relojes.
          const hayRev = typeof remoteData.rev === 'number';
          const esNueva = hayRev
            ? remoteData.rev > Math.max(window._revNube || 0, window._revEnVuelo || 0)
            : (remoteTs > localTs + 5000 && remoteTs > _remotoAplicadoTs);
          // Misma revisión que acabo de escribir pero con otra hora: otro dispositivo/pestaña escribió esa revisión a la vez que yo
          // (ninguno vio al otro). No es el eco de mi guardado: se trata como actualización de otro y se conserva copia de lo local.
          const mia = window._ultimaEscrituraPropia;
          const mismaRevOtroEscritor = hayRev && !!mia && remoteData.rev === mia.rev && remoteTs !== mia.ts;
          // «Borrar todos los datos» en otro dispositivo escribe un documento vacío ({}). Aquí NO se ignora ni se fusiona: si no, esta
          // pestaña conserva sus datos viejos y el siguiente guardado los vuelve a subir (se «resucitan» los datos borrados).
          if((esNueva || mismaRevOtroEscritor) && !window._borrandoTodo && _payloadEsVacio(remoteData.payload)) { _adoptarBorradoRemoto(remoteTs); return; }
          if(esNueva || mismaRevOtroEscritor) {
            window._ultimaEscrituraPropia = null;
            _remotoAplicadoTs = Math.max(_remotoAplicadoTs, remoteTs);
            console.log('[Sync] Datos más nuevos del servidor — aplicando actualización en tiempo real.');
            // Cambios locales sin guardar (o, si otro escribió la misma revisión, lo que yo había escrito): en vez de descartarlos se
            // fusionan con lo de la nube (js/core/fusion.js). Siempre queda además una copia en Respaldos.
            // El texto local y la base se toman AHORA (síncrono, antes de _applyCloudData); guardar la copia y avisar es asíncrono.
            let fusion = null, hayLocal = false;
            try {
              const planoLocal = window._lastSavedPayload ? JSON.stringify(window.S) : null;
              hayLocal = !!planoLocal && (planoLocal !== window._lastSavedPayload || mismaRevOtroEscritor);
              if(hayLocal) {
                const baseTxt = mismaRevOtroEscritor ? window._baseAntesDeEscribir : window._lastSavedPayload;
                fusion = _fusionarConNube(baseTxt, planoLocal, snap.data().payload);
                // Si lo combinado es idéntico a la nube, lo local ya estaba allí (p. ej. el mismo borrado hecho en dos pestañas): no hay nada que
                // combinar ni que volver a subir, y no se avisa (antes cada pestaña avisaba «se combinaron» y re-guardaba, y el otro lado repetía).
                if(fusion && _mismoEstado(fusion, snap.data().payload)) fusion = null;
                if(fusion) _baseParaRevisarCierre = { baseTxt, planoLocal, remotoTxt: snap.data().payload };
                _guardarCopiaConflicto(planoLocal).then(donde => {
                  if(fusion) return; // se fusionó: la copia es solo un seguro y no hace falta avisar de ella
                  if(window.toast) window.toast(_textoAvisoConflicto('Otro dispositivo guardó mientras editabas aquí: se cargó su versión.', donde), 'warn', donde === 'equipo' ? 10000 : 14000);
                });
              }
            } catch(_){}
            _applyCloudData(snap);
            if(fusion) { try { _aplicarFusion(fusion, snap.data().payload); if(_baseParaRevisarCierre) _revisarMesesCerrados(_baseParaRevisarCierre.baseTxt, _baseParaRevisarCierre.planoLocal, _baseParaRevisarCierre.remotoTxt); } catch(e) { console.warn('[Sync] No se pudo aplicar la fusión:', e); fusion = null; } _baseParaRevisarCierre = null; }
            // Materializar intereses antes de renderizar para minimizar diferencia con Nu
            (window.S&&window.S.subcuentas||[]).forEach(c=>{ window.Ui.emitir('materializar-intereses', c); }); window.Ui.emitir('liquidar-rendimientos');
            // Re-renderizar la UI sin reinicializar event listeners
            if(window._dataLoaded) {
              load();
              refresh();
              if(window.applyModulos) applyModulos();
              setSyncStatus('ok', 'Sincronizado · ' + new Date().toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'}));
              if(window.toast) window.toast(fusion ? 'Se combinaron tus cambios con los de otro dispositivo' : 'Datos actualizados desde otro dispositivo', 'info', fusion ? 5000 : 3000);
              if(fusion && typeof window._firebaseSaveToCloud === 'function') window._firebaseSaveToCloud(); // sube lo combinado
            }
          }
        }
      }).catch(e => console.error('[Sync] Error procesando snapshot:', e)); return _colaSnapshots; };
    _manejarSnapshotNube = _alRecibirSnapshot; _docRefNube = docRef;

    _unsubscribeSnapshot = onSnapshot(docRef,
      { includeMetadataChanges: true },
      _alRecibirSnapshot,
      (error) => { _colaSnapshots = _colaSnapshots.then(() => {
        console.error('[Sync] Error en onSnapshot:', error);
        setSyncStatus('error', 'Error de conexión — reintentando…');
        // Registro persistente en localStorage (sobrevive a cerrar la consola
        // y a recargar la página) — para poder confirmar más tarde si el
        // problema de conexión de Firestore reapareció (ver
        // auditoria-tecnica.md, cambio a experimentalAutoDetectLongPolling)
        // sin depender de tener la consola abierta justo en el momento en
        // que pasa. Clave con prefijo 'mf_' a propósito: así queda incluida
        // en la limpieza de _limpiarStorageLocal() si el usuario borra su
        // cuenta. Se guardan solo los últimos 20 para no crecer sin límite.
        try {
          const log = JSON.parse(localStorage.getItem('mf_syncErrors') || '[]');
          log.push({ t: Date.now(), code: error.code || null, msg: error.message || String(error) });
          while (log.length > 20) log.shift();
          localStorage.setItem('mf_syncErrors', JSON.stringify(log));
        } catch(_){}
        // Si ni el caché ni el servidor entregaron nada todavía, no dejar a
        // la persona colgada en el spinner — arrancar igual con S por defecto.
        if(!_firstPaintDone) { _firstPaintDone = true; _finishFirstLoad(false); }
        else if(_pintadoDesdeCache) _modoLecturaTrasCache(); // pintada con la copia: se queda en modo lectura y vuelve a aceptar toques
        clearTimeout(window._syncConfirmTimer);
        _avisarSinConfirmar();
        _firstLoad = false;
      }).catch(e => console.error('[Sync] Error manejando el error del listener:', e)); }
    );
  };

  // Devuelve un snapshot equivalente con el `payload` ya descomprimido, para que _applyCloudData y el listener sigan siendo
  // síncronos y trabajen siempre con JSON plano. Si no hay payload o no se pudo descomprimir, lo devuelve sin cambios.
  async function _decodificarSnap(snap) {
    try {
      if(!snap || !snap.exists()) return snap;
      const datos = snap.data();
      if(!datos || typeof datos.payload !== 'string') return snap;
      const plano = await decodificarPayload(datos.payload);
      if(plano === datos.payload) return snap;
      return { exists: () => true, data: () => Object.assign({}, datos, { payload: plano }), metadata: snap.metadata };
    } catch(e) {
      console.error('[Sync] _decodificarSnap:', e);
      return snap;
    }
  }
  // Los snapshots (y el error del listener) se procesan de a uno y en el orden en que llegaron, aunque descomprimir sea asíncrono.
  let _colaSnapshots = Promise.resolve();

  // Aplica datos de un snapshot de Firestore a window.S
  // Devuelve qué pasó, para que el llamador decida si S es confiable:
  //   'applied'     — había payload con datos y se aplicó a S
  //   'empty'       — había payload pero sin ninguna clave (S queda por defecto)
  //   'nodoc'       — el documento no existe o no trae payload
  //   'parse-error' — había payload pero no se pudo leer
  function _applyCloudData(snap) {
    // La revisión de la nube que este dispositivo acaba de ver (0 si el documento no existe o es anterior a `rev`).
    window._revNube = snap.exists() ? _revDe(snap.data()) : 0;
    if(snap.exists() && snap.data().payload) {
      try {
        let estado = 'applied';
        const cloudData = JSON.parse(snap.data().payload);
        console.log('[Sync] _applyCloudData: keys=' + Object.keys(cloudData).length + ' updatedAt=' + snap.data().updatedAt);
        if(Object.keys(cloudData).length === 0) {
          // Nube vacía — no pisar S con objeto vacío, dejar los valores por defecto de S intactos.
          console.warn('[Sync] Nube vacía (sin payload real) — manteniendo estado por defecto.');
          estado = 'empty';
        } else {
          Object.assign(window.S, cloudData);
          if (window.hidratarEstado) window.hidratarEstado(window.S);
          // La migración y auto-sanación de tarjetas de crédito ahora vive en
          // tcNormalizarTarjetas(), que se ejecuta en cada refresh() — no hace
          // falta un parche puntual aquí.
        }
        // FIX: fijar acá
        // la base de comparación del chequeo "¿cambió algo de verdad?" — se
        // recalcula con JSON.stringify(window.S) (no con el payload crudo
        // de la nube) para que compare exactamente igual que el próximo
        // save(), sin falsos positivos por orden de claves distinto entre
        // el objeto por defecto de S y el JSON que vino de la nube.
        window._lastSavedPayload = JSON.stringify(window.S);
        return estado;
      } catch(e) {
        console.error('[Sync] Error al parsear datos de la nube:', e);
        return 'parse-error';
      }
    } else {
      console.warn('[Sync] _applyCloudData: snap.exists()=' + snap.exists() + ' — sin datos en nube.');
      return 'nodoc';
    }
  }

  function _payloadEsVacio(plano) {
    try { const o = JSON.parse(plano); return !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === 0; } catch(_) { return false; }
  }

  // Otro dispositivo borró todo: se bloquea el guardado de inmediato (lo que hay aquí ya no es la verdad), se borran también los
  // respaldos de ESTE equipo (el que borró limpió los suyos y los de la nube) y se recarga, que es lo que hace el dispositivo que borró.
  // No se guarda copia de lo local: se pidió borrar TODO. Los snapshots repetidos del mismo borrado no lo repiten.
  let _adoptandoBorrado = false;
  function _adoptarBorradoRemoto(ts) {
    if(_adoptandoBorrado) return;
    _adoptandoBorrado = true;
    window._dataLoaded = false;
    clearTimeout(window._syncConfirmTimer);
    window._lastSavedAt = ts;
    try { localStorage.setItem('mf_lastSavedAt', String(ts)); } catch(_) {}
    if(window.toast) window.toast('Se borraron todos los datos desde otro dispositivo. Recargando…', 'warn', 4000);
    const espera = ms => new Promise(r => setTimeout(r, ms));
    const limpieza = Promise.resolve().then(() => window._firebaseRespaldos && window._firebaseRespaldos.borrarTodos()).catch(() => {});
    Promise.all([espera(1200), Promise.race([limpieza, espera(3000)])]).then(() => location.reload());
  }

  // FIX — la nube se pisaba con el estado por defecto tras
  // borrar el storage del navegador (DevTools > Application). Causa: con la
  // caché de Firestore vacía o inconsistente, el listener puede decir "no hay
  // documento" — y _finishFirstLoad() lo tomaba como una carga válida:
  // marcaba _dataLoaded=true con S todavía por defecto y guardaba encima. Ese
  // setDoc no usa merge, así que reemplaza el documento completo, y una vez
  // encolado en el SDK no se cancela.
  // Ojo: NO alcanza con exigir que el evento venga del servidor
  // (fromCache=false). Se vio en consola un evento fromCache=false con
  // exists()=false para un documento que SÍ existía en Firestore (caché local
  // inconsistente tras "Clear site data"). Por eso "sin documento" nunca se
  // cree tal cual: se verifica con una lectura directa al servidor
  // (_verificarSinDocumento) antes de permitir guardar.
  // Único veredicto confiable por sí solo: un payload leído bien.
  function _cargaConfiable(estado) {
    return estado === 'applied';
  }

  // Lectura autoritativa del documento: una transacción de solo lectura hace
  // un BatchGetDocuments directo al servidor — no pasa por la caché local ni
  // por el "target" del listener (que es lo que puede estar inconsistente).
  async function _leerDocEnServidor() {
    const {db, doc, runTransaction} = window._firebase || {};
    if(typeof runTransaction !== 'function') {
      return {ok:false, error:'runTransaction no está expuesto (actualizar firebase-init.js)'};
    }
    if(!window._firebaseUser) return {ok:false, error:'sin usuario'};
    try {
      const ref = doc(db, 'usuarios', window._firebaseUser.uid, 'data', 'finanzas');
      const snap = await runTransaction(db, tx => tx.get(ref));
      return {ok:true, snap: await _decodificarSnap(snap)};
    } catch(e) {
      return {ok:false, error:e};
    }
  }

  // Se llama cuando el listener dice "sin documento" / "payload vacío".
  // Solo se habilita el guardado con lo que diga el servidor de verdad:
  //  · existe  → se aplica lo que trae (aunque el listener dijera lo contrario)
  //  · no existe → usuario realmente nuevo: se puede guardar
  //  · no se pudo verificar (offline, error) → sigue en modo lectura
  let _verificandoSinDoc = false;
  // Primera carga mostrada con la copia de ESTE dispositivo (ver _pintarDesdeCache): la app se ve pero sigue inerte y sin guardar hasta que
  // el servidor confirme. _inicioCompleto: ya se hizo todo lo que va tras una carga confirmada (oyentes, vencimientos, snapshot diario…).
  // _oyentesListos: _initEventListeners ya se llamó en esta carga. Se reinician en cada _firebaseLoadData.
  let _pintadoDesdeCache = false, _inicioCompleto = false, _oyentesListos = false;
  async function _verificarSinDocumento() {
    const res = await _leerDocEnServidor();
    if(window._dataLoaded) return; // mientras tanto llegó una carga confiable
    if(!res.ok) {
      console.warn('[Sync] No se pudo verificar el documento en el servidor — sigue en modo lectura:', res.error);
      return;
    }
    if(res.snap.exists()) {
      console.log('[Sync] Verificación: el documento SÍ existe en el servidor — aplicando sus datos.');
      const estado = _applyCloudData(res.snap);
      if(estado === 'parse-error') return; // payload ilegible: nunca guardar encima
    } else {
      console.log('[Sync] Verificación: el servidor confirma que no hay documento (usuario nuevo).');
    }
    window._dataLoaded = true;
    clearTimeout(window._syncConfirmTimer);
    (window.S&&window.S.subcuentas||[]).forEach(c=>{ window.Ui.emitir('materializar-intereses', c); }); window.Ui.emitir('liquidar-rendimientos');
    load(); refresh();
    if(window.applyModulos) applyModulos();
    _cerrarPrimeraCarga();
    setSyncStatus('ok', 'Sincronizado con Firebase');
  }

  // Aviso de "modo lectura": solo si de verdad no llegó la confirmación.
  function _avisarSinConfirmar() {
    if(window._dataLoaded) return; // ya se confirmó: nada que avisar
    setSyncStatus('error', 'Sin confirmar con la nube — no se guarda nada por ahora');
    if(typeof toast === 'function') toast('No se pudo confirmar tus datos con la nube. Los cambios no se guardarán hasta reconectar (si sigue así, recarga la página).', 'err', 8000);
  }

  // Finaliza la primera carga: muestra la app e inicializa la UI
  // `confiable=false` pinta la app en modo lectura: S puede seguir en sus
  // valores por defecto, así que nada se guarda hasta que el servidor confirme
  // (ver _cargaConfiable). Si el listener murió por error, hay que recargar.
  function _finishFirstLoad(confiable) {
    window._primerPintadoHecho = true;
    if(typeof window.terminarEsqueletoInicio === 'function') window.terminarEsqueletoInicio();
    ocultarPantallaCarga();
    // PROTECCIÓN: marcar que los datos ya se cargaron correctamente.
    // _firebaseSaveToCloud no guardará nada hasta que esta bandera esté activa.
    window._dataLoaded = !!confiable;
    _initAppUI();
    // Snapshot diario: guardar patrimonio del día aunque no haya otros cambios.
    // Esto llena la gráfica de patrimonio sin que el usuario tenga que hacer nada.
    if(confiable && typeof snapshotPatrimonio === 'function'){
      snapshotPatrimonio();
      if(typeof window._firebaseSaveToCloud === 'function') window._firebaseSaveToCloud();
    }
    // Resumen de cierre de mes: detectar si cambió el mes desde la última apertura
    _checkCierreMes();
    if(confiable) {
      _inicioCompleto = true;
      setSyncStatus('ok', 'Sincronizado con Firebase');
    } else {
      // Con la caché vacía el PRIMER evento siempre es de caché y sin datos;
      // lo normal es que el servidor confirme en menos de un segundo. Solo si
      // pasa mucho tiempo sin confirmación se avisa (ver _avisarSinConfirmar).
      setSyncStatus('syncing', 'Conectando con la nube…');
      clearTimeout(window._syncConfirmTimer);
      window._syncConfirmTimer = setTimeout(_avisarSinConfirmar, 8000);
    }
    // Notificar a módulos inline que los datos están listos.
    // Los scripts inline no pueden sobrescribir window._firebaseLoadData de forma confiable
    // porque este módulo (type="module") se ejecuta DESPUÉS que ellos, sobreescribiendo
    // cualquier wrapper que hayan puesto. El evento 'appDataLoaded' es el canal correcto.
    window.dispatchEvent(new CustomEvent('appDataLoaded'));
  }

  // Primera carga con la copia de ESTE dispositivo: se pinta ya (en vez de esperar al servidor) pero la app sigue inerte y sin guardar
  // (_dataLoaded=false) hasta que el servidor confirme, así nada se edita sobre datos que la confirmación después pisaría. Lo que hoy ocurre
  // tras una carga confirmada (oyentes, vencimientos de CDT, snapshot diario, resumen de cierre, 'appDataLoaded') sigue ocurriendo tras la
  // confirmación, en _cerrarPrimeraCarga: solo se adelanta lo visual. Solo se usa si la copia trae un payload bien leído; con la copia vacía
  // o ilegible se espera al servidor, con el esqueleto, como siempre.
  function _pintarDesdeCache() {
    window._primerPintadoHecho = true;
    _pintadoDesdeCache = true;
    window._dataLoaded = false;
    if(typeof window.terminarEsqueletoInicio === 'function') window.terminarEsqueletoInicio(true);
    ocultarPantallaCarga();
    _pintarApp();
    setSyncStatus('syncing', 'Sincronizando con la nube…');
  }

  // Ya se puede guardar con datos confirmados (el servidor respondió con un payload bien leído, la verificación del servidor lo dio por
  // válido, o se agotó la espera sin conexión): hace una sola vez lo que va tras la primera carga confirmada.
  function _cerrarPrimeraCarga() {
    if(_inicioCompleto) return;
    _inicioCompleto = true;
    if(typeof window.liberarAppInerte === 'function') window.liberarAppInerte();
    if(!_oyentesListos) _runWhenEventListenersReady();
    if(typeof snapshotPatrimonio === 'function') {
      snapshotPatrimonio();
      if(typeof window._firebaseSaveToCloud === 'function') window._firebaseSaveToCloud();
    }
    _checkCierreMes();
    setSyncStatus('ok', 'Sincronizado con Firebase');
    if(_pintadoDesdeCache) { _pintadoDesdeCache = false; window.dispatchEvent(new CustomEvent('appDataLoaded')); }
  }

  // El servidor respondió pero sin un payload confiable (sin documento, vacío o ilegible) tras pintar con la copia: se queda en modo
  // lectura, como una primera carga no confiable (ver _finishFirstLoad), y la app vuelve a aceptar toques.
  function _modoLecturaTrasCache() {
    if(typeof window.liberarAppInerte === 'function') window.liberarAppInerte();
    if(!_oyentesListos) _runWhenEventListenersReady();
    setSyncStatus('syncing', 'Conectando con la nube…');
    clearTimeout(window._syncConfirmTimer);
    window._syncConfirmTimer = setTimeout(_avisarSinConfirmar, 8000);
    if(_pintadoDesdeCache) { _pintadoDesdeCache = false; window.dispatchEvent(new CustomEvent('appDataLoaded')); }
  }

  // ── Resumen de cierre de mes ─────────────────────────────────────────────
  function _checkCierreMes(){
    if(!window.S || !window._dataLoaded) return;
    const mesHoy = typeof mesActual === 'function' ? mesActual() : '';
    if(!mesHoy) return;
    const ultimoMesVisto = window.S._ultimoMesVisto || '';
    // Guardar el mes actual para la próxima apertura
    window.S._ultimoMesVisto = mesHoy;
    // Solo mostrar resumen si había un mes anterior registrado y es diferente al actual
    if(!ultimoMesVisto || ultimoMesVisto === mesHoy) return;
    // Calcular datos del mes que acaba de cerrar
    const fmt = window.fmt; // núcleo (el núcleo): si hay window.S, fmt ya existe
    const S = window.S;
    const mesK = ultimoMesVisto;
    const totalGastos = Periodo.gastosDelMes(mesK).total;
    // Patrimonio al cierre (último registro del mes anterior en el historial)
    const historial = S.patrimonioHistorial || [];
    const snapMes = [...historial].filter(h=>(h.fecha||'').startsWith(mesK)).pop();
    const patrimonioMes = snapMes ? snapMes.valor : null;
    const [anioM, mesM] = mesK.split('-').map(Number);
    const nombreMes = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'][mesM-1];
    // Construir mensaje
    let lineas = [`<b>Resumen de ${nombreMes} ${anioM}</b>`];
    if(patrimonioMes != null) lineas.push(`Patrimonio al cierre: <b>${fmt(patrimonioMes)}</b>`);
    if(totalGastos > 0) lineas.push(`Total gastado: <b>${fmt(totalGastos)}</b>`);
    else lineas.push('Sin gastos registrados ese mes.');
    if(typeof toast === 'function') toast(raw(lineas.join('<br>')), 'info', 7000)   // marcado deliberado (<b>/<br>); fmt() y los nombres de mes no llevan texto libre;
  }

  // ── Login con Google ──────────────────────────────────────────────────────
  // Guard de doble ejecución: el doble popup por doble clic/
  // doble tap mientras el primero seguía abierto ya lo cubre el bloqueo
  // genérico de Events.dispatch (js/core/events.js) — cualquier handler
  // async queda bloqueado en su propio elemento hasta que su promesa
  // resuelve, así que no hace falta repetir esa lógica acá.
  // Lo que Events NO puede saber es esto: si la pantalla #fb-login-screen
  // alcanza a quedar visible un instante después de un login exitoso
  // (onAuthStateChanged/DOM aún resolviendo) con el botón ya habilitado de
  // antes, un clic ahí repetiría el signIn aunque ya hubiera una sesión
  // activa — por eso el corte por `window._firebaseUser` sigue siendo local.
  // Entre que el popup de Google termina y onAuthStateChanged fija `_firebaseUser` pueden pasar varios segundos en un celular lento.
  // En ese rato la promesa de signInWithPopup ya resolvió (Events deja libre el botón) y la pantalla de login seguía visible y tocable:
  // un segundo toque abría otra ventana de Google. Por eso se bloquea con una marca propia y, desde el primer toque, se muestra la
  // pantalla de carga en lugar de la de login (si el popup se cancela o falla se vuelve a la de login).
  let _signInEnCurso = false;
  let _intentoSignIn = 0;       // cada toque válido es un intento: uno viejo que termina tarde (p. ej. cancelled-popup-request) no debe deshacer el nuevo
  let _cancelarTimer = null;
  let _regresoTimer = null;
  // Si se cierra la ventana de Google, Firebase tarda 8 a 18 s en enterarse. Pero la app sí nota que la persona VOLVIÓ a ella (la pestaña
  // vuelve a ser visible o la ventana recupera el foco): si pasado un margen sigue sin llegar la sesión, se regresa sola al login. El margen
  // da tiempo a que llegue la sesión cuando el inicio SÍ funcionó (en un celular lento puede tardar varios segundos).
  const MARGEN_TRAS_REGRESO_MS = 4000;
  function _alRegresarDeGoogle() {
    if(document.visibilityState === 'hidden' || !_signInEnCurso || window._firebaseUser) return;
    if(_regresoTimer) clearTimeout(_regresoTimer);
    _regresoTimer = setTimeout(() => { _regresoTimer = null; if(_signInEnCurso && !window._firebaseUser) window._cancelarInicioSesion(); }, MARGEN_TRAS_REGRESO_MS);
  }
  document.addEventListener('visibilitychange', _alRegresarDeGoogle);
  window.addEventListener('focus', _alRegresarDeGoogle);
  function _pantallaIniciandoSesion(activa) {
    if(!activa && _regresoTimer) { clearTimeout(_regresoTimer); _regresoTimer = null; }
    if(activa) mostrarPantallaCarga(); else mostrarPantallaLogin();
    // «Cancelar»: Firebase tarda varios segundos en notar que se cerró el popup (sondea la ventana cada 8 s); pasados 3 s sin sesión el
    // botón deja volver al login de inmediato. Se oculta al soltar el inicio y firebase-init.js lo oculta cuando llega la sesión.
    const cancelar = document.querySelector('[data-action="authgate:cancelarInicio"]');
    if(_cancelarTimer) { clearTimeout(_cancelarTimer); _cancelarTimer = null; }
    if(cancelar) {
      cancelar.hidden = true;
      if(activa) _cancelarTimer = setTimeout(() => { _cancelarTimer = null; if(_signInEnCurso && !window._firebaseUser) cancelar.hidden = false; }, 3000);
    }
  }
  function _soltarSignIn() {
    _signInEnCurso = false;
    _intentoSignIn++;           // lo que el intento anterior haga después (resolver o fallar) ya no cuenta
    if(!window._firebaseUser) _pantallaIniciandoSesion(false);
  }
  window._cancelarInicioSesion = function() {
    if(window._firebaseUser) return;
    _soltarSignIn();
  };
  // El handler vuelve DE INMEDIATO y el popup sigue por su cuenta (_completarSignIn, sin await): Events deja bloqueado el elemento mientras la
  // promesa de un handler siga pendiente, y Firebase tarda hasta ~18 s en notar que se cerró el popup; con await, tras «Cancelar» el botón
  // de Google seguía sin responder. Los toques dobles ya los frenan _signInEnCurso y la pantalla de carga.
  window._firebaseSignIn = function() {
    if(!window._firebase) return;
    if(window._firebaseUser || _signInEnCurso) return; // ya hay sesión, o un inicio de sesión en marcha: ignora los toques
    _signInEnCurso = true;
    const mio = ++_intentoSignIn;
    _pantallaIniciandoSesion(true);
    _completarSignIn(mio);
  };
  async function _completarSignIn(mio) {
    const {auth, provider, signInWithPopup, popupResolver} = window._firebase;
    try {
      // popupResolver explícito: si esta carga arrancó sin resolver (ver
      // firebase-init.js, mf_auth_hint), es lo que carga el iframe recién acá.
      await signInWithPopup(auth, provider, popupResolver);
      if(mio !== _intentoSignIn) return;   // se canceló a mano mientras tanto: si la sesión llegó igual, onAuthStateChanged se encarga
      // onAuthStateChanged se encarga del resto; mientras tanto sigue la pantalla de carga y el bloqueo.
      // Red de seguridad: si en 20 s no apareció la sesión, se libera todo para poder reintentar.
      setTimeout(() => { if(mio === _intentoSignIn && !window._firebaseUser) _soltarSignIn(); }, 20000);
    } catch(e) {
      if(mio !== _intentoSignIn) return;   // intento cancelado o reemplazado por otro: su error ya no importa (ni se avisa)
      _soltarSignIn();
      if(e.code !== 'auth/popup-closed-by-user') {
        console.error('Error al iniciar sesión:', e.code, e.message);
        // Mensaje claro para el usuario según el tipo de error — el mensaje crudo de
        // Firebase (ej. "Firebase: Error (auth/internal-error).") no dice nada útil.
        const MENSAJES_AUTH = {
          'auth/popup-blocked': 'El navegador bloqueó la ventana de inicio de sesión. Revisa que no esté bloqueando pop-ups para este sitio e intenta de nuevo.',
          'auth/cancelled-popup-request': 'Se abrió más de una ventana de inicio de sesión a la vez. Intenta de nuevo.',
          'auth/network-request-failed': 'No hay conexión a internet. Revisa tu red e intenta de nuevo.',
          'auth/internal-error': 'No se pudo completar el inicio de sesión con Google. Intenta de nuevo en unos segundos.',
          'auth/unauthorized-domain': 'Este dominio no está autorizado para iniciar sesión. Contacta al administrador.',
        };
        const msg = MENSAJES_AUTH[e.code] || 'No se pudo iniciar sesión. Intenta de nuevo en unos segundos.';
        if(typeof toast === 'function') toast(msg, 'err', 5000);
      }
    }
  }


  // ── Cerrar sesión ─────────────────────────────────────────────────────────
  // FIX: entre confirmar y el location.reload() final había un
  // guardado a Firestore + el propio signOut(), todo async — nada bloqueaba
  // la app en esa ventana, así que se podía seguir navegando/editando datos
  // mientras tanto (efecto observado: "me puedo seguir moviendo unos
  // segundos"). Se reutiliza #fb-loading-screen (overlay de pantalla
  // completa que ya usa el arranque de la app, ver index.html) para
  // bloquear cualquier interacción hasta que la sesión termine de cerrarse.
  window._firebaseSignOut = async function() {
    const ok = await dialogo('Cerrar sesión', '¿Seguro que quieres salir? Tus datos quedan guardados en la nube.', 'Cerrar sesión', true);
    if(!ok) return;
    if(!window._firebase) return;
    mostrarPantallaCarga('Cerrando sesión…');
    // Cancelar cualquier guardado pendiente antes de salir para evitar
    // que un timer de debounce guarde datos vacíos o corruptos post-signout.
    // Ambos timers se exponen en window para que este módulo pueda cancelarlos.
    clearTimeout(window._debounceTimer);     // timer de debounceSave (script global)
    clearTimeout(window._firebaseSaveTimer);       // timer de _firebaseSaveToCloud (módulo Firebase)
    // Guardar una última vez de forma inmediata si hay datos válidos
    if(window._firebaseUser && window.S && window._dataLoaded) {
      // Sin red, el guardado final no puede llegar a la nube y cerrar sesión arriesga el último cambio: se avisa en vez de dejar la pantalla cargando.
      if(navigator.onLine === false) {
        ocultarPantallaCarga();
        if(typeof toast === 'function') toast('Sin conexión: conéctate para cerrar sesión (así no se pierde ningún cambio).', 'err', 6000);
        return;
      }
      try {
        const signOutTs = Date.now();
        try { localStorage.setItem('mf_lastSavedAt', String(signOutTs)); } catch(_){}
        // Con red mala la transacción puede quedarse esperando para siempre: pasado el tiempo se trata como fallo y se libera la pantalla.
        const r = await Promise.race([
          _escribirNube(await codificarPayload(JSON.stringify(window.S)), signOutTs, false),
          new Promise((_, rechazar) => setTimeout(() => rechazar(new Error('tiempo agotado al guardar')), 15000)),
        ]);
        if(!r.ok) {
          // Otro dispositivo guardó antes: se carga su versión (la local queda como copia tipo `conflicto`) y no se cierra la sesión todavía.
          await _resolverConflicto(r.snap, JSON.stringify(window.S));
          ocultarPantallaCarga();
          return;
        }
      } catch(e) {
        console.warn('Error en guardado final antes de cerrar sesión:', e);
        // No seguir con el cierre de sesión: si este guardado no llegó a Firestore,
        // cerrar sesión igual arriesga perder en silencio el último cambio financiero.
        ocultarPantallaCarga(); // no dejar la app bloqueada: no habrá reload en este camino
        if(typeof toast === 'function') toast('No se pudo guardar el último cambio en la nube. Revisa tu conexión e intenta cerrar sesión de nuevo.', 'err', 6000);
        return;
      }
    }
    // Cancelar el listener de tiempo real para evitar actualizaciones fantasma tras logout
    if(typeof _unsubscribeSnapshot === 'function') {
      _unsubscribeSnapshot();
      _unsubscribeSnapshot = null;
    }
    // window._firebaseCacheFallbackTimer ya no se crea en ningún lado (ver
    // _firebaseLoadData, docs/auditoria-tecnica.md #4) — esta línea queda
    // inofensiva a propósito (el `if` nunca entra) en vez de borrarla, para
    // no tocar código de limpieza de sesión sin necesidad real.
    if(window._firebaseCacheFallbackTimer) { clearTimeout(window._firebaseCacheFallbackTimer); window._firebaseCacheFallbackTimer = null; }
    // Bloquear futuros guardados limpiando el usuario ANTES del signOut
    window._dataLoaded = false;
    window._lastSavedAt = 0;
    window._firebaseUser = null;
    const {auth, signOut} = window._firebase;
    await signOut(auth);
    location.reload();
  };

  // ── Eliminar cuenta (borra todos los datos y cierra sesión) ────────────────
  window._abrirEliminarCuenta = function() {
    const input = document.getElementById('del-account-input');
    const btn = document.getElementById('del-account-confirm');
    input.value = '';
    btn.disabled = true;
    document.getElementById('del-account-overlay').classList.add('open');
    setTimeout(() => input.focus(), 50);
  };
  window._cerrarEliminarCuenta = function() {
    // FIX: mientras _firebaseDeleteAccount está en curso, esta misma
    // función se dispara al tocar "Cancelar" o al hacer clic fuera del
    // overlay (ver _wireDeleteAccountOverlay) — cerraba el overlay y dejaba
    // seguir navegando mientras el borrado seguía en Firestore en segundo
    // plano. El botón "Confirmar" ya se autobloquea vía Events.dispatch
    // (js/core/events.js) por ser un handler async, pero eso no cubre otros
    // elementos como este.
    if(window._firebaseDeleteAccountEnCurso) return;
    document.getElementById('del-account-overlay').classList.remove('open');
  };

  // Wiring del overlay "Eliminar cuenta" (docs/auditoria-tecnica.md #4,
  // paso 2 de la reestructuración de arranque). Este bloque corría a nivel
  // superior del módulo, tocando el DOM sin null-checks (`document.
  // getElementById('del-account-overlay').addEventListener(...)` directo).
  // Con este archivo cargando <script type="module"> sin `async`, eso era
  // seguro porque el navegador no lo ejecuta hasta terminar de parsear todo
  // el documento. Al pasar a `async` (mismo cambio ya hecho en
  // firebase-init.js) esa garantía desaparece: si el módulo llega a
  // ejecutar antes de que el parser llegue a estos elementos, cualquiera
  // de esos `getElementById(...)` devuelve `null` y el `.addEventListener`
  // encadenado tira un TypeError — que corta la ejecución del resto del
  // archivo completo, incluyendo el registro de Events('authgate',...) de
  // más abajo. Se envuelve con el mismo guard de document.readyState que
  // ya usa firebase-init.js, más null-checks por las dudas.
  function _wireDeleteAccountOverlay() {
    const overlay = document.getElementById('del-account-overlay');
    const input   = document.getElementById('del-account-input');
    const confirm = document.getElementById('del-account-confirm');
    if (overlay) {
      overlay.addEventListener('click', function(e){
        if(e.target === this) window._cerrarEliminarCuenta();
      });
    }
    if (input) {
      input.addEventListener('input', function(){
        if (confirm) confirm.disabled = (this.value.trim() !== 'ELIMINAR');
      });
      input.addEventListener('keydown', function(e){
        if(e.key === 'Enter' && this.value.trim() === 'ELIMINAR') window._firebaseDeleteAccount();
      });
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', _wireDeleteAccountOverlay, { once: true });
  } else {
    _wireDeleteAccountOverlay();
  }

  // Limpia todo el almacenamiento local propio de la app (claves 'mf_*')
  function _limpiarStorageLocal() {
    try {
      const keys = [];
      for(let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if(k && k.startsWith('mf_')) keys.push(k);
      }
      keys.forEach(k => localStorage.removeItem(k));
    } catch(_){}
    try { sessionStorage.clear(); } catch(_){}
  }

  window._firebaseDeleteAccount = async function() {
    const input = document.getElementById('del-account-input');
    if(input.value.trim() !== 'ELIMINAR') return;
    if(!window._firebase || !window._firebaseUser) return;
    // Con PIN activo, se vuelve a pedir antes de borrar la cuenta (mejora 13). Si se cancela no se toca nada.
    if(typeof window.pedirPinAntesDe === 'function' && !(await window.pedirPinAntesDe('Para eliminar tu cuenta y todos tus datos'))) return;

    // FIX: antes se podía cancelar el overlay (botón "Cancelar"
    // o clic afuera) mientras el borrado seguía en curso en segundo plano —
    // ver el guard equivalente en _cerrarEliminarCuenta más arriba.
    window._firebaseDeleteAccountEnCurso = true;

    const btn = document.getElementById('del-account-confirm');
    const textoOriginal = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Eliminando…';

    const {auth, db, doc, deleteDoc, deleteUser, reauthenticateWithPopup, provider, popupResolver, signOut} = window._firebase;
    const uid = window._firebaseUser.uid;

    // Volver a pedir el acceso con Google ANTES de borrar nada y lo más cerca posible del toque: el navegador solo deja abrir la ventana
    // si viene de un gesto reciente (después de borrar datos y esperar la red la bloquea: auth/popup-blocked) y, si fallara a medias,
    // la cuenta quedaba sin datos pero con sesión. Firebase pide acceso reciente (unos minutos) para borrar la cuenta.
    try {
      const ultimo = Date.parse(auth.currentUser?.metadata?.lastSignInTime || '') || 0;
      if(Date.now() - ultimo > 4 * 60 * 1000) await reauthenticateWithPopup(auth.currentUser, provider, popupResolver);
    } catch(e0) {
      window._firebaseDeleteAccountEnCurso = false;
      btn.disabled = false;
      btn.textContent = textoOriginal;
      const MSJ = {
        'auth/popup-blocked': 'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes de este sitio e intenta de nuevo. No se borró nada.',
        'auth/popup-closed-by-user': 'Cerraste la ventana de Google. No se borró nada.',
        'auth/cancelled-popup-request': 'Cerraste la ventana de Google. No se borró nada.',
        'auth/user-mismatch': 'Elige la misma cuenta de Google con la que entraste. No se borró nada.',
      };
      if(typeof toast === 'function') toast(MSJ[e0 && e0.code] || 'No se pudo confirmar tu identidad con Google. No se borró nada.', 'err', 6000);
      return;
    }

    // Cancelar guardados/listeners pendientes para que nada reescriba datos a mitad de la eliminación
    clearTimeout(window._debounceTimer);
    clearTimeout(window._firebaseSaveTimer);
    if(typeof _unsubscribeSnapshot === 'function') {
      _unsubscribeSnapshot();
      _unsubscribeSnapshot = null;
    }
    // Ver nota equivalente en _firebaseSignOut — código de limpieza inofensivo,
    // dejado a propósito.
    if(window._firebaseCacheFallbackTimer) { clearTimeout(window._firebaseCacheFallbackTimer); window._firebaseCacheFallbackTimer = null; }
    window._dataLoaded = false;

    try {
      // 0) Borrar los respaldos automáticos (nube y equipo): son datos del usuario y, sin cuenta, quedarían huérfanos (nunca lanza).
      try { await window._firebaseRespaldos.borrarTodos(); } catch(_) {}
      // 1) Borrar el documento de datos en Firestore
      await deleteDoc(doc(db, 'usuarios', uid, 'data', 'finanzas'));
      // 2) Borrar el usuario de Firebase Auth
      await deleteUser(auth.currentUser);
    } catch(e) {
      // Si Firebase exige un login reciente para borrar la cuenta, se re-autentica y se reintenta
      if(e && e.code === 'auth/requires-recent-login') {
        try {
          await reauthenticateWithPopup(auth.currentUser, provider, popupResolver);
          await deleteDoc(doc(db, 'usuarios', uid, 'data', 'finanzas'));
          await deleteUser(auth.currentUser);
        } catch(e2) {
          window._firebaseDeleteAccountEnCurso = false;
          btn.disabled = false;
          btn.textContent = textoOriginal;
          if(typeof toast === 'function') toast('No se pudo eliminar la cuenta: ' + (e2.message || e2), 'err');
          return;
        }
      } else {
        window._firebaseDeleteAccountEnCurso = false;
        btn.disabled = false;
        btn.textContent = textoOriginal;
        if(typeof toast === 'function') toast('No se pudo eliminar la cuenta: ' + (e.message || e), 'err');
        return;
      }
    }

    // 3) Limpiar todo rastro local y cerrar sesión
    window._lastSavedAt = 0;
    window._firebaseUser = null;
    _limpiarStorageLocal();
    try { await signOut(auth); } catch(_){}
    location.reload();
  };

  // Registro bajo Events (docs/auditoria-tecnica.md #1): estas tres funciones
  // son núcleo de sesión (compartidas más allá de una sola pantalla), pero los
  // botones que las disparan sí son exclusivos de esta pantalla de login/
  // eliminar-cuenta — mismo criterio ya usado con config:signOut, que también
  // envuelve una función de auth compartida bajo el namespace del botón que
  // la llama, no de dónde vive la función.
  //
  // Con reintento (docs/auditoria-tecnica.md #4, paso 2): `Events` lo define
  // js/core/events.js, un <script> clásico. El guard `typeof Events !==
  // 'undefined'` ya existía porque en algún momento este archivo podía
  // ejecutar antes de que events.js cargara — pero antes, sin `async`, el
  // navegador garantizaba que TODO el JS clásico (incluyendo events.js) ya
  // había corrido antes de que este módulo arrancara, así que el guard
  // nunca fallaba en la práctica. Con `async`, esa garantía ya no existe: si
  // falla el guard, antes simplemente no se registraba nada y quedaba así
  // para siempre (el botón de login se habilitaba solo por el timeout de
  // 8s de firebase-init.js, pero sin listener real detrás — clickearlo no
  // hacía nada). Mismo patrón de reintento que ya usa este mismo archivo
  // para el overlay de eliminar cuenta, y que ya usa pin-bio.js para su
  // propio hook de refresh().
  function _registrarEventosAuthgate() {
    Events.registerAll('authgate', {
      signIn: window._firebaseSignIn,
      cancelarInicio: window._cancelarInicioSesion,
      cerrarEliminarCuenta: window._cerrarEliminarCuenta,
      eliminarCuenta: window._firebaseDeleteAccount,
    });
    // Confirmado: ya se puede usar el botón de login (ver el timeout de
    // seguridad en el bloque de arriba, junto a onAuthStateChanged).
    window._authgateReady = true;
    clearTimeout(window._authgateReadyTimeout);
    document.querySelectorAll('[data-action^="authgate:"]').forEach(function(b){ b.disabled = false; });
  }
  // Events se importa de events.js (carga antes que este archivo): se registra de una vez, sin esperas.
  _registrarEventosAuthgate();
