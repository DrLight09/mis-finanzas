# Pendientes abiertos, pruebas manuales y decisiones

Reúne lo que seguía vigente del anexo B de `revision-arquitectura-mis-finanzas.md` (revisión del 2026-12-01), cruzado con `docs/` el 2026-12-08. Lo ya hecho vive en `docs/CHANGELOG.md` y `docs/changelog/`. Los estados de la sección 1 vienen del informe y NO se reverificaron contra el código salvo donde se dice; antes de empezar uno, léelo en el código (los `.md` envejecen).

## 1. Código y diseño abierto

| Tema | Prioridad | Qué falta |
|---|---|---|
| Fusión: invariantes de la app completa | Alta | Hay `tests/fusion-app-completa.test.js` y `tests/fusion-prestamos.test.js` (cuentas, ingresos, retiros, transferencias, gastos, Alcancía, Préstamos). Faltan Personas (incluido «A archiva, B abona»), Encargos y cierres, y fijar con una prueba el camino «sin base» (dispositivo nuevo). Dos instancias con datos sintéticos, operaciones aleatorias en cada una, fusión, y luego `Invariantes.verificar()` (registro único, M-19, ya hecho; ver CHANGELOG 2026-12-08) debe dar «en orden». |
| Validar al importar | Media | `_validarEstructuraJSON` no avisa de puntos de historial con fecha futura, de meses con «sin explicar» sobre el umbral (`Periodo.conciliar`) ni de qué fecha cubre el respaldo. Propuesta: avisar sin bloquear. |
| Rutas de escritura a la nube | Baja | El guardado normal va por `runTransaction` con `rev`. Quedan `setDoc` en el arranque sin base, en `forzar` (importar y restaurar pisan a otro dispositivo a propósito) y sin red. Sin acción, salvo que la prueba de fusión también cubra `forzar`. |
| Límite de «borrar todo» | Baja | Un dispositivo que estaba sin red con cambios sin enviar puede reponerlos al reconectar: esa cola es del SDK de Firestore. Solo se cierra quitando la escritura a ciegas sin red (decisión de producto). |
| Tamaño del documento | Baja | Unos 64 KB por año, unos 320 KB comprimidos a 5 años: caben unos 16 años. No hace falta particionar. Medir con datos reales (`JSON.stringify(S).length`) tras un año de uso y activar el plan B solo si aparece el aviso de 800 KB. |
| Salud contra cierres mensuales | Baja | `Salud.mesesCayendo(S.patrimonioCierres...)` alimenta una regla de atención y el puntaje usa el historial de 90 días: pueden diferir. No se reprodujo una contradicción visible. Que ambas lean la misma fuente, o que Salud baje a «Atención» cuando la regla dispare. |
| Puntaje de Salud sin datos | Baja | Con saldo inicial y sin ingresos ni gastos calcula 55 junto al consejo neutro: un número sin datos se lee como veredicto. Decidir si con `sinBase` se oculta el puntaje. |
| Recomendaciones de Salud | Baja | Comprobar que «Considera poner algo en un CDT» lleve a la cuenta Nu, que «Deuda: sin deudas propias» no sugiera endeudarse y que los pilares no repitan lo que dicen las recomendaciones. |
| Textos | Baja | Recorrer los avisos con una búsqueda de `\d+ (días|meses|semanas)` por plurales. «Tendencia en construcción» debería decir cuándo estará lista, y revisar si el historial se reinicia con una importación o con «borrar datos». |
| Tendencia mensual: «Deuda TC» | Baja | El patrimonio resta la deuda total de las tarjetas, incluida la ajena (encargos o préstamos pagados con tarjeta), cuya contrapartida está en cuentas o «Me deben»: es coherente pero se lee como «debo 5 M». Texto propuesto: «Deuda TC total X: Y tuya y Z de encargos y préstamos», con ese desglose en Tarjetas. |
| Reversión por tipo: contrato común | Media | `Reversibles` unifica solo la protección por antigüedad (ver `docs/proteccion-antiguedad-movimientos.md`). Contrato `{ plan, aplicar, revertir }` por módulo, con la regla de oro «eliminar el principal lo deshace todo» como prueba genérica; migrar de a un módulo (Spotify, Tarjetas y Alcancía primero). |
| Secuencias aleatorias | Media | `tests/secuencias-*.test.js` cubren gastos, ingresos, cuentas, fijos, tarjeta, Préstamos, Encargos, Alcancía y Mesada. Falta la mesada pagada con plata de un encargo y las compras de encargo con tarjeta en la mezcla. |
| Cierre: cáscaras y dispositivo atrasado | Diseño | Las cáscaras de entidades cerradas (la tarjeta, el encargo o la deuda en sí) no se borran (decisión del dueño). Un dispositivo atrasado que trae registros de meses cerrados solo se avisa, no se corrige solo. |
| Paginación | Media | Solo pagina la lista de movimientos de una cuenta. Faltan Gastos, el detalle de Encargos y Actividad reciente. Medir antes: importar un respaldo de 5 años (`scripts/generar-datos-prueba.js`) y cronometrar el repintado; si da menos de unos 100 ms, bajar la prioridad. Aparte: no repintar lo que no cambió (una firma barata por parte en `Refresh`). |
| CLS de `#health-score-card` | Baja | La prueba de navegador no mide `layout-shift`. Añadir un `PerformanceObserver` con CPU 4x y 4G lenta y confirmar cuántos consejos devuelve `calcHealthScore()`. |
| Contraste y tema claro | Baja | axe tiene el contraste desactivado a propósito. Decidir si hace falta tema claro (`prefers-color-scheme`); hoy solo hay oscuro. |
| Estilos dinámicos y CSP | Baja | Pasar estilos dinámicos desde JS a `hidden` y clases de estado, y `@layer` en vez de orden cronológico. Fragilidades: `[style*="min-height"]:empty` depende de un `style` inline; los `display:none` que JS conmuta con `style.display=''` deben seguir inline (si pasan a clase, hay que cambiar también el JS). Decisión de CSP (2026-10-24): se mantiene `'unsafe-inline'` en `style-src`; reabrir solo si se endurece. |
| Wrapped, CDT y Proyección | Producto | «Ofrecer, no imponer» el Wrapped si el año fue malo (preguntar o solo cambiar el tono, que ya lo hace); liquidación anticipada de CDT (`calcCDT` no la modela); rango por mes natural; `S.mesadas = { papa, mama, anio }` en una sola llave (opcional). |
| Archivos enormes | Media | Se parten si mejora la app (criterio del dueño). `_wrappedBuildSlides` pasa de 1 100 líneas; `encargos.js` y `prestado.js` se cortan por flujo, junto al contrato común de arriba. |
| Modo estricto del arnés | Baja | `tests/support/load-app.js` con `permissive` convierte cualquier global inexistente en función vacía, y así escondió el código roto de `mesada`: no usar `permissive` en pruebas nuevas. |
| Respaldos | Producto | Vista previa y eliminar un respaldo están hechos; falta «Eliminar varios». La regla `delete` de `firestore.rules` no limita por nombre, así que la única barrera contra borrar `finanzas` es la guarda del cliente en `borrarRespaldo`; para cerrarla, restringir `delete` a ids `respaldo-...` (hoy rompería «Eliminar cuenta», que consulta la colección entera: decidirlo juntos). |
| Acciones del CI | Baja | Las acciones de `ci.yml` van por etiqueta (`@v6`), no por SHA; Dependabot lo compensa. 18 a 20 avisos `no-unused-vars` por revisar a mano (a veces señalan lógica a medias). |

**M-02 (contrato de historia), etapas que siguen** (la 1, `Historia.ubicar` y el borrado por id, ya está; ver CHANGELOG 2026-12-08):
2. `abrirDetalleMovimiento` (368 líneas en el núcleo) pasa a leer de `Historia.ubicar` y cada módulo aporta su propio detalle (capacidad `historia.detalle`); entonces se quitan los `data-movimiento-*` de las plantillas de Cuentas, Préstamos, Tarjetas y Encargos.
3. Historial de una cuenta (`getMovimientosCuenta`), Actividad reciente y la búsqueda global dejan de enumerar las colecciones por su cuenta y piden filas a cada dominio (`historia.leer`). Regla del informe: solo se registra una capacidad si hay al menos dos consumidores.

## 2. Cosas que no son tareas pero conviene recordar

- **Editar registros:** en Préstamos los movimientos tienen «Eliminar» pero no «Editar»; para corregir un monto se borra y se vuelve a crear. Es coherente con el libro (editar un monto sería revertir y reaplicar). Si se decide, empezar por campos que no tocan el libro (fecha, nota, etiqueta) y dejar el monto para una segunda fase, con un solo registro en el historial. Prueba: editar nota o fecha no cambia ningún saldo (`Libro.verificar()` en cero) y la fusión no pierde el renombre de uno ni la nota del otro.
- **Áreas sin revisar a fondo:** Wrapped completo (solo se recorrieron sus puntos de dinero), el detalle interno de Mesada y los ciclos de Spotify. Gastos fijos automáticos: no se vio registro automático al llegar la fecha (no es seguro que falte). Presupuestos por categoría: cobertura de pruebas sin revisar. Importar CSV del banco no existe (decisión de producto).
- **Deshacer:** existe en Spotify, Cuentas y Alcancía pero no uno común; hoy es «Eliminar» con confirmación.
- **Alcancía:** la ofuscación (XOR de un byte) es discreción visual, no protege frente a quien abra el JSON. Al borrar un depósito, `Math.max(0, ...)` recorta a cero en silencio si las dos copias del saldo ya difirieran (la sonda `registrarSonda('alcancia')` lo cubre en parte); `_alcanciaDecode` devuelve 0 ante texto corrupto.
- **Spotify:** el período es de 30 días exactos (documentado), así que la fecha de próximo pago se corre unos 5 días al año frente al cobro real; conviene que se pueda ajustar a la vista.
- **PIN y presupuestos:** el bloqueo por intentos usa el reloj del teléfono (aceptado); los avisos de presupuesto se guardan por dispositivo.
- **Revisado y bien, no tocar:** entrada de dinero (`money-input`, 12 dígitos, sin negativos ni notación científica), doble toque, días y fechas absurdas, fechas por `fecha.js`, Service Worker sin `skipWaiting` automático, escapado en `innerHTML`, reglas de Firestore contra las rutas de la app, lógica de reglas compartida entre la app y el push.

## 3. Pruebas y arnés

- Los 56 escenarios de Inicio ya corren (`npm run escenarios`, `escenarios:coherencia`, `ci.yml`). Quedan: un solo arnés de navegador (`pruebas-navegador.js` y los escenarios repiten el servidor estático y el bloqueo de Firebase; `archivar`, `buscador`, `saldos`, `arrastre` ya usan `scripts/lib/navegador.js`); las expectativas son textos de la interfaz, así que cada cambio de redacción obliga a tocar `lista.js` (ver `docs/escenarios-inicio.md`); no cubren avisos de Plata comprometida, combinaciones de avisos ni la sincronización con Firebase.
- **Emulador de Firestore** para reglas y conflictos de `rev`: decisión del dueño. Las reglas se revisaron a ojo (solo el dueño, `hasOnly` por documento, tope de 950 000 en `payload`) y 8 pruebas del simulador dieron lo esperado.
- **Fuzz de fusión:** 20 000 casos con script propio dieron 0 altas perdidas y 0 ids duplicados; falta convertirlo en una prueba de unas 40 líneas.

## 4. Pruebas manuales que solo puede hacer el dueño

Hazlas en una cuenta de prueba, no en la real (importar reemplaza todo), y antes descarga un respaldo. Datos sintéticos: `node scripts/generar-datos-prueba.js` crea `datos-prueba.json` (unos 33 meses). Las de fases recientes están en `PRUEBAS-AL-FINAL.md`.

- **Despliegue y nube:** despliegue nuevo (commit nuevo o Actions, Run workflow; nunca «Re-run»); abrir en PC y celular hasta que salga «Actualizar»; publicar las `firestore.rules` actuales en la consola, guardar un gasto, recargar y hacer un respaldo en la nube; dos pestañas y dos dispositivos reales (fusión, «Actualizar» en ambas, «borrar todos los datos» desde una: la otra debe avisar y recargar vacía); avisos push con la app instalada y cerrada (el evento `push` nativo no se probó en teléfono real); NO exigir `ci` como regla de protección de `main` (`subir.sh` hace push directo); comprobar la visibilidad del repo (si es público, los logs de Actions los lee cualquiera).
- **Saldos y datos:** los saldos de Cuentas, Inicio y Patrimonio coinciden con los de antes y tras recargar; crear cuenta con saldo inicial y cajita; registrar, editar y borrar gasto, ingreso, transferencia, pago de tarjeta y abono de préstamo y ver que cada saldo vuelve; editar una cuenta sin «NaN» ni saldos raros; intereses de cajitas Nu; exportar un JSON (sin `saldo` en cuentas ni cajitas) y reimportarlo, y también un respaldo viejo (saldos iguales y, si hacía falta, un ajuste «Saldo importado»); con dos dispositivos y movimientos distintos sin sincronizar, el saldo suma ambos sin duplicar (también rendimientos de una cajita Nu en el mismo mes, depósitos de Alcancía distintos, y eliminar el MISMO depósito o gasto: baja una sola vez); Configuración: «Tamaño de tus datos», errores recientes con Copiar y Limpiar.
- **Cierre de períodos** (con `datos-prueba.json`; con datos reales no aparece hasta unos oct 2028): aparece la tarjeta; el botón muestra resumen, aviso de Wrapped sin guardar, descarga de respaldo y pide PIN si existe; antes y después no cambian saldos, patrimonio, deudas ni totales; un mes cerrado muestra «Mes cerrado» y bloquea editar y borrar; repetir el botón no cambia nada; con dos dispositivos, un gasto con fecha de mes cerrado desde el atrasado avisa «Llegaron N registro(s) de meses ya cerrados» y deja alerta con «Ya los revisé».
- **Respaldos:** importar JSON muestra «ahora X, en el archivo Y»; Respaldos, «Ver» (sin PIN, no cambia nada) y «Restaurar» (mismo resumen antes del PIN); «Eliminar» borra de nube y equipo, advierte si es el único previo y no pide PIN.
- **Módulos:** eliminar desde una cuenta (saldo inicial, ingreso, retiro, transferencia, gasto) con un solo diálogo, en cuenta personalizada y en cajita; gasto dividido entre 2 cuentas se ve en ambas y borrarlo desde una devuelve ambas; Plata comprometida (ingreso con destinos y sobrante, eliminarlo, también con adelanto); Nu (cajita sin y con tasa, retirar con saldo 0, Chequeo rápido); Encargos (compra con TC y eliminarla, con diferencial, transferencia entre encargos); Gastos fijos (pagar con fecha del mes pasado y eliminar, con tarjeta, pagar la tarjeta desde una cuenta); Spotify, Tarjetas y Alcancía (eliminar deshace; consola sin `[clase]` ni «El libro no cuadra»); archivar una persona con deuda (avisa y no archiva), en cero (sale con «Ver archivados») y luego darle un préstamo desde otro dispositivo (reaparece); buscador (orden, monto, fecha, teclado, abrir un resultado con red lenta).
- **Equivalencia:** con un respaldo real, `node scripts/equivalencia.js <respaldo>` con el código anterior y el nuevo, y luego `--comparar ... --tol=1`. Con datos reales, confirmar que Análisis de un mes con CDT no muestra «sin explicar».

## 5. Decisiones del dueño y descartes

- **Pendientes de decidir:** partir los archivos enormes (ver sección 1), tema claro, Wrapped «ofrecer, no imponer», CDT anticipado, mes natural, Spotify «sacar del plan» y archivar encargo o tarjeta (mismo contrato «solo en cero»), importar CSV del banco, deshacer común, editar registros, y si Actividad reciente debe permitir borrar (hoy no).
- **Descartadas (no reabrir sin motivo nuevo):** cifrar de extremo a extremo (el PIN es un candado de pantalla, la nube no se cifra y las notificaciones del servidor siguen funcionando); libro único sin espejo; renombrar los campos guardados (ya hecho en el esquema 12); libro de partida doble (el libro es de patas de caja); tarjetas de crédito como cuenta del libro (su deuda se deriva); `Libro.mover`; framework de UI; más de un documento en Firestore.

## 6. Reglas de trabajo

- Bug y diseño se distinguen siempre. Ante un bug: causa raíz, una prueba que falle con el código anterior, arreglo mínimo y entrada en `docs/CHANGELOG.md`. Cada prueba nueva se valida rompiendo el código a propósito (ha encontrado bugs reales).
- Antes de afirmar algo del código, leerlo.
- Interfaz: tuteo, sin símbolos de texto como íconos (palabras o SVG), sin estilos inline en código nuevo.
- Trucos del arnés (`tests/support/`): al sandbox de `loadApp` le faltan `WeakMap`, `TextEncoder`, `btoa`; `assert.deepEqual` falla entre contextos de `vm` (comparar con `JSON.stringify`); `createFakeDom` necesita TODOS los ids que lee el código; `save()` anota una foto del patrimonio (excluir `patrimonioCierres` y `patrimonioHistorial` al comparar). Sin `npm ci` fallan unas 14 suites por dependencias, no por el código.

## 7. Diagnósticos cerrados

- «Sin explicar» de unos $124 mil en `hero-04` y `salud-09`: era el interés del CDT de 15 M en el historial sintético del generador de escenarios; se corrigió el generador (`coherenciaHistorial`). No subir el umbral a un porcentaje del patrimonio (taparía un error real); `umbrales.js` queda en `minimo: 30000`.
- Pocos datos o saldo inicial: ya se comporta bien (balance del mes 0 y consejo neutro). La caída de «menos $2.000.000 en dos días» no se pudo reproducir; si vuelve, anotar los pasos exactos.
- Copia de un conflicto sin fusión: resuelto (el aviso sale después de guardar la copia y dice dónde quedó).
- Campos guardados con abreviaturas: ya renombrados (esquema 12).

## 8. Limpieza de documentación pendiente

- `docs/CHANGELOG.md` parte 5 (cerca de la línea 501) todavía dice que los campos con abreviaturas se dejaron a propósito: añadir una línea que remita a la parte 8 para que no se lea como estado actual.
- `docs/auditoria-tecnica.md` sigue en el repo (decisión del dueño); unas 97 líneas de comentarios en `index.html`, `js/` y `css/` lo citan con números de hallazgo que ya no existen: cambiarlas por `docs/changelog/infraestructura-seguridad.md` o quitarlas.
- `docs/libro-de-movimientos.md` §3 regla 1 y §4 todavía mencionan `c.saldo`, que ya no se guarda: actualizar.
- Si se borra algún `pendientes.md` de la raíz, cambiar sus citas en `docs/diseno-saldo-derivado-y-cierre.md` y `docs/cierre-de-periodos.md`.
