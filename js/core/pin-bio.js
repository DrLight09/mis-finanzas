// Sistema de PIN + biometría (WebAuthn) — extraído de index.html (era
// <script type="module"> inline). Ver auditoria-tecnica.md #2.
//
// Lo carga js/main.js al final (con el núcleo ya evaluado): importa lo que usa y no espera a nadie con waitFor ni reintentos.
import { Events } from './events.js';
import { Refresh } from './refresh.js';
import { dialogo, toast } from './dialogos.js';
import { mostrarPantallaCarga, ocultarPantallaCarga } from './pantallas-arranque.js';
import { pinCoincide, pinDebil, leerPin, borrarPin, guardarPinNuevo, bloqueoRestanteMs, limpiarFallos, registrarFallo } from './pin-seguridad.js';
import { huellaDisponible, huellaRegistrar, huellaAutenticar, huellaActivada, huellaMarcar, huellaCredencial, huellaBorrar } from './pin-huella.js';
// El hook a refresh() ya no es un wrap de window.refresh: se registra con Refresh.registrar() (js/core/refresh.js), esperando a que exista.

/* ================================================================
   PIN + BIOMETRÍA — Sistema de bloqueo con PIN de 4 dígitos y
   soporte opcional para WebAuthn (huella dactilar / Face ID).
   Punto de entrada: window._pinGate() llamado por onAuthStateChanged.
   ================================================================ */
(function() {
  const AUTOBLOQUEO_MS = 2 * 60 * 1000; // con la app en segundo plano más de esto, al volver se pide el PIN otra vez
  // Una petición de huella ya entregada al sistema NO se puede retirar por código (en Android la hoja sigue saliendo aunque se aborte la
  // señal). Por eso, tras cancelar una huella, el PIN no entra hasta que pase este margen: la hoja que aún pueda aparecer sale mientras
  // la pantalla del PIN sigue a la vista, nunca encima de la app ya abierta.
  const MARGEN_TRAS_HUELLA_MS = 800;

  let _pinBuf  = '';
  let _envioPendiente = false;     // el 4.º dígito ya se escribió y el PIN se valida en 80 ms: en ese hueco no se debe pedir la huella
  let _pinMode = 'unlock'; // 'unlock' | 'set-new' | 'confirm-new' | 'verify' (confirmar una acción destructiva)
  let _verifyResolve = null; // promesa pendiente de window._pinVerificar()
  let _pinTemp = '';
  let _subBase = 'Mis Finanzas';   // subtítulo normal de la pantalla del PIN (se restaura al terminar un bloqueo)
  let _lockTimer = null;           // cuenta regresiva del bloqueo por intentos
  let _relock = false;             // la pantalla del PIN es un re-bloqueo (la app ya estaba cargada): al desbloquear solo se cierra
  let _bioCtl = null;              // AbortController de la huella que está esperando (null = ninguna)
  let _bioTimer = null;            // temporizador del disparo automático de la huella (justo tras abrir la pantalla del PIN)
  let _bioAutomatica = false;      // el próximo disparo de la huella lo pide la app al abrir la pantalla (no un toque): si falla, no se pinta en rojo
  let _bioCanceladaEn = 0;         // instante (ms) en que se canceló por última vez una petición de huella ya lanzada
  let _prearranque = false;        // la pantalla del PIN se abrió al cargar la página, sin esperar a que Firebase confirme la sesión
  let _desbloqueadoAntes = false;  // el PIN o la huella ganaron ANTES de que Firebase confirmara la sesión: la app arranca al confirmarla


  // La huella y el PIN compiten por desbloquear. Cuando gana uno, el otro se CANCELA de verdad: sin esto la petición WebAuthn
  // (60 s de espera) seguía viva, el sistema pedía la huella ya dentro de la app y, si terminaba, volvía a lanzar la app.
  function _pantallaPinAbierta(modo) {
    const pantalla = document.getElementById('pin-screen');
    return !!(pantalla && pantalla.classList.contains('open') && _pinMode === modo);
  }
  function _cancelarBio() {
    if(_bioTimer) { clearTimeout(_bioTimer); _bioTimer = null; }
    const ctl = _bioCtl;
    _bioCtl = null;                       // primero se suelta: el catch de la huella ve que fue cancelada a propósito y no la trata como error
    if(ctl) { _bioCanceladaEn = Date.now(); try { ctl.abort(); } catch(e) {} }
  }
  function _programarBio() {              // disparo automático de la huella al abrir la pantalla del PIN
    if(_bioTimer) clearTimeout(_bioTimer);
    _bioTimer = setTimeout(() => {
      _bioTimer = null;
      if(_pinBuf.length > 0 || _envioPendiente) return;   // la persona ya empezó a escribir el PIN: eligió el PIN, no se le pone la huella encima
      _bioAutomatica = true;
      window._pinBioTrigger();
    }, 50);   // 50 ms: que la pantalla del PIN alcance a pintarse antes de la hoja de la huella
  }

  // ── UI ───────────────────────────────────────────────────────────
  function _showPin(mode, title, sub) {
    if(mode !== 'unlock') _cancelarBio();
    _pinMode = mode;
    _pinBuf  = '';
    document.getElementById('pin-title').textContent = title||'Ingresa tu PIN';
    _subBase = sub || 'Mis Finanzas';
    document.getElementById('pin-sub').textContent   = _subBase;
    document.getElementById('pin-forgot-btn').style.display = mode==='unlock' ? '' : 'none';
    const cancelBtn = document.getElementById('pin-cancel-btn');
    if(cancelBtn) cancelBtn.style.display = mode==='verify' ? '' : 'none';
    // Confirmar una acción puede pedirse con un overlay encima (p. ej. «Eliminar cuenta»): el PIN va por delante de todo.
    document.getElementById('pin-screen').classList.toggle('pin-verificar', mode==='verify');
    _dots();
    document.getElementById('pin-screen').classList.add('open');
    _avisoBloqueo();
    // Mostrar botón biométrico sólo en modo unlock si está habilitado y hay PIN
    const bioBtn = document.getElementById('pin-bio-btn');
    if(bioBtn) {
      const showBio = mode==='unlock' && huellaActivada() && huellaCredencial() && huellaDisponible();
      bioBtn.style.display = showBio ? 'flex' : 'none';
      if(showBio) _updateBioLabel();
    }
  }
  function _hidePin() {
    _cancelarBio();
    if(_lockTimer) { clearInterval(_lockTimer); _lockTimer = null; }
    document.getElementById('pin-screen').classList.remove('open', 'pin-verificar');
    _setBioState('idle');
  }
  function _dots(err) {
    for(let i=0;i<4;i++){
      const d=document.getElementById('pd'+i);
      d.classList.toggle('filled', i<_pinBuf.length);
      d.classList.toggle('error', !!err);
    }
  }
  function _shake() {
    _dots(true);
    setTimeout(()=>{ _pinBuf=''; _dots(false); }, 430);
  }

  // ── Estado visual del botón biométrico ───────────────────────────
  function _setBioState(state) {
    const icon  = document.getElementById('pin-bio-icon');
    const label = document.getElementById('pin-bio-label');
    if(!icon||!label) return;
    icon.className  = 'pin-bio-icon' + (state!=='idle' ? ' '+state : '');
    if(state==='scanning') {
      icon.style.animation = 'bioScan .8s ease-in-out infinite';
      label.textContent = 'Verificando…';
    } else if(state==='success') {
      icon.style.animation = '';
      label.textContent = '¡Listo!';
    } else if(state==='error') {
      icon.style.animation = '';
      label.textContent = 'Intenta de nuevo';
      setTimeout(()=>_setBioState('idle'), 2000);
    } else {
      icon.style.animation = '';
      _updateBioLabel();
    }
  }
  function _updateBioLabel() {
    const label = document.getElementById('pin-bio-label');
    if(!label) return;
    // Intentar detectar si es Face ID o huella (heurística por plataforma)
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    label.textContent = isIOS ? 'Face ID / Huella' : 'Usar huella';
  }

  // Bloqueo por intentos: mientras dura, el teclado no escribe y el subtítulo cuenta hacia atrás.
  function _avisoBloqueo() {
    const sub = document.getElementById('pin-sub');
    if(!sub) return;
    const ms = bloqueoRestanteMs();
    if(ms > 0 && _pinMode !== 'set-new' && _pinMode !== 'confirm-new') {
      const s = Math.ceil(ms / 1000);
      sub.textContent = 'Demasiados intentos. Intenta en ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      if(!_lockTimer) _lockTimer = setInterval(_avisoBloqueo, 1000);
    } else {
      if(_lockTimer) { clearInterval(_lockTimer); _lockTimer = null; }
      sub.textContent = _subBase;
    }
  }
  function _bloqueado() { return (_pinMode === 'unlock' || _pinMode === 'verify') && bloqueoRestanteMs() > 0; }
  // Desbloqueo correcto (PIN o huella): se borran los fallos y, si era un re-bloqueo, la app ya está cargada.
  function _alDesbloquear() {
    if(!_pantallaPinAbierta('unlock')) return;   // ya se desbloqueó (por el PIN o por la huella): no repetir ni lanzar la app dos veces
    _cancelarBio();
    limpiarFallos();
    _hidePin();
    if(_relock) { _relock = false; return; }
    if(_prearranque && !window._firebaseUser) {
      // Se desbloqueó antes de que Firebase confirmara la sesión: _firebaseLoadData no puede arrancar todavía. Se muestra la pantalla de
      // carga y _pinGate() (que Firebase llama al confirmar la sesión) lanza la app.
      _prearranque = false;
      _desbloqueadoAntes = true;
      mostrarPantallaCarga();
      return;
    }
    _prearranque = false;
    _launchApp();
  }

  // ── Teclado ───────────────────────────────────────────────────────
  window._pinKey = function(d) {
    if(_bloqueado()) return;
    if(_pinBuf.length>=4) return;
    // Escribir el PIN es elegir el PIN: la huella que espere se cancela con el PRIMER dígito (no con el último, cuando ya sería tarde).
    if(_pinMode==='unlock' && (_bioCtl || _bioTimer)) { _cancelarBio(); _setBioState('idle'); }
    _pinBuf += d;
    _dots();
    if(_pinBuf.length===4) { _envioPendiente = true; setTimeout(_submit, 80); }
  };
  window._pinDel = function() {
    if(_pinBuf.length>0){ _pinBuf=_pinBuf.slice(0,-1); _dots(); }
  };

  // Teclado del computador: dígitos (fila superior y teclado numérico) escriben el PIN, Retroceso borra un dígito y Escape
  // cancela una confirmación. Solo actúa con la pantalla del PIN abierta y sin el mini-diálogo encima.
  document.addEventListener('keydown', function(e) {
    const pantalla = document.getElementById('pin-screen');
    if(!pantalla || !pantalla.classList.contains('open')) return;
    const dlg = document.getElementById('pin-dialog');
    if(dlg && dlg.style.display === 'flex') return;
    if(e.ctrlKey || e.metaKey || e.altKey) return;
    if(/^[0-9]$/.test(e.key)) { e.preventDefault(); window._pinKey(e.key); }
    else if(e.key === 'Backspace') { e.preventDefault(); window._pinDel(); }
    else if(e.key === 'Escape' && _pinMode === 'verify') { e.preventDefault(); window._pinCancelar(); }
  });

  // ── Confirmar una acción destructiva con el PIN ──────────────────
  // Devuelve una promesa: true si se escribió el PIN correcto; false si se canceló (botón o Escape). Con PIN incorrecto la
  // pantalla se sacude y se puede reintentar o cancelar: la acción solo sigue con true. Sin PIN activo devuelve true
  // enseguida (todo se comporta como antes). Las acciones lo llaman vía pedirPinAntesDe() (js/core/utilidades-ui.js).
  window._pinVerificar = function(motivo) {
    return new Promise(res => {
      if(!leerPin()) { res(true); return; }
      if(_verifyResolve) { res(false); return; } // ya hay una confirmación abierta
      _verifyResolve = res;
      _showPin('verify', 'Confirma con tu PIN', motivo || 'Esta acción borra datos');
    });
  };
  function _terminarVerificacion(ok) {
    const res = _verifyResolve;
    _verifyResolve = null;
    _hidePin();
    if(res) res(ok);
  }
  window._pinCancelar = function() { if(_pinMode === 'verify') _terminarVerificacion(false); };

  // ── Trigger biométrico (botón en pantalla de unlock) ─────────────
  window._pinBioTrigger = async function() {
    const automatica = _bioAutomatica; _bioAutomatica = false;
    if(!huellaActivada()||!huellaCredencial()) return;
    if(!_pantallaPinAbierta('unlock')) return;   // ya no se está pidiendo el PIN de desbloqueo (p. ej. se escribió antes de que arrancara la huella)
    if(_envioPendiente) return;                  // PIN completo, validándose: pedir la huella ahora la dejaría abierta dentro de la app (la hoja del sistema no siempre se cierra al abortar)
    _cancelarBio();                              // un toque nuevo reemplaza al intento anterior
    _pinBuf = ''; _dots();                       // lo escrito a medias se descarta: sin esto el último dígito completaría el PIN justo cuando sale la hoja de la huella
    const ctl = new AbortController();
    _bioCtl = ctl;
    _setBioState('scanning');
    try {
      await huellaAutenticar(ctl.signal);
      if(_bioCtl !== ctl) return;                // cancelada mientras esperaba (se desbloqueó con el PIN): se ignora el resultado
      _bioCtl = null;
      _setBioState('success');
      setTimeout(_alDesbloquear, 350);           // _alDesbloquear no hace nada si entretanto ya se desbloqueó
    } catch(e) {
      if(_bioCtl !== ctl) return;                // cancelada a propósito: no es un error ni se muestra «Intenta de nuevo»
      _bioCtl = null;
      console.warn('[Bio] Auth failed:', e.name, e.message);
      // La huella que pidió la app sola (la persona no tocó nada) y no se completó es solo «no ahora»: el botón queda listo, sin «Intenta de nuevo» en rojo.
      _setBioState(automatica && e.name === 'NotAllowedError' ? 'idle' : 'error');
    }
  };

  // ── Mini-diálogo interno ─────────────────────────────────────────
  function _pinDialogo(titulo, msg, btnOkText) {
    return new Promise(res => {
      const overlay = document.getElementById('pin-dialog');
      document.getElementById('pin-dialog-title').textContent = titulo;
      document.getElementById('pin-dialog-msg').textContent = msg;
      document.getElementById('pin-dialog-confirm').textContent = btnOkText;
      overlay.style.display = 'flex';
      function cleanup(val) {
        overlay.style.display = 'none';
        document.getElementById('pin-dialog-confirm').removeEventListener('click', onOk);
        document.getElementById('pin-dialog-cancel').removeEventListener('click', onCancel);
        res(val);
      }
      function onOk() { cleanup(true); }
      function onCancel() { cleanup(false); }
      document.getElementById('pin-dialog-confirm').addEventListener('click', onOk);
      document.getElementById('pin-dialog-cancel').addEventListener('click', onCancel);
    });
  }

  window._pinOlvide = async function() {
    const ok = await _pinDialogo('\u00bfOlvidaste el PIN?', 'Se cerrar\u00e1 la sesi\u00f3n y podr\u00e1s volver a entrar con Google.', 'Cerrar sesi\u00f3n');
    if(!ok) return;
    if(!window._firebase) return;
    clearTimeout(window._firebaseSaveTimer);
    borrarPin();
    huellaBorrar();
    window._firebaseUser = null;
    const {auth, signOut} = window._firebase;
    await signOut(auth);
    location.reload();
  };

  function _submit() {
    if(_pinBuf.length !== 4) { _envioPendiente = false; return; }   // se borró un dígito mientras esperaba
    const margen = _bioCanceladaEn + MARGEN_TRAS_HUELLA_MS - Date.now();
    if(_pinMode === 'unlock' && margen > 0) { setTimeout(_submit, margen); return; }   // se sigue considerando «PIN completo» (_envioPendiente): no se pide la huella
    _envioPendiente = false;
    const stored = leerPin();
    if(_pinMode==='unlock' || _pinMode==='verify') {
      if(_bloqueado()) { _pinBuf=''; _dots(); return; }
      if(pinCoincide(stored, _pinBuf)) {
        if(_pinMode==='unlock') _alDesbloquear();
        else { limpiarFallos(); _terminarVerificacion(true); }
      } else {
        registrarFallo();
        _shake();
        _avisoBloqueo(); // si este fallo activó el bloqueo, la cuenta regresiva aparece de inmediato
      }
    } else if(_pinMode==='set-new') {
      if(pinDebil(_pinBuf)) {
        _shake();
        if(window.toast) toast('Ese PIN es muy fácil de adivinar. Elige otro.','warn');
        setTimeout(()=>_showPin('set-new','Elige un PIN de 4 dígitos','Evita repetidos o seguidos (1111, 1234)'), 450);
        return;
      }
      _pinTemp = _pinBuf;
      _showPin('confirm-new','Confirma el PIN','Repite los 4 dígitos');
    } else if(_pinMode==='confirm-new') {
      if(_pinBuf===_pinTemp) {
        guardarPinNuevo(_pinBuf);
        _hidePin();
        if(window.toast) toast('PIN activado','ok');
        _renderBtn();
        setTimeout(_renderBtn, 100);
        if(window._pendingLaunch) { window._pendingLaunch=false; _launchApp(); }
      } else {
        _shake();
        setTimeout(()=>_showPin('set-new','Elige un PIN de 4 dígitos','Los PINs no coinciden, intenta de nuevo'), 450);
      }
    }
  }

  // ── Punto de entrada ─────────────────────────────────────────────
  window._pinGate = function() {
    const stored = leerPin();
    if(_desbloqueadoAntes) { _desbloqueadoAntes = false; _launchApp(); return; }   // ya se desbloqueó mientras Firebase confirmaba la sesión
    if(stored) {
      ocultarPantallaCarga();
      if(_prearranque && _pantallaPinAbierta('unlock')) { _prearranque = false; return; }   // ya está abierta (con lo escrito y la huella en marcha): no se reinicia
      _relock = false;
      _showPin('unlock','Ingresa tu PIN','Mis Finanzas');
      // Auto-trigger biometría si está activa (sin que el usuario toque nada)
      if(huellaActivada() && huellaCredencial() && huellaDisponible()) _programarBio();
    } else {
      _launchApp();
    }
  };

  // Arranque adelantado: si la última vez hubo sesión (marca mf_auth_hint, la deja firebase-init.js) y hay PIN, la pantalla del PIN y la
  // huella salen apenas carga la página, sin esperar a que Firebase termine de cargar y restaurar la sesión (segundos en un celular lento).
  // No se muestra ningún dato: la app solo arranca cuando el PIN/huella gana Y Firebase confirma la sesión.
  function _prearrancarPin() {
    let recordada = false;
    try { recordada = localStorage.getItem('mf_auth_hint') === '1'; } catch(e) {}
    if(!recordada || !leerPin() || window._firebaseUser || window._pendingPinGate) return;
    _prearranque = true;
    _relock = false;
    ocultarPantallaCarga();   // la pantalla de carga (z-index 99999) tapa a la del PIN (99998): se quita
    _showPin('unlock','Ingresa tu PIN','Mis Finanzas');
    if(huellaActivada() && huellaCredencial() && huellaDisponible()) _programarBio();
  }
  // firebase-init.js lo llama cuando confirma que NO hay sesión (la marca estaba vieja): se quita el PIN adelantado y queda el login.
  window._pinPrearranqueAbortar = function() {
    _desbloqueadoAntes = false;
    if(!_prearranque) return;
    _prearranque = false;
    _hidePin();
  };

  // Chequeo de gate pendiente (docs/auditoria-tecnica.md #4, paso 2): si
  // firebase-init.js (que ya carga con `async`) resolvió el auth ANTES de
  // que este módulo cargara, dejó `window._pendingPinGate = true` y un
  // timeout de seguridad de 5s. window._pinGate() toca el DOM (vía
  // _showPin → document.getElementById('pin-screen'), etc.), así que si
  // este archivo también pasa a `async` y llega a ejecutar antes de que el
  // documento termine de parsearse, hace falta el mismo guard de
  // document.readyState que ya usa firebase-init.js.
  function _checkPendingPinGate() {
    if(window._pendingPinGate) {
      window._pendingPinGate = false;
      window._pinGate();
    }
  }
  function _alCargarDocumento() { _checkPendingPinGate(); _prearrancarPin(); }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', _alCargarDocumento, { once: true });
  } else {
    _alCargarDocumento();
  }

  // `firebase-init.js` (que define window._firebaseLoadData) y este archivo cargan
  // ambos como `type="module" async` (ver comentarios en index.html), así que
  // no hay garantía de orden de ejecución entre los dos: si pin-bio.js
  // termina de cargar/ejecutar primero, _launchApp() puede correr antes de
  // que firebase-init.js haya llegado a definir window._firebaseLoadData, tronando
  // con "window._firebaseLoadData is not a function". Mismo criterio que el guard
  // de window._pendingPinGate de más arriba: reintentar acotado en vez de
  // asumir que ya existe.
  function _launchApp(_intentos) {
    if (typeof window._firebaseLoadData === 'function') {
      window._firebaseLoadData();
    } else if ((_intentos || 0) < 100) { // hasta ~5s (100 x 50ms)
      setTimeout(() => _launchApp((_intentos || 0) + 1), 50);
    } else {
      console.error('[pin-bio] window._firebaseLoadData nunca apareció tras 5s; firebase-init.js no cargó o falló.');
      if (window.toast) toast('No se pudo cargar tus datos. Recarga la página.', 'err');
    }
  }

  // ── Bloqueo automático ───────────────────────────────────────────
  // Con el PIN activo, si la app estuvo en segundo plano más de AUTOBLOQUEO_MS, al volver se pide el PIN otra vez (alguien que tome tu
  // teléfono con la app ya abierta no ve tus finanzas). Solo cuando la sesión ya está cargada y la pantalla del PIN no está abierta.
  let _ocultaDesde = 0;
  document.addEventListener('visibilitychange', function() {
    if(document.hidden) { _ocultaDesde = Date.now(); return; }
    const fuera = _ocultaDesde ? Date.now() - _ocultaDesde : 0;
    _ocultaDesde = 0;
    const pantalla = document.getElementById('pin-screen');
    if(!leerPin() || !window._firebaseUser || fuera < AUTOBLOQUEO_MS || (pantalla && pantalla.classList.contains('open'))) return;
    _relock = true;
    _showPin('unlock','Ingresa tu PIN','Mis Finanzas');
    if(huellaActivada() && huellaCredencial() && huellaDisponible()) _programarBio();
  });

  // ── Config desde pantalla de configuración ───────────────────────
  window._pinSetNew = async function() {
    // Cambiar un PIN que ya existe exige escribir el actual (sin PIN activo, `_pinVerificar` responde true al instante).
    if(leerPin() && !(await window._pinVerificar('Para cambiar tu PIN'))) return;
    _showPin('set-new','Elige un PIN de 4 dígitos','Este PIN será el candado de pantalla de la app');
    window._pendingLaunch = false;
  };
  // Borrar todos los datos (configuracion.js → borrarTodo): el PIN y la huella son locales a este
  // dispositivo y protegían datos que ya no existen, así que se quitan con ellos. huellaBorrar() borra
  // la huella (activación y credencial); el sensor del dispositivo no se toca, solo la config de la app.
  window._pinReset = function() {
    borrarPin();
    huellaBorrar();
    _renderBtn();
  };
  window._pinDisable = async function() {
    const ok = await dialogo('Quitar PIN','¿Seguro que quieres desactivar el PIN de acceso?','Quitar PIN',true);
    if(ok && await window._pinVerificar('Para quitar el PIN de acceso')){
      borrarPin();
      huellaBorrar();
      if(window.toast) toast('PIN desactivado','ok');
      _renderBtn();
      setTimeout(_renderBtn, 100);
      _renderBioBtn();
    }
  };

  // Activar biometría desde config
  window._bioSetup = async function() {
    if(!huellaDisponible()) { if(window.toast) toast('Biometría no disponible en este dispositivo','err'); return; }
    try {
      const avail = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      if(!avail) { if(window.toast) toast('Este dispositivo no tiene sensor biométrico','err'); return; }
    } catch(e) {}
    try {
      await huellaRegistrar();
      huellaMarcar(true);
      if(window.toast) toast('Huella activada','ok');
      _renderBioBtn();
    } catch(e) {
      console.warn('[Bio] Setup failed:', e.name, e.message);
      if(e.name==='NotAllowedError') {
        if(window.toast) toast('Permiso denegado','err');
      } else {
        if(window.toast) toast('No se pudo activar la biometría','err');
      }
    }
  };
  window._bioDisable = async function() {
    const ok = await dialogo('Quitar huella','¿Quieres desactivar el desbloqueo con huella?','Quitar',true);
    if(ok && await window._pinVerificar('Para quitar el desbloqueo con huella')){ huellaBorrar(); if(window.toast) toast('Huella desactivada','ok'); _renderBioBtn(); }
  };

  // Registro bajo Events (docs/auditoria-tecnica.md #1). window._pinKey recibe
  // el dígito como argumento (data-args="[...]"" en el teclado); el resto no
  // recibe argumentos. _pinSetNew/_pinDisable/_bioSetup/_bioDisable se llaman
  // también desde el HTML generado dinámicamente en _renderBtn()/_renderBioBtn()
  // más abajo en este mismo archivo.
  //
  // Con reintento (docs/auditoria-tecnica.md #4, paso 2): mismo motivo que el
  // reintento equivalente en firebase-sync.js — el guard `typeof Events`
  // dejó de ser garantía suficiente al pasar este archivo a `async`, porque
  // ya no está asegurado que js/core/events.js (clásico) haya cargado antes.
  function _registrarEventosPin() {
    Events.registerAll('pin', {
      key: window._pinKey,
      del: window._pinDel,
      bioTrigger: window._pinBioTrigger,
      olvide: window._pinOlvide,
      cancelar: window._pinCancelar,
      setNew: window._pinSetNew,
      disable: window._pinDisable,
      bioSetup: window._bioSetup,
      bioDisable: window._bioDisable,
    });
  }
  // Events se importa de events.js (carga antes que este archivo): se registra de una vez, sin esperas.
  _registrarEventosPin();

  window._pinRenderBtn = _renderBtn;
  function _renderBtn() {
    const c = document.getElementById('pin-config-container');
    if(!c) return;
    const has = !!leerPin();
    c.innerHTML = has
      ? `<div class="pin-fila-btns">
           <button class="btn btn-ghost btn-sm btn-flex1" data-action="pin:setNew">Cambiar PIN</button>
           <button class="btn btn-ghost btn-sm btn-flex1 btn-peligro" data-action="pin:disable">Quitar PIN</button>
         </div>`
      : `<button class="btn btn-primary btn-sm btn-block" data-action="pin:setNew">
           Activar PIN de acceso
         </button>`;
    _renderBioBtn();
  }

  function _renderBioBtn() {
    // Mostrar card de biometría sólo si hay PIN activo y WebAuthn está disponible
    const card = document.getElementById('bio-config-card');
    const c    = document.getElementById('bio-config-container');
    if(!card||!c) return;
    const hasPIN = !!leerPin();
    const bioOk  = huellaDisponible();
    card.style.display = (hasPIN && bioOk) ? '' : 'none';
    if(!hasPIN||!bioOk) return;
    const enabled = huellaActivada() && !!huellaCredencial();
    const isIOS   = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const label   = isIOS ? 'Face ID / Huella' : 'Huella dactilar';
    c.innerHTML = enabled
      ? `<button class="btn btn-ghost btn-sm btn-block btn-peligro" data-action="pin:bioDisable">Desactivar ${label}</button>`
      : `<button class="btn btn-primary btn-sm btn-block" data-action="pin:bioSetup">Activar ${label}</button>`;
  }

  // Hook en refresh para re-renderizar botones cuando se abre Config. _renderBtn()/_renderBioBtn() son idempotentes (solo pintan según el
  // estado actual de PIN/biometría): se llama también una vez ya, sin esperar al próximo refresh() real.
  Refresh.registrar('pin-bio-boton', _renderBtn);
  _renderBtn();
})();
