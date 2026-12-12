# Rendimiento de arranque

Estado actual de cómo arranca la app, qué se midió en Lighthouse, qué se hizo y qué se descartó (con su motivo). Medir en frío y con varias corridas (mediana); en incógnito no hay sesión y solo se mide la pantalla de login, así que para medir con datos hace falta un perfil limpio (sin extensiones) con la sesión iniciada; una auditoría en frío no representa las visitas repetidas, que sirve el Service Worker desde su precaché.

## Cómo se publica el JS

`npm run build` (`scripts/preparar-despliegue.js`) arma `dist/`: empaqueta con esbuild con *code-splitting* (entradas `main.js`, `firebase-init.js` y los módulos lazy; lo compartido va a `js/chunks/`), minifica el CSS y sella el Service Worker. El código fuente no se compila para correr en local ni en las pruebas.

**El SDK de Firebase va dentro del paquete.** `js/core/firebase-init.js` importa `app`, `auth` y `firestore` de su URL de `www.gstatic.com` (así la app corre sin compilar), pero el build las resuelve a la dependencia `firebase` de `package.json` con un plugin de esbuild. La versión de la URL y la de `package.json` deben ser la misma (el build falla si no lo son). Lo que NO se empaqueta: el SDK compat de notificaciones (`notificaciones-push.js`), que se baja del CDN solo al activar los avisos.

## Lighthouse del 2026-12-05 (producción, Moto G Power emulado, 4G lenta, Lighthouse 13.5)

| | Primero | Segundo |
|---|---|---|
| Performance | 38 | 41 |
| FCP | 2,3 s | 2,1 s |
| LCP | 6,2 s | 7,2 s |
| TBT | 3 150 ms | 2 880 ms |
| CLS | 0,008 | 0,044 |
| Speed Index | | 4,9 s |

La segunda ejecución avisó que la página tardó demasiado y que había datos de IndexedDB (no era incógnito): hay ruido. Lo que muestra de forma consistente:

- **LCP = 4 080 ms de «retraso de pintado»** con 50 ms de servidor. El elemento es el texto real de Inicio, que por decisión no se pinta hasta que el servidor confirma (el esqueleto no cuenta como LCP).
- **Cadena hasta los datos:** `firebase-init.js` y 3 módulos del SDK en `www.gstatic.com` (conexión nueva, 172 KiB sin minificar), luego `accounts:lookup` (1,8 s) y el canal `Listen` de Firestore (3,0 s). Lo último no se puede acortar desde la app; lo primero sí (ver abajo).
- **TBT:** el SDK de Firebase es lo más pesado (firestore 1 220 ms y auth 708 ms de evaluación, con CPU 4× más lenta); después, estilos y layout.

## Lighthouse del 2026-12-06 (con el SDK ya empaquetado, con sesión iniciada en una cuenta sin datos)

Performance 50, FCP 2,4 s, LCP 4,5 s, TBT 6 820 ms, CLS 0,001, Speed Index 3,6 s. **Hay que leerlo con cuidado:** el LCP es el texto de la pantalla de carga (`.fb-loading-text`) y en la captura no aparece ninguna petición a Auth ni a Firestore (en la primera sí: `accounts:lookup` a 1,8 s y `Listen` a 3,0 s), aunque había sesión (el propio reporte avisa de datos en IndexedDB). Comprobado en Chromium: con una sesión sembrada, el SDK empaquetado del `dist/` sí pide `accounts:lookup`, `Listen` y `documents:batch`, reconoce al usuario y no da errores; así que no es una regresión de red. Lo más probable es que la captura terminara antes de que esas peticiones salieran, con el hilo principal saturado. Lo que sí confirma:

- El SDK ya no pasa por `gstatic` (cero peticiones de terceros salvo las fuentes) y `firebase-init.js` baja del mismo origen (156 KiB). La cadena crítica bajó de 4 402 ms a 2 494 ms.
- El TBT empeoró en la tabla, pero esa corrida tiene 5,3 s de tiempo «sin atribuir» y 6,2 s de «Other»: es el propio navegador de esa máquina, no código de la app. Mi traza local con la misma ralentización 4× da 2,1 s de tareas en total, con `main.js` (349 ms) y `firebase-init.js` (211 ms) como lo mayor; estilos y layout suman unos 300 ms, no 4,9 s. Para comparar de verdad hacen falta varias corridas en la misma máquina (mediana de 3, sin extensiones, perfil limpio con sesión iniciada) y confirmar en la pestaña de red que salen `accounts:lookup` y `Listen`. PageSpeed Insights corre en servidores de Google pero no tiene tu sesión: solo mide la pantalla de login.
- Quedó una cascada `HTML (0,5 s), main.js (1,5 s), 19 trozos (2,5 s)`: los trozos compartidos solo se descubrían cuando `main.js` ya había llegado. Resuelto abajo.

## Lighthouse del 2026-12-06 noche (3 corridas con sesión, fases 27 a 32 aplicadas)

| | Corrida 1 | Corrida 2 | Corrida 3 | 12-05 (antes del SDK empaquetado) |
|---|---|---|---|---|
| Performance | 41 | 41 | 40 | 41 |
| FCP | 2,8 s | 2,3 s | 3,0 s | 2,1 s |
| LCP | 4,6 s | 4,7 s | 4,5 s | 7,2 s |
| TBT | 6,0 s | 9,2 s | 5,4 s | 2,9 s |
| Speed Index | 8,6 s | 10,7 s | 8,9 s | 4,9 s |

- **El LCP bajó de 7,2 s a ~4,6 s (−36 %)**: es el efecto del SDK empaquetado y de las precargas. Sigue siendo el texto de la pantalla de carga (`.fb-loading-text`), con 3,0 a 3,4 s de «retraso de pintado».
- **TBT y Speed Index NO son comparables con el 12-05:** entre las tres corridas varían un 70 % (5,4 a 9,2 s) y todas muestran 5 a 7 s de tiempo «sin atribuir» y 6 a 7 s de «Other»; es la máquina. Los números de ese informe se leen mejor como proporciones.
- **Siguen faltando `Listen` y Firestore en la captura** (sí sale `accounts:lookup`, a 4,2 a 5,5 s): la captura termina antes de que lleguen los datos, con el hilo principal saturado. Con una sesión sembrada, el `dist/` sí pide todo (ver arriba).
- **Dato consistente en las cinco mediciones del proyecto:** el trozo `chunk-AM3SLLBF` (`sheet-teclado` + `fuentes-filtro`) evalúa entre 636 y 865 ms y origina la tarea larga de 1,2 a 1,5 s. Perfilado con CPU 20× más lenta: la causa era `entorno()`, una lectura de geometría de depuración (ver `docs/CHANGELOG.md`, 2026-12-07).
- **HECHO (2026-12-07): hojas fuera del HTML inicial.** Las 48 hojas son texto inerte en `<script type="text/html" id="hojas-plantilla">` y `js/core/hojas.js` las inserta al empezar el JS (mismo lugar y orden; DOM idéntico). Medido (Chromium, CPU 20×, solo HTML+CSS, mediana de 5): elementos 3 108 a 1 466 y `DOMContentLoaded` 1 325 a 629 ms (−52 %; en el celular emulado del análisis anterior eran 3,4 s a 1,5 s sin hojas). El costo de insertarlas se paga tras leer la página, no antes del primer pintado. Falta MEDIR en el celular y con Lighthouse (sesión iniciada, perfil limpio, 3 corridas). Siguiente idea, sin hacer: insertarlas en reposo (`requestIdleCallback`) en vez de al empezar el JS; exige que los módulos que las tocan al cargar (`sheet-behavior.js`, `sheet-teclado.js`, listeners de cada módulo) esperen o se enganchen a la inserción.

## Lighthouse del 2026-12-08 (fases 34 a 36 aplicadas, cuenta sin datos, otra ventana abierta en el mismo PC)

| | Móvil 1 | Móvil 2 | Escritorio |
|---|---|---|---|
| Performance | 50 | 39 | 62 |
| FCP | 3,0 s | 4,3 s | 1,4 s |
| LCP | 4,0 s | 4,5 s | 1,4 s |
| TBT | 6 080 ms | 4 020 ms | 570 ms |
| CLS | 0,001 | 0,001 | 0 |
| Speed Index | 4,1 s | 7,1 s | 3,0 s |

- **Lectura:** el LCP y el CLS son iguales o mejores que el 12-06 (LCP 4,6 s, CLS 0,001); el TBT y el puntaje se mueven de 39 a 50 entre corridas iguales, es ruido de esa máquina. Ambas corridas móviles traen 4,8 a 5 s de tiempo «sin atribuir» y 5 a 5,6 s de «Other» (hilo principal del propio navegador), y el HTML aparece con 4 a 6 s de CPU; la corrida de escritorio con CPU normal baja a 570 ms de TBT.
- **Medido aquí (Chromium, CPU 4×, `dist/`, Firebase bloqueado, 2 repeticiones por variante):** con las hojas insertadas, 3 196 elementos, tarea total 546 a 624 ms y TBT estimado ~200 ms; sin hojas (solo para medir el techo), 1 553 elementos, 431 a 441 ms y ~130 a 180 ms. Es decir, insertar las hojas cuesta ~100 a 180 ms a 4×, no los 4 a 6 s de Lighthouse: el código de la app no explica ese TBT. **Insertar las hojas «en reposo» o al primer `openSheet` NO se hace**: ganaría ~100 ms a cambio de tocar todo el código que busca hojas por id al arrancar.
- **LCP = `.fb-loading-text`** (la pantalla de carga) con ~1,7 s de retraso de pintado: depende de que baje `firebase-init.js` (156 KiB, 1,9 s en 4G lenta) y de la red de Firebase. En esta cuenta sin datos, de nuevo faltan `Listen` y Firestore en la captura de la corrida 1.
- **Las advertencias de preconnect** («sin usar») cambian entre corridas del mismo código; se deja como está (ver los comentarios de `index.html`).
- **Para comparar de verdad:** perfil limpio, sin otra ventana del navegador, equipo conectado a la corriente y 3 corridas con mediana. Con este equipo, mirar proporciones, no valores absolutos.

## Hecho

- **El SDK sale del CDN y entra al paquete** (`dist/js/core/firebase-init.js`, 158 KB gzip): sin conexión nueva a `gstatic`, sin la cadena de 3 módulos, minificado, y la primera apertura sin conexión ya no depende de que el CDN esté en caché. Se quitaron del `index.html` los tres `modulepreload` y el `preconnect` a `www.gstatic.com` (quedan 4 preconnect, el máximo que recomienda Lighthouse).
- **Precarga de los trozos de arranque** (fase28): el build escribe en el `index.html` de `dist/` un `<link rel="modulepreload">` por cada trozo que `main.js` y `firebase-init.js` importan de forma estática (18 hoy; los módulos lazy no). Se piden en paralelo con `main.js` y se quita un nivel de la cascada. Medido con la misma red simulada (150 ms, 1,6 Mbps, CPU 4×), 4 repeticiones: mediana de 8 461 ms a 7 524 ms hasta tener app y Firebase listos (unos 0,9 s menos); el servidor local no comprime, así que el valor absoluto es mayor que en producción. `tests/minificado.test.js` comprueba que las precargas coincidan exactamente con los imports estáticos.
- Verificado en Chromium real contra `dist/`: el SDK inicializa (`window._firebase` con `auth` y `db`), no hay errores de página y no se pide nada a `gstatic.com`. `tests/minificado.test.js` lo vigila.
- La advertencia de `npm audit` (4 altas, `@grpc/grpc-js` dentro de `firebase`) es del transporte de Node del SDK; esa librería no está en el paquete publicado (comprobado) y `firebase` 11.10.0 tampoco la resuelve, por eso se queda 11.1.0.

## Medido en local (Chromium, CPU 4×, sin red real)

Con un estado grande de los escenarios: `Loader.ensureAll()` 247 ms, `refresh()` 68 ms (el segundo, 22 ms) y quitar el esqueleto con su layout 54 ms. Es decir, el trabajo propio de la app tras recibir los datos es pequeño; lo que domina en el celular es la red y el SDK. Antes de gastar tiempo en el código de la app, medir en el celular real.

## Probado y descartado por no servir

- Evitar la lectura de `innerHeight` que `sheet-teclado.js` hace en cada arranque (argumento de `LOG` evaluado aunque la depuración esté apagada) y no reescribir estilos en las ~50 hojas cerradas de `acomodar()`: sin cambio medible en recálculos de estilo, layouts ni tiempo de script (diferencias dentro del ruido), así que se dejó el código como estaba.

## Descartado, y por qué

- **Sacar las 49 hojas del HTML inicial NO por layout** (las cerradas son `display:none` y no entran al layout); sí por el costo de leer y construir el HTML: ver «Pista medida» arriba, que es el siguiente paso con más margen.
- **Reservar espacio para el CLS de 0,044.** Ya es «bueno» (< 0,1). Lo causa que «Neto de TC» y la tarjeta de deuda con tarjeta aparezcan sobre «Gastos del mes» al llegar los datos; evitarlo exige reservar una altura que no siempre se usa.
- **Cache TTL de 10 min.** GitHub Pages no deja cambiar cabeceras; el Service Worker ya sirve cada archivo de su precaché en visitas repetidas.
- **CSS sin usar (33 KiB).** `styles.css` se usa en todas las pantallas; partirlo por pantalla suma peticiones y complica la carga inicial por menos de lo que cuesta.
- **Cambiar de bundler (Vite).** Obligaba a mover manifest e iconos, reescribir HTML y cargador lazy, y no se puede probar GitHub Pages; el empaquetado con esbuild ya da lo que se buscaba.
- **WebCrypto para el PIN.** El SHA propio está probado contra Node; WebCrypto es asíncrono y obligaría a reescribir todas las comprobaciones. Un PIN de 4 dígitos es un candado de pantalla, no seguridad real.

## Siguiente

1. Subir, y medir de nuevo con sesión iniciada (perfil limpio, 3 corridas, mediana) para ver el efecto del SDK empaquetado y de las precargas en LCP y TBT, confirmando en la red que salen `accounts:lookup` y `Listen`.
2. Si el LCP sigue dominado por `accounts:lookup` + `Listen`, el margen está en el servidor de Firebase, no en el código: no hay más que ganar sin cambiar la decisión de no mostrar datos sin confirmar.

## Arranque con la copia local (2026-12-11)

Antes el primer dato que llegaba de la copia de este dispositivo (`persistentLocalCache`) se descartaba y la app esperaba hasta 5 s al servidor: ese era el «retraso de pintado» de 3,5–3,9 s del LCP (decisión de la fase 23: no enseñar cifras que un segundo después cambian). Ahora, si esa copia trae un payload bien leído, Inicio se pinta ya con ella (`_pintarDesdeCache` en `js/core/firebase-sync.js`) con estas garantías:

- La app queda **inerte** (`inert`) y `_dataLoaded=false` (nada se guarda) hasta que el servidor confirma: así no se edita sobre datos que la confirmación pisaría. Una barra fina arriba (`body.sincronizando-nube`) avisa. Con el servidor llega `_cerrarPrimeraCarga`: libera la app y hace UNA vez todo lo que ya iba tras una carga confirmada (oyentes de eventos, vencimientos de CDT, snapshot diario de patrimonio, resumen de cierre de mes y el evento `appDataLoaded`). Solo se adelanta lo visual.
- Si el servidor trae otra cosa, se aplica y se repinta (puede verse un cambio de cifras un instante después: es el costo de esta decisión).
- Sin conexión: pasado el plazo (`_esperaServidorMs`, 5 s) la app se habilita con la copia, como antes. Si el servidor responde sin documento / vacío / ilegible, o el canal falla, queda en **modo lectura** y la app vuelve a aceptar toques.
- Copia vacía o ilegible (dispositivo nuevo, almacenamiento borrado): se sigue esperando al servidor con el esqueleto de Inicio. El esqueleto y la pantalla de carga NO se quitaron: se ven solo cuando no hay copia con datos.
- Cubierto por `tests/sesion-y-despliegue.test.js` (orden de las llamadas) y `npm run arranque` (Chromium real con el `firebase-sync.js` verdadero contra un Firestore simulado: con copia, sin conexión y sin copia).
- NO medido todavía: cuánto baja el LCP real. Hay que repetir el Lighthouse con una cuenta con datos (`scripts/generar-datos-prueba.js`) y la sesión iniciada.
