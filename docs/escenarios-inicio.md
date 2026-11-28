# Escenarios de Inicio

56 estados de prueba que dejan **Inicio** en cada situación posible: hero (negativo, cero, liquidez negativa, prestado, alcancía, avisos de gasto), resumen de cuentas, Salud financiera (6 estados y los 3 puntajes), «Necesita atención» (20 avisos distintos) y Proyección. Viven como **código** en `scripts/escenarios/` (`lista.js` los define, `escenarios.js` tiene los constructores); los respaldos `.json` **no se suben al repo**: se generan cuando hacen falta en `escenarios-generados/` (ignorada por git).

## Comandos

| Comando | Para qué |
|---|---|
| `npm run escenarios` | Carga cada escenario en la app real (Chromium, sin Firebase), lo importa con la validación de «Importar JSON» y comprueba lo que pinta Inicio, que el libro cuadre y que `Personas.verificar` no deje huérfanos. Sale con código 1 si algo falla. ~35 s. Admite filtro: `node scripts/escenarios/verificar.js hero-0` |
| `npm run escenarios:coherencia` | Para cada escenario, la conciliación del mes anterior de Análisis debe dejar «sin explicar» por debajo del umbral. Las excepciones están listadas (con el motivo) en `coherencia-analisis.js`. `VER=1` imprime la tabla completa |
| `npm run escenarios:generar [AAAA-MM-DD]` | Escribe los 56 `.json` y un `INDICE.md` en `escenarios-generados/` con fechas relativas a ese día (por defecto, hoy) |
| `node scripts/escenarios/verificar.js --control` | Control negativo: las expectativas de un escenario NO deben cumplirse con el estado de otro (prueba que el verificador discrimina) |

`verificar` congela el reloj del navegador, así que corre cualquier día del mes. Para **ver** un escenario a mano: `escenarios:generar`, Configuración → Importar JSON → elige un archivo de `escenarios-generados/` (importar **reemplaza todos los datos y pisa la nube**: exporta antes tus datos o usa una cuenta de prueba). Los `.json` generados están pensados para importarlos **el mismo día** en que se generan.

## Cómo añadir un escenario
1. En `lista.js`: `add(id, grupo, título, qué muestra, F => estado, esperar)`. `sano(F, {…})` arma un perfil sano de partida; los constructores de `escenarios.js` (`Esc`: cuentas, deudas, tarjetas, CDT…) dejan el libro cuadrado y el historial de patrimonio coherente con los movimientos.
2. `esperar`: `{ region: [textos que deben aparecer], no: { region: [textos que NO deben aparecer] } }`. Las regiones (`heroTotal`, `atencion`, `salud`, `proyeccion`…) las lee `verificar.js`.
3. Si solo se ve cierto día del mes, pon `fecha` (se prueba congelando el reloj ese día).
4. Si su historial de patrimonio es lo que se prueba y contradice los movimientos a propósito, añádelo a `HISTORIAL_PROPIO` y a `EXCEPCIONES` de `coherencia-analisis.js`.

Las expectativas son **textos de la interfaz**: cuando cambies una redacción, el escenario que la espera falla y hay que actualizarlo. Es el precio de que detecte cambios reales.

## Excepciones de coherencia (Análisis)
- `salud-07` y `proyeccion-04`: su historial de patrimonio ES lo que se prueba.
- `hero-04` y `salud-09`: ≈ $124.600 de intereses del CDT de 15 M del mes anterior: la app los cuenta bien (patrimonio y conciliación los incluyen), pero el historial sintético se arma con el patrimonio de hoy y no los resta en las fechas pasadas (ver `pendientes.md` §4.3). Cuando se resuelva, quitarlas de `EXCEPCIONES`: el script avisa solo.

## Lo que NO cubren
- Los avisos que Plata comprometida agrega a «Necesita atención» (los inyecta ese módulo por su cuenta).
- Combinaciones de varios avisos a la vez (cada archivo aísla un caso).
- Guardar y sincronizar con Firebase (el banco de pruebas no usa la nube ni el PIN).
- Tres escenarios dependen del día del mes y por eso fijan `fecha`: `atencion-08` (día ≥ 5), `atencion-10` (día ≥ 25, regla `gastoFijoSinDiaDesde`) y `atencion-11` (día ≥ 2).

## Modelo de datos que usan
Una sola tabla `S.personas`; Préstamos, Yo debo, Encargos y Spotify guardan solo `personaId`. Cada escenario incluye gasto (y sueldo si el mes anterior lo tuvo) en el mes en curso a ritmo normal, para que «Comparación con el mes anterior» no compare contra un mes vacío.

## Gancho de pruebas
`scripts/lib/navegador.js` usa los nombres globales `S`, `refresh`, `Loader`, `Salud`, `Periodo`, `Libro`, `Personas`, `aplicarMigraciones`, `materializarIntereses`, `_validarEstructuraJSON` y `mesActual`. Cuando se quiten los globales, la app debe exponer **un solo objeto** `window.__mf` con esos nombres y el arnés los copia a `window` (ya está previsto). Así las pruebas no se rompen al limpiar.
