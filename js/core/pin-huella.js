// Desbloqueo con huella o Face ID (WebAuthn): la credencial de este dispositivo y lo que se guarda de ella. No toca el DOM.
// La pantalla y el flujo están en pin-bio.js.
import { exponerGlobales } from './puente.js';
exponerGlobales({ huellaDisponible, huellaRegistrar, huellaAutenticar, huellaActivada, huellaMarcar, huellaCredencial, huellaBorrar });

const BIO_KEY  = 'mf_bio_enabled';   // 'true' si el usuario activó biometría
const CRED_KEY = 'mf_bio_cred';      // credentialId (base64url) guardado
const VER_KEY  = 'mf_bio_ver';       // versión de la credencial guardada (ver BIO_VERSION)
// Versión 2: credencial NO descubrible (ver huellaRegistrar). Las de la versión 1 eran passkeys (residentKey 'preferred'):
// el gestor de contraseñas las guardaba y las mostraba al desbloquear. Una huella activada con la versión 1 se trata como
// desactivada: Configuración vuelve a ofrecer «Activar huella» y la nueva credencial ya no pasa por el gestor.
const BIO_VERSION = '2';

export function huellaActivada(){ try { return localStorage.getItem(BIO_KEY)==='true' && localStorage.getItem(VER_KEY)===BIO_VERSION; }catch(e){return false;} }
export function huellaMarcar(v){ try { localStorage.setItem(BIO_KEY, v?'true':'false'); if(v) localStorage.setItem(VER_KEY, BIO_VERSION); else localStorage.removeItem(VER_KEY); }catch(e){} }
export function huellaCredencial() { try { return localStorage.getItem(CRED_KEY)||''; }catch(e){return '';} }
function _setCredId(v){ try { localStorage.setItem(CRED_KEY,v); }catch(e){} }
export function huellaBorrar()   { try { localStorage.removeItem(CRED_KEY); localStorage.removeItem(BIO_KEY); localStorage.removeItem(VER_KEY); }catch(e){} }


// ── WebAuthn ──
function _b64urlToUint8(b64) {
  const pad = b64.replace(/-/g,'+').replace(/_/g,'/');
  const bin = atob(pad);
  return Uint8Array.from(bin, c=>c.charCodeAt(0));
}
function _uint8ToB64url(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
}
export function huellaDisponible() {
  return !!(window.PublicKeyCredential &&
            typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function');
}

// Registrar nueva credencial biométrica.
// Es un candado LOCAL de este dispositivo (la app no tiene servidor que verifique la firma), así que no necesita una passkey:
//  · residentKey 'discouraged' + requireResidentKey false → credencial NO descubrible: queda en el sensor/enclave del dispositivo
//    y no se sincroniza ni se ofrece en el gestor de contraseñas (Google Password Manager, iCloud, etc.). Una passkey
//    (descubrible) era lo que abría el gestor.
//  · user.id aleatorio y nombre genérico: no se expone el uid ni el correo de la cuenta.
//  · hints 'client-device': pide directamente el sensor de este equipo (sin ofrecer llave USB ni teléfono por QR).
export async function huellaRegistrar() {
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const options = {
    challenge,
    rp: { name: 'Mis Finanzas' },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'Mis Finanzas', displayName: 'Mis Finanzas' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged', requireResidentKey: false },
    attestation: 'none',
    hints: ['client-device'],
    timeout: 60000,
  };
  const cred = await navigator.credentials.create({ publicKey: options });
  _setCredId(_uint8ToB64url(cred.rawId));
  return true;
}

// Autenticar con la credencial guardada.
// Sin credencial guardada NO se pide nada: un allowCredentials vacío le deja al navegador elegir entre las passkeys del gestor.
export async function huellaAutenticar(signal) {
  const credId = huellaCredencial();
  if(!credId) throw new Error('sin credencial biométrica');
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const options = {
    challenge,
    allowCredentials: [{ type: 'public-key', id: _b64urlToUint8(credId) }],
    userVerification: 'required',
    hints: ['client-device'],
    timeout: 60000,
  };
  await navigator.credentials.get({ publicKey: options, signal });
  return true;
}
