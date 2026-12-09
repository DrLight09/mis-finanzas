// tests-nube/ayuda.js — entorno común de las pruebas contra el Emulador de Firestore (`npm run nube`).
// Se corre con `firebase emulators:exec`, que arranca el emulador, fija FIRESTORE_EMULATOR_HOST y carga firestore.rules.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { initializeTestEnvironment } = require('@firebase/rules-unit-testing');

const PROYECTO = 'demo-mis-finanzas';

async function entorno() {
  const [host, port] = String(process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
  return initializeTestEnvironment({
    projectId: PROYECTO,
    firestore: { host, port: Number(port), rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') },
  });
}

// El contexto de pruebas devuelve Firestore «compat» (`exists` es propiedad, no función). La app usa el SDK modular
// (`exists()`), así que se adapta aquí la transacción para que escribirConBase corra SIN cambios.
const runTransaction = (db, fn) => db.runTransaction(tx => fn({
  get: async ref => { const s = await tx.get(ref); return { exists: () => s.exists, data: () => s.data() }; },
  set: (ref, datos) => tx.set(ref, datos),
}));

module.exports = { entorno, runTransaction, PROYECTO };
