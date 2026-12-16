# Seguimiento del rediseño

Actualizado: 2026-12-15. Prototipo: https://claude.ai/artifact/KsCYTPz3NjLd7nwRmKwjfQ

## Estado de las secciones

| Sección | Estado |
|---|---|
| Fase 1 · Arranque | **Finalizada** (probada por Sebas el 2026-12-13) |
| Inicio (celular y PC) y Bienvenida (8 pasos, celular y PC) | **Terminados y entregados** (2026-12-15); falta la revisión de Sebas en un teléfono real |
| **Cuentas** | **En curso.** Fases 1 y 2 hechas (lista, tarjeta principal, movimientos); faltan Nu/cajitas, hojas, ordenar y archivadas. Ver `CONTINUAR-EN-OTRO-CHAT.md` |
| Gastos, Prestados (en ese orden) | Pendiente |
| Spotify, Mesada de papás, Análisis, Tarjetas, Encargos, Plata comprometida, Alcancía, Configuración, Personas, Actividad reciente | Pendiente, sin orden fijo |

## Sesión 1 · Arranque

### Punto de partida
- `npm test`: 1552 de 1552 pasan.
- La guía es una sola: `docs/guia-rediseno.md` (el 2026-12-13 se le unió la guía de diseño v3 que venía con el prototipo).
- Comparación hecha con capturas locales (celular 406×784, PC 1366×639), sin Firebase y con estados forzados. Sin probar en un teléfono.

### Resultado (2026-12-13)
- Rediseñadas: carga, carga lenta, inicio de sesión, PIN (crear, confirmar, entrar, bloqueado, huella), «¿Olvidaste el PIN?» y aviso de versión nueva, en celular y PC.
- Mejoras: un solo controlador de carga y login; logo desde una fuente; `pin-bio.js` partido en tres; CSS de arranque solo en el `<head>`; «¿Olvidaste el PIN?» usa el diálogo común; los botones del diálogo responden desde que carga la app; mensajes propios al cerrar sesión y borrar datos; botón «Reintentar» si la carga se demora; aviso único «la pantalla del PIN está lista».
- Se conserva la «G» oficial de Google (el prototipo dibuja una genérica).
- Queda para la sesión de Inicio: esqueleto con forma de Inicio, barra de sincronización y modo sin conexión.

## Sesión 2 · Inicio

### Avance (2026-12-14)
- Hecho en celular: cabecera, barra, patrimonio, avisos, cuentas, gastos, tarjetas, salud (resumen y detalle), hojas «Registrar» y «Más», proyección (resumen en Inicio y detalle en Análisis) y esqueleto.
- Bienvenida hecha en celular y PC (8 pasos, con «Déjalo listo»), más Apariencia e interruptores de secciones en Configuración.
- Hecho en PC (2026-12-15): Inicio según guía §12 (menú agrupado, tres columnas, tarjetas propias, panel de Salud, «Registrar» en la esquina, proyección en Análisis).
- Pendiente de Inicio: revisión de Sebas en PC y celular. «Wrapped» del menú del prototipo no se agregó (es de temporada) y los iconos del menú difieren.
- Falta: rediseño de Configuración, dibujar en el prototipo la barra de sincronización y el modo sin conexión, y la revisión final del prototipo.

- Bienvenida ajustada en PC y celular con iconos (2026-12-15). «Iconos de cuentas» ya no es una opción. Falta dibujar en la app el «Así queda» de la barra (lo trae el prototipo).
- Pendiente: unificar los iconos de la app y del prototipo (unos de cada uno). Por ahora solo cambió el de Efectivo.

- Bienvenida terminada (2026-12-15): Déjalo listo en 2 columnas (tarjetas con cupo y flecha que abre su edición, Mesada en una fila), Cuentas sin estirar tarjetas (cabecera + campos; la tasa comparte fila con el saldo), Seguridad con interruptores (candado, huella, notificaciones) y Todo listo en PC con resumen en 4 tarjetas.
- Esqueleto de Inicio en PC con las mismas 3 columnas que la pantalla cargada.

## Decisiones tomadas
- `CONTINUAR-EN-OTRO-CHAT.md` y `PRUEBAS-AL-FINAL.md` recibidos y leídos.
- El esqueleto de carga con forma del Inicio nuevo se hace en la sesión de Inicio.
- «¿Olvidaste el PIN?»: hoja inferior en celular, diálogo centrado en PC.

## Reglas generales de diseño
Están en `guia-rediseno.md`. Novedades de estas sesiones:
- Radios opción C: aplicados **solo al arranque**. En las demás secciones se decide cuando toque.
- Formularios y confirmaciones: hoja en celular, ventana o diálogo centrado en PC (guía §16 y §17): vale para toda la app.

## Cómo se trabaja cada sección
Además del diseño, en cada sección se revisa qué mejorar en coherencia, estructura, escalabilidad y relación con el resto de la app, y se propone (pedido por Sebas el 2026-12-13).

## Entregas y comunicación
- Zip solo con los archivos modificados, respetando rutas. Sin `LEEME`: los pasos van en el chat.

## Sincronización prototipo ↔ app
- Pantallas de huella, PIN fácil, Cancelar, carga lenta y las de PC: aprobadas e implementadas.
- PC «no coincide»: título igualado al de la app («Elige un PIN de 4 dígitos»).

## Pendiente de probar
- Bienvenida en un teléfono real con una cuenta nueva de Google (incluye Importar un respaldo, PIN, huella y notificaciones).
1. Teléfono real: entrar y salir con Google, PIN, huella, «¿Olvidaste el PIN?», icono nuevo (reinstalando).
2. Cuadrado verde al abrir la app (guía §18): imagen aparte, según cómo se vea en el celular.
