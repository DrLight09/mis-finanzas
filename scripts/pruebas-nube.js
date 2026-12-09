// scripts/pruebas-nube.js (npm run nube) — arranca el Emulador de Firestore con firestore.rules y corre tests-nube/*.nube.js contra él:
// las reglas de seguridad y el guardado con revisión (conflictos entre dos dispositivos) con el SDK real, no con una nube simulada.
// Los archivos corren de a uno (--test-concurrency=1): comparten emulador y proyecto, y cada prueba hace clearFirestore(); en paralelo se borrarían los datos entre sí.
// Necesita Java 11+; la primera vez baja firebase-tools (npx, no es dependencia del proyecto) y el emulador. Aparte de `node --test` porque no corre sin ese emulador.
'use strict';
const { spawnSync } = require('node:child_process');
// El comando que corre dentro del emulador va entre comillas: sin ellas, firebase toma `--test` como opción suya («unknown option '--test'»).
const dentro = 'node --test --test-concurrency=1 tests-nube/reglas.nube.js tests-nube/sincronizacion.nube.js';
const r = spawnSync(`npx --yes firebase-tools@14 emulators:exec --only firestore --project demo-mis-finanzas "${dentro}"`, { stdio: 'inherit', shell: true });
process.exit(r.status === null ? 1 : r.status);
