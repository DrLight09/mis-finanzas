# Seguimiento del rediseño

Actualizado: 2026-12-13. Prototipo: https://claude.ai/artifact/LE1xwhs6ccEYVyTCBZtGpw

## Estado de las secciones

| Sección | Estado |
|---|---|
| Fase 1 · Arranque | **En curso** (mejoras estructurales y logo hechos; falta el rediseño de las pantallas) |
| Inicio, Cuentas, Gastos, Prestados (en ese orden) | Pendiente |
| Spotify, Mesada de papás, Análisis, Tarjetas, Encargos, Plata comprometida, Alcancía, Configuración, Personas, Actividad reciente | Pendiente, sin orden fijo |

## Sesión 1 · Arranque

### Punto de partida
- `npm test`: 1552 de 1552 pasan.
- La guía existe como `docs/guia-rediseno.md` (las instrucciones dicen `guia+rediseno.md`).
- Comparación hecha con capturas locales (celular 406×784, PC 1366×639), sin Firebase y con estados forzados. Sin probar en un teléfono.

### A. Está en la app y falta en el prototipo
- Entrando con Google: pantalla de carga con botón «Cancelar» (aparece a los 3 s).
- Huella: estados «Verificando…», «¡Listo!», «Intenta de nuevo»; etiqueta para Face ID.
- Barra de sincronización (Inicio desde la copia local, sin aceptar toques).
- Sin conexión / modo lectura, y sus avisos.
- Aviso de PIN fácil de adivinar al crearlo.
- Logo del menú lateral de PC (hoy es una billetera, distinto del resto).
- Versión de PC de: esqueleto, aviso de versión nueva, «¿Olvidaste el PIN?», crear/confirmar/bloqueado.
- Archivos de identidad finales: SVG, favicon, apple-touch-icon, 192, 512, maskable, ícono de notificaciones.

### B. / C. Está en el prototipo y no en la app
- Logo nuevo «M que sube».
- Login con círculo de fondo (celular) y dos columnas (PC); ícono de candado en el texto de privacidad.
- Carga con logo y barra de progreso (hoy anillo y puntos).
- Carga con forma del **Inicio nuevo** (saludo, tarjeta grande, listas, barra con «+» central). Ese Inicio aún no existe.
- PIN: logo en vez de candado; huella dentro del teclado; teclado atenuado al bloquear.
- «¿Olvidaste el PIN?» como hoja inferior (hoy diálogo centrado).
- PC: texto «Escríbelo con el teclado o toca los números».
- Botón de Google mientras carga con texto «Cargando…» (hoy solo se deshabilita).

### D. Inconsistencias
- El prototipo eligió redondeo «intermedio» (botones 14 px), pero login, «Cerrar sesión», «Cancelar» y «Actualizar» usan píldora (99 px).
- El botón de Google del prototipo tiene una «G» genérica. Propuesta: conservar la oficial a color que ya usa la app.
- La pantalla al tocar el ícono la dibuja el sistema a partir del manifest; el prototipo tiene dos versiones (círculo y cuadrado «por probar»). Falta probar en el celular.

### Mejoras estructurales
Aprobadas y hechas el 2026-12-13: un solo controlador de carga y login (`pantallas-arranque.js`), logo desde una fuente (`npm run iconos`), `pin-bio.js` partido en tres y la prueba que faltaba. Quedan para el rediseño el diálogo del PIN y el CSS duplicado.
| Problema verificado | Propuesta |
|---|---|
| La visibilidad de carga, login y PIN se cambia con `style.display` desde `firebase-init.js`, `firebase-sync.js`, `pin-bio.js` y `arranque-ui.js` (este observa el atributo `style`). | Un solo módulo que decida qué pantalla de arranque se ve. |
| El logo está dibujado varias veces en línea (carga, login, favicon, menú). | Un SVG fuente y un script que genere los PNG. |
| `pin-bio.js` (678 líneas) mezcla criptografía, WebAuthn, interfaz y flujo. | Partirlo en lógica pura, huella e interfaz. |
| Faltaba prueba del flujo «Olvidé el PIN» (hash, PIN débil y bloqueo ya las tenían en `tests/sesion-y-despliegue.test.js`; antes anoté lo contrario por error). | Añadida. |
| `#pin-dialog` usa estilos en línea y es un diálogo aparte. | Reemplazarlo por el componente de hoja/diálogo que se defina. |
| El CSS de arranque está duplicado (`<head>` y `styles.css`). | Evaluar una sola fuente; tiene costo de rendimiento, se decide con medición. |

## Decisiones tomadas
- `CONTINUAR-EN-OTRO-CHAT.md` y `PRUEBAS-AL-FINAL.md` recibidos y leídos.
- El esqueleto de carga con forma del Inicio nuevo se hace en la sesión de Inicio.
- «¿Olvidaste el PIN?»: hoja inferior en celular, diálogo centrado en PC.

## Reglas generales de diseño
- Radios (opción C): botones y teclas 18 px; botones compactos 16 px; tarjetas y diálogos 20 px; etiquetas 9 px. Reemplaza el redondeo «intermedio».
- Confirmaciones: hoja inferior en celular y diálogo centrado en PC. Decidido para «¿Olvidaste el PIN?»; falta confirmar si vale para toda la app.

## Entregas y comunicación
- Zip solo con los archivos modificados, respetando rutas. Sin `LEEME`: los pasos van en el chat.

## Sincronización prototipo ↔ app
- Prototipo: radios C aplicados a login, PIN, olvido del PIN y aviso de versión. La carga con forma de Inicio queda para la sesión de Inicio.
- App: logo nuevo implementado. Las pantallas todavía no siguen el diseño del prototipo.

## Decisiones pendientes
1. Ícono al abrir la app: círculo o cuadrado (lo decide en parte el sistema; probar en el celular).
