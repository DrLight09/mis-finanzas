// scripts/pruebas-nube.js (npm run nube) — arranca el Emulador de Firestore con firestore.rules y corre tests-nube/*.nube.js contra él:
// las reglas de seguridad y el guardado con revisión (conflictos entre dos dispositivos) con el SDK real, no con una nube simulada.
// Necesita Java 11+; la primera vez baja firebase-tools (npx, no es dependencia del proyecto) y el emulador. Aparte de `node --test` porque no corre sin ese emulador.
'use strict';
const { spawnSync } = require('node:child_process');
const r = spawnSync('npx', ['--yes', 'firebase-tools@14', 'emulators:exec', '--only', 'firestore', '--project', 'demo-mis-finanzas',
  'node --test tests-nube/reglas.nube.js tests-nube/sincronizacion.nube.js'], { stdio: 'inherit', shell: true });
process.exit(r.status === null ? 1 : r.status);
