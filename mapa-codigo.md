# Mapa de código — mis-finanzas

> **Archivo generado — no editar a mano.** Se regenera con `node scripts/generar-mapa.js` (y `--check` en CI lo verifica). Sirve para saber **qué archivo mirar**, no qué hace cada función: el comportamiento real siempre está en el código. Reglas y advertencias escritas a mano: [`arquitectura-archivos.md`](./arquitectura-archivos.md).

Lista solo declaraciones de nivel superior (funciones, y constantes/objetos globales en PascalCase o MAYÚSCULAS). No incluye funciones anidadas ni métodos de objetos. Ver los límites en la cabecera de `scripts/generar-mapa.js`.

## 1. Archivos y cómo cargan

| Archivo | Carga | Funciones | Globales |
|---|---|---|---|
| `js/core/apariencia.js` | módulo ES — importado por `js/main.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js` | 7 | 0 |
| `js/core/arranque-ui.js` | módulo ES — importado por `js/main.js` | 0 | 0 |
| `js/core/async-css.js` | módulo ES — importado por `js/main.js` | 0 | 0 |
| `js/core/bienvenida-arranque.js` | módulo ES — importado por `js/main.js`, `js/modules/bienvenida.js` | 3 | 0 |
| `js/core/bootstrap.js` | módulo ES — importado por `js/main.js` | 0 | 0 |
| `js/core/busqueda-global.js` | módulo ES — importado por `js/main.js` | 0 | 0 |
| `js/core/busqueda.js` | módulo ES — importado por `js/core/busqueda-global.js`, `js/main.js` | 5 | 1 |
| `js/core/calc-helpers.js` | módulo ES — importado por `js/core/busqueda-global.js`, `js/core/cobros.js`, `js/core/eventos-base.js`, `js/core/fuentes-filtro.js`, `js/core/historia.js`, `js/core/huella.js`, `js/core/movimientos.js`, `js/core/patrimonio.js`, `js/core/periodo.js`, `js/core/persistencia.js`, `js/core/personas-core.js`, `js/core/refresh.js`, `js/core/rendimiento.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/alcancia.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js` | 24 | 0 |
| `js/core/catalogo-entidades.js` | módulo ES — importado por `js/core/iconos-cuenta.js`, `js/main.js` | 0 | 0 |
| `js/core/catalogo-iconos.js` | módulo ES — importado por `js/main.js`, `js/modules/cuentas.js` | 0 | 1 |
| `js/core/cierre.js` | lazy — grupo `cierre` | 1 | 0 |
| `js/core/cobros.js` | módulo ES — importado por `js/main.js`, `js/modules/analisis.js`, `js/modules/inicio.js` | 12 | 1 |
| `js/core/color-picker.js` | módulo ES — importado por `js/main.js`, `js/modules/cuentas.js`, `js/modules/tarjetas-credito.js` | 1 | 0 |
| `js/core/cuenta-efectos.js` | módulo ES — importado por `js/core/cobros.js`, `js/main.js`, `js/modules/mesada.js`, `js/modules/prestado.js`, `js/modules/spotify.js` | 5 | 0 |
| `js/core/cuentas-fuentes.js` | módulo ES — importado por `js/core/busqueda-global.js`, `js/core/cierre.js`, `js/core/cobros.js`, `js/core/cuenta-efectos.js`, `js/core/diferencial.js`, `js/core/fuentes-filtro.js`, `js/core/historia.js`, `js/core/huella.js`, `js/core/iconos-cuenta.js`, `js/core/movimientos.js`, `js/core/patrimonio.js`, `js/core/persistencia.js`, `js/core/refresh.js`, `js/core/rendimiento.js`, `js/core/split.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js` | 43 | 3 |
| `js/core/diagnostico-foco.js` | módulo ES — importado por `js/main.js` | 4 | 3 |
| `js/core/dialogos.js` | módulo ES — importado por `js/core/calc-helpers.js`, `js/core/firebase-sync.js`, `js/core/movimientos.js`, `js/core/navegacion.js`, `js/core/notificaciones-push.js`, `js/core/patrimonio.js`, `js/core/persistencia.js`, `js/core/pin-bio.js`, `js/core/rendimiento.js`, `js/core/split.js`, `js/core/utilidades-ui.js`, `js/main.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js` | 10 | 0 |
| `js/core/diferencial.js` | módulo ES — importado por `js/main.js`, `js/modules/encargos.js`, `js/modules/prestado.js` | 22 | 0 |
| `js/core/disposicion-pc.js` | módulo ES — importado por `js/main.js` | 0 | 0 |
| `js/core/estado.js` | módulo ES — importado por `js/core/apariencia.js`, `js/core/bienvenida-arranque.js`, `js/core/busqueda-global.js`, `js/core/calc-helpers.js`, `js/core/cierre.js`, `js/core/cobros.js`, `js/core/cuenta-efectos.js`, `js/core/cuentas-fuentes.js`, `js/core/dialogos.js`, `js/core/diferencial.js`, `js/core/eventos-base.js`, `js/core/events.js`, `js/core/firebase-sync.js`, `js/core/fuentes-filtro.js`, `js/core/gastos-fijos-progress.js`, `js/core/historia.js`, `js/core/html-tag.js`, `js/core/huella.js`, `js/core/iconos-cuenta.js`, `js/core/ingresos.js`, `js/core/lazy-loader.js`, `js/core/modulos-activos.js`, `js/core/movimientos.js`, `js/core/patrimonio.js`, `js/core/periodo.js`, `js/core/persistencia.js`, `js/core/personas-core.js`, `js/core/refresh.js`, `js/core/rendimiento.js`, `js/core/secciones.js`, `js/core/split.js`, `js/core/utilidades-ui.js`, `js/core/wrapped-gate.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js` | 19 | 8 |
| `js/core/eventos-base.js` | módulo ES — importado por `js/core/firebase-sync.js`, `js/main.js` | 2 | 0 |
| `js/core/events.js` | módulo ES — importado por `js/core/apariencia.js`, `js/core/bienvenida-arranque.js`, `js/core/diferencial.js`, `js/core/firebase-sync.js`, `js/core/movimientos.js`, `js/core/notificaciones-push.js`, `js/core/pin-bio.js`, `js/core/refresh.js`, `js/core/utilidades-ui.js`, `js/main.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js` | 1 | 0 |
| `js/core/exportar-csv.js` | módulo ES — importado por `js/main.js`, `js/modules/configuracion.js` | 4 | 1 |
| `js/core/fecha.js` | módulo ES — importado por `js/core/cierre.js`, `js/core/dialogos.js`, `js/core/estado.js`, `js/core/gastos-fijos-progress.js`, `js/core/ingresos.js`, `js/core/patrimonio.js`, `js/core/periodo.js`, `js/core/rendimiento.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/configuracion.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/wrapped.js` | 1 | 0 |
| `js/core/firebase-init.js` | de entrada (módulo ES) | 0 | 0 |
| `js/core/firebase-sync.js` | módulo ES — importado por `js/main.js` | 0 | 0 |
| `js/core/formulario.js` | módulo ES — importado por `js/main.js`, `js/modules/gastos.js`, `js/modules/prestado.js` | 1 | 0 |
| `js/core/formularios-ui.js` | módulo ES — importado por `js/main.js`, `js/modules/gastos.js`, `js/modules/prestado.js` | 1 | 0 |
| `js/core/fuentes-filtro.js` | módulo ES — importado por `js/main.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js` | 1 | 0 |
| `js/core/fusion.js` | módulo ES — importado por `js/core/firebase-sync.js` | 18 | 3 |
| `js/core/gastos-fijos-progress.js` | módulo ES — importado por `js/main.js` | 0 | 0 |
| `js/core/globales-logica.js` | módulo ES — importado por `js/main.js` | 0 | 0 |
| `js/core/gmf.js` | módulo ES — importado por `js/main.js` | 4 | 5 |
| `js/core/historia.js` | módulo ES — importado por `js/core/movimientos.js`, `js/main.js` | 3 | 0 |
| `js/core/hojas.js` | módulo ES — importado por `js/main.js` | 1 | 0 |
| `js/core/html-tag.js` | módulo ES — importado por `js/core/apariencia.js`, `js/core/firebase-sync.js`, `js/core/iconos-cuenta.js`, `js/core/movimientos.js`, `js/core/refresh.js`, `js/core/utilidades-ui.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/analisis.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js` | 3 | 0 |
| `js/core/huella.js` | lazy — grupo `cierre` | 1 | 0 |
| `js/core/iconos-cuenta.js` | módulo ES — importado por `js/core/refresh.js`, `js/main.js`, `js/modules/bienvenida.js`, `js/modules/cuentas.js` | 7 | 0 |
| `js/core/ingresos.js` | módulo ES — importado por `js/core/cobros.js`, `js/core/firebase-sync.js`, `js/core/movimientos.js`, `js/core/periodo.js`, `js/core/refresh.js`, `js/core/wrapped-gate.js`, `js/main.js`, `js/modules/analisis.js`, `js/modules/configuracion.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js` | 6 | 0 |
| `js/core/invariantes.js` | módulo ES — importado por `js/core/cuentas-fuentes.js`, `js/core/globales-logica.js`, `js/core/persistencia.js`, `js/core/personas-core.js`, `js/core/validar-estado.js`, `js/main.js` | 7 | 1 |
| `js/core/lazy-loader.js` | módulo ES — importado por `js/core/bienvenida-arranque.js`, `js/core/busqueda-global.js`, `js/core/firebase-sync.js`, `js/core/huella.js`, `js/core/movimientos.js`, `js/main.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/inicio.js`, `js/modules/prestado.js` | 1 | 0 |
| `js/core/mas-menu.js` | módulo ES — importado por `js/main.js`, `js/modules/plata-comprometida.js`, `js/modules/tarjetas-credito.js` | 1 | 0 |
| `js/core/modulos-activos.js` | módulo ES — importado por `js/core/apariencia.js`, `js/core/firebase-sync.js`, `js/core/lazy-loader.js`, `js/main.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js` | 1 | 0 |
| `js/core/money-input.js` | módulo ES — importado por `js/main.js`, `js/modules/analisis.js` | 5 | 0 |
| `js/core/movimientos.js` | módulo ES — importado por `js/main.js`, `js/modules/alcancia.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/tarjetas-credito.js` | 18 | 1 |
| `js/core/navegacion.js` | módulo ES — importado por `js/core/busqueda-global.js`, `js/core/eventos-base.js`, `js/core/mas-menu.js`, `js/core/modulos-activos.js`, `js/core/movimientos.js`, `js/core/sheet-behavior.js`, `js/core/wrapped-gate.js`, `js/main.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js` | 8 | 0 |
| `js/core/notificaciones-push.js` | módulo ES — importado por `js/main.js` | 7 | 0 |
| `js/core/nube-rev.js` | módulo ES — importado por `js/core/firebase-sync.js`, `js/core/globales-logica.js`, `js/main.js` | 2 | 0 |
| `js/core/pantallas-arranque.js` | módulo ES — importado por `js/core/arranque-ui.js`, `js/core/firebase-init.js`, `js/core/firebase-sync.js`, `js/core/pin-bio.js`, `js/main.js`, `js/modules/configuracion.js` | 9 | 2 |
| `js/core/patrimonio.js` | módulo ES — importado por `js/core/firebase-sync.js`, `js/core/huella.js`, `js/core/ingresos.js`, `js/core/movimientos.js`, `js/core/persistencia.js`, `js/core/refresh.js`, `js/main.js`, `js/modules/analisis.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/tarjetas-credito.js` | 25 | 1 |
| `js/core/payload-codec.js` | módulo ES — importado por `js/core/cierre.js`, `js/core/firebase-sync.js` | 4 | 1 |
| `js/core/periodo.js` | módulo ES — importado por `js/core/cierre.js`, `js/core/firebase-sync.js`, `js/core/huella.js`, `js/core/refresh.js`, `js/core/wrapped-gate.js`, `js/main.js`, `js/modules/analisis.js`, `js/modules/configuracion.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/wrapped.js` | 1 | 0 |
| `js/core/persistencia.js` | módulo ES — importado por `js/core/apariencia.js`, `js/core/bootstrap.js`, `js/core/cierre.js`, `js/core/diferencial.js`, `js/core/eventos-base.js`, `js/core/firebase-sync.js`, `js/core/formulario.js`, `js/core/huella.js`, `js/core/ingresos.js`, `js/core/movimientos.js`, `js/core/periodo.js`, `js/core/refresh.js`, `js/core/split.js`, `js/main.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js` | 12 | 3 |
| `js/core/personas-core.js` | módulo ES — importado por `js/core/busqueda-global.js`, `js/core/diferencial.js`, `js/core/movimientos.js`, `js/core/persistencia.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/alcancia.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js` | 1 | 0 |
| `js/core/personas-init.js` | módulo ES — importado por `js/main.js` | 1 | 0 |
| `js/core/pin-bio.js` | módulo ES — importado por `js/main.js` | 0 | 0 |
| `js/core/pin-huella.js` | módulo ES — importado por `js/core/pin-bio.js`, `js/main.js`, `js/modules/bienvenida.js` | 10 | 4 |
| `js/core/pin-seguridad.js` | módulo ES — importado por `js/core/pin-bio.js`, `js/main.js`, `js/modules/bienvenida.js` | 14 | 4 |
| `js/core/plan-deudas.js` | módulo ES — importado por `js/core/globales-logica.js`, `js/main.js`, `js/modules/analisis.js` | 1 | 0 |
| `js/core/puente.js` | módulo ES — importado por `js/core/apariencia.js`, `js/core/arranque-ui.js`, `js/core/async-css.js`, `js/core/bienvenida-arranque.js`, `js/core/bootstrap.js`, `js/core/busqueda.js`, `js/core/calc-helpers.js`, `js/core/catalogo-iconos.js`, `js/core/cierre.js`, `js/core/cobros.js`, `js/core/color-picker.js`, `js/core/cuenta-efectos.js`, `js/core/cuentas-fuentes.js`, `js/core/dialogos.js`, `js/core/diferencial.js`, `js/core/disposicion-pc.js`, `js/core/estado.js`, `js/core/eventos-base.js`, `js/core/events.js`, `js/core/exportar-csv.js`, `js/core/fecha.js`, `js/core/formulario.js`, `js/core/formularios-ui.js`, `js/core/fuentes-filtro.js`, `js/core/gastos-fijos-progress.js`, `js/core/globales-logica.js`, `js/core/gmf.js`, `js/core/historia.js`, `js/core/hojas.js`, `js/core/html-tag.js`, `js/core/huella.js`, `js/core/iconos-cuenta.js`, `js/core/ingresos.js`, `js/core/lazy-loader.js`, `js/core/mas-menu.js`, `js/core/modulos-activos.js`, `js/core/money-input.js`, `js/core/movimientos.js`, `js/core/navegacion.js`, `js/core/notificaciones-push.js`, `js/core/pantallas-arranque.js`, `js/core/patrimonio.js`, `js/core/periodo.js`, `js/core/persistencia.js`, `js/core/personas-core.js`, `js/core/personas-init.js`, `js/core/pin-huella.js`, `js/core/pin-seguridad.js`, `js/core/refresh.js`, `js/core/registro-errores.js`, `js/core/rendimiento.js`, `js/core/reordenable.js`, `js/core/resumen-datos.js`, `js/core/saldos-ocultos.js`, `js/core/secciones.js`, `js/core/sheet-behavior.js`, `js/core/sheet-teclado.js`, `js/core/split.js`, `js/core/sw-registro.js`, `js/core/ui.js`, `js/core/utilidades-ui.js`, `js/core/wait-for.js`, `js/core/wrapped-gate.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js` | 2 | 0 |
| `js/core/refresh.js` | módulo ES — importado por `js/core/apariencia.js`, `js/core/arranque-ui.js`, `js/core/firebase-sync.js`, `js/core/gastos-fijos-progress.js`, `js/core/lazy-loader.js`, `js/core/mas-menu.js`, `js/core/movimientos.js`, `js/core/pin-bio.js`, `js/core/utilidades-ui.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js` | 7 | 1 |
| `js/core/registro-errores.js` | módulo ES — importado por `js/core/diagnostico-foco.js`, `js/main.js`, `js/modules/configuracion.js` | 5 | 5 |
| `js/core/reglas.js` | módulo ES — importado por `js/core/globales-logica.js`, `js/core/salud.js`, `js/main.js`, `js/modules/inicio.js` | 1 | 0 |
| `js/core/rendimiento.js` | módulo ES — importado por `js/core/busqueda-global.js`, `js/core/patrimonio.js`, `js/core/periodo.js`, `js/core/refresh.js`, `js/main.js`, `js/modules/bienvenida.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/inicio.js`, `js/modules/prestado.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js` | 36 | 0 |
| `js/core/reordenable.js` | módulo ES — importado por `js/main.js`, `js/modules/cuentas.js` | 1 | 0 |
| `js/core/respaldos.js` | módulo ES — importado por `js/core/firebase-sync.js` | 18 | 4 |
| `js/core/resumen-datos.js` | módulo ES — importado por `js/main.js`, `js/modules/configuracion.js` | 5 | 1 |
| `js/core/saldos-ocultos.js` | módulo ES — importado por `js/main.js` | 0 | 0 |
| `js/core/salud.js` | módulo ES — importado por `js/core/globales-logica.js`, `js/main.js`, `js/modules/analisis.js`, `js/modules/inicio.js` | 1 | 0 |
| `js/core/secciones.js` | módulo ES — importado por `js/core/cuentas-fuentes.js`, `js/core/fuentes-filtro.js`, `js/core/mas-menu.js`, `js/core/modulos-activos.js`, `js/core/refresh.js`, `js/main.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/tarjetas-credito.js` | 2 | 1 |
| `js/core/sheet-behavior.js` | módulo ES — importado por `js/main.js`, `js/modules/alcancia.js` | 0 | 1 |
| `js/core/sheet-teclado.js` | módulo ES — importado por `js/core/formularios-ui.js`, `js/core/sheet-behavior.js`, `js/main.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/tarjetas-credito.js` | 8 | 1 |
| `js/core/split.js` | módulo ES — importado por `js/main.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/mesada.js`, `js/modules/prestado.js`, `js/modules/spotify.js` | 10 | 0 |
| `js/core/sw-registro.js` | módulo ES — importado por `js/main.js` | 1 | 0 |
| `js/core/ui.js` | módulo ES — importado por `js/core/arranque-ui.js`, `js/core/cuentas-fuentes.js`, `js/core/disposicion-pc.js`, `js/core/eventos-base.js`, `js/core/formularios-ui.js`, `js/core/mas-menu.js`, `js/core/modulos-activos.js`, `js/core/movimientos.js`, `js/core/navegacion.js`, `js/core/refresh.js`, `js/core/rendimiento.js`, `js/main.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js` | 1 | 0 |
| `js/core/umbrales.js` | módulo ES — importado por `js/core/globales-logica.js`, `js/core/reglas.js`, `js/core/salud.js`, `js/core/wrapped-gate.js`, `js/main.js`, `js/modules/analisis.js`, `js/modules/configuracion.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/wrapped.js` | 1 | 0 |
| `js/core/utilidades-ui.js` | módulo ES — importado por `js/core/eventos-base.js`, `js/core/movimientos.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js` | 9 | 2 |
| `js/core/validar-estado.js` | módulo ES — importado por `js/core/firebase-sync.js` | 2 | 2 |
| `js/core/wait-for.js` | módulo ES — importado por `js/main.js`, `js/modules/alcancia.js` | 1 | 0 |
| `js/core/wrapped-gate.js` | módulo ES — importado por `js/main.js` | 9 | 2 |
| `js/modules/actividad-reciente.js` | lazy — grupo `historial` | 0 | 0 |
| `js/modules/alcancia.js` | lazy — grupo `alcancia` | 30 | 0 |
| `js/modules/analisis.js` | lazy — grupo `analisis` | 16 | 0 |
| `js/modules/bienvenida.js` | lazy — grupo `bienvenida` | 33 | 2 |
| `js/modules/configuracion.js` | lazy — grupo `config` | 35 | 1 |
| `js/modules/cuentas.js` | lazy — grupo `cuentas` | 117 | 4 |
| `js/modules/encargos.js` | lazy — grupo `encargos` | 93 | 0 |
| `js/modules/gastos.js` | módulo ES — importado por `js/core/eventos-base.js`, `js/main.js` | 26 | 1 |
| `js/modules/inicio.js` | módulo ES — importado por `js/core/arranque-ui.js`, `js/main.js`, `js/modules/analisis.js`, `js/modules/gastos.js`, `js/modules/plata-comprometida.js` | 29 | 2 |
| `js/modules/mesada.js` | lazy — grupo `mesada` | 58 | 1 |
| `js/modules/personas.js` | módulo ES — importado por `js/core/busqueda-global.js`, `js/core/diferencial.js`, `js/core/personas-init.js`, `js/main.js`, `js/modules/encargos.js`, `js/modules/mesada.js`, `js/modules/prestado.js`, `js/modules/spotify.js` | 40 | 1 |
| `js/modules/plata-comprometida.js` | lazy — grupo `comprometida` | 32 | 0 |
| `js/modules/prestado.js` | lazy — grupo `prestamos` | 123 | 0 |
| `js/modules/spotify.js` | lazy — grupo `spotify` | 41 | 2 |
| `js/modules/subcuentas.js` | lazy — grupo `cuentas` | 58 | 0 |
| `js/modules/tarjetas-credito.js` | lazy — grupo `tarjetas` | 40 | 2 |
| `js/modules/wrapped.js` | lazy — grupo `wrapped` | 115 | 3 |

## 2. Qué declara cada archivo

### `js/core/apariencia.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`

**Funciones:** `_boton`, `_i`, `_item`, `_opcion`, `_vistaPrevia`, `elegirApariencia`, `htmlApariencia`

### `js/core/arranque-ui.js`

Carga: módulo ES — importado por `js/main.js`

**Funciones:** —

### `js/core/async-css.js`

Carga: módulo ES — importado por `js/main.js`

**Funciones:** —

### `js/core/bienvenida-arranque.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/bienvenida.js`

**Funciones:** `debeMostrarBienvenida`, `mostrarBienvenida`, `sinDatosPropios`

### `js/core/bootstrap.js`

Carga: módulo ES — importado por `js/main.js`

**Funciones:** —

### `js/core/busqueda-global.js`

Carga: módulo ES — importado por `js/main.js`

**Funciones:** —

### `js/core/busqueda.js`

Carga: módulo ES — importado por `js/core/busqueda-global.js`, `js/main.js`

**Funciones:** `agruparResultados`, `buscar`, `fechaDeTexto`, `montoDeTexto`, `norm`

**Globales:** `MIN_CARACTERES`

### `js/core/calc-helpers.js`

Carga: módulo ES — importado por `js/core/busqueda-global.js`, `js/core/cobros.js`, `js/core/eventos-base.js`, `js/core/fuentes-filtro.js`, `js/core/historia.js`, `js/core/huella.js`, `js/core/movimientos.js`, `js/core/patrimonio.js`, `js/core/periodo.js`, `js/core/persistencia.js`, `js/core/personas-core.js`, `js/core/refresh.js`, `js/core/rendimiento.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/alcancia.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js`

**Funciones:** `_ensureMesadas`, `_getCuotaAnio`, `_mesNombreDeKey`, `_saldoEncargosEnCuenta`, `cuotaMesadaDelAnio`, `Deudas`, `encargoComprometido`, `encargoLibre`, `encargoQuedariaNegativo`, `encargoSaldo`, `encargoSaldosPorCuenta`, `getDeudorSaldo`, `getMesadaData`, `getMiDeudaSaldo`, `getTCById`, `mesadaAnioVista`, `mesadaFijarAnioVista`, `mesadaOrigenDeMovimientoEncargo`, `saldosNegativosEnEstado`, `spotifyPersonaPagadaVigente`, `tcCupoDisponible`, `tcCupoUsadoPct`, `totalMisDeudasPendiente`, `totalPrestadoPendiente`

### `js/core/catalogo-entidades.js`

Carga: módulo ES — importado por `js/core/iconos-cuenta.js`, `js/main.js`

**Funciones:** —

### `js/core/catalogo-iconos.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/cuentas.js`

**Funciones:** —

**Globales:** `ICONOS_BIBLIOTECA`

### `js/core/cierre.js`

Carga: lazy — grupo `cierre`

**Funciones:** `Cierre`

### `js/core/cobros.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/analisis.js`, `js/modules/inicio.js`

**Funciones:** `_cobroEntrar`, `_cobroSacar`, `cobroAvisoMes`, `cobroBorrar`, `cobroFuentesDe`, `cobroMesTexto`, `cobroRegistrar`, `cobroRevertir`, `cobrosDeIngresoFijo`, `ingresoFijoEsperadoEn`, `ingresoFijoEstadoMes`, `ingresoFijoPorId`

**Globales:** `COBRO_MES_RE`

### `js/core/color-picker.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/cuentas.js`, `js/modules/tarjetas-credito.js`

**Funciones:** `marcarColorSeleccionado`

### `js/core/cuenta-efectos.js`

Carga: módulo ES — importado por `js/core/cobros.js`, `js/main.js`, `js/modules/mesada.js`, `js/modules/prestado.js`, `js/modules/spotify.js`

**Funciones:** `cuentaRastreable`, `entrarEnCuenta`, `filaPropiaViva`, `moverEnCuenta`, `sacarDeCuenta`

### `js/core/cuentas-fuentes.js`

Carga: módulo ES — importado por `js/core/busqueda-global.js`, `js/core/cierre.js`, `js/core/cobros.js`, `js/core/cuenta-efectos.js`, `js/core/diferencial.js`, `js/core/fuentes-filtro.js`, `js/core/historia.js`, `js/core/huella.js`, `js/core/iconos-cuenta.js`, `js/core/movimientos.js`, `js/core/patrimonio.js`, `js/core/persistencia.js`, `js/core/refresh.js`, `js/core/rendimiento.js`, `js/core/split.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`

**Funciones:** `_buildFuentesOpts`, `_clasePorCuenta`, `_cuentasArr`, `_fuenteHuerfana`, `_libroPata`, `_listaFuentes`, `_luminancia`, `ajustarSaldoCuenta`, `asegurarEfectivo`, `colorCuenta`, `colorLegible`, `cuentaDeSubcuenta`, `cuentasActivas`, `cuentasAhorro`, `cuentasConSaldo`, `cuentasTodas`, `descontarFuente`, `disponibleActivo`, `esCuentaAhorro`, `esCuentaFija`, `esFuenteCuenta`, `Fuente`, `fuenteBadgeClass`, `fuenteDeCuenta`, `fuenteHtml`, `fuenteLabel`, `fuenteTexto`, `getCuenta`, `getCuentaDeFuente`, `getFuentes`, `getFuentesSinTC`, `getSaldoFuente`, `idDeFuenteCuenta`, `Libro`, `limiteSubcuentas`, `nombreCuenta`, `opcionesCuenta`, `Plata`, `poblarFuente`, `redondearCentavos`, `saldoCuentas`, `subcuentasDeCuenta`, `sumarFuente`

**Globales:** `CuentaPantallas`, `FUENTE_CUENTA_PREFIJO`, `PRODUCTOS_CUENTA`

### `js/core/diagnostico-foco.js`

Carga: módulo ES — importado por `js/main.js`

**Funciones:** `anotar`, `describir`, `esCampo`, `instalarDiagnosticoFoco`

**Globales:** `ESPERA_TOQUE_MS`, `PERDIDA_INSTANTANEA_MS`, `SIN_TECLADO`

### `js/core/dialogos.js`

Carga: módulo ES — importado por `js/core/calc-helpers.js`, `js/core/firebase-sync.js`, `js/core/movimientos.js`, `js/core/navegacion.js`, `js/core/notificaciones-push.js`, `js/core/patrimonio.js`, `js/core/persistencia.js`, `js/core/pin-bio.js`, `js/core/rendimiento.js`, `js/core/split.js`, `js/core/utilidades-ui.js`, `js/main.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js`

**Funciones:** `_closeDialog`, `_fechaSafe`, `_toastTexto`, `avisarMovimientoBloqueado`, `avisarNoSePuede`, `confirmarBorrarMovimientoViejo`, `confirmarEliminar`, `dialogo`, `nivelAntiguedadMovimiento`, `toast`

**Asigna a `window`:** `_dialogResolve`

### `js/core/diferencial.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/encargos.js`, `js/modules/prestado.js`

**Funciones:** `_diffActualizarMiCuenta`, `_diffFuentesOptsHtml`, `_diffNombreParte`, `diffAddParte`, `diffAplicar`, `diffCalcular`, `diffElegirPersona`, `diffEstaAbierto`, `diffInstancia`, `diffRegistrarInstancia`, `diffRemoveParte`, `diffRenderHistorial`, `diffRenderPartes`, `diffReset`, `diffResumen`, `diffSetCuentaEntrada`, `diffSetCuentaSalida`, `diffSetMonto`, `diffToggle`, `diffTogglePagoYo`, `diffValidarIntercambios`, `diffValidarMiCuenta`

### `js/core/disposicion-pc.js`

Carga: módulo ES — importado por `js/main.js`

**Funciones:** —

### `js/core/estado.js`

Carga: módulo ES — importado por `js/core/apariencia.js`, `js/core/bienvenida-arranque.js`, `js/core/busqueda-global.js`, `js/core/calc-helpers.js`, `js/core/cierre.js`, `js/core/cobros.js`, `js/core/cuenta-efectos.js`, `js/core/cuentas-fuentes.js`, `js/core/dialogos.js`, `js/core/diferencial.js`, `js/core/eventos-base.js`, `js/core/events.js`, `js/core/firebase-sync.js`, `js/core/fuentes-filtro.js`, `js/core/gastos-fijos-progress.js`, `js/core/historia.js`, `js/core/html-tag.js`, `js/core/huella.js`, `js/core/iconos-cuenta.js`, `js/core/ingresos.js`, `js/core/lazy-loader.js`, `js/core/modulos-activos.js`, `js/core/movimientos.js`, `js/core/patrimonio.js`, `js/core/periodo.js`, `js/core/persistencia.js`, `js/core/personas-core.js`, `js/core/refresh.js`, `js/core/rendimiento.js`, `js/core/secciones.js`, `js/core/split.js`, `js/core/utilidades-ui.js`, `js/core/wrapped-gate.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js`

**Funciones:** `_claseValida`, `crearMovimientoApertura`, `Dinero`, `esAbonoDeDeuda`, `escHtml`, `fmt`, `fmtInput`, `fmtNoCents`, `fmtSaldoSelector`, `getCatsFijo`, `getCatsVar`, `hoy`, `iniciales`, `medirAnchoTexto`, `mesKey`, `pintarAvatarPersona`, `poblarCatSelect`, `setEstado`, `uid`

**Globales:** `CATS_FIJO_DEFAULT`, `CATS_VAR_DEFAULT`, `CLASES_MOVIMIENTO`, `MAX`, `MC`, `S`, `TIPO_ALCANCIA`, `TIPO_PAGO_COMPLETO`

### `js/core/eventos-base.js`

Carga: módulo ES — importado por `js/core/firebase-sync.js`, `js/main.js`

**Funciones:** `_bindInputsAS`, `_initEventListeners`

### `js/core/events.js`

Carga: módulo ES — importado por `js/core/apariencia.js`, `js/core/bienvenida-arranque.js`, `js/core/diferencial.js`, `js/core/firebase-sync.js`, `js/core/movimientos.js`, `js/core/notificaciones-push.js`, `js/core/pin-bio.js`, `js/core/refresh.js`, `js/core/utilidades-ui.js`, `js/main.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`

**Funciones:** `Events`

### `js/core/exportar-csv.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/configuracion.js`

**Funciones:** `aCSV`, `descargarCSV`, `escaparFormula`, `filasLibro`

**Globales:** `TIPOS`

### `js/core/fecha.js`

Carga: módulo ES — importado por `js/core/cierre.js`, `js/core/dialogos.js`, `js/core/estado.js`, `js/core/gastos-fijos-progress.js`, `js/core/ingresos.js`, `js/core/patrimonio.js`, `js/core/periodo.js`, `js/core/rendimiento.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/configuracion.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/wrapped.js`

**Funciones:** `Fecha`

### `js/core/firebase-init.js`

Carga: de entrada (módulo ES)

**Funciones:** —

### `js/core/firebase-sync.js`

Carga: módulo ES — importado por `js/main.js`

**Funciones:** —

### `js/core/formulario.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/gastos.js`, `js/modules/prestado.js`

**Funciones:** `Formulario`

### `js/core/formularios-ui.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/gastos.js`, `js/modules/prestado.js`

**Funciones:** `mostrarAlertaFuente`

### `js/core/fuentes-filtro.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`

**Funciones:** `FuentesFiltro`

### `js/core/fusion.js`

Carga: módulo ES — importado por `js/core/firebase-sync.js`

**Funciones:** `_alcanciaCoherente`, `_centavos`, `_firmaReversion`, `_personaIdsUsadas`, `ADITIVOS_POR_RUTA`, `clon`, `conciliarAlcancia`, `conId`, `deduplicarReversionesConcurrentes`, `esObjeto`, `fusionarConjunto`, `fusionarEstados`, `fusionarListaConId`, `fusionarRegistro`, `fusionarValor`, `igual`, `MAXIMOS_POR_RUTA`, `reponerPersonasReferenciadas`

**Globales:** `ADITIVOS`, `CLAVES_NATURALES`, `MAXIMOS`

### `js/core/gastos-fijos-progress.js`

Carga: módulo ES — importado por `js/main.js`

**Funciones:** —

### `js/core/globales-logica.js`

Carga: módulo ES — importado por `js/main.js`

**Funciones:** —

### `js/core/gmf.js`

Carga: módulo ES — importado por `js/main.js`

**Funciones:** `calcularGmf`, `centavos`, `maximoConGmf`, `topeGmf`

**Globales:** `DESTINOS`, `SIN_COBRO`, `TARIFA`, `TOPE_UVT`, `UVT`

### `js/core/historia.js`

Carga: módulo ES — importado por `js/core/movimientos.js`, `js/main.js`

**Funciones:** `_hallarPorId`, `_listaHistoria`, `Historia`

### `js/core/hojas.js`

Carga: módulo ES — importado por `js/main.js`

**Funciones:** `insertarHojas`

### `js/core/html-tag.js`

Carga: módulo ES — importado por `js/core/apariencia.js`, `js/core/firebase-sync.js`, `js/core/iconos-cuenta.js`, `js/core/movimientos.js`, `js/core/refresh.js`, `js/core/utilidades-ui.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/analisis.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`

**Funciones:** `_htmlEscapeValue`, `html`, `raw`

### `js/core/huella.js`

Carga: lazy — grupo `cierre`

**Funciones:** `Huella`

### `js/core/iconos-cuenta.js`

Carga: módulo ES — importado por `js/core/refresh.js`, `js/main.js`, `js/modules/bienvenida.js`, `js/modules/cuentas.js`

**Funciones:** `aparienciaDePreset`, `getIconoData`, `glifoSvg`, `hexToRgb`, `iconoPresetHtml`, `logoSvg`, `renderIconoCustom`

### `js/core/ingresos.js`

Carga: módulo ES — importado por `js/core/cobros.js`, `js/core/firebase-sync.js`, `js/core/movimientos.js`, `js/core/periodo.js`, `js/core/refresh.js`, `js/core/wrapped-gate.js`, `js/main.js`, `js/modules/analisis.js`, `js/modules/configuracion.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js`

**Funciones:** `_esEntradaEspejoNoIngreso`, `_esGastoVarNoReal`, `entradasIngresoReal`, `gastosMes`, `ingresosRealesDelMes`, `mesActual`

### `js/core/invariantes.js`

Carga: módulo ES — importado por `js/core/cuentas-fuentes.js`, `js/core/globales-logica.js`, `js/core/persistencia.js`, `js/core/personas-core.js`, `js/core/validar-estado.js`, `js/main.js`

**Funciones:** `_correr`, `_estadoGlobal`, `_normalizar`, `aTexto`, `registrar`, `verificar`, `vigilar`

**Globales:** `Invariantes`

### `js/core/lazy-loader.js`

Carga: módulo ES — importado por `js/core/bienvenida-arranque.js`, `js/core/busqueda-global.js`, `js/core/firebase-sync.js`, `js/core/huella.js`, `js/core/movimientos.js`, `js/main.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/inicio.js`, `js/modules/prestado.js`

**Funciones:** `Loader`

### `js/core/mas-menu.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/plata-comprometida.js`, `js/modules/tarjetas-credito.js`

**Funciones:** `closeMas`

### `js/core/modulos-activos.js`

Carga: módulo ES — importado por `js/core/apariencia.js`, `js/core/firebase-sync.js`, `js/core/lazy-loader.js`, `js/main.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`

**Funciones:** `applyModulos`

### `js/core/money-input.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/analisis.js`

**Funciones:** `_milesFormatear`, `_montoAlEscribir`, `_montoCursor`, `_montoFormatear`, `parseMiles`

### `js/core/movimientos.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/alcancia.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/tarjetas-credito.js`

**Funciones:** `_confirmacionMovimientoGenerico`, `_cuentaOperacionesPosteriores`, `_duenoDeFilaSecundaria`, `_eliminarMovimientoImpl`, `_filaSecundariaTieneDueno`, `_indiceDeDuenos`, `_rerenderCuentaActiva`, `_revertirMovimientoGenerico`, `_simularMovimientoGenerico`, `_terminarMovimientoGenerico`, `_ubicarMovimientoGenerico`, `abrirDetalleMovimiento`, `confirmarSimulacionReversion`, `eliminarDesdeDetalle`, `eliminarMovimiento`, `eliminarMovimientoDe`, `registrarDueno`, `toggleExtraordinario`

**Globales:** `Duenos`

### `js/core/navegacion.js`

Carga: módulo ES — importado por `js/core/busqueda-global.js`, `js/core/eventos-base.js`, `js/core/mas-menu.js`, `js/core/modulos-activos.js`, `js/core/movimientos.js`, `js/core/sheet-behavior.js`, `js/core/wrapped-gate.js`, `js/main.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js`

**Funciones:** `_hideScreenLoading`, `_precargarPorIntencion`, `_sheetAccesible`, `_sheetFondoInerte`, `_showScreenLoading`, `closeSheet`, `openSheet`, `showScreen`

### `js/core/notificaciones-push.js`

Carga: módulo ES — importado por `js/main.js`

**Funciones:** `_cargarSdkMensajeria`, `_estadoPush`, `_mensajePushError`, `_obtenerTokenPush`, `_pushYaActivo`, `_refrescarEstadoPush`, `activarNotificaciones`

### `js/core/nube-rev.js`

Carga: módulo ES — importado por `js/core/firebase-sync.js`, `js/core/globales-logica.js`, `js/main.js`

**Funciones:** `escribirConBase`, `revDe`

### `js/core/pantallas-arranque.js`

Carga: módulo ES — importado por `js/core/arranque-ui.js`, `js/core/firebase-init.js`, `js/core/firebase-sync.js`, `js/core/pin-bio.js`, `js/main.js`, `js/modules/configuracion.js`

**Funciones:** `abrirConPin`, `escribirTextoDeCarga`, `esperarPantallaDelPin`, `mostrarPantallaCarga`, `mostrarPantallaLogin`, `ocultarPantallaCarga`, `pantallaDelPinLista`, `ponerEnPantalla`, `verReintentar`

**Globales:** `TEXTO_CARGA`, `TEXTO_DEMORA`

### `js/core/patrimonio.js`

Carga: módulo ES — importado por `js/core/firebase-sync.js`, `js/core/huella.js`, `js/core/ingresos.js`, `js/core/movimientos.js`, `js/core/persistencia.js`, `js/core/refresh.js`, `js/main.js`, `js/modules/analisis.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/tarjetas-credito.js`

**Funciones:** `_actualizarCierresPatrimonio`, `_ajusteAlcanciaPorFecha`, `_ajusteDeudasSinCuentaPorFecha`, `_movimientosDeudaSinCuenta`, `_patrimonioDependenciasListas`, `_saldoPlataComprometidaAjeno`, `calcBienes`, `calcDeudaAjenaDeTarjeta`, `calcDeudaTcPropia`, `calcDeudaTcPropiaDeTarjeta`, `calcLiquidez`, `calcPatrimonioConBienes`, `calcPatrimonioDesglose`, `calcPatrimonioTotal`, `calcPatrimonioVisible`, `calcSaldoInicialPendiente`, `calcValorBien`, `diaCreacionMovimiento`, `medirPatrimonioParaHistorial`, `patrimonioFormulaTexto`, `purgarAperturaDelHistorial`, `purgarEfectoEnHistorial`, `quitarDeHistorial`, `recalcularMontoBaseHistorial`, `snapshotPatrimonio`

**Globales:** `ME_DEBEN_ABRE`

### `js/core/payload-codec.js`

Carga: módulo ES — importado por `js/core/cierre.js`, `js/core/firebase-sync.js`

**Funciones:** `_aBase64`, `_deBase64`, `codificarPayload`, `decodificarPayload`

**Globales:** `PREFIJO_GZ`

### `js/core/periodo.js`

Carga: módulo ES — importado por `js/core/cierre.js`, `js/core/firebase-sync.js`, `js/core/huella.js`, `js/core/refresh.js`, `js/core/wrapped-gate.js`, `js/main.js`, `js/modules/analisis.js`, `js/modules/configuracion.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/wrapped.js`

**Funciones:** `Periodo`

### `js/core/persistencia.js`

Carga: módulo ES — importado por `js/core/apariencia.js`, `js/core/bootstrap.js`, `js/core/cierre.js`, `js/core/diferencial.js`, `js/core/eventos-base.js`, `js/core/firebase-sync.js`, `js/core/formulario.js`, `js/core/huella.js`, `js/core/ingresos.js`, `js/core/movimientos.js`, `js/core/periodo.js`, `js/core/refresh.js`, `js/core/split.js`, `js/main.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js`

**Funciones:** `_ensureSpotify`, `aplicarMigraciones`, `claseEfectivaMovimiento`, `conEstadoAislado`, `hidratarEstado`, `load`, `movimientosSinClase`, `parseMoney`, `parsePct`, `registrarSonda`, `save`, `setMoneyInput`

**Globales:** `MIGRACIONES`, `SCHEMA_BASE`, `SCHEMA_VERSION_ACTUAL`

### `js/core/personas-core.js`

Carga: módulo ES — importado por `js/core/busqueda-global.js`, `js/core/diferencial.js`, `js/core/movimientos.js`, `js/core/persistencia.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/alcancia.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js`

**Funciones:** `Personas`

### `js/core/personas-init.js`

Carga: módulo ES — importado por `js/main.js`

**Funciones:** `_intentarInyectarPersonaSheets`

### `js/core/pin-bio.js`

Carga: módulo ES — importado por `js/main.js`

**Funciones:** —

### `js/core/pin-huella.js`

Carga: módulo ES — importado por `js/core/pin-bio.js`, `js/main.js`, `js/modules/bienvenida.js`

**Funciones:** `_b64urlToUint8`, `_setCredId`, `_uint8ToB64url`, `huellaActivada`, `huellaAutenticar`, `huellaBorrar`, `huellaCredencial`, `huellaDisponible`, `huellaMarcar`, `huellaRegistrar`

**Globales:** `BIO_KEY`, `BIO_VERSION`, `CRED_KEY`, `VER_KEY`

### `js/core/pin-seguridad.js`

Carga: módulo ES — importado por `js/core/pin-bio.js`, `js/main.js`, `js/modules/bienvenida.js`

**Funciones:** `_nuevaSal`, `_setPin`, `bloqueoRestanteMs`, `borrarPin`, `guardarPinNuevo`, `hashPin`, `leerPin`, `limpiarFallos`, `pinCoincide`, `pinDebil`, `pinParaGuardar`, `registrarFallo`, `segundosDeBloqueo`, `sha256`

**Globales:** `FAIL_KEY`, `LOCK_KEY`, `PIN_KEY`, `PIN_VUELTAS`

### `js/core/plan-deudas.js`

Carga: módulo ES — importado por `js/core/globales-logica.js`, `js/main.js`, `js/modules/analisis.js`

**Funciones:** `PlanDeudas`

### `js/core/puente.js`

Carga: módulo ES — importado por `js/core/apariencia.js`, `js/core/arranque-ui.js`, `js/core/async-css.js`, `js/core/bienvenida-arranque.js`, `js/core/bootstrap.js`, `js/core/busqueda.js`, `js/core/calc-helpers.js`, `js/core/catalogo-iconos.js`, `js/core/cierre.js`, `js/core/cobros.js`, `js/core/color-picker.js`, `js/core/cuenta-efectos.js`, `js/core/cuentas-fuentes.js`, `js/core/dialogos.js`, `js/core/diferencial.js`, `js/core/disposicion-pc.js`, `js/core/estado.js`, `js/core/eventos-base.js`, `js/core/events.js`, `js/core/exportar-csv.js`, `js/core/fecha.js`, `js/core/formulario.js`, `js/core/formularios-ui.js`, `js/core/fuentes-filtro.js`, `js/core/gastos-fijos-progress.js`, `js/core/globales-logica.js`, `js/core/gmf.js`, `js/core/historia.js`, `js/core/hojas.js`, `js/core/html-tag.js`, `js/core/huella.js`, `js/core/iconos-cuenta.js`, `js/core/ingresos.js`, `js/core/lazy-loader.js`, `js/core/mas-menu.js`, `js/core/modulos-activos.js`, `js/core/money-input.js`, `js/core/movimientos.js`, `js/core/navegacion.js`, `js/core/notificaciones-push.js`, `js/core/pantallas-arranque.js`, `js/core/patrimonio.js`, `js/core/periodo.js`, `js/core/persistencia.js`, `js/core/personas-core.js`, `js/core/personas-init.js`, `js/core/pin-huella.js`, `js/core/pin-seguridad.js`, `js/core/refresh.js`, `js/core/registro-errores.js`, `js/core/rendimiento.js`, `js/core/reordenable.js`, `js/core/resumen-datos.js`, `js/core/saldos-ocultos.js`, `js/core/secciones.js`, `js/core/sheet-behavior.js`, `js/core/sheet-teclado.js`, `js/core/split.js`, `js/core/sw-registro.js`, `js/core/ui.js`, `js/core/utilidades-ui.js`, `js/core/wait-for.js`, `js/core/wrapped-gate.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js`

**Funciones:** `exponerGlobales`, `exponerVariables`

### `js/core/refresh.js`

Carga: módulo ES — importado por `js/core/apariencia.js`, `js/core/arranque-ui.js`, `js/core/firebase-sync.js`, `js/core/gastos-fijos-progress.js`, `js/core/lazy-loader.js`, `js/core/mas-menu.js`, `js/core/movimientos.js`, `js/core/pin-bio.js`, `js/core/utilidades-ui.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`

**Funciones:** `_colorSeguro`, `_refreshNucleo`, `Refresh`, `refresh`, `renderCuentasInicio`, `renderGastoComparado`, `saveAndRefresh`

**Globales:** `TOPE_CUENTAS_INICIO`

### `js/core/registro-errores.js`

Carga: módulo ES — importado por `js/core/diagnostico-foco.js`, `js/main.js`, `js/modules/configuracion.js`

**Funciones:** `_leer`, `avisarAlmacenFirestoreDanado`, `erroresATexto`, `limpiarErrores`, `registrarError`

**Globales:** `CLAVE`, `EVENTO_AUTH_SUELTO`, `FALLO_ALMACEN_FIRESTORE`, `IGNORAR`, `MAXIMO`

### `js/core/reglas.js`

Carga: módulo ES — importado por `js/core/globales-logica.js`, `js/core/salud.js`, `js/main.js`, `js/modules/inicio.js`

**Funciones:** `Reglas`

### `js/core/rendimiento.js`

Carga: módulo ES — importado por `js/core/busqueda-global.js`, `js/core/patrimonio.js`, `js/core/periodo.js`, `js/core/refresh.js`, `js/main.js`, `js/modules/bienvenida.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/inicio.js`, `js/modules/prestado.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`

**Funciones:** `_claveFuente`, `_devengar`, `_diasEntreFechas`, `_diaSig`, `_fechasCambioEncargoEnSubcuenta`, `_historialTasas`, `_rendimientoCDTaDias`, `_saldoEncargosEnSubcuenta`, `_saldoEncargosEnSubcuentaEnFecha`, `_segmentosTasa`, `_tasaCDT`, `_tasaVigenteEnFecha`, `ahorroAplicarTasaEscrita`, `ahorroTasaConfigurada`, `ahorroTotal`, `ahorroTotalGeneral`, `ahorroValorEsperadoSubcuenta`, `calcC`, `calcCDT`, `calcRendimientoCDTMes`, `calcRendimientoCDTsMes`, `cdtVencido`, `configurarDisponible`, `configurarRendimiento`, `getSubcuentaNombre`, `getTasaCuenta`, `liquidarRendimientos`, `materializarDisponible`, `rendimientoSubcuentaPorMes`, `subcuentaChequeable`, `subcuentaGeneraIntereses`, `subcuentasChequeables`, `tasaATexto`, `tasaDesdeTexto`, `tasaSanear`, `vistaDisponible`

### `js/core/reordenable.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/cuentas.js`

**Funciones:** `Reordenable`

### `js/core/respaldos.js`

Carga: módulo ES — importado por `js/core/firebase-sync.js`

**Funciones:** `almacenIndexedDB`, `almacenMemoria`, `borrarRespaldo`, `borrarRespaldosNube`, `dos`, `fechaLocal`, `fusionar`, `idConflicto`, `idDiario`, `idPrevio`, `leerRespaldo`, `listarEnEquipo`, `listarEnNube`, `payloadTieneDatos`, `planoTieneDatos`, `podar`, `respaldarEnEquipo`, `respaldarEnNube`

**Globales:** `CLASES`, `ID_INDICE`, `LIMITES`, `PREFIJO_RESPALDO`

### `js/core/resumen-datos.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/configuracion.js`

**Funciones:** `_centavos`, `_esFecha`, `_lista`, `compararResumenes`, `resumirDatos`

**Globales:** `FILAS_RESUMEN`

### `js/core/saldos-ocultos.js`

Carga: módulo ES — importado por `js/main.js`

**Funciones:** —

### `js/core/salud.js`

Carga: módulo ES — importado por `js/core/globales-logica.js`, `js/main.js`, `js/modules/analisis.js`, `js/modules/inicio.js`

**Funciones:** `Salud`

### `js/core/secciones.js`

Carga: módulo ES — importado por `js/core/cuentas-fuentes.js`, `js/core/fuentes-filtro.js`, `js/core/mas-menu.js`, `js/core/modulos-activos.js`, `js/core/refresh.js`, `js/main.js`, `js/modules/bienvenida.js`, `js/modules/configuracion.js`, `js/modules/tarjetas-credito.js`

**Funciones:** `seccionActiva`, `seccionConDatos`

**Globales:** `SECCIONES`

### `js/core/sheet-behavior.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/alcancia.js`

**Funciones:** —

**Globales:** `Gestos`

### `js/core/sheet-teclado.js`

Carga: módulo ES — importado por `js/core/formularios-ui.js`, `js/core/sheet-behavior.js`, `js/main.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/tarjetas-credito.js`

**Funciones:** `arrancar`, `estadoTeclado`, `focusSheetField`, `iniciarNuevo`, `kbVisible`, `LOG`, `necesitaTeclado`, `soltarCampoOculto`

**Globales:** `MOVIL`

### `js/core/split.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/mesada.js`, `js/modules/prestado.js`, `js/modules/spotify.js`

**Funciones:** `crearSplitWidget`, `splitActualizarBotones`, `splitActualizarOpciones`, `splitAgregarRow`, `splitCuentasValidas`, `splitGetData`, `splitOpcionesUsadas`, `splitPreview`, `splitReset`, `splitToggle`

### `js/core/sw-registro.js`

Carga: módulo ES — importado por `js/main.js`

**Funciones:** `mostrarAvisoNuevaVersion`

### `js/core/ui.js`

Carga: módulo ES — importado por `js/core/arranque-ui.js`, `js/core/cuentas-fuentes.js`, `js/core/disposicion-pc.js`, `js/core/eventos-base.js`, `js/core/formularios-ui.js`, `js/core/mas-menu.js`, `js/core/modulos-activos.js`, `js/core/movimientos.js`, `js/core/navegacion.js`, `js/core/refresh.js`, `js/core/rendimiento.js`, `js/main.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js`

**Funciones:** `Ui`

### `js/core/umbrales.js`

Carga: módulo ES — importado por `js/core/globales-logica.js`, `js/core/reglas.js`, `js/core/salud.js`, `js/core/wrapped-gate.js`, `js/main.js`, `js/modules/analisis.js`, `js/modules/configuracion.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/wrapped.js`

**Funciones:** `UMBRALES`

### `js/core/utilidades-ui.js`

Carga: módulo ES — importado por `js/core/eventos-base.js`, `js/core/movimientos.js`, `js/main.js`, `js/modules/actividad-reciente.js`, `js/modules/alcancia.js`, `js/modules/analisis.js`, `js/modules/configuracion.js`, `js/modules/cuentas.js`, `js/modules/encargos.js`, `js/modules/gastos.js`, `js/modules/inicio.js`, `js/modules/mesada.js`, `js/modules/personas.js`, `js/modules/plata-comprometida.js`, `js/modules/prestado.js`, `js/modules/spotify.js`, `js/modules/subcuentas.js`, `js/modules/tarjetas-credito.js`, `js/modules/wrapped.js`

**Funciones:** `apagarBoton`, `botonEliminarFila`, `debounceSave`, `emptyInline`, `emptyState`, `filaMovimiento`, `mostrarSi`, `pedirPinAntesDe`, `Reversibles`

**Globales:** `ICONO_VACIO_CUENTAS`, `SIN_DATO`

**Asigna a `window`:** `_locallyModified`

### `js/core/validar-estado.js`

Carga: módulo ES — importado por `js/core/firebase-sync.js`

**Funciones:** `esRegistro`, `validarEstado`

**Globales:** `CAMPOS_DINERO`, `LISTAS_CON_ID`

### `js/core/wait-for.js`

Carga: módulo ES — importado por `js/main.js`, `js/modules/alcancia.js`

**Funciones:** `waitFor`

### `js/core/wrapped-gate.js`

Carga: módulo ES — importado por `js/main.js`

**Funciones:** `_wrappedDatosAnio`, `_wrappedGateAplicarFila`, `_wrappedGateForzado`, `_wrappedGateHoy`, `_wrappedGateLocalKey`, `_wrappedGateMarcarVisto`, `_wrappedGateMostrarBanner`, `_wrappedGateYaVisto`, `_wrappedVentana`

**Globales:** `WRAPPED_MIN_DIAS`, `WRAPPED_VENTANA_DIAS`

**Asigna a `window`:** `_wrappedAbrir`, `_wrappedAnioObjetivo`, `_wrappedDisponible`, `_wrappedUmbrales`, `_wrappedVentanaInfo`

### `js/modules/actividad-reciente.js`

Carga: lazy — grupo `historial`

**Funciones:** —

### `js/modules/alcancia.js`

Carga: lazy — grupo `alcancia`

**Funciones:** `_actualizarDiferenciaHint`, `_alcanciaDecode`, `_alcanciaDesgloseHtml`, `_alcanciaDeudorSaldoHintActualizar`, `_alcanciaDeudorSelActualizar`, `_alcanciaEncode`, `_alcanciaInit`, `_alcanciaMejorCiclo`, `_alcanciaNombreFuente`, `_alcanciaOrigenActualizar`, `_alcanciaOrigenOptsHtml`, `_alcanciaParteDesdeValor`, `_alcanciaQuitarMirrorCuenta`, `_alcanciaRachaAhorro`, `_alcanciaRevertirDeposito`, `_alcanciaSplitPreview`, `_alcanciaToggleDesglose`, `_alcanciaWrappedBarrasSvg`, `_alcanciaWrappedProgresoHtml`, `_diasDesde`, `_fmtTiempo`, `_getA`, `_getMoneyVal`, `_getSaldoOfuscado`, `_initA`, `_inyectarAlcanciaSheets`, `_saldoRegistrado`, `_setSaldoOfuscado`, `_sumarASaldo`, `closeSwipeSheet`

**Asigna a `window`:** `_alcanciaQuitarPorCobroDeuda`, `alcanciaAgregarOrigen`, `alcanciaConfirmarDeposito`, `alcanciaConfirmarDestapar`, `alcanciaEliminarDeposito`, `alcanciaIniciarNueva`, `alcanciaToggleDividir`, `alcanciaToggleMontoDeposito`, `renderAlcancia`

### `js/modules/analisis.js`

Carga: lazy — grupo `analisis`

**Funciones:** `abrirCobroIngresoFijo`, `abrirPresupuestos`, `abrirSheetIngresoFijo`, `actualizarCbAvisoMes`, `actualizarCbPreview`, `confirmarCobroIngresoFijo`, `editarIngresoFijo`, `eliminarCobroIngresoFijo`, `eliminarIngresoFijo`, `guardarIngresoFijo`, `renderAnalisis`, `renderBienes`, `renderConciliacion`, `renderIngresosFijos`, `renderPresupuestos`, `renderSimulador`

### `js/modules/bienvenida.js`

Carga: lazy — grupo `bienvenida`

**Funciones:** `_aplicarCarga`, `_aplicarCuentas`, `_banco`, `_bloque`, `_btn`, `_campo`, `_deCatalogo`, `_deudas`, `_el`, `_fila`, `_fondo`, `_ico`, `_interruptor`, `_ir`, `_marca`, `_ocultar`, `_pasoApariencia`, `_pasoCargar`, `_pasoComo`, `_pasoCuentas`, `_pasoInicio`, `_pasoListo`, `_pasoSecciones`, `_pasoSeguridad`, `_pushActivo`, `_saldoDeuda`, `_siguiente`, `_svg`, `_texto`, `_titulo`, `abrirBienvenida`, `cerrarBienvenida`, `renderBienvenida`

**Globales:** `NOMBRES`, `PASOS`

### `js/modules/configuracion.js`

Carga: lazy — grupo `config`

**Funciones:** `_avisosDelRespaldo`, `_nombreMes`, `_reemplazarDatos`, `_respBotonVer`, `_respDescripcion`, `_respFechaLarga`, `_respPintarLista`, `_textoImpacto`, `_validarEstructuraJSON`, `activarSeleccionRespaldos`, `agregarCat`, `alternarSeleccionRespaldo`, `borrarTodo`, `cancelarSeleccionRespaldos`, `cerrarPeriodosAntiguos`, `eliminarCat`, `eliminarRespaldo`, `eliminarRespaldosSeleccionados`, `eliminarWrapped`, `exportarCSV`, `exportarCSVMovimientos`, `exportarJSON`, `importarJSON`, `leerArchivoImport`, `renderCatsConfig`, `renderCierrePeriodos`, `renderErroresRecientes`, `renderIntegridad`, `renderMisWrapped`, `renderRespaldos`, `renderTamanoDatos`, `restaurarRespaldo`, `toggleModulo`, `verContenidoRespaldo`, `verRespaldos`

**Globales:** `MOTIVOS_CIERRE`

### `js/modules/cuentas.js`

Carga: lazy — grupo `cuentas`

**Funciones:** `_abrirCuentaPorDefecto`, `_accionAdministrarCuenta`, `_activasEnOrden`, `_animarEntradaCuenta`, `_aparienciaElegida`, `_aplicarOrdenArrastre`, `_cuentaOrdenHtml`, `_cuentaSelectorHtml`, `_cuentasSelector`, `_descriptorCuenta`, `_descriptorDeCuenta`, `_encargosConSaldoEn`, `_etiquetaDiaMovimiento`, `_fuentesDeCuenta`, `_getMovimientosFilter`, `_iconoMovimiento`, `_inicialesDeNombre`, `_marcarCuentaActivaEnSelector`, `_mostrarTipoNuevaCuenta`, `_motivoNoArchivar`, `_motivoSinRetiro`, `_moverArmar`, `_moverDestinoCambio`, `_moverEl`, `_moverFuenteActual`, `_moverFuentes`, `_moverLeer`, `_moverMotivo`, `_moverOrigenCambio`, `_moverPintar`, `_moverPoblar`, `_moverPreview`, `_moverSincronizarElegir`, `_moverUsaElegirSubcuenta`, `_movimientosAplicarFiltro`, `_movimientosLimpiarFechas`, `_movimientosMas`, `_movimientosOnFecha`, `_movimientosOnSearch`, `_movimientosOnTipo`, `_movimientosRefresh`, `_nombreSubcuentaElegir`, `_pintarAdministrarCuenta`, `_pintarBolsillos`, `_pintarCuidado`, `_pintarDisponible`, `_pintarGmf`, `_pintarPreviaCuenta`, `_pintarRinde`, `_plegarSelectoresCuenta`, `_reiniciarPantallasCuenta`, `_renderDetalleSimple`, `_renderTiposNuevaCuenta`, `_resetSheetNuevaCuenta`, `_rindeDePreset`, `_setBtnEstado`, `_setBtnTransferir`, `_showCuentasPanel`, `_tituloCuentaHtml`, `abrirAgregarDinero`, `abrirArchivadas`, `abrirConfigCuenta`, `abrirCuenta`, `abrirEditarApertura`, `abrirMoverPlata`, `abrirNuevaCuenta`, `abrirOnboarding`, `abrirRegistrarApertura`, `abrirRestarDinero`, `abrirTransferir`, `actualizarBotonesTransferir`, `actualizarBotonRetirar`, `alternarAhorroNuevaCuenta`, `alternarBolsillosCuenta`, `alternarOrdenCuentas`, `alternarSelectorCuenta`, `archivarCuenta`, `archivarCuentaActual`, `confirmarEditarApertura`, `confirmarMoverPlata`, `crearCuenta`, `crearCuentaDeCatalogo`, `cuentaSePuedeEliminar`, `editarCuenta`, `eliminarCuenta`, `eliminarCuentaActual`, `getAperturaMovimiento`, `getMovimientosCuenta`, `moverAgregar`, `moverCuenta`, `moverCuentaUI`, `moverElegirSubcuenta`, `moverElegirSubcuentaOpcion`, `moverPlata`, `moverPlataMas`, `moverPlataModo`, `moverRetirar`, `moverTransferir`, `ordenarCuentas`, `reactivarCuenta`, `registrarEntradaConApertura`, `registrarSalida`, `renderArchivadas`, `renderBannerApertura`, `renderDetalleCuenta`, `renderIconGrid`, `renderMovimientosCuenta`, `renderMovimientosFiltros`, `renderSelectorCuentas`, `selColorNuevaCuenta`, `selGlifoNuevaCuenta`, `selIconoNuevaCuenta`, `selModoApariencia`, `selTipoNuevaCuenta`, `selVarianteNuevaCuenta`, `validarTransferencia`, `volverSelector`

**Globales:** `MOVER_MODOS`, `MOVER_TEXTOS`, `MOVIMIENTOS_PAGINA`, `TR_MIN_EFECTIVO`

### `js/modules/encargos.js`

Carga: lazy — grupo `encargos`

**Funciones:** `_abrirEncargoPorDefecto`, `_actualizarMoverEncargoDestinoHint`, `_actualizarMoverEncargoOrigenHint`, `_actualizarMoverEncargoPreview`, `_actualizarMovimientoEncargoCuentaHint`, `_actualizarPartePreview`, `_actualizarTransfEncargoPreview`, `_actualizarTraspasoHint`, `_actualizarTraspasoOrigenHint`, `_actualizarTraspasoPreview`, `_alternarEncargosArchivados`, `_compraConTcActualizarCuentaEncargoHint`, `_compraConTcActualizarDestinoHint`, `_compraConTcActualizarPreview`, `_compraConTcMiAgregarRow`, `_compraConTcMiSplitToggle`, `_confirmarMoverEncargoCuentasSplit`, `_confirmarUsarParte`, `_crearSplitSobrante`, `_diferencialMiSplitPreview`, `_diferencialRenderHistorialParte`, `_encargoArchivado`, `_encargoDetallePartes`, `_encargoDetallePersona`, `_encargoGrupoSplit`, `_encargoMovimientoVivo`, `_encargoPicker`, `_encargoSplitCarrier`, `_encargoSplitKey`, `_encargosVisibles`, `_getEncargoSaldoEnCuenta`, `_getEncargoSaldoPorCuenta`, `_getEncargoSaldoSinCuenta`, `_idsQueSeQuitanAlBorrar`, `_irAEncargo`, `_marcarEncargoActivoEnLista`, `_miaLeerCuentas`, `_miaMontoEfectivo`, `_miaResumenLado`, `_mostrarPanelEncargos`, `_moverEncargoGetFuentesOptions`, `_moverEncargoSplitPreview`, `_moverEncargoSplitToggle`, `_movimientoEncargoActualizarFaltante`, `_movimientoEncargoConfirmarPrestarFaltante`, `_movimientoEncargoFaltanteCuentaHint`, `_movimientoEncargoMiaPreview`, `_movimientoEncargoMiaToggle`, `_movimientoEncargoSplitPreview`, `_pintarEncargoDetalle`, `_pintarEncargosList`, `_procesarDiferencial`, `_procesarMovimientoEncargoMia`, `_salidaEncargoMenuIr`, `_textoSaldoNegativo`, `_usarParteFuentePreview`, `_usarParteFuentes`, `_usarParteMiAgregarRow`, `_usarParteMiSplitToggle`, `_validarMovimientoEncargoMia`, `abrirCompraConTC`, `abrirDesdeListaCuenta`, `abrirEncargoDesdeCuenta`, `abrirEncargoDetalle`, `abrirListaEnCuenta`, `abrirMoverEntreCuentasEncargo`, `abrirMovimientoEncargo`, `abrirNuevaParte`, `abrirNuevoEncargo`, `abrirSalidaEncargoMenu`, `abrirTransferenciaEncargo`, `abrirTraspasoEncargo`, `abrirUsarParteSheet`, `cerrarPartSheet`, `confirmarCompraConTC`, `confirmarMoverEncargoCuentas`, `confirmarMovimientoEncargo`, `confirmarTransferenciaEncargo`, `confirmarTraspasoEncargo`, `crearEncargo`, `deleteMovimientoEncargo`, `editarEncargoActual`, `editarParte`, `eliminarEncargoActual`, `eliminarParte`, `getEncargo`, `guardarEditarEncargo`, `guardarParte`, `renderEncargoParts`, `renderEncargosEnCuenta`, `renderEncargosList`, `usarParte`, `volverEncargosLista`

### `js/modules/gastos.js`

Carga: módulo ES — importado por `js/core/eventos-base.js`, `js/main.js`

**Funciones:** `_bienPoblar`, `_gastoFijoPoblar`, `_gastoVariableDiaLabel`, `abrirEditarBien`, `abrirEditarGastoFijo`, `abrirNuevoGastoFijo`, `abrirNuevoGastoVar`, `abrirPagarGastoFijo`, `abrirSheetBien`, `actualizarGastoVariableImpacto`, `actualizarGastoVariableSplitPreview`, `addGastoFijo`, `addGastoVar`, `confirmarPagarGastoFijo`, `deleteGastoFijo`, `deleteGastoVar`, `eliminarBien`, `guardarBien`, `mostrarMasGastos`, `pgfActualizarSaldo`, `renderGastosFijos`, `renderGastosVar`, `renderMesFiltros`, `setMesFiltro`, `switchGastoTab`, `toggleCompraGrande`

**Globales:** `PAGINA_GASTOS`

### `js/modules/inicio.js`

Carga: módulo ES — importado por `js/core/arranque-ui.js`, `js/main.js`, `js/modules/analisis.js`, `js/modules/gastos.js`, `js/modules/plata-comprometida.js`

**Funciones:** `_anilloSalud`, `_cerrarAtencion`, `_checkGastoAlto`, `_ctxReglas`, `_deudasPropias`, `_diasDeUso`, `_eventosCaja`, `_fechaCorta`, `_fmtMeses`, `_irADestino`, `_mesesCubiertos`, `_nivelRunway`, `_nombreTramo`, `_pintarAtencion`, `_pintarProyeccionResumen`, `_pintarSaludResumen`, `_renderDispNetoTC`, `_ritmosPorTercio`, `_situacion`, `calcCalendarioCaja`, `calcEstadoHero`, `calcEstadoSituacion`, `calcHealthScore`, `calcImpactoCompra`, `calcSinBase`, `renderAttencion`, `renderHealthScore`, `renderHeroEstado`, `renderProyeccion`

**Globales:** `SALUD_MAX_CONSEJOS`, `TOPE_AVISOS`

### `js/modules/mesada.js`

Carga: lazy — grupo `mesada`

**Funciones:** `_crearEncargoPicker`, `_htmlMesDot`, `_mesadaAnioDeKey`, `_mesadaApiEncargos`, `_mesadaAplicarEntrada`, `_mesadaCrearSalidaEncargo`, `_mesadaEntrar`, `_mesadaMostrarError`, `_mesadaNombreCoincide`, `_mesadaQuitarSalidaEncargo`, `_mesadaSacar`, `_mesadaSumaSplits`, `_mesadaValidarEncargo`, `_msCablear`, `_msEl`, `_msFilaClickeable`, `_msOn`, `_msVal`, `_normTxt`, `_poblarDestinoMesada`, `_previewDisponible`, `_previewSplit`, `_syncMesadaPagoDebeWrap`, `abrirDetalleMesada`, `abrirRegistrarMesada`, `abrirResolverPendiente`, `actualizarMesadaPagoAvisoMes`, `actualizarMesadaPagoPendientePreview`, `actualizarMesadaPagoPreview`, `cambiarAnio`, `clickMesDot`, `confirmarMesadaPago`, `confirmarPendienteMesada`, `deshacerPendienteMesada`, `desvincularMesadaPersona`, `eliminarMesadaPago`, `getMesadaPersonaId`, `marcarMesadaComoPendiente`, `mesadaAbonarPendiente`, `mesadaAbonosDe`, `mesadaAvisoMesPago`, `mesadaBorrarPago`, `mesadaCuentasDeEncargo`, `mesadaCuotaDeKey`, `mesadaDeshacerAbono`, `mesadaDisponibleEncargo`, `mesadaEncargosDelParent`, `mesadaEstadoMes`, `mesadaFuentesDe`, `mesadaMarcarPendiente`, `mesadaMesVencido`, `mesadaNombrePadre`, `mesadaRegistrarPago`, `mesadaResumenAnio`, `mesadaRevertirAbono`, `mesadaTieneCuentaAfectada`, `renderMesada`, `vincularMesadaPersona`

**Globales:** `MESADA_PADRES`

### `js/modules/personas.js`

Carga: módulo ES — importado por `js/core/busqueda-global.js`, `js/core/diferencial.js`, `js/core/personas-init.js`, `js/main.js`, `js/modules/encargos.js`, `js/modules/mesada.js`, `js/modules/prestado.js`, `js/modules/spotify.js`

**Funciones:** `_abrirCrearPersonaGlobal`, `_abrirListaPersonas`, `_actualizarMasPersonasSub`, `_alternarArchivadas`, `_alternarPerfilPersona`, `_archivarPersona`, `_cerrarFichaPersonas`, `_crearPersonaGlobal`, `_datosPersona`, `_editarPersonaDesdePerfilSheet`, `_eliminarPersona`, `_esPcPersonas`, `_guardarEditarPersonaGlobal`, `_inyectarPersonaSheets`, `_irASpotify`, `_mostrarFichaPersona`, `_perfilAcciones`, `_perfilBalanceNeto`, `_perfilSeccionEncargos`, `_perfilSeccionGenerica`, `_perfilSeccionLeDebo`, `_perfilSeccionPrestamos`, `_perfilSeccionSpotify`, `_pieTarjetaPersona`, `_pintarResumenPersonas`, `_relacionPersonaPc`, `_renderColorPicker`, `_renderListaPersonas`, `_restaurarPersona`, `_seleccionarColorPersona`, `_selPersonaCrearDirecto`, `_selPersonaElegir`, `_selPersonaFiltrar`, `_sincronizarFichaPersonas`, `_trasCambioDePersonas`, `_volverASelPersona`, `abrirEditarPersonaGlobal`, `abrirPerfilPersona`, `abrirSelPersona`, `PersonaPicker`

**Globales:** `PERSONA_COLORES`

### `js/modules/plata-comprometida.js`

Carga: lazy — grupo `comprometida`

**Funciones:** `_destinoNuevoConfirmar`, `_destinoNuevoMarcarOrigen`, `_destinoNuevoPoblarGastoSelectores`, `_destinoNuevoRepoblarFuentes`, `_destinoNuevoSetGastoOrigen`, `_destinoNuevoSetTipo`, `_destinoNuevoSetYaPague`, `_destinoNuevoSetYaSaque`, `_destinoNuevoTipoChange`, `_injectSheet`, `_plataComprometidaAbrirEditar`, `_plataComprometidaAbrirNuevo`, `_plataComprometidaAbrirRecibir`, `_plataComprometidaAgregarDestino`, `_plataComprometidaCancelSheet`, `_plataComprometidaConfirmarRecibir`, `_plataComprometidaData`, `_plataComprometidaDiasHastaStr`, `_plataComprometidaEliminar`, `_plataComprometidaGuardar`, `_plataComprometidaGuardarMarcados`, `_plataComprometidaInit`, `_plataComprometidaInitSwipe`, `_plataComprometidaMarcarPagos`, `_plataComprometidaPoblarCuentas`, `_plataComprometidaPoblarPersonas`, `_plataComprometidaPoblarTC`, `_plataComprometidaQuitarDestino`, `_plataComprometidaRenderDestinosTmp`, `_plataComprometidaRenderLista`, `_plataComprometidaRenderMarcarList`, `_plataComprometidaToggleMarcar`

### `js/modules/prestado.js`

Carga: lazy — grupo `prestamos`

**Funciones:** `_abonoEncargoCuentaSplitPreview`, `_abrirMovimientoMiDeudaPago`, `_abrirMovimientoMiDeudaRecibido`, `_abrirPerfilDesdeDeudor`, `_abrirPerfilDesdeDeudorActual`, `_abrirPerfilDesdeMiDeuda`, `_abrirPerfilDesdeMiDeudaActual`, `_abrirPersonaPorDefectoPrestamos`, `_abrirSheetAbono`, `_abrirSheetNuevaDeuda`, `_abrirSheetNuevaPersona`, `_abrirSheetNuevoPrestamo`, `_abrirSheetPagoCompleto`, `_actualizarBtnPrestamoTC`, `_actualizarEncargoPreview`, `_alternarArchivadosDeudas`, `_aplicarAbonoEncargo`, `_aplicarAbonoNormal`, `_aplicarExtraPartes`, `_aplicarMovimiento`, `_aplicarMovimientoMiDeuda`, `_aplicarPerdon`, `_aplicarPrestamo`, `_autoCerrarGruposEnCero`, `_autoGrupoIdMovimiento`, `_colorDeuda`, `_confirmacionEliminarDeuda`, `_confirmarMovimientoConGuard`, `_confirmarMovimientoInterno`, `_crearGrupoDeudor`, `_datosEliminarDeuda`, `_deudaCuentasDe`, `_deudaTieneCuentaAfectada`, `_eliminarMovimientoDeuda`, `_enReversion`, `_errAbonoExcedeSaldo`, `_errFilaSinCuenta`, `_errMonto`, `_errSumaCuentas`, `_estaArchivada`, `_getOrCrearHistorico`, `_gruposAbiertos`, `_htmlHistorialPorGrupos`, `_initGrupoSelector`, `_initMovimientoGrupoSelector`, `_irADeudor`, `_irAMiDeuda`, `_marcarPersonaActivaEnListas`, `_misDeudasEl`, `_misDeudasEsPerdon`, `_misDeudasExtra`, `_misDeudasTitulo`, `_misDeudasTotalCuentas`, `_mostrarErrorPlan`, `_mostrarPanelPrestamos`, `_movimientoEsPerdon`, `_movimientoTieneEncargoVinculado`, `_onMovimientoMontoInput`, `_onSelPersonaMeDeben`, `_onSelPersonaYoDebo`, `_optGanancia`, `_pintarEncabezadoDeuda`, `_pintarTabPrestamos`, `_planAbonoEncargo`, `_planAbonoNormal`, `_planErr`, `_planExtra`, `_planMovimiento`, `_planMovimientoMiDeuda`, `_planPrestamo`, `_prEnsureAlcancia`, `_prestMontoSalida`, `_renderListaDeudas`, `_resetEncargoCuentaSplitToggleStyle`, `_resolverGrupoIdMovimiento`, `_resolverGrupoIdSel`, `_revertirDestinoAbono`, `_revertirDestinosAbono`, `_revertirMovimientoDeudor`, `_revertirMovimientoDeudorImpl`, `_revertirMovimientoMiDeuda`, `_revertirMovimientoMiDeudaImpl`, `_updateMisDeudasSplitResumen`, `_updatePrestSplitResumen`, `_verificarIntegridadSaldoDeudor`, `abonoSplitResumen`, `abrirDeudor`, `abrirMiDeuda`, `abrirMovimientoMiDeuda`, `abrirSheetPrestamoTC`, `cambiarTabPrestamos`, `confirmarMovimiento`, `confirmarMovimientoMiDeuda`, `confirmarPrestamoTC`, `editarDeudorActual`, `editarMiDeudaActual`, `eliminarDeudorActual`, `eliminarMiDeuda`, `eliminarMovimientoDeudor`, `eliminarMovimientoMiDeuda`, `extAddParte`, `extDelParte`, `extRenderPartes`, `extResumenPartes`, `extSetCuenta`, `extSetDesc`, `extSetMonto`, `extSetQuien`, `extSetTipo`, `getGrupoSaldo`, `guardarEditarMiDeuda`, `initMovimientoSheet`, `onChangeMovimiento_encargo_cuenta`, `onChangeMovimiento_encargo_sel`, `renderDeudoresList`, `renderMisDeudasList`, `toggleDesdeEncargo`, `toggleExtraSection`, `toggleMisDeudasExtra`, `toggleMisDeudasPerdon`, `toggleMovimientoPerdon`, `volverDeudores`, `volverMisDeudas`

**Asigna a `window`:** `_miDeudaEditColor`

### `js/modules/spotify.js`

Carga: lazy — grupo `spotify`

**Funciones:** `_abonoSpotifyVivo`, `_historialSpotifyVivo`, `_spotifyEditPicker`, `_spotifyExtraOpts`, `_spotifyPicker`, `_spotifyPintarAvatares`, `_spotifyProporcionarSplits`, `_syncSpotifyDebeWrap`, `_syncSpotifyExtraWrap`, `abrirElegirFuenteSpotify`, `abrirPagarSpotify`, `actualizarSpotifyDestinoPreview`, `actualizarSpotifyPagarPreview`, `actualizarSpotifyResolverPreview`, `addSpotify`, `confirmarPagarSpotify`, `confirmarSpotifyDestino`, `confirmarSpotifyResolverPendiente`, `deleteSpotify`, `deleteSpotifyHistorial`, `deshacerAbonoPendienteSpotify`, `editarSpotify`, `getSpotifyFuente`, `getSpotifyFuenteSaldo`, `guardarEditarSpotify`, `guardarFuenteSpotify`, `marcarPagoSpotify`, `openSheet_pagarSpotify`, `renderSpotify`, `renderSpotifyHistorial`, `renderSpotifyStats`, `resolverPendienteSpotifyHistorial`, `selSpotifyMeses`, `spotifyAsignarPeriodos`, `spotifyCicloCobrosActual`, `spotifyCostoValido`, `spotifyMontoAntesDe`, `spotifyPeriodosVencidos`, `spotifyResumenCicloActual`, `spotifySumarDias`, `spotifyTramosDeCobro`

**Globales:** `SPOTIFY_EMPATE_PERIODOS`, `SPOTIFY_PERIODO_DIAS`

### `js/modules/subcuentas.js`

Carga: lazy — grupo `cuentas`

**Funciones:** `_abrirConfirmarTasaNu`, `_actualizarEstadoChequeoNu`, `_ahorroActual`, `_ahorroActualId`, `_cancelarCobrarCDT`, `_cdtModoSheet`, `_escucharChequeoNu`, `_interpretarLecturaChequeoNu`, `_metaAporteEliminar`, `_motivoNuChequeo`, `_motivoNuMovimiento`, `_motivoNuSinSubcuentas`, `_motivoNuSinTasa`, `_nombreAhorro`, `_nuActualizarBotonesTransferir`, `_procesarSiguienteCDTVencido`, `_refreshSubcuentaDet`, `_renderDetalleSubcuenta`, `_renderMetaAportes`, `_subcuentaDetDelete`, `_subcuentasAhorroActual`, `_updateMetaCuotaPreview`, `_wireTasaInput`, `abrirChequeoNu`, `abrirCobrarCDT`, `abrirCrearCDT`, `abrirDetalleSubcuenta`, `abrirMetaSubcuenta`, `abrirNuMovimiento`, `abrirSubCDTs`, `abrirSubMeta`, `actualizarBotonesNu`, `addSubcuenta`, `calcMetaProgreso`, `calcularSerieTasaImplicita`, `confirmarCambioTasaNu`, `confirmarCobrarCDT`, `confirmarCrearCDT`, `confirmarSheetCDT`, `corregirChequeoNu`, `deleteSubcuenta`, `editarCDT`, `guardarCDT`, `guardarChequeoNu`, `guardarMetaSubcuenta`, `liberarCDTManual`, `materializarIntereses`, `poblarChequeoNu`, `quitarMetaSubcuenta`, `registrarTasaHistorial`, `renderDetalleAhorro`, `renderSubcuentas`, `toggleMetaMinWrap`, `validarCamposCDT`, `verificarTasaAhorro`, `verificarVencimientosCDT`, `volverADetalleSubcuenta`, `volverANu`

### `js/modules/tarjetas-credito.js`

Carga: lazy — grupo `tarjetas`

**Funciones:** `_tcCerrarDetalle`, `_tcEsCargoExterno`, `_tcFaltanteSubcuentas`, `_tcFechaCorta`, `_tcFila`, `_tcMarcarActiva`, `_tcOperacionesPosteriores`, `_tcPanelPc`, `_tcPoblarSelectSubcuenta`, `_tcSubcuentasVinculadas`, `_tcVivo`, `_terminarTC`, `abrirCargoEspecialTC`, `abrirCompraTC`, `abrirDetalleTCSheet`, `abrirEditarTC`, `abrirNuevaTarjeta`, `abrirPagarTC`, `confirmarCargoEspecialTC`, `confirmarCompraTC`, `confirmarPagarTC`, `eliminarCompraTC`, `eliminarPagoTC`, `eliminarTC`, `guardarTC`, `ptcActualizarPreview`, `ptcSetMonto`, `renderTCDashboard`, `renderTCScreen`, `tcBuscarCompraPorId`, `tcCrearCompra`, `tcCrearPago`, `tcDeudaCalculada`, `tcDeudaTotal`, `tcEliminarCompraInterna`, `tcEliminarPagoInterna`, `tcEstadoInfo`, `tcNormalizarTarjetas`, `tcRecalcular`, `tcSelColor`

**Globales:** `TC_ESTADOS`, `TC_MOTIVOS_CARGO`

### `js/modules/wrapped.js`

Carga: lazy — grupo `wrapped`

**Funciones:** `_wrappedAgruparPorCategoria`, `_wrappedAlcanciaDepositosPeriodo`, `_wrappedAlGuardar`, `_wrappedAnimarBarras`, `_wrappedAnimarLinea`, `_wrappedAnimarNumeros`, `_wrappedAnioDificil`, `_wrappedAnioYMesActual`, `_wrappedBankPick`, `_wrappedBuildSlides`, `_wrappedCalcularComisionesTC`, `_wrappedCalcularComprometida`, `_wrappedCalcularEncargos`, `_wrappedCalcularInteresesTC`, `_wrappedCalcularMesada`, `_wrappedCalcularMisDeudas`, `_wrappedCalcularPeriodo`, `_wrappedCalcularPrestado`, `_wrappedCalcularSpotify`, `_wrappedCambioDeHabitos`, `_wrappedCambioFuerte`, `_wrappedCategoriaMasConcentrada`, `_wrappedCerrar`, `_wrappedColorClase`, `_wrappedComparaciones`, `_wrappedConMascara`, `_wrappedCopyAlcancia`, `_wrappedCopyCategoria`, `_wrappedCopyCierre`, `_wrappedCopyCierrePoema`, `_wrappedCopyComisionesTC`, `_wrappedCopyComprometida`, `_wrappedCopyDesgloseMes`, `_wrappedCopyEncargos`, `_wrappedCopyFases`, `_wrappedCopyGasto`, `_wrappedCopyInteresesTC`, `_wrappedCopyIntro`, `_wrappedCopyMejorMes`, `_wrappedCopyMesada`, `_wrappedCopyMeta`, `_wrappedCopyMisDeudas`, `_wrappedCopyPatrimonio`, `_wrappedCopyPeorMes`, `_wrappedCopyPrestado`, `_wrappedCopyPuente`, `_wrappedCopyRacha`, `_wrappedCopySpotify`, `_wrappedCorteMitadAnio`, `_wrappedCuotaAnioFallback`, `_wrappedDebugOn`, `_wrappedDebugPanelHtml`, `_wrappedDescubrimientos`, `_wrappedEnRango`, `_wrappedEntradasIngreso`, `_wrappedFasesAnio`, `_wrappedFechaLuceValida`, `_wrappedFmtFechaLarga`, `_wrappedFmtSigned`, `_wrappedFraseDelAnio`, `_wrappedFrasesHtml`, `_wrappedGastoMasRandom`, `_wrappedGoTo`, `_wrappedGraficoAnimadoSvg`, `_wrappedGraficoMensualSvg`, `_wrappedGuardar`, `_wrappedHashStr`, `_wrappedHistoriasMensuales`, `_wrappedHoy`, `_wrappedIngresosFijosMes`, `_wrappedIniciarBanco`, `_wrappedInicioRachaReal`, `_wrappedInyectarEstilos`, `_wrappedItemsRealesPeriodo`, `_wrappedLanzarConfeti`, `_wrappedLimpiarNav`, `_wrappedLineaMes`, `_wrappedListaSubcuentas`, `_wrappedLogDebug`, `_wrappedMarcarGuardado`, `_wrappedMejorPeorMesAnio`, `_wrappedMesadaMes`, `_wrappedMesDetalleHtml`, `_wrappedMesKaAbrev`, `_wrappedMesKaNombre`, `_wrappedMetaSubcuenta`, `_wrappedPatrimonioAnio`, `_wrappedPeriodoEnNumeros`, `_wrappedPersonalidad`, `_wrappedPersonasInvolucradas`, `_wrappedProtagonistas`, `_wrappedRangoFechasAnio`, `_wrappedRankingCategorias`, `_wrappedRecordsAnio`, `_wrappedRecordsHtml`, `_wrappedRecuperacionMasRapida`, `_wrappedSaldosOcultos`, `_wrappedScoreInsight`, `_wrappedSeededRandom`, `_wrappedSeleccionarMes`, `_wrappedSerieMensualAnio`, `_wrappedSerieMensualIngresoGasto`, `_wrappedSetupGraficoMensual`, `_wrappedSetupNav`, `_wrappedSinMascara`, `_wrappedSiTuAnioFuera`, `_wrappedSlideBignum`, `_wrappedSlidesDeSnapshot`, `_wrappedSlidesInsuficiente`, `_wrappedSnapshotDe`, `_wrappedSpotifyMes`, `_wrappedSuscripciones`, `_wrappedTopCategoriaDe`, `_wrappedValidarDatos`, `_wrappedVisible`

**Globales:** `WRAPPED_BANCO_INSUFICIENTE`, `WRAPPED_MAX_INSIGHTS_POOL`, `WRAPPED_SNAPSHOT_VERSION`

**Asigna a `window`:** `_wrappedInternals`, `renderWrapped`

## 3. Nombres declarados en más de un archivo

Un nombre declarado (function/const/let/var) en dos archivos es una posible colisión: la última carga pisa a la anterior. No cuenta `window.x = …`, que se usa a propósito para parchar.

| Nombre | Archivos |
|---|---|
| `_centavos` | `js/core/fusion.js`, `js/core/resumen-datos.js` |

## 4. Índice inverso (nombre → archivo)

| Nombre | Archivo |
|---|---|
| `_aBase64` | `js/core/payload-codec.js` |
| `_abonoEncargoCuentaSplitPreview` | `js/modules/prestado.js` |
| `_abonoSpotifyVivo` | `js/modules/spotify.js` |
| `_abrirConfirmarTasaNu` | `js/modules/subcuentas.js` |
| `_abrirCrearPersonaGlobal` | `js/modules/personas.js` |
| `_abrirCuentaPorDefecto` | `js/modules/cuentas.js` |
| `_abrirEncargoPorDefecto` | `js/modules/encargos.js` |
| `_abrirListaPersonas` | `js/modules/personas.js` |
| `_abrirMovimientoMiDeudaPago` | `js/modules/prestado.js` |
| `_abrirMovimientoMiDeudaRecibido` | `js/modules/prestado.js` |
| `_abrirPerfilDesdeDeudor` | `js/modules/prestado.js` |
| `_abrirPerfilDesdeDeudorActual` | `js/modules/prestado.js` |
| `_abrirPerfilDesdeMiDeuda` | `js/modules/prestado.js` |
| `_abrirPerfilDesdeMiDeudaActual` | `js/modules/prestado.js` |
| `_abrirPersonaPorDefectoPrestamos` | `js/modules/prestado.js` |
| `_abrirSheetAbono` | `js/modules/prestado.js` |
| `_abrirSheetNuevaDeuda` | `js/modules/prestado.js` |
| `_abrirSheetNuevaPersona` | `js/modules/prestado.js` |
| `_abrirSheetNuevoPrestamo` | `js/modules/prestado.js` |
| `_abrirSheetPagoCompleto` | `js/modules/prestado.js` |
| `_accionAdministrarCuenta` | `js/modules/cuentas.js` |
| `_activasEnOrden` | `js/modules/cuentas.js` |
| `_actualizarBtnPrestamoTC` | `js/modules/prestado.js` |
| `_actualizarCierresPatrimonio` | `js/core/patrimonio.js` |
| `_actualizarDiferenciaHint` | `js/modules/alcancia.js` |
| `_actualizarEncargoPreview` | `js/modules/prestado.js` |
| `_actualizarEstadoChequeoNu` | `js/modules/subcuentas.js` |
| `_actualizarMasPersonasSub` | `js/modules/personas.js` |
| `_actualizarMoverEncargoDestinoHint` | `js/modules/encargos.js` |
| `_actualizarMoverEncargoOrigenHint` | `js/modules/encargos.js` |
| `_actualizarMoverEncargoPreview` | `js/modules/encargos.js` |
| `_actualizarMovimientoEncargoCuentaHint` | `js/modules/encargos.js` |
| `_actualizarPartePreview` | `js/modules/encargos.js` |
| `_actualizarTransfEncargoPreview` | `js/modules/encargos.js` |
| `_actualizarTraspasoHint` | `js/modules/encargos.js` |
| `_actualizarTraspasoOrigenHint` | `js/modules/encargos.js` |
| `_actualizarTraspasoPreview` | `js/modules/encargos.js` |
| `_ahorroActual` | `js/modules/subcuentas.js` |
| `_ahorroActualId` | `js/modules/subcuentas.js` |
| `_ajusteAlcanciaPorFecha` | `js/core/patrimonio.js` |
| `_ajusteDeudasSinCuentaPorFecha` | `js/core/patrimonio.js` |
| `_alcanciaCoherente` | `js/core/fusion.js` |
| `_alcanciaDecode` | `js/modules/alcancia.js` |
| `_alcanciaDesgloseHtml` | `js/modules/alcancia.js` |
| `_alcanciaDeudorSaldoHintActualizar` | `js/modules/alcancia.js` |
| `_alcanciaDeudorSelActualizar` | `js/modules/alcancia.js` |
| `_alcanciaEncode` | `js/modules/alcancia.js` |
| `_alcanciaInit` | `js/modules/alcancia.js` |
| `_alcanciaMejorCiclo` | `js/modules/alcancia.js` |
| `_alcanciaNombreFuente` | `js/modules/alcancia.js` |
| `_alcanciaOrigenActualizar` | `js/modules/alcancia.js` |
| `_alcanciaOrigenOptsHtml` | `js/modules/alcancia.js` |
| `_alcanciaParteDesdeValor` | `js/modules/alcancia.js` |
| `_alcanciaQuitarMirrorCuenta` | `js/modules/alcancia.js` |
| `_alcanciaQuitarPorCobroDeuda` | `js/modules/alcancia.js` (window._alcanciaQuitarPorCobroDeuda = …) |
| `_alcanciaRachaAhorro` | `js/modules/alcancia.js` |
| `_alcanciaRevertirDeposito` | `js/modules/alcancia.js` |
| `_alcanciaSplitPreview` | `js/modules/alcancia.js` |
| `_alcanciaToggleDesglose` | `js/modules/alcancia.js` |
| `_alcanciaWrappedBarrasSvg` | `js/modules/alcancia.js` |
| `_alcanciaWrappedProgresoHtml` | `js/modules/alcancia.js` |
| `_alternarArchivadas` | `js/modules/personas.js` |
| `_alternarArchivadosDeudas` | `js/modules/prestado.js` |
| `_alternarEncargosArchivados` | `js/modules/encargos.js` |
| `_alternarPerfilPersona` | `js/modules/personas.js` |
| `_anilloSalud` | `js/modules/inicio.js` |
| `_animarEntradaCuenta` | `js/modules/cuentas.js` |
| `_aparienciaElegida` | `js/modules/cuentas.js` |
| `_aplicarAbonoEncargo` | `js/modules/prestado.js` |
| `_aplicarAbonoNormal` | `js/modules/prestado.js` |
| `_aplicarCarga` | `js/modules/bienvenida.js` |
| `_aplicarCuentas` | `js/modules/bienvenida.js` |
| `_aplicarExtraPartes` | `js/modules/prestado.js` |
| `_aplicarMovimiento` | `js/modules/prestado.js` |
| `_aplicarMovimientoMiDeuda` | `js/modules/prestado.js` |
| `_aplicarOrdenArrastre` | `js/modules/cuentas.js` |
| `_aplicarPerdon` | `js/modules/prestado.js` |
| `_aplicarPrestamo` | `js/modules/prestado.js` |
| `_archivarPersona` | `js/modules/personas.js` |
| `_autoCerrarGruposEnCero` | `js/modules/prestado.js` |
| `_autoGrupoIdMovimiento` | `js/modules/prestado.js` |
| `_avisosDelRespaldo` | `js/modules/configuracion.js` |
| `_b64urlToUint8` | `js/core/pin-huella.js` |
| `_banco` | `js/modules/bienvenida.js` |
| `_bienPoblar` | `js/modules/gastos.js` |
| `_bindInputsAS` | `js/core/eventos-base.js` |
| `_bloque` | `js/modules/bienvenida.js` |
| `_boton` | `js/core/apariencia.js` |
| `_btn` | `js/modules/bienvenida.js` |
| `_buildFuentesOpts` | `js/core/cuentas-fuentes.js` |
| `_campo` | `js/modules/bienvenida.js` |
| `_cancelarCobrarCDT` | `js/modules/subcuentas.js` |
| `_cargarSdkMensajeria` | `js/core/notificaciones-push.js` |
| `_cdtModoSheet` | `js/modules/subcuentas.js` |
| `_centavos` | `js/core/fusion.js`, `js/core/resumen-datos.js` |
| `_cerrarAtencion` | `js/modules/inicio.js` |
| `_cerrarFichaPersonas` | `js/modules/personas.js` |
| `_checkGastoAlto` | `js/modules/inicio.js` |
| `_clasePorCuenta` | `js/core/cuentas-fuentes.js` |
| `_claseValida` | `js/core/estado.js` |
| `_claveFuente` | `js/core/rendimiento.js` |
| `_closeDialog` | `js/core/dialogos.js` |
| `_cobroEntrar` | `js/core/cobros.js` |
| `_cobroSacar` | `js/core/cobros.js` |
| `_colorDeuda` | `js/modules/prestado.js` |
| `_colorSeguro` | `js/core/refresh.js` |
| `_compraConTcActualizarCuentaEncargoHint` | `js/modules/encargos.js` |
| `_compraConTcActualizarDestinoHint` | `js/modules/encargos.js` |
| `_compraConTcActualizarPreview` | `js/modules/encargos.js` |
| `_compraConTcMiAgregarRow` | `js/modules/encargos.js` |
| `_compraConTcMiSplitToggle` | `js/modules/encargos.js` |
| `_confirmacionEliminarDeuda` | `js/modules/prestado.js` |
| `_confirmacionMovimientoGenerico` | `js/core/movimientos.js` |
| `_confirmarMoverEncargoCuentasSplit` | `js/modules/encargos.js` |
| `_confirmarMovimientoConGuard` | `js/modules/prestado.js` |
| `_confirmarMovimientoInterno` | `js/modules/prestado.js` |
| `_confirmarUsarParte` | `js/modules/encargos.js` |
| `_correr` | `js/core/invariantes.js` |
| `_crearEncargoPicker` | `js/modules/mesada.js` |
| `_crearGrupoDeudor` | `js/modules/prestado.js` |
| `_crearPersonaGlobal` | `js/modules/personas.js` |
| `_crearSplitSobrante` | `js/modules/encargos.js` |
| `_ctxReglas` | `js/modules/inicio.js` |
| `_cuentaOperacionesPosteriores` | `js/core/movimientos.js` |
| `_cuentaOrdenHtml` | `js/modules/cuentas.js` |
| `_cuentasArr` | `js/core/cuentas-fuentes.js` |
| `_cuentaSelectorHtml` | `js/modules/cuentas.js` |
| `_cuentasSelector` | `js/modules/cuentas.js` |
| `_datosEliminarDeuda` | `js/modules/prestado.js` |
| `_datosPersona` | `js/modules/personas.js` |
| `_deBase64` | `js/core/payload-codec.js` |
| `_deCatalogo` | `js/modules/bienvenida.js` |
| `_descriptorCuenta` | `js/modules/cuentas.js` |
| `_descriptorDeCuenta` | `js/modules/cuentas.js` |
| `_destinoNuevoConfirmar` | `js/modules/plata-comprometida.js` |
| `_destinoNuevoMarcarOrigen` | `js/modules/plata-comprometida.js` |
| `_destinoNuevoPoblarGastoSelectores` | `js/modules/plata-comprometida.js` |
| `_destinoNuevoRepoblarFuentes` | `js/modules/plata-comprometida.js` |
| `_destinoNuevoSetGastoOrigen` | `js/modules/plata-comprometida.js` |
| `_destinoNuevoSetTipo` | `js/modules/plata-comprometida.js` |
| `_destinoNuevoSetYaPague` | `js/modules/plata-comprometida.js` |
| `_destinoNuevoSetYaSaque` | `js/modules/plata-comprometida.js` |
| `_destinoNuevoTipoChange` | `js/modules/plata-comprometida.js` |
| `_deudaCuentasDe` | `js/modules/prestado.js` |
| `_deudas` | `js/modules/bienvenida.js` |
| `_deudasPropias` | `js/modules/inicio.js` |
| `_deudaTieneCuentaAfectada` | `js/modules/prestado.js` |
| `_devengar` | `js/core/rendimiento.js` |
| `_dialogResolve` | `js/core/dialogos.js` (window._dialogResolve = …) |
| `_diasDesde` | `js/modules/alcancia.js` |
| `_diasDeUso` | `js/modules/inicio.js` |
| `_diasEntreFechas` | `js/core/rendimiento.js` |
| `_diaSig` | `js/core/rendimiento.js` |
| `_diferencialMiSplitPreview` | `js/modules/encargos.js` |
| `_diferencialRenderHistorialParte` | `js/modules/encargos.js` |
| `_diffActualizarMiCuenta` | `js/core/diferencial.js` |
| `_diffFuentesOptsHtml` | `js/core/diferencial.js` |
| `_diffNombreParte` | `js/core/diferencial.js` |
| `_duenoDeFilaSecundaria` | `js/core/movimientos.js` |
| `_editarPersonaDesdePerfilSheet` | `js/modules/personas.js` |
| `_el` | `js/modules/bienvenida.js` |
| `_eliminarMovimientoDeuda` | `js/modules/prestado.js` |
| `_eliminarMovimientoImpl` | `js/core/movimientos.js` |
| `_eliminarPersona` | `js/modules/personas.js` |
| `_encargoArchivado` | `js/modules/encargos.js` |
| `_encargoDetallePartes` | `js/modules/encargos.js` |
| `_encargoDetallePersona` | `js/modules/encargos.js` |
| `_encargoGrupoSplit` | `js/modules/encargos.js` |
| `_encargoMovimientoVivo` | `js/modules/encargos.js` |
| `_encargoPicker` | `js/modules/encargos.js` |
| `_encargosConSaldoEn` | `js/modules/cuentas.js` |
| `_encargoSplitCarrier` | `js/modules/encargos.js` |
| `_encargoSplitKey` | `js/modules/encargos.js` |
| `_encargosVisibles` | `js/modules/encargos.js` |
| `_enReversion` | `js/modules/prestado.js` |
| `_ensureMesadas` | `js/core/calc-helpers.js` |
| `_ensureSpotify` | `js/core/persistencia.js` |
| `_errAbonoExcedeSaldo` | `js/modules/prestado.js` |
| `_errFilaSinCuenta` | `js/modules/prestado.js` |
| `_errMonto` | `js/modules/prestado.js` |
| `_errSumaCuentas` | `js/modules/prestado.js` |
| `_escucharChequeoNu` | `js/modules/subcuentas.js` |
| `_esEntradaEspejoNoIngreso` | `js/core/ingresos.js` |
| `_esFecha` | `js/core/resumen-datos.js` |
| `_esGastoVarNoReal` | `js/core/ingresos.js` |
| `_esPcPersonas` | `js/modules/personas.js` |
| `_estaArchivada` | `js/modules/prestado.js` |
| `_estadoGlobal` | `js/core/invariantes.js` |
| `_estadoPush` | `js/core/notificaciones-push.js` |
| `_etiquetaDiaMovimiento` | `js/modules/cuentas.js` |
| `_eventosCaja` | `js/modules/inicio.js` |
| `_fechaCorta` | `js/modules/inicio.js` |
| `_fechaSafe` | `js/core/dialogos.js` |
| `_fechasCambioEncargoEnSubcuenta` | `js/core/rendimiento.js` |
| `_fila` | `js/modules/bienvenida.js` |
| `_filaSecundariaTieneDueno` | `js/core/movimientos.js` |
| `_firmaReversion` | `js/core/fusion.js` |
| `_fmtMeses` | `js/modules/inicio.js` |
| `_fmtTiempo` | `js/modules/alcancia.js` |
| `_fondo` | `js/modules/bienvenida.js` |
| `_fuenteHuerfana` | `js/core/cuentas-fuentes.js` |
| `_fuentesDeCuenta` | `js/modules/cuentas.js` |
| `_gastoFijoPoblar` | `js/modules/gastos.js` |
| `_gastoVariableDiaLabel` | `js/modules/gastos.js` |
| `_getA` | `js/modules/alcancia.js` |
| `_getCuotaAnio` | `js/core/calc-helpers.js` |
| `_getEncargoSaldoEnCuenta` | `js/modules/encargos.js` |
| `_getEncargoSaldoPorCuenta` | `js/modules/encargos.js` |
| `_getEncargoSaldoSinCuenta` | `js/modules/encargos.js` |
| `_getMoneyVal` | `js/modules/alcancia.js` |
| `_getMovimientosFilter` | `js/modules/cuentas.js` |
| `_getOrCrearHistorico` | `js/modules/prestado.js` |
| `_getSaldoOfuscado` | `js/modules/alcancia.js` |
| `_gruposAbiertos` | `js/modules/prestado.js` |
| `_guardarEditarPersonaGlobal` | `js/modules/personas.js` |
| `_hallarPorId` | `js/core/historia.js` |
| `_hideScreenLoading` | `js/core/navegacion.js` |
| `_historialSpotifyVivo` | `js/modules/spotify.js` |
| `_historialTasas` | `js/core/rendimiento.js` |
| `_htmlEscapeValue` | `js/core/html-tag.js` |
| `_htmlHistorialPorGrupos` | `js/modules/prestado.js` |
| `_htmlMesDot` | `js/modules/mesada.js` |
| `_i` | `js/core/apariencia.js` |
| `_ico` | `js/modules/bienvenida.js` |
| `_iconoMovimiento` | `js/modules/cuentas.js` |
| `_idsQueSeQuitanAlBorrar` | `js/modules/encargos.js` |
| `_indiceDeDuenos` | `js/core/movimientos.js` |
| `_inicialesDeNombre` | `js/modules/cuentas.js` |
| `_initA` | `js/modules/alcancia.js` |
| `_initEventListeners` | `js/core/eventos-base.js` |
| `_initGrupoSelector` | `js/modules/prestado.js` |
| `_initMovimientoGrupoSelector` | `js/modules/prestado.js` |
| `_injectSheet` | `js/modules/plata-comprometida.js` |
| `_intentarInyectarPersonaSheets` | `js/core/personas-init.js` |
| `_interpretarLecturaChequeoNu` | `js/modules/subcuentas.js` |
| `_interruptor` | `js/modules/bienvenida.js` |
| `_inyectarAlcanciaSheets` | `js/modules/alcancia.js` |
| `_inyectarPersonaSheets` | `js/modules/personas.js` |
| `_ir` | `js/modules/bienvenida.js` |
| `_irADestino` | `js/modules/inicio.js` |
| `_irADeudor` | `js/modules/prestado.js` |
| `_irAEncargo` | `js/modules/encargos.js` |
| `_irAMiDeuda` | `js/modules/prestado.js` |
| `_irASpotify` | `js/modules/personas.js` |
| `_item` | `js/core/apariencia.js` |
| `_leer` | `js/core/registro-errores.js` |
| `_libroPata` | `js/core/cuentas-fuentes.js` |
| `_lista` | `js/core/resumen-datos.js` |
| `_listaFuentes` | `js/core/cuentas-fuentes.js` |
| `_listaHistoria` | `js/core/historia.js` |
| `_locallyModified` | `js/core/utilidades-ui.js` (window._locallyModified = …) |
| `_luminancia` | `js/core/cuentas-fuentes.js` |
| `_marca` | `js/modules/bienvenida.js` |
| `_marcarCuentaActivaEnSelector` | `js/modules/cuentas.js` |
| `_marcarEncargoActivoEnLista` | `js/modules/encargos.js` |
| `_marcarPersonaActivaEnListas` | `js/modules/prestado.js` |
| `_mensajePushError` | `js/core/notificaciones-push.js` |
| `_mesadaAnioDeKey` | `js/modules/mesada.js` |
| `_mesadaApiEncargos` | `js/modules/mesada.js` |
| `_mesadaAplicarEntrada` | `js/modules/mesada.js` |
| `_mesadaCrearSalidaEncargo` | `js/modules/mesada.js` |
| `_mesadaEntrar` | `js/modules/mesada.js` |
| `_mesadaMostrarError` | `js/modules/mesada.js` |
| `_mesadaNombreCoincide` | `js/modules/mesada.js` |
| `_mesadaQuitarSalidaEncargo` | `js/modules/mesada.js` |
| `_mesadaSacar` | `js/modules/mesada.js` |
| `_mesadaSumaSplits` | `js/modules/mesada.js` |
| `_mesadaValidarEncargo` | `js/modules/mesada.js` |
| `_mesesCubiertos` | `js/modules/inicio.js` |
| `_mesNombreDeKey` | `js/core/calc-helpers.js` |
| `_metaAporteEliminar` | `js/modules/subcuentas.js` |
| `_miaLeerCuentas` | `js/modules/encargos.js` |
| `_miaMontoEfectivo` | `js/modules/encargos.js` |
| `_miaResumenLado` | `js/modules/encargos.js` |
| `_miDeudaEditColor` | `js/modules/prestado.js` (window._miDeudaEditColor = …) |
| `_milesFormatear` | `js/core/money-input.js` |
| `_misDeudasEl` | `js/modules/prestado.js` |
| `_misDeudasEsPerdon` | `js/modules/prestado.js` |
| `_misDeudasExtra` | `js/modules/prestado.js` |
| `_misDeudasTitulo` | `js/modules/prestado.js` |
| `_misDeudasTotalCuentas` | `js/modules/prestado.js` |
| `_montoAlEscribir` | `js/core/money-input.js` |
| `_montoCursor` | `js/core/money-input.js` |
| `_montoFormatear` | `js/core/money-input.js` |
| `_mostrarErrorPlan` | `js/modules/prestado.js` |
| `_mostrarFichaPersona` | `js/modules/personas.js` |
| `_mostrarPanelEncargos` | `js/modules/encargos.js` |
| `_mostrarPanelPrestamos` | `js/modules/prestado.js` |
| `_mostrarTipoNuevaCuenta` | `js/modules/cuentas.js` |
| `_motivoNoArchivar` | `js/modules/cuentas.js` |
| `_motivoNuChequeo` | `js/modules/subcuentas.js` |
| `_motivoNuMovimiento` | `js/modules/subcuentas.js` |
| `_motivoNuSinSubcuentas` | `js/modules/subcuentas.js` |
| `_motivoNuSinTasa` | `js/modules/subcuentas.js` |
| `_motivoSinRetiro` | `js/modules/cuentas.js` |
| `_moverArmar` | `js/modules/cuentas.js` |
| `_moverDestinoCambio` | `js/modules/cuentas.js` |
| `_moverEl` | `js/modules/cuentas.js` |
| `_moverEncargoGetFuentesOptions` | `js/modules/encargos.js` |
| `_moverEncargoSplitPreview` | `js/modules/encargos.js` |
| `_moverEncargoSplitToggle` | `js/modules/encargos.js` |
| `_moverFuenteActual` | `js/modules/cuentas.js` |
| `_moverFuentes` | `js/modules/cuentas.js` |
| `_moverLeer` | `js/modules/cuentas.js` |
| `_moverMotivo` | `js/modules/cuentas.js` |
| `_moverOrigenCambio` | `js/modules/cuentas.js` |
| `_moverPintar` | `js/modules/cuentas.js` |
| `_moverPoblar` | `js/modules/cuentas.js` |
| `_moverPreview` | `js/modules/cuentas.js` |
| `_moverSincronizarElegir` | `js/modules/cuentas.js` |
| `_moverUsaElegirSubcuenta` | `js/modules/cuentas.js` |
| `_movimientoEncargoActualizarFaltante` | `js/modules/encargos.js` |
| `_movimientoEncargoConfirmarPrestarFaltante` | `js/modules/encargos.js` |
| `_movimientoEncargoFaltanteCuentaHint` | `js/modules/encargos.js` |
| `_movimientoEncargoMiaPreview` | `js/modules/encargos.js` |
| `_movimientoEncargoMiaToggle` | `js/modules/encargos.js` |
| `_movimientoEncargoSplitPreview` | `js/modules/encargos.js` |
| `_movimientoEsPerdon` | `js/modules/prestado.js` |
| `_movimientosAplicarFiltro` | `js/modules/cuentas.js` |
| `_movimientosDeudaSinCuenta` | `js/core/patrimonio.js` |
| `_movimientosLimpiarFechas` | `js/modules/cuentas.js` |
| `_movimientosMas` | `js/modules/cuentas.js` |
| `_movimientosOnFecha` | `js/modules/cuentas.js` |
| `_movimientosOnSearch` | `js/modules/cuentas.js` |
| `_movimientosOnTipo` | `js/modules/cuentas.js` |
| `_movimientosRefresh` | `js/modules/cuentas.js` |
| `_movimientoTieneEncargoVinculado` | `js/modules/prestado.js` |
| `_msCablear` | `js/modules/mesada.js` |
| `_msEl` | `js/modules/mesada.js` |
| `_msFilaClickeable` | `js/modules/mesada.js` |
| `_msOn` | `js/modules/mesada.js` |
| `_msVal` | `js/modules/mesada.js` |
| `_nivelRunway` | `js/modules/inicio.js` |
| `_nombreAhorro` | `js/modules/subcuentas.js` |
| `_nombreMes` | `js/modules/configuracion.js` |
| `_nombreSubcuentaElegir` | `js/modules/cuentas.js` |
| `_nombreTramo` | `js/modules/inicio.js` |
| `_normalizar` | `js/core/invariantes.js` |
| `_normTxt` | `js/modules/mesada.js` |
| `_nuActualizarBotonesTransferir` | `js/modules/subcuentas.js` |
| `_nuevaSal` | `js/core/pin-seguridad.js` |
| `_obtenerTokenPush` | `js/core/notificaciones-push.js` |
| `_ocultar` | `js/modules/bienvenida.js` |
| `_onMovimientoMontoInput` | `js/modules/prestado.js` |
| `_onSelPersonaMeDeben` | `js/modules/prestado.js` |
| `_onSelPersonaYoDebo` | `js/modules/prestado.js` |
| `_opcion` | `js/core/apariencia.js` |
| `_optGanancia` | `js/modules/prestado.js` |
| `_pasoApariencia` | `js/modules/bienvenida.js` |
| `_pasoCargar` | `js/modules/bienvenida.js` |
| `_pasoComo` | `js/modules/bienvenida.js` |
| `_pasoCuentas` | `js/modules/bienvenida.js` |
| `_pasoInicio` | `js/modules/bienvenida.js` |
| `_pasoListo` | `js/modules/bienvenida.js` |
| `_pasoSecciones` | `js/modules/bienvenida.js` |
| `_pasoSeguridad` | `js/modules/bienvenida.js` |
| `_patrimonioDependenciasListas` | `js/core/patrimonio.js` |
| `_perfilAcciones` | `js/modules/personas.js` |
| `_perfilBalanceNeto` | `js/modules/personas.js` |
| `_perfilSeccionEncargos` | `js/modules/personas.js` |
| `_perfilSeccionGenerica` | `js/modules/personas.js` |
| `_perfilSeccionLeDebo` | `js/modules/personas.js` |
| `_perfilSeccionPrestamos` | `js/modules/personas.js` |
| `_perfilSeccionSpotify` | `js/modules/personas.js` |
| `_personaIdsUsadas` | `js/core/fusion.js` |
| `_pieTarjetaPersona` | `js/modules/personas.js` |
| `_pintarAdministrarCuenta` | `js/modules/cuentas.js` |
| `_pintarAtencion` | `js/modules/inicio.js` |
| `_pintarBolsillos` | `js/modules/cuentas.js` |
| `_pintarCuidado` | `js/modules/cuentas.js` |
| `_pintarDisponible` | `js/modules/cuentas.js` |
| `_pintarEncabezadoDeuda` | `js/modules/prestado.js` |
| `_pintarEncargoDetalle` | `js/modules/encargos.js` |
| `_pintarEncargosList` | `js/modules/encargos.js` |
| `_pintarGmf` | `js/modules/cuentas.js` |
| `_pintarPreviaCuenta` | `js/modules/cuentas.js` |
| `_pintarProyeccionResumen` | `js/modules/inicio.js` |
| `_pintarResumenPersonas` | `js/modules/personas.js` |
| `_pintarRinde` | `js/modules/cuentas.js` |
| `_pintarSaludResumen` | `js/modules/inicio.js` |
| `_pintarTabPrestamos` | `js/modules/prestado.js` |
| `_planAbonoEncargo` | `js/modules/prestado.js` |
| `_planAbonoNormal` | `js/modules/prestado.js` |
| `_planErr` | `js/modules/prestado.js` |
| `_planExtra` | `js/modules/prestado.js` |
| `_planMovimiento` | `js/modules/prestado.js` |
| `_planMovimientoMiDeuda` | `js/modules/prestado.js` |
| `_planPrestamo` | `js/modules/prestado.js` |
| `_plataComprometidaAbrirEditar` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaAbrirNuevo` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaAbrirRecibir` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaAgregarDestino` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaCancelSheet` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaConfirmarRecibir` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaData` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaDiasHastaStr` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaEliminar` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaGuardar` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaGuardarMarcados` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaInit` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaInitSwipe` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaMarcarPagos` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaPoblarCuentas` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaPoblarPersonas` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaPoblarTC` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaQuitarDestino` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaRenderDestinosTmp` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaRenderLista` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaRenderMarcarList` | `js/modules/plata-comprometida.js` |
| `_plataComprometidaToggleMarcar` | `js/modules/plata-comprometida.js` |
| `_plegarSelectoresCuenta` | `js/modules/cuentas.js` |
| `_poblarDestinoMesada` | `js/modules/mesada.js` |
| `_precargarPorIntencion` | `js/core/navegacion.js` |
| `_prEnsureAlcancia` | `js/modules/prestado.js` |
| `_prestMontoSalida` | `js/modules/prestado.js` |
| `_previewDisponible` | `js/modules/mesada.js` |
| `_previewSplit` | `js/modules/mesada.js` |
| `_procesarDiferencial` | `js/modules/encargos.js` |
| `_procesarMovimientoEncargoMia` | `js/modules/encargos.js` |
| `_procesarSiguienteCDTVencido` | `js/modules/subcuentas.js` |
| `_pushActivo` | `js/modules/bienvenida.js` |
| `_pushYaActivo` | `js/core/notificaciones-push.js` |
| `_reemplazarDatos` | `js/modules/configuracion.js` |
| `_refrescarEstadoPush` | `js/core/notificaciones-push.js` |
| `_refreshNucleo` | `js/core/refresh.js` |
| `_refreshSubcuentaDet` | `js/modules/subcuentas.js` |
| `_reiniciarPantallasCuenta` | `js/modules/cuentas.js` |
| `_relacionPersonaPc` | `js/modules/personas.js` |
| `_renderColorPicker` | `js/modules/personas.js` |
| `_renderDetalleSimple` | `js/modules/cuentas.js` |
| `_renderDetalleSubcuenta` | `js/modules/subcuentas.js` |
| `_renderDispNetoTC` | `js/modules/inicio.js` |
| `_renderListaDeudas` | `js/modules/prestado.js` |
| `_renderListaPersonas` | `js/modules/personas.js` |
| `_renderMetaAportes` | `js/modules/subcuentas.js` |
| `_renderTiposNuevaCuenta` | `js/modules/cuentas.js` |
| `_rendimientoCDTaDias` | `js/core/rendimiento.js` |
| `_rerenderCuentaActiva` | `js/core/movimientos.js` |
| `_resetEncargoCuentaSplitToggleStyle` | `js/modules/prestado.js` |
| `_resetSheetNuevaCuenta` | `js/modules/cuentas.js` |
| `_resolverGrupoIdMovimiento` | `js/modules/prestado.js` |
| `_resolverGrupoIdSel` | `js/modules/prestado.js` |
| `_respBotonVer` | `js/modules/configuracion.js` |
| `_respDescripcion` | `js/modules/configuracion.js` |
| `_respFechaLarga` | `js/modules/configuracion.js` |
| `_respPintarLista` | `js/modules/configuracion.js` |
| `_restaurarPersona` | `js/modules/personas.js` |
| `_revertirDestinoAbono` | `js/modules/prestado.js` |
| `_revertirDestinosAbono` | `js/modules/prestado.js` |
| `_revertirMovimientoDeudor` | `js/modules/prestado.js` |
| `_revertirMovimientoDeudorImpl` | `js/modules/prestado.js` |
| `_revertirMovimientoGenerico` | `js/core/movimientos.js` |
| `_revertirMovimientoMiDeuda` | `js/modules/prestado.js` |
| `_revertirMovimientoMiDeudaImpl` | `js/modules/prestado.js` |
| `_rindeDePreset` | `js/modules/cuentas.js` |
| `_ritmosPorTercio` | `js/modules/inicio.js` |
| `_saldoDeuda` | `js/modules/bienvenida.js` |
| `_saldoEncargosEnCuenta` | `js/core/calc-helpers.js` |
| `_saldoEncargosEnSubcuenta` | `js/core/rendimiento.js` |
| `_saldoEncargosEnSubcuentaEnFecha` | `js/core/rendimiento.js` |
| `_saldoPlataComprometidaAjeno` | `js/core/patrimonio.js` |
| `_saldoRegistrado` | `js/modules/alcancia.js` |
| `_salidaEncargoMenuIr` | `js/modules/encargos.js` |
| `_segmentosTasa` | `js/core/rendimiento.js` |
| `_seleccionarColorPersona` | `js/modules/personas.js` |
| `_selPersonaCrearDirecto` | `js/modules/personas.js` |
| `_selPersonaElegir` | `js/modules/personas.js` |
| `_selPersonaFiltrar` | `js/modules/personas.js` |
| `_setBtnEstado` | `js/modules/cuentas.js` |
| `_setBtnTransferir` | `js/modules/cuentas.js` |
| `_setCredId` | `js/core/pin-huella.js` |
| `_setPin` | `js/core/pin-seguridad.js` |
| `_setSaldoOfuscado` | `js/modules/alcancia.js` |
| `_sheetAccesible` | `js/core/navegacion.js` |
| `_sheetFondoInerte` | `js/core/navegacion.js` |
| `_showCuentasPanel` | `js/modules/cuentas.js` |
| `_showScreenLoading` | `js/core/navegacion.js` |
| `_siguiente` | `js/modules/bienvenida.js` |
| `_simularMovimientoGenerico` | `js/core/movimientos.js` |
| `_sincronizarFichaPersonas` | `js/modules/personas.js` |
| `_situacion` | `js/modules/inicio.js` |
| `_spotifyEditPicker` | `js/modules/spotify.js` |
| `_spotifyExtraOpts` | `js/modules/spotify.js` |
| `_spotifyPicker` | `js/modules/spotify.js` |
| `_spotifyPintarAvatares` | `js/modules/spotify.js` |
| `_spotifyProporcionarSplits` | `js/modules/spotify.js` |
| `_subcuentaDetDelete` | `js/modules/subcuentas.js` |
| `_subcuentasAhorroActual` | `js/modules/subcuentas.js` |
| `_sumarASaldo` | `js/modules/alcancia.js` |
| `_svg` | `js/modules/bienvenida.js` |
| `_syncMesadaPagoDebeWrap` | `js/modules/mesada.js` |
| `_syncSpotifyDebeWrap` | `js/modules/spotify.js` |
| `_syncSpotifyExtraWrap` | `js/modules/spotify.js` |
| `_tasaCDT` | `js/core/rendimiento.js` |
| `_tasaVigenteEnFecha` | `js/core/rendimiento.js` |
| `_tcCerrarDetalle` | `js/modules/tarjetas-credito.js` |
| `_tcEsCargoExterno` | `js/modules/tarjetas-credito.js` |
| `_tcFaltanteSubcuentas` | `js/modules/tarjetas-credito.js` |
| `_tcFechaCorta` | `js/modules/tarjetas-credito.js` |
| `_tcFila` | `js/modules/tarjetas-credito.js` |
| `_tcMarcarActiva` | `js/modules/tarjetas-credito.js` |
| `_tcOperacionesPosteriores` | `js/modules/tarjetas-credito.js` |
| `_tcPanelPc` | `js/modules/tarjetas-credito.js` |
| `_tcPoblarSelectSubcuenta` | `js/modules/tarjetas-credito.js` |
| `_tcSubcuentasVinculadas` | `js/modules/tarjetas-credito.js` |
| `_tcVivo` | `js/modules/tarjetas-credito.js` |
| `_terminarMovimientoGenerico` | `js/core/movimientos.js` |
| `_terminarTC` | `js/modules/tarjetas-credito.js` |
| `_texto` | `js/modules/bienvenida.js` |
| `_textoImpacto` | `js/modules/configuracion.js` |
| `_textoSaldoNegativo` | `js/modules/encargos.js` |
| `_titulo` | `js/modules/bienvenida.js` |
| `_tituloCuentaHtml` | `js/modules/cuentas.js` |
| `_toastTexto` | `js/core/dialogos.js` |
| `_trasCambioDePersonas` | `js/modules/personas.js` |
| `_ubicarMovimientoGenerico` | `js/core/movimientos.js` |
| `_uint8ToB64url` | `js/core/pin-huella.js` |
| `_updateMetaCuotaPreview` | `js/modules/subcuentas.js` |
| `_updateMisDeudasSplitResumen` | `js/modules/prestado.js` |
| `_updatePrestSplitResumen` | `js/modules/prestado.js` |
| `_usarParteFuentePreview` | `js/modules/encargos.js` |
| `_usarParteFuentes` | `js/modules/encargos.js` |
| `_usarParteMiAgregarRow` | `js/modules/encargos.js` |
| `_usarParteMiSplitToggle` | `js/modules/encargos.js` |
| `_validarEstructuraJSON` | `js/modules/configuracion.js` |
| `_validarMovimientoEncargoMia` | `js/modules/encargos.js` |
| `_verificarIntegridadSaldoDeudor` | `js/modules/prestado.js` |
| `_vistaPrevia` | `js/core/apariencia.js` |
| `_volverASelPersona` | `js/modules/personas.js` |
| `_wireTasaInput` | `js/modules/subcuentas.js` |
| `_wrappedAbrir` | `js/core/wrapped-gate.js` (window._wrappedAbrir = …) |
| `_wrappedAgruparPorCategoria` | `js/modules/wrapped.js` |
| `_wrappedAlcanciaDepositosPeriodo` | `js/modules/wrapped.js` |
| `_wrappedAlGuardar` | `js/modules/wrapped.js` |
| `_wrappedAnimarBarras` | `js/modules/wrapped.js` |
| `_wrappedAnimarLinea` | `js/modules/wrapped.js` |
| `_wrappedAnimarNumeros` | `js/modules/wrapped.js` |
| `_wrappedAnioDificil` | `js/modules/wrapped.js` |
| `_wrappedAnioObjetivo` | `js/core/wrapped-gate.js` (window._wrappedAnioObjetivo = …) |
| `_wrappedAnioYMesActual` | `js/modules/wrapped.js` |
| `_wrappedBankPick` | `js/modules/wrapped.js` |
| `_wrappedBuildSlides` | `js/modules/wrapped.js` |
| `_wrappedCalcularComisionesTC` | `js/modules/wrapped.js` |
| `_wrappedCalcularComprometida` | `js/modules/wrapped.js` |
| `_wrappedCalcularEncargos` | `js/modules/wrapped.js` |
| `_wrappedCalcularInteresesTC` | `js/modules/wrapped.js` |
| `_wrappedCalcularMesada` | `js/modules/wrapped.js` |
| `_wrappedCalcularMisDeudas` | `js/modules/wrapped.js` |
| `_wrappedCalcularPeriodo` | `js/modules/wrapped.js` |
| `_wrappedCalcularPrestado` | `js/modules/wrapped.js` |
| `_wrappedCalcularSpotify` | `js/modules/wrapped.js` |
| `_wrappedCambioDeHabitos` | `js/modules/wrapped.js` |
| `_wrappedCambioFuerte` | `js/modules/wrapped.js` |
| `_wrappedCategoriaMasConcentrada` | `js/modules/wrapped.js` |
| `_wrappedCerrar` | `js/modules/wrapped.js` |
| `_wrappedColorClase` | `js/modules/wrapped.js` |
| `_wrappedComparaciones` | `js/modules/wrapped.js` |
| `_wrappedConMascara` | `js/modules/wrapped.js` |
| `_wrappedCopyAlcancia` | `js/modules/wrapped.js` |
| `_wrappedCopyCategoria` | `js/modules/wrapped.js` |
| `_wrappedCopyCierre` | `js/modules/wrapped.js` |
| `_wrappedCopyCierrePoema` | `js/modules/wrapped.js` |
| `_wrappedCopyComisionesTC` | `js/modules/wrapped.js` |
| `_wrappedCopyComprometida` | `js/modules/wrapped.js` |
| `_wrappedCopyDesgloseMes` | `js/modules/wrapped.js` |
| `_wrappedCopyEncargos` | `js/modules/wrapped.js` |
| `_wrappedCopyFases` | `js/modules/wrapped.js` |
| `_wrappedCopyGasto` | `js/modules/wrapped.js` |
| `_wrappedCopyInteresesTC` | `js/modules/wrapped.js` |
| `_wrappedCopyIntro` | `js/modules/wrapped.js` |
| `_wrappedCopyMejorMes` | `js/modules/wrapped.js` |
| `_wrappedCopyMesada` | `js/modules/wrapped.js` |
| `_wrappedCopyMeta` | `js/modules/wrapped.js` |
| `_wrappedCopyMisDeudas` | `js/modules/wrapped.js` |
| `_wrappedCopyPatrimonio` | `js/modules/wrapped.js` |
| `_wrappedCopyPeorMes` | `js/modules/wrapped.js` |
| `_wrappedCopyPrestado` | `js/modules/wrapped.js` |
| `_wrappedCopyPuente` | `js/modules/wrapped.js` |
| `_wrappedCopyRacha` | `js/modules/wrapped.js` |
| `_wrappedCopySpotify` | `js/modules/wrapped.js` |
| `_wrappedCorteMitadAnio` | `js/modules/wrapped.js` |
| `_wrappedCuotaAnioFallback` | `js/modules/wrapped.js` |
| `_wrappedDatosAnio` | `js/core/wrapped-gate.js` |
| `_wrappedDebugOn` | `js/modules/wrapped.js` |
| `_wrappedDebugPanelHtml` | `js/modules/wrapped.js` |
| `_wrappedDescubrimientos` | `js/modules/wrapped.js` |
| `_wrappedDisponible` | `js/core/wrapped-gate.js` (window._wrappedDisponible = …) |
| `_wrappedEnRango` | `js/modules/wrapped.js` |
| `_wrappedEntradasIngreso` | `js/modules/wrapped.js` |
| `_wrappedFasesAnio` | `js/modules/wrapped.js` |
| `_wrappedFechaLuceValida` | `js/modules/wrapped.js` |
| `_wrappedFmtFechaLarga` | `js/modules/wrapped.js` |
| `_wrappedFmtSigned` | `js/modules/wrapped.js` |
| `_wrappedFraseDelAnio` | `js/modules/wrapped.js` |
| `_wrappedFrasesHtml` | `js/modules/wrapped.js` |
| `_wrappedGastoMasRandom` | `js/modules/wrapped.js` |
| `_wrappedGateAplicarFila` | `js/core/wrapped-gate.js` |
| `_wrappedGateForzado` | `js/core/wrapped-gate.js` |
| `_wrappedGateHoy` | `js/core/wrapped-gate.js` |
| `_wrappedGateLocalKey` | `js/core/wrapped-gate.js` |
| `_wrappedGateMarcarVisto` | `js/core/wrapped-gate.js` |
| `_wrappedGateMostrarBanner` | `js/core/wrapped-gate.js` |
| `_wrappedGateYaVisto` | `js/core/wrapped-gate.js` |
| `_wrappedGoTo` | `js/modules/wrapped.js` |
| `_wrappedGraficoAnimadoSvg` | `js/modules/wrapped.js` |
| `_wrappedGraficoMensualSvg` | `js/modules/wrapped.js` |
| `_wrappedGuardar` | `js/modules/wrapped.js` |
| `_wrappedHashStr` | `js/modules/wrapped.js` |
| `_wrappedHistoriasMensuales` | `js/modules/wrapped.js` |
| `_wrappedHoy` | `js/modules/wrapped.js` |
| `_wrappedIngresosFijosMes` | `js/modules/wrapped.js` |
| `_wrappedIniciarBanco` | `js/modules/wrapped.js` |
| `_wrappedInicioRachaReal` | `js/modules/wrapped.js` |
| `_wrappedInternals` | `js/modules/wrapped.js` (window._wrappedInternals = …) |
| `_wrappedInyectarEstilos` | `js/modules/wrapped.js` |
| `_wrappedItemsRealesPeriodo` | `js/modules/wrapped.js` |
| `_wrappedLanzarConfeti` | `js/modules/wrapped.js` |
| `_wrappedLimpiarNav` | `js/modules/wrapped.js` |
| `_wrappedLineaMes` | `js/modules/wrapped.js` |
| `_wrappedListaSubcuentas` | `js/modules/wrapped.js` |
| `_wrappedLogDebug` | `js/modules/wrapped.js` |
| `_wrappedMarcarGuardado` | `js/modules/wrapped.js` |
| `_wrappedMejorPeorMesAnio` | `js/modules/wrapped.js` |
| `_wrappedMesadaMes` | `js/modules/wrapped.js` |
| `_wrappedMesDetalleHtml` | `js/modules/wrapped.js` |
| `_wrappedMesKaAbrev` | `js/modules/wrapped.js` |
| `_wrappedMesKaNombre` | `js/modules/wrapped.js` |
| `_wrappedMetaSubcuenta` | `js/modules/wrapped.js` |
| `_wrappedPatrimonioAnio` | `js/modules/wrapped.js` |
| `_wrappedPeriodoEnNumeros` | `js/modules/wrapped.js` |
| `_wrappedPersonalidad` | `js/modules/wrapped.js` |
| `_wrappedPersonasInvolucradas` | `js/modules/wrapped.js` |
| `_wrappedProtagonistas` | `js/modules/wrapped.js` |
| `_wrappedRangoFechasAnio` | `js/modules/wrapped.js` |
| `_wrappedRankingCategorias` | `js/modules/wrapped.js` |
| `_wrappedRecordsAnio` | `js/modules/wrapped.js` |
| `_wrappedRecordsHtml` | `js/modules/wrapped.js` |
| `_wrappedRecuperacionMasRapida` | `js/modules/wrapped.js` |
| `_wrappedSaldosOcultos` | `js/modules/wrapped.js` |
| `_wrappedScoreInsight` | `js/modules/wrapped.js` |
| `_wrappedSeededRandom` | `js/modules/wrapped.js` |
| `_wrappedSeleccionarMes` | `js/modules/wrapped.js` |
| `_wrappedSerieMensualAnio` | `js/modules/wrapped.js` |
| `_wrappedSerieMensualIngresoGasto` | `js/modules/wrapped.js` |
| `_wrappedSetupGraficoMensual` | `js/modules/wrapped.js` |
| `_wrappedSetupNav` | `js/modules/wrapped.js` |
| `_wrappedSinMascara` | `js/modules/wrapped.js` |
| `_wrappedSiTuAnioFuera` | `js/modules/wrapped.js` |
| `_wrappedSlideBignum` | `js/modules/wrapped.js` |
| `_wrappedSlidesDeSnapshot` | `js/modules/wrapped.js` |
| `_wrappedSlidesInsuficiente` | `js/modules/wrapped.js` |
| `_wrappedSnapshotDe` | `js/modules/wrapped.js` |
| `_wrappedSpotifyMes` | `js/modules/wrapped.js` |
| `_wrappedSuscripciones` | `js/modules/wrapped.js` |
| `_wrappedTopCategoriaDe` | `js/modules/wrapped.js` |
| `_wrappedUmbrales` | `js/core/wrapped-gate.js` (window._wrappedUmbrales = …) |
| `_wrappedValidarDatos` | `js/modules/wrapped.js` |
| `_wrappedVentana` | `js/core/wrapped-gate.js` |
| `_wrappedVentanaInfo` | `js/core/wrapped-gate.js` (window._wrappedVentanaInfo = …) |
| `_wrappedVisible` | `js/modules/wrapped.js` |
| `abonoSplitResumen` | `js/modules/prestado.js` |
| `abrirAgregarDinero` | `js/modules/cuentas.js` |
| `abrirArchivadas` | `js/modules/cuentas.js` |
| `abrirBienvenida` | `js/modules/bienvenida.js` |
| `abrirCargoEspecialTC` | `js/modules/tarjetas-credito.js` |
| `abrirChequeoNu` | `js/modules/subcuentas.js` |
| `abrirCobrarCDT` | `js/modules/subcuentas.js` |
| `abrirCobroIngresoFijo` | `js/modules/analisis.js` |
| `abrirCompraConTC` | `js/modules/encargos.js` |
| `abrirCompraTC` | `js/modules/tarjetas-credito.js` |
| `abrirConfigCuenta` | `js/modules/cuentas.js` |
| `abrirConPin` | `js/core/pantallas-arranque.js` |
| `abrirCrearCDT` | `js/modules/subcuentas.js` |
| `abrirCuenta` | `js/modules/cuentas.js` |
| `abrirDesdeListaCuenta` | `js/modules/encargos.js` |
| `abrirDetalleMesada` | `js/modules/mesada.js` |
| `abrirDetalleMovimiento` | `js/core/movimientos.js` |
| `abrirDetalleSubcuenta` | `js/modules/subcuentas.js` |
| `abrirDetalleTCSheet` | `js/modules/tarjetas-credito.js` |
| `abrirDeudor` | `js/modules/prestado.js` |
| `abrirEditarApertura` | `js/modules/cuentas.js` |
| `abrirEditarBien` | `js/modules/gastos.js` |
| `abrirEditarGastoFijo` | `js/modules/gastos.js` |
| `abrirEditarPersonaGlobal` | `js/modules/personas.js` |
| `abrirEditarTC` | `js/modules/tarjetas-credito.js` |
| `abrirElegirFuenteSpotify` | `js/modules/spotify.js` |
| `abrirEncargoDesdeCuenta` | `js/modules/encargos.js` |
| `abrirEncargoDetalle` | `js/modules/encargos.js` |
| `abrirListaEnCuenta` | `js/modules/encargos.js` |
| `abrirMetaSubcuenta` | `js/modules/subcuentas.js` |
| `abrirMiDeuda` | `js/modules/prestado.js` |
| `abrirMoverEntreCuentasEncargo` | `js/modules/encargos.js` |
| `abrirMoverPlata` | `js/modules/cuentas.js` |
| `abrirMovimientoEncargo` | `js/modules/encargos.js` |
| `abrirMovimientoMiDeuda` | `js/modules/prestado.js` |
| `abrirNuevaCuenta` | `js/modules/cuentas.js` |
| `abrirNuevaParte` | `js/modules/encargos.js` |
| `abrirNuevaTarjeta` | `js/modules/tarjetas-credito.js` |
| `abrirNuevoEncargo` | `js/modules/encargos.js` |
| `abrirNuevoGastoFijo` | `js/modules/gastos.js` |
| `abrirNuevoGastoVar` | `js/modules/gastos.js` |
| `abrirNuMovimiento` | `js/modules/subcuentas.js` |
| `abrirOnboarding` | `js/modules/cuentas.js` |
| `abrirPagarGastoFijo` | `js/modules/gastos.js` |
| `abrirPagarSpotify` | `js/modules/spotify.js` |
| `abrirPagarTC` | `js/modules/tarjetas-credito.js` |
| `abrirPerfilPersona` | `js/modules/personas.js` |
| `abrirPresupuestos` | `js/modules/analisis.js` |
| `abrirRegistrarApertura` | `js/modules/cuentas.js` |
| `abrirRegistrarMesada` | `js/modules/mesada.js` |
| `abrirResolverPendiente` | `js/modules/mesada.js` |
| `abrirRestarDinero` | `js/modules/cuentas.js` |
| `abrirSalidaEncargoMenu` | `js/modules/encargos.js` |
| `abrirSelPersona` | `js/modules/personas.js` |
| `abrirSheetBien` | `js/modules/gastos.js` |
| `abrirSheetIngresoFijo` | `js/modules/analisis.js` |
| `abrirSheetPrestamoTC` | `js/modules/prestado.js` |
| `abrirSubCDTs` | `js/modules/subcuentas.js` |
| `abrirSubMeta` | `js/modules/subcuentas.js` |
| `abrirTransferenciaEncargo` | `js/modules/encargos.js` |
| `abrirTransferir` | `js/modules/cuentas.js` |
| `abrirTraspasoEncargo` | `js/modules/encargos.js` |
| `abrirUsarParteSheet` | `js/modules/encargos.js` |
| `aCSV` | `js/core/exportar-csv.js` |
| `activarNotificaciones` | `js/core/notificaciones-push.js` |
| `activarSeleccionRespaldos` | `js/modules/configuracion.js` |
| `actualizarBotonesNu` | `js/modules/subcuentas.js` |
| `actualizarBotonesTransferir` | `js/modules/cuentas.js` |
| `actualizarBotonRetirar` | `js/modules/cuentas.js` |
| `actualizarCbAvisoMes` | `js/modules/analisis.js` |
| `actualizarCbPreview` | `js/modules/analisis.js` |
| `actualizarGastoVariableImpacto` | `js/modules/gastos.js` |
| `actualizarGastoVariableSplitPreview` | `js/modules/gastos.js` |
| `actualizarMesadaPagoAvisoMes` | `js/modules/mesada.js` |
| `actualizarMesadaPagoPendientePreview` | `js/modules/mesada.js` |
| `actualizarMesadaPagoPreview` | `js/modules/mesada.js` |
| `actualizarSpotifyDestinoPreview` | `js/modules/spotify.js` |
| `actualizarSpotifyPagarPreview` | `js/modules/spotify.js` |
| `actualizarSpotifyResolverPreview` | `js/modules/spotify.js` |
| `addGastoFijo` | `js/modules/gastos.js` |
| `addGastoVar` | `js/modules/gastos.js` |
| `addSpotify` | `js/modules/spotify.js` |
| `addSubcuenta` | `js/modules/subcuentas.js` |
| `ADITIVOS` | `js/core/fusion.js` |
| `ADITIVOS_POR_RUTA` | `js/core/fusion.js` |
| `agregarCat` | `js/modules/configuracion.js` |
| `agruparResultados` | `js/core/busqueda.js` |
| `ahorroAplicarTasaEscrita` | `js/core/rendimiento.js` |
| `ahorroTasaConfigurada` | `js/core/rendimiento.js` |
| `ahorroTotal` | `js/core/rendimiento.js` |
| `ahorroTotalGeneral` | `js/core/rendimiento.js` |
| `ahorroValorEsperadoSubcuenta` | `js/core/rendimiento.js` |
| `ajustarSaldoCuenta` | `js/core/cuentas-fuentes.js` |
| `alcanciaAgregarOrigen` | `js/modules/alcancia.js` (window.alcanciaAgregarOrigen = …) |
| `alcanciaConfirmarDeposito` | `js/modules/alcancia.js` (window.alcanciaConfirmarDeposito = …) |
| `alcanciaConfirmarDestapar` | `js/modules/alcancia.js` (window.alcanciaConfirmarDestapar = …) |
| `alcanciaEliminarDeposito` | `js/modules/alcancia.js` (window.alcanciaEliminarDeposito = …) |
| `alcanciaIniciarNueva` | `js/modules/alcancia.js` (window.alcanciaIniciarNueva = …) |
| `alcanciaToggleDividir` | `js/modules/alcancia.js` (window.alcanciaToggleDividir = …) |
| `alcanciaToggleMontoDeposito` | `js/modules/alcancia.js` (window.alcanciaToggleMontoDeposito = …) |
| `almacenIndexedDB` | `js/core/respaldos.js` |
| `almacenMemoria` | `js/core/respaldos.js` |
| `alternarAhorroNuevaCuenta` | `js/modules/cuentas.js` |
| `alternarBolsillosCuenta` | `js/modules/cuentas.js` |
| `alternarOrdenCuentas` | `js/modules/cuentas.js` |
| `alternarSeleccionRespaldo` | `js/modules/configuracion.js` |
| `alternarSelectorCuenta` | `js/modules/cuentas.js` |
| `anotar` | `js/core/diagnostico-foco.js` |
| `apagarBoton` | `js/core/utilidades-ui.js` |
| `aparienciaDePreset` | `js/core/iconos-cuenta.js` |
| `aplicarMigraciones` | `js/core/persistencia.js` |
| `applyModulos` | `js/core/modulos-activos.js` |
| `archivarCuenta` | `js/modules/cuentas.js` |
| `archivarCuentaActual` | `js/modules/cuentas.js` |
| `arrancar` | `js/core/sheet-teclado.js` |
| `asegurarEfectivo` | `js/core/cuentas-fuentes.js` |
| `aTexto` | `js/core/invariantes.js` |
| `avisarAlmacenFirestoreDanado` | `js/core/registro-errores.js` |
| `avisarMovimientoBloqueado` | `js/core/dialogos.js` |
| `avisarNoSePuede` | `js/core/dialogos.js` |
| `BIO_KEY` | `js/core/pin-huella.js` |
| `BIO_VERSION` | `js/core/pin-huella.js` |
| `bloqueoRestanteMs` | `js/core/pin-seguridad.js` |
| `borrarPin` | `js/core/pin-seguridad.js` |
| `borrarRespaldo` | `js/core/respaldos.js` |
| `borrarRespaldosNube` | `js/core/respaldos.js` |
| `borrarTodo` | `js/modules/configuracion.js` |
| `botonEliminarFila` | `js/core/utilidades-ui.js` |
| `buscar` | `js/core/busqueda.js` |
| `calcBienes` | `js/core/patrimonio.js` |
| `calcC` | `js/core/rendimiento.js` |
| `calcCalendarioCaja` | `js/modules/inicio.js` |
| `calcCDT` | `js/core/rendimiento.js` |
| `calcDeudaAjenaDeTarjeta` | `js/core/patrimonio.js` |
| `calcDeudaTcPropia` | `js/core/patrimonio.js` |
| `calcDeudaTcPropiaDeTarjeta` | `js/core/patrimonio.js` |
| `calcEstadoHero` | `js/modules/inicio.js` |
| `calcEstadoSituacion` | `js/modules/inicio.js` |
| `calcHealthScore` | `js/modules/inicio.js` |
| `calcImpactoCompra` | `js/modules/inicio.js` |
| `calcLiquidez` | `js/core/patrimonio.js` |
| `calcMetaProgreso` | `js/modules/subcuentas.js` |
| `calcPatrimonioConBienes` | `js/core/patrimonio.js` |
| `calcPatrimonioDesglose` | `js/core/patrimonio.js` |
| `calcPatrimonioTotal` | `js/core/patrimonio.js` |
| `calcPatrimonioVisible` | `js/core/patrimonio.js` |
| `calcRendimientoCDTMes` | `js/core/rendimiento.js` |
| `calcRendimientoCDTsMes` | `js/core/rendimiento.js` |
| `calcSaldoInicialPendiente` | `js/core/patrimonio.js` |
| `calcSinBase` | `js/modules/inicio.js` |
| `calcularGmf` | `js/core/gmf.js` |
| `calcularSerieTasaImplicita` | `js/modules/subcuentas.js` |
| `calcValorBien` | `js/core/patrimonio.js` |
| `cambiarAnio` | `js/modules/mesada.js` |
| `cambiarTabPrestamos` | `js/modules/prestado.js` |
| `CAMPOS_DINERO` | `js/core/validar-estado.js` |
| `cancelarSeleccionRespaldos` | `js/modules/configuracion.js` |
| `CATS_FIJO_DEFAULT` | `js/core/estado.js` |
| `CATS_VAR_DEFAULT` | `js/core/estado.js` |
| `cdtVencido` | `js/core/rendimiento.js` |
| `centavos` | `js/core/gmf.js` |
| `cerrarBienvenida` | `js/modules/bienvenida.js` |
| `cerrarPartSheet` | `js/modules/encargos.js` |
| `cerrarPeriodosAntiguos` | `js/modules/configuracion.js` |
| `Cierre` | `js/core/cierre.js` |
| `claseEfectivaMovimiento` | `js/core/persistencia.js` |
| `CLASES` | `js/core/respaldos.js` |
| `CLASES_MOVIMIENTO` | `js/core/estado.js` |
| `CLAVE` | `js/core/registro-errores.js` |
| `CLAVES_NATURALES` | `js/core/fusion.js` |
| `clickMesDot` | `js/modules/mesada.js` |
| `clon` | `js/core/fusion.js` |
| `closeMas` | `js/core/mas-menu.js` |
| `closeSheet` | `js/core/navegacion.js` |
| `closeSwipeSheet` | `js/modules/alcancia.js` |
| `COBRO_MES_RE` | `js/core/cobros.js` |
| `cobroAvisoMes` | `js/core/cobros.js` |
| `cobroBorrar` | `js/core/cobros.js` |
| `cobroFuentesDe` | `js/core/cobros.js` |
| `cobroMesTexto` | `js/core/cobros.js` |
| `cobroRegistrar` | `js/core/cobros.js` |
| `cobroRevertir` | `js/core/cobros.js` |
| `cobrosDeIngresoFijo` | `js/core/cobros.js` |
| `codificarPayload` | `js/core/payload-codec.js` |
| `colorCuenta` | `js/core/cuentas-fuentes.js` |
| `colorLegible` | `js/core/cuentas-fuentes.js` |
| `compararResumenes` | `js/core/resumen-datos.js` |
| `conciliarAlcancia` | `js/core/fusion.js` |
| `conEstadoAislado` | `js/core/persistencia.js` |
| `configurarDisponible` | `js/core/rendimiento.js` |
| `configurarRendimiento` | `js/core/rendimiento.js` |
| `confirmarBorrarMovimientoViejo` | `js/core/dialogos.js` |
| `confirmarCambioTasaNu` | `js/modules/subcuentas.js` |
| `confirmarCargoEspecialTC` | `js/modules/tarjetas-credito.js` |
| `confirmarCobrarCDT` | `js/modules/subcuentas.js` |
| `confirmarCobroIngresoFijo` | `js/modules/analisis.js` |
| `confirmarCompraConTC` | `js/modules/encargos.js` |
| `confirmarCompraTC` | `js/modules/tarjetas-credito.js` |
| `confirmarCrearCDT` | `js/modules/subcuentas.js` |
| `confirmarEditarApertura` | `js/modules/cuentas.js` |
| `confirmarEliminar` | `js/core/dialogos.js` |
| `confirmarMesadaPago` | `js/modules/mesada.js` |
| `confirmarMoverEncargoCuentas` | `js/modules/encargos.js` |
| `confirmarMoverPlata` | `js/modules/cuentas.js` |
| `confirmarMovimiento` | `js/modules/prestado.js` |
| `confirmarMovimientoEncargo` | `js/modules/encargos.js` |
| `confirmarMovimientoMiDeuda` | `js/modules/prestado.js` |
| `confirmarPagarGastoFijo` | `js/modules/gastos.js` |
| `confirmarPagarSpotify` | `js/modules/spotify.js` |
| `confirmarPagarTC` | `js/modules/tarjetas-credito.js` |
| `confirmarPendienteMesada` | `js/modules/mesada.js` |
| `confirmarPrestamoTC` | `js/modules/prestado.js` |
| `confirmarSheetCDT` | `js/modules/subcuentas.js` |
| `confirmarSimulacionReversion` | `js/core/movimientos.js` |
| `confirmarSpotifyDestino` | `js/modules/spotify.js` |
| `confirmarSpotifyResolverPendiente` | `js/modules/spotify.js` |
| `confirmarTransferenciaEncargo` | `js/modules/encargos.js` |
| `confirmarTraspasoEncargo` | `js/modules/encargos.js` |
| `conId` | `js/core/fusion.js` |
| `corregirChequeoNu` | `js/modules/subcuentas.js` |
| `crearCuenta` | `js/modules/cuentas.js` |
| `crearCuentaDeCatalogo` | `js/modules/cuentas.js` |
| `crearEncargo` | `js/modules/encargos.js` |
| `crearMovimientoApertura` | `js/core/estado.js` |
| `crearSplitWidget` | `js/core/split.js` |
| `CRED_KEY` | `js/core/pin-huella.js` |
| `cuentaDeSubcuenta` | `js/core/cuentas-fuentes.js` |
| `CuentaPantallas` | `js/core/cuentas-fuentes.js` |
| `cuentaRastreable` | `js/core/cuenta-efectos.js` |
| `cuentasActivas` | `js/core/cuentas-fuentes.js` |
| `cuentasAhorro` | `js/core/cuentas-fuentes.js` |
| `cuentasConSaldo` | `js/core/cuentas-fuentes.js` |
| `cuentaSePuedeEliminar` | `js/modules/cuentas.js` |
| `cuentasTodas` | `js/core/cuentas-fuentes.js` |
| `cuotaMesadaDelAnio` | `js/core/calc-helpers.js` |
| `debeMostrarBienvenida` | `js/core/bienvenida-arranque.js` |
| `debounceSave` | `js/core/utilidades-ui.js` |
| `decodificarPayload` | `js/core/payload-codec.js` |
| `deduplicarReversionesConcurrentes` | `js/core/fusion.js` |
| `deleteGastoFijo` | `js/modules/gastos.js` |
| `deleteGastoVar` | `js/modules/gastos.js` |
| `deleteMovimientoEncargo` | `js/modules/encargos.js` |
| `deleteSpotify` | `js/modules/spotify.js` |
| `deleteSpotifyHistorial` | `js/modules/spotify.js` |
| `deleteSubcuenta` | `js/modules/subcuentas.js` |
| `descargarCSV` | `js/core/exportar-csv.js` |
| `descontarFuente` | `js/core/cuentas-fuentes.js` |
| `describir` | `js/core/diagnostico-foco.js` |
| `deshacerAbonoPendienteSpotify` | `js/modules/spotify.js` |
| `deshacerPendienteMesada` | `js/modules/mesada.js` |
| `DESTINOS` | `js/core/gmf.js` |
| `desvincularMesadaPersona` | `js/modules/mesada.js` |
| `Deudas` | `js/core/calc-helpers.js` |
| `diaCreacionMovimiento` | `js/core/patrimonio.js` |
| `dialogo` | `js/core/dialogos.js` |
| `diffAddParte` | `js/core/diferencial.js` |
| `diffAplicar` | `js/core/diferencial.js` |
| `diffCalcular` | `js/core/diferencial.js` |
| `diffElegirPersona` | `js/core/diferencial.js` |
| `diffEstaAbierto` | `js/core/diferencial.js` |
| `diffInstancia` | `js/core/diferencial.js` |
| `diffRegistrarInstancia` | `js/core/diferencial.js` |
| `diffRemoveParte` | `js/core/diferencial.js` |
| `diffRenderHistorial` | `js/core/diferencial.js` |
| `diffRenderPartes` | `js/core/diferencial.js` |
| `diffReset` | `js/core/diferencial.js` |
| `diffResumen` | `js/core/diferencial.js` |
| `diffSetCuentaEntrada` | `js/core/diferencial.js` |
| `diffSetCuentaSalida` | `js/core/diferencial.js` |
| `diffSetMonto` | `js/core/diferencial.js` |
| `diffToggle` | `js/core/diferencial.js` |
| `diffTogglePagoYo` | `js/core/diferencial.js` |
| `diffValidarIntercambios` | `js/core/diferencial.js` |
| `diffValidarMiCuenta` | `js/core/diferencial.js` |
| `Dinero` | `js/core/estado.js` |
| `disponibleActivo` | `js/core/cuentas-fuentes.js` |
| `dos` | `js/core/respaldos.js` |
| `Duenos` | `js/core/movimientos.js` |
| `editarCDT` | `js/modules/subcuentas.js` |
| `editarCuenta` | `js/modules/cuentas.js` |
| `editarDeudorActual` | `js/modules/prestado.js` |
| `editarEncargoActual` | `js/modules/encargos.js` |
| `editarIngresoFijo` | `js/modules/analisis.js` |
| `editarMiDeudaActual` | `js/modules/prestado.js` |
| `editarParte` | `js/modules/encargos.js` |
| `editarSpotify` | `js/modules/spotify.js` |
| `elegirApariencia` | `js/core/apariencia.js` |
| `eliminarBien` | `js/modules/gastos.js` |
| `eliminarCat` | `js/modules/configuracion.js` |
| `eliminarCobroIngresoFijo` | `js/modules/analisis.js` |
| `eliminarCompraTC` | `js/modules/tarjetas-credito.js` |
| `eliminarCuenta` | `js/modules/cuentas.js` |
| `eliminarCuentaActual` | `js/modules/cuentas.js` |
| `eliminarDesdeDetalle` | `js/core/movimientos.js` |
| `eliminarDeudorActual` | `js/modules/prestado.js` |
| `eliminarEncargoActual` | `js/modules/encargos.js` |
| `eliminarIngresoFijo` | `js/modules/analisis.js` |
| `eliminarMesadaPago` | `js/modules/mesada.js` |
| `eliminarMiDeuda` | `js/modules/prestado.js` |
| `eliminarMovimiento` | `js/core/movimientos.js` |
| `eliminarMovimientoDe` | `js/core/movimientos.js` |
| `eliminarMovimientoDeudor` | `js/modules/prestado.js` |
| `eliminarMovimientoMiDeuda` | `js/modules/prestado.js` |
| `eliminarPagoTC` | `js/modules/tarjetas-credito.js` |
| `eliminarParte` | `js/modules/encargos.js` |
| `eliminarRespaldo` | `js/modules/configuracion.js` |
| `eliminarRespaldosSeleccionados` | `js/modules/configuracion.js` |
| `eliminarTC` | `js/modules/tarjetas-credito.js` |
| `eliminarWrapped` | `js/modules/configuracion.js` |
| `emptyInline` | `js/core/utilidades-ui.js` |
| `emptyState` | `js/core/utilidades-ui.js` |
| `encargoComprometido` | `js/core/calc-helpers.js` |
| `encargoLibre` | `js/core/calc-helpers.js` |
| `encargoQuedariaNegativo` | `js/core/calc-helpers.js` |
| `encargoSaldo` | `js/core/calc-helpers.js` |
| `encargoSaldosPorCuenta` | `js/core/calc-helpers.js` |
| `entradasIngresoReal` | `js/core/ingresos.js` |
| `entrarEnCuenta` | `js/core/cuenta-efectos.js` |
| `erroresATexto` | `js/core/registro-errores.js` |
| `esAbonoDeDeuda` | `js/core/estado.js` |
| `esCampo` | `js/core/diagnostico-foco.js` |
| `escaparFormula` | `js/core/exportar-csv.js` |
| `escHtml` | `js/core/estado.js` |
| `escribirConBase` | `js/core/nube-rev.js` |
| `escribirTextoDeCarga` | `js/core/pantallas-arranque.js` |
| `esCuentaAhorro` | `js/core/cuentas-fuentes.js` |
| `esCuentaFija` | `js/core/cuentas-fuentes.js` |
| `esFuenteCuenta` | `js/core/cuentas-fuentes.js` |
| `esObjeto` | `js/core/fusion.js` |
| `ESPERA_TOQUE_MS` | `js/core/diagnostico-foco.js` |
| `esperarPantallaDelPin` | `js/core/pantallas-arranque.js` |
| `esRegistro` | `js/core/validar-estado.js` |
| `estadoTeclado` | `js/core/sheet-teclado.js` |
| `EVENTO_AUTH_SUELTO` | `js/core/registro-errores.js` |
| `Events` | `js/core/events.js` |
| `exponerGlobales` | `js/core/puente.js` |
| `exponerVariables` | `js/core/puente.js` |
| `exportarCSV` | `js/modules/configuracion.js` |
| `exportarCSVMovimientos` | `js/modules/configuracion.js` |
| `exportarJSON` | `js/modules/configuracion.js` |
| `extAddParte` | `js/modules/prestado.js` |
| `extDelParte` | `js/modules/prestado.js` |
| `extRenderPartes` | `js/modules/prestado.js` |
| `extResumenPartes` | `js/modules/prestado.js` |
| `extSetCuenta` | `js/modules/prestado.js` |
| `extSetDesc` | `js/modules/prestado.js` |
| `extSetMonto` | `js/modules/prestado.js` |
| `extSetQuien` | `js/modules/prestado.js` |
| `extSetTipo` | `js/modules/prestado.js` |
| `FAIL_KEY` | `js/core/pin-seguridad.js` |
| `FALLO_ALMACEN_FIRESTORE` | `js/core/registro-errores.js` |
| `Fecha` | `js/core/fecha.js` |
| `fechaDeTexto` | `js/core/busqueda.js` |
| `fechaLocal` | `js/core/respaldos.js` |
| `filaMovimiento` | `js/core/utilidades-ui.js` |
| `filaPropiaViva` | `js/core/cuenta-efectos.js` |
| `FILAS_RESUMEN` | `js/core/resumen-datos.js` |
| `filasLibro` | `js/core/exportar-csv.js` |
| `fmt` | `js/core/estado.js` |
| `fmtInput` | `js/core/estado.js` |
| `fmtNoCents` | `js/core/estado.js` |
| `fmtSaldoSelector` | `js/core/estado.js` |
| `focusSheetField` | `js/core/sheet-teclado.js` |
| `Formulario` | `js/core/formulario.js` |
| `Fuente` | `js/core/cuentas-fuentes.js` |
| `FUENTE_CUENTA_PREFIJO` | `js/core/cuentas-fuentes.js` |
| `fuenteBadgeClass` | `js/core/cuentas-fuentes.js` |
| `fuenteDeCuenta` | `js/core/cuentas-fuentes.js` |
| `fuenteHtml` | `js/core/cuentas-fuentes.js` |
| `fuenteLabel` | `js/core/cuentas-fuentes.js` |
| `FuentesFiltro` | `js/core/fuentes-filtro.js` |
| `fuenteTexto` | `js/core/cuentas-fuentes.js` |
| `fusionar` | `js/core/respaldos.js` |
| `fusionarConjunto` | `js/core/fusion.js` |
| `fusionarEstados` | `js/core/fusion.js` |
| `fusionarListaConId` | `js/core/fusion.js` |
| `fusionarRegistro` | `js/core/fusion.js` |
| `fusionarValor` | `js/core/fusion.js` |
| `gastosMes` | `js/core/ingresos.js` |
| `Gestos` | `js/core/sheet-behavior.js` |
| `getAperturaMovimiento` | `js/modules/cuentas.js` |
| `getCatsFijo` | `js/core/estado.js` |
| `getCatsVar` | `js/core/estado.js` |
| `getCuenta` | `js/core/cuentas-fuentes.js` |
| `getCuentaDeFuente` | `js/core/cuentas-fuentes.js` |
| `getDeudorSaldo` | `js/core/calc-helpers.js` |
| `getEncargo` | `js/modules/encargos.js` |
| `getFuentes` | `js/core/cuentas-fuentes.js` |
| `getFuentesSinTC` | `js/core/cuentas-fuentes.js` |
| `getGrupoSaldo` | `js/modules/prestado.js` |
| `getIconoData` | `js/core/iconos-cuenta.js` |
| `getMesadaData` | `js/core/calc-helpers.js` |
| `getMesadaPersonaId` | `js/modules/mesada.js` |
| `getMiDeudaSaldo` | `js/core/calc-helpers.js` |
| `getMovimientosCuenta` | `js/modules/cuentas.js` |
| `getSaldoFuente` | `js/core/cuentas-fuentes.js` |
| `getSpotifyFuente` | `js/modules/spotify.js` |
| `getSpotifyFuenteSaldo` | `js/modules/spotify.js` |
| `getSubcuentaNombre` | `js/core/rendimiento.js` |
| `getTasaCuenta` | `js/core/rendimiento.js` |
| `getTCById` | `js/core/calc-helpers.js` |
| `glifoSvg` | `js/core/iconos-cuenta.js` |
| `guardarBien` | `js/modules/gastos.js` |
| `guardarCDT` | `js/modules/subcuentas.js` |
| `guardarChequeoNu` | `js/modules/subcuentas.js` |
| `guardarEditarEncargo` | `js/modules/encargos.js` |
| `guardarEditarMiDeuda` | `js/modules/prestado.js` |
| `guardarEditarSpotify` | `js/modules/spotify.js` |
| `guardarFuenteSpotify` | `js/modules/spotify.js` |
| `guardarIngresoFijo` | `js/modules/analisis.js` |
| `guardarMetaSubcuenta` | `js/modules/subcuentas.js` |
| `guardarParte` | `js/modules/encargos.js` |
| `guardarPinNuevo` | `js/core/pin-seguridad.js` |
| `guardarTC` | `js/modules/tarjetas-credito.js` |
| `hashPin` | `js/core/pin-seguridad.js` |
| `hexToRgb` | `js/core/iconos-cuenta.js` |
| `hidratarEstado` | `js/core/persistencia.js` |
| `Historia` | `js/core/historia.js` |
| `hoy` | `js/core/estado.js` |
| `html` | `js/core/html-tag.js` |
| `htmlApariencia` | `js/core/apariencia.js` |
| `Huella` | `js/core/huella.js` |
| `huellaActivada` | `js/core/pin-huella.js` |
| `huellaAutenticar` | `js/core/pin-huella.js` |
| `huellaBorrar` | `js/core/pin-huella.js` |
| `huellaCredencial` | `js/core/pin-huella.js` |
| `huellaDisponible` | `js/core/pin-huella.js` |
| `huellaMarcar` | `js/core/pin-huella.js` |
| `huellaRegistrar` | `js/core/pin-huella.js` |
| `ICONO_VACIO_CUENTAS` | `js/core/utilidades-ui.js` |
| `iconoPresetHtml` | `js/core/iconos-cuenta.js` |
| `ICONOS_BIBLIOTECA` | `js/core/catalogo-iconos.js` |
| `ID_INDICE` | `js/core/respaldos.js` |
| `idConflicto` | `js/core/respaldos.js` |
| `idDeFuenteCuenta` | `js/core/cuentas-fuentes.js` |
| `idDiario` | `js/core/respaldos.js` |
| `idPrevio` | `js/core/respaldos.js` |
| `IGNORAR` | `js/core/registro-errores.js` |
| `igual` | `js/core/fusion.js` |
| `importarJSON` | `js/modules/configuracion.js` |
| `ingresoFijoEsperadoEn` | `js/core/cobros.js` |
| `ingresoFijoEstadoMes` | `js/core/cobros.js` |
| `ingresoFijoPorId` | `js/core/cobros.js` |
| `ingresosRealesDelMes` | `js/core/ingresos.js` |
| `iniciales` | `js/core/estado.js` |
| `iniciarNuevo` | `js/core/sheet-teclado.js` |
| `initMovimientoSheet` | `js/modules/prestado.js` |
| `insertarHojas` | `js/core/hojas.js` |
| `instalarDiagnosticoFoco` | `js/core/diagnostico-foco.js` |
| `Invariantes` | `js/core/invariantes.js` |
| `kbVisible` | `js/core/sheet-teclado.js` |
| `leerArchivoImport` | `js/modules/configuracion.js` |
| `leerPin` | `js/core/pin-seguridad.js` |
| `leerRespaldo` | `js/core/respaldos.js` |
| `liberarCDTManual` | `js/modules/subcuentas.js` |
| `Libro` | `js/core/cuentas-fuentes.js` |
| `LIMITES` | `js/core/respaldos.js` |
| `limiteSubcuentas` | `js/core/cuentas-fuentes.js` |
| `limpiarErrores` | `js/core/registro-errores.js` |
| `limpiarFallos` | `js/core/pin-seguridad.js` |
| `liquidarRendimientos` | `js/core/rendimiento.js` |
| `listarEnEquipo` | `js/core/respaldos.js` |
| `listarEnNube` | `js/core/respaldos.js` |
| `LISTAS_CON_ID` | `js/core/validar-estado.js` |
| `load` | `js/core/persistencia.js` |
| `Loader` | `js/core/lazy-loader.js` |
| `LOCK_KEY` | `js/core/pin-seguridad.js` |
| `LOG` | `js/core/sheet-teclado.js` |
| `logoSvg` | `js/core/iconos-cuenta.js` |
| `marcarColorSeleccionado` | `js/core/color-picker.js` |
| `marcarMesadaComoPendiente` | `js/modules/mesada.js` |
| `marcarPagoSpotify` | `js/modules/spotify.js` |
| `materializarDisponible` | `js/core/rendimiento.js` |
| `materializarIntereses` | `js/modules/subcuentas.js` |
| `MAX` | `js/core/estado.js` |
| `MAXIMO` | `js/core/registro-errores.js` |
| `maximoConGmf` | `js/core/gmf.js` |
| `MAXIMOS` | `js/core/fusion.js` |
| `MAXIMOS_POR_RUTA` | `js/core/fusion.js` |
| `MC` | `js/core/estado.js` |
| `ME_DEBEN_ABRE` | `js/core/patrimonio.js` |
| `medirAnchoTexto` | `js/core/estado.js` |
| `medirPatrimonioParaHistorial` | `js/core/patrimonio.js` |
| `mesActual` | `js/core/ingresos.js` |
| `MESADA_PADRES` | `js/modules/mesada.js` |
| `mesadaAbonarPendiente` | `js/modules/mesada.js` |
| `mesadaAbonosDe` | `js/modules/mesada.js` |
| `mesadaAnioVista` | `js/core/calc-helpers.js` |
| `mesadaAvisoMesPago` | `js/modules/mesada.js` |
| `mesadaBorrarPago` | `js/modules/mesada.js` |
| `mesadaCuentasDeEncargo` | `js/modules/mesada.js` |
| `mesadaCuotaDeKey` | `js/modules/mesada.js` |
| `mesadaDeshacerAbono` | `js/modules/mesada.js` |
| `mesadaDisponibleEncargo` | `js/modules/mesada.js` |
| `mesadaEncargosDelParent` | `js/modules/mesada.js` |
| `mesadaEstadoMes` | `js/modules/mesada.js` |
| `mesadaFijarAnioVista` | `js/core/calc-helpers.js` |
| `mesadaFuentesDe` | `js/modules/mesada.js` |
| `mesadaMarcarPendiente` | `js/modules/mesada.js` |
| `mesadaMesVencido` | `js/modules/mesada.js` |
| `mesadaNombrePadre` | `js/modules/mesada.js` |
| `mesadaOrigenDeMovimientoEncargo` | `js/core/calc-helpers.js` |
| `mesadaRegistrarPago` | `js/modules/mesada.js` |
| `mesadaResumenAnio` | `js/modules/mesada.js` |
| `mesadaRevertirAbono` | `js/modules/mesada.js` |
| `mesadaTieneCuentaAfectada` | `js/modules/mesada.js` |
| `mesKey` | `js/core/estado.js` |
| `MIGRACIONES` | `js/core/persistencia.js` |
| `MIN_CARACTERES` | `js/core/busqueda.js` |
| `montoDeTexto` | `js/core/busqueda.js` |
| `mostrarAlertaFuente` | `js/core/formularios-ui.js` |
| `mostrarAvisoNuevaVersion` | `js/core/sw-registro.js` |
| `mostrarBienvenida` | `js/core/bienvenida-arranque.js` |
| `mostrarMasGastos` | `js/modules/gastos.js` |
| `mostrarPantallaCarga` | `js/core/pantallas-arranque.js` |
| `mostrarPantallaLogin` | `js/core/pantallas-arranque.js` |
| `mostrarSi` | `js/core/utilidades-ui.js` |
| `MOTIVOS_CIERRE` | `js/modules/configuracion.js` |
| `MOVER_MODOS` | `js/modules/cuentas.js` |
| `MOVER_TEXTOS` | `js/modules/cuentas.js` |
| `moverAgregar` | `js/modules/cuentas.js` |
| `moverCuenta` | `js/modules/cuentas.js` |
| `moverCuentaUI` | `js/modules/cuentas.js` |
| `moverElegirSubcuenta` | `js/modules/cuentas.js` |
| `moverElegirSubcuentaOpcion` | `js/modules/cuentas.js` |
| `moverEnCuenta` | `js/core/cuenta-efectos.js` |
| `moverPlata` | `js/modules/cuentas.js` |
| `moverPlataMas` | `js/modules/cuentas.js` |
| `moverPlataModo` | `js/modules/cuentas.js` |
| `moverRetirar` | `js/modules/cuentas.js` |
| `moverTransferir` | `js/modules/cuentas.js` |
| `MOVIL` | `js/core/sheet-teclado.js` |
| `MOVIMIENTOS_PAGINA` | `js/modules/cuentas.js` |
| `movimientosSinClase` | `js/core/persistencia.js` |
| `necesitaTeclado` | `js/core/sheet-teclado.js` |
| `nivelAntiguedadMovimiento` | `js/core/dialogos.js` |
| `nombreCuenta` | `js/core/cuentas-fuentes.js` |
| `NOMBRES` | `js/modules/bienvenida.js` |
| `norm` | `js/core/busqueda.js` |
| `ocultarPantallaCarga` | `js/core/pantallas-arranque.js` |
| `onChangeMovimiento_encargo_cuenta` | `js/modules/prestado.js` |
| `onChangeMovimiento_encargo_sel` | `js/modules/prestado.js` |
| `opcionesCuenta` | `js/core/cuentas-fuentes.js` |
| `openSheet` | `js/core/navegacion.js` |
| `openSheet_pagarSpotify` | `js/modules/spotify.js` |
| `ordenarCuentas` | `js/modules/cuentas.js` |
| `PAGINA_GASTOS` | `js/modules/gastos.js` |
| `pantallaDelPinLista` | `js/core/pantallas-arranque.js` |
| `parseMiles` | `js/core/money-input.js` |
| `parseMoney` | `js/core/persistencia.js` |
| `parsePct` | `js/core/persistencia.js` |
| `PASOS` | `js/modules/bienvenida.js` |
| `patrimonioFormulaTexto` | `js/core/patrimonio.js` |
| `payloadTieneDatos` | `js/core/respaldos.js` |
| `pedirPinAntesDe` | `js/core/utilidades-ui.js` |
| `PERDIDA_INSTANTANEA_MS` | `js/core/diagnostico-foco.js` |
| `Periodo` | `js/core/periodo.js` |
| `PERSONA_COLORES` | `js/modules/personas.js` |
| `PersonaPicker` | `js/modules/personas.js` |
| `Personas` | `js/core/personas-core.js` |
| `pgfActualizarSaldo` | `js/modules/gastos.js` |
| `PIN_KEY` | `js/core/pin-seguridad.js` |
| `PIN_VUELTAS` | `js/core/pin-seguridad.js` |
| `pinCoincide` | `js/core/pin-seguridad.js` |
| `pinDebil` | `js/core/pin-seguridad.js` |
| `pinParaGuardar` | `js/core/pin-seguridad.js` |
| `pintarAvatarPersona` | `js/core/estado.js` |
| `PlanDeudas` | `js/core/plan-deudas.js` |
| `planoTieneDatos` | `js/core/respaldos.js` |
| `Plata` | `js/core/cuentas-fuentes.js` |
| `poblarCatSelect` | `js/core/estado.js` |
| `poblarChequeoNu` | `js/modules/subcuentas.js` |
| `poblarFuente` | `js/core/cuentas-fuentes.js` |
| `podar` | `js/core/respaldos.js` |
| `ponerEnPantalla` | `js/core/pantallas-arranque.js` |
| `PREFIJO_GZ` | `js/core/payload-codec.js` |
| `PREFIJO_RESPALDO` | `js/core/respaldos.js` |
| `PRODUCTOS_CUENTA` | `js/core/cuentas-fuentes.js` |
| `ptcActualizarPreview` | `js/modules/tarjetas-credito.js` |
| `ptcSetMonto` | `js/modules/tarjetas-credito.js` |
| `purgarAperturaDelHistorial` | `js/core/patrimonio.js` |
| `purgarEfectoEnHistorial` | `js/core/patrimonio.js` |
| `quitarDeHistorial` | `js/core/patrimonio.js` |
| `quitarMetaSubcuenta` | `js/modules/subcuentas.js` |
| `raw` | `js/core/html-tag.js` |
| `reactivarCuenta` | `js/modules/cuentas.js` |
| `recalcularMontoBaseHistorial` | `js/core/patrimonio.js` |
| `redondearCentavos` | `js/core/cuentas-fuentes.js` |
| `Refresh` | `js/core/refresh.js` |
| `refresh` | `js/core/refresh.js` |
| `registrar` | `js/core/invariantes.js` |
| `registrarDueno` | `js/core/movimientos.js` |
| `registrarEntradaConApertura` | `js/modules/cuentas.js` |
| `registrarError` | `js/core/registro-errores.js` |
| `registrarFallo` | `js/core/pin-seguridad.js` |
| `registrarSalida` | `js/modules/cuentas.js` |
| `registrarSonda` | `js/core/persistencia.js` |
| `registrarTasaHistorial` | `js/modules/subcuentas.js` |
| `Reglas` | `js/core/reglas.js` |
| `renderAlcancia` | `js/modules/alcancia.js` (window.renderAlcancia = …) |
| `renderAnalisis` | `js/modules/analisis.js` |
| `renderArchivadas` | `js/modules/cuentas.js` |
| `renderAttencion` | `js/modules/inicio.js` |
| `renderBannerApertura` | `js/modules/cuentas.js` |
| `renderBienes` | `js/modules/analisis.js` |
| `renderBienvenida` | `js/modules/bienvenida.js` |
| `renderCatsConfig` | `js/modules/configuracion.js` |
| `renderCierrePeriodos` | `js/modules/configuracion.js` |
| `renderConciliacion` | `js/modules/analisis.js` |
| `renderCuentasInicio` | `js/core/refresh.js` |
| `renderDetalleAhorro` | `js/modules/subcuentas.js` |
| `renderDetalleCuenta` | `js/modules/cuentas.js` |
| `renderDeudoresList` | `js/modules/prestado.js` |
| `renderEncargoParts` | `js/modules/encargos.js` |
| `renderEncargosEnCuenta` | `js/modules/encargos.js` |
| `renderEncargosList` | `js/modules/encargos.js` |
| `renderErroresRecientes` | `js/modules/configuracion.js` |
| `renderGastoComparado` | `js/core/refresh.js` |
| `renderGastosFijos` | `js/modules/gastos.js` |
| `renderGastosVar` | `js/modules/gastos.js` |
| `renderHealthScore` | `js/modules/inicio.js` |
| `renderHeroEstado` | `js/modules/inicio.js` |
| `renderIconGrid` | `js/modules/cuentas.js` |
| `renderIconoCustom` | `js/core/iconos-cuenta.js` |
| `renderIngresosFijos` | `js/modules/analisis.js` |
| `renderIntegridad` | `js/modules/configuracion.js` |
| `renderMesada` | `js/modules/mesada.js` |
| `renderMesFiltros` | `js/modules/gastos.js` |
| `renderMisDeudasList` | `js/modules/prestado.js` |
| `renderMisWrapped` | `js/modules/configuracion.js` |
| `renderMovimientosCuenta` | `js/modules/cuentas.js` |
| `renderMovimientosFiltros` | `js/modules/cuentas.js` |
| `renderPresupuestos` | `js/modules/analisis.js` |
| `renderProyeccion` | `js/modules/inicio.js` |
| `renderRespaldos` | `js/modules/configuracion.js` |
| `renderSelectorCuentas` | `js/modules/cuentas.js` |
| `renderSimulador` | `js/modules/analisis.js` |
| `renderSpotify` | `js/modules/spotify.js` |
| `renderSpotifyHistorial` | `js/modules/spotify.js` |
| `renderSpotifyStats` | `js/modules/spotify.js` |
| `renderSubcuentas` | `js/modules/subcuentas.js` |
| `renderTamanoDatos` | `js/modules/configuracion.js` |
| `renderTCDashboard` | `js/modules/tarjetas-credito.js` |
| `renderTCScreen` | `js/modules/tarjetas-credito.js` |
| `renderWrapped` | `js/modules/wrapped.js` (window.renderWrapped = …) |
| `rendimientoSubcuentaPorMes` | `js/core/rendimiento.js` |
| `Reordenable` | `js/core/reordenable.js` |
| `reponerPersonasReferenciadas` | `js/core/fusion.js` |
| `resolverPendienteSpotifyHistorial` | `js/modules/spotify.js` |
| `respaldarEnEquipo` | `js/core/respaldos.js` |
| `respaldarEnNube` | `js/core/respaldos.js` |
| `restaurarRespaldo` | `js/modules/configuracion.js` |
| `resumirDatos` | `js/core/resumen-datos.js` |
| `revDe` | `js/core/nube-rev.js` |
| `Reversibles` | `js/core/utilidades-ui.js` |
| `S` | `js/core/estado.js` |
| `sacarDeCuenta` | `js/core/cuenta-efectos.js` |
| `saldoCuentas` | `js/core/cuentas-fuentes.js` |
| `saldosNegativosEnEstado` | `js/core/calc-helpers.js` |
| `Salud` | `js/core/salud.js` |
| `SALUD_MAX_CONSEJOS` | `js/modules/inicio.js` |
| `save` | `js/core/persistencia.js` |
| `saveAndRefresh` | `js/core/refresh.js` |
| `SCHEMA_BASE` | `js/core/persistencia.js` |
| `SCHEMA_VERSION_ACTUAL` | `js/core/persistencia.js` |
| `seccionActiva` | `js/core/secciones.js` |
| `seccionConDatos` | `js/core/secciones.js` |
| `SECCIONES` | `js/core/secciones.js` |
| `segundosDeBloqueo` | `js/core/pin-seguridad.js` |
| `selColorNuevaCuenta` | `js/modules/cuentas.js` |
| `selGlifoNuevaCuenta` | `js/modules/cuentas.js` |
| `selIconoNuevaCuenta` | `js/modules/cuentas.js` |
| `selModoApariencia` | `js/modules/cuentas.js` |
| `selSpotifyMeses` | `js/modules/spotify.js` |
| `selTipoNuevaCuenta` | `js/modules/cuentas.js` |
| `selVarianteNuevaCuenta` | `js/modules/cuentas.js` |
| `setEstado` | `js/core/estado.js` |
| `setMesFiltro` | `js/modules/gastos.js` |
| `setMoneyInput` | `js/core/persistencia.js` |
| `sha256` | `js/core/pin-seguridad.js` |
| `showScreen` | `js/core/navegacion.js` |
| `SIN_COBRO` | `js/core/gmf.js` |
| `SIN_DATO` | `js/core/utilidades-ui.js` |
| `SIN_TECLADO` | `js/core/diagnostico-foco.js` |
| `sinDatosPropios` | `js/core/bienvenida-arranque.js` |
| `snapshotPatrimonio` | `js/core/patrimonio.js` |
| `soltarCampoOculto` | `js/core/sheet-teclado.js` |
| `splitActualizarBotones` | `js/core/split.js` |
| `splitActualizarOpciones` | `js/core/split.js` |
| `splitAgregarRow` | `js/core/split.js` |
| `splitCuentasValidas` | `js/core/split.js` |
| `splitGetData` | `js/core/split.js` |
| `splitOpcionesUsadas` | `js/core/split.js` |
| `splitPreview` | `js/core/split.js` |
| `splitReset` | `js/core/split.js` |
| `splitToggle` | `js/core/split.js` |
| `SPOTIFY_EMPATE_PERIODOS` | `js/modules/spotify.js` |
| `SPOTIFY_PERIODO_DIAS` | `js/modules/spotify.js` |
| `spotifyAsignarPeriodos` | `js/modules/spotify.js` |
| `spotifyCicloCobrosActual` | `js/modules/spotify.js` |
| `spotifyCostoValido` | `js/modules/spotify.js` |
| `spotifyMontoAntesDe` | `js/modules/spotify.js` |
| `spotifyPeriodosVencidos` | `js/modules/spotify.js` |
| `spotifyPersonaPagadaVigente` | `js/core/calc-helpers.js` |
| `spotifyResumenCicloActual` | `js/modules/spotify.js` |
| `spotifySumarDias` | `js/modules/spotify.js` |
| `spotifyTramosDeCobro` | `js/modules/spotify.js` |
| `subcuentaChequeable` | `js/core/rendimiento.js` |
| `subcuentaGeneraIntereses` | `js/core/rendimiento.js` |
| `subcuentasChequeables` | `js/core/rendimiento.js` |
| `subcuentasDeCuenta` | `js/core/cuentas-fuentes.js` |
| `sumarFuente` | `js/core/cuentas-fuentes.js` |
| `switchGastoTab` | `js/modules/gastos.js` |
| `TARIFA` | `js/core/gmf.js` |
| `tasaATexto` | `js/core/rendimiento.js` |
| `tasaDesdeTexto` | `js/core/rendimiento.js` |
| `tasaSanear` | `js/core/rendimiento.js` |
| `TC_ESTADOS` | `js/modules/tarjetas-credito.js` |
| `TC_MOTIVOS_CARGO` | `js/modules/tarjetas-credito.js` |
| `tcBuscarCompraPorId` | `js/modules/tarjetas-credito.js` |
| `tcCrearCompra` | `js/modules/tarjetas-credito.js` |
| `tcCrearPago` | `js/modules/tarjetas-credito.js` |
| `tcCupoDisponible` | `js/core/calc-helpers.js` |
| `tcCupoUsadoPct` | `js/core/calc-helpers.js` |
| `tcDeudaCalculada` | `js/modules/tarjetas-credito.js` |
| `tcDeudaTotal` | `js/modules/tarjetas-credito.js` |
| `tcEliminarCompraInterna` | `js/modules/tarjetas-credito.js` |
| `tcEliminarPagoInterna` | `js/modules/tarjetas-credito.js` |
| `tcEstadoInfo` | `js/modules/tarjetas-credito.js` |
| `tcNormalizarTarjetas` | `js/modules/tarjetas-credito.js` |
| `tcRecalcular` | `js/modules/tarjetas-credito.js` |
| `tcSelColor` | `js/modules/tarjetas-credito.js` |
| `TEXTO_CARGA` | `js/core/pantallas-arranque.js` |
| `TEXTO_DEMORA` | `js/core/pantallas-arranque.js` |
| `TIPO_ALCANCIA` | `js/core/estado.js` |
| `TIPO_PAGO_COMPLETO` | `js/core/estado.js` |
| `TIPOS` | `js/core/exportar-csv.js` |
| `toast` | `js/core/dialogos.js` |
| `toggleCompraGrande` | `js/modules/gastos.js` |
| `toggleDesdeEncargo` | `js/modules/prestado.js` |
| `toggleExtraordinario` | `js/core/movimientos.js` |
| `toggleExtraSection` | `js/modules/prestado.js` |
| `toggleMetaMinWrap` | `js/modules/subcuentas.js` |
| `toggleMisDeudasExtra` | `js/modules/prestado.js` |
| `toggleMisDeudasPerdon` | `js/modules/prestado.js` |
| `toggleModulo` | `js/modules/configuracion.js` |
| `toggleMovimientoPerdon` | `js/modules/prestado.js` |
| `TOPE_AVISOS` | `js/modules/inicio.js` |
| `TOPE_CUENTAS_INICIO` | `js/core/refresh.js` |
| `TOPE_UVT` | `js/core/gmf.js` |
| `topeGmf` | `js/core/gmf.js` |
| `totalMisDeudasPendiente` | `js/core/calc-helpers.js` |
| `totalPrestadoPendiente` | `js/core/calc-helpers.js` |
| `TR_MIN_EFECTIVO` | `js/modules/cuentas.js` |
| `Ui` | `js/core/ui.js` |
| `uid` | `js/core/estado.js` |
| `UMBRALES` | `js/core/umbrales.js` |
| `usarParte` | `js/modules/encargos.js` |
| `UVT` | `js/core/gmf.js` |
| `validarCamposCDT` | `js/modules/subcuentas.js` |
| `validarEstado` | `js/core/validar-estado.js` |
| `validarTransferencia` | `js/modules/cuentas.js` |
| `VER_KEY` | `js/core/pin-huella.js` |
| `verContenidoRespaldo` | `js/modules/configuracion.js` |
| `verificar` | `js/core/invariantes.js` |
| `verificarTasaAhorro` | `js/modules/subcuentas.js` |
| `verificarVencimientosCDT` | `js/modules/subcuentas.js` |
| `verReintentar` | `js/core/pantallas-arranque.js` |
| `verRespaldos` | `js/modules/configuracion.js` |
| `vigilar` | `js/core/invariantes.js` |
| `vincularMesadaPersona` | `js/modules/mesada.js` |
| `vistaDisponible` | `js/core/rendimiento.js` |
| `volverADetalleSubcuenta` | `js/modules/subcuentas.js` |
| `volverANu` | `js/modules/subcuentas.js` |
| `volverDeudores` | `js/modules/prestado.js` |
| `volverEncargosLista` | `js/modules/encargos.js` |
| `volverMisDeudas` | `js/modules/prestado.js` |
| `volverSelector` | `js/modules/cuentas.js` |
| `waitFor` | `js/core/wait-for.js` |
| `WRAPPED_BANCO_INSUFICIENTE` | `js/modules/wrapped.js` |
| `WRAPPED_MAX_INSIGHTS_POOL` | `js/modules/wrapped.js` |
| `WRAPPED_MIN_DIAS` | `js/core/wrapped-gate.js` |
| `WRAPPED_SNAPSHOT_VERSION` | `js/modules/wrapped.js` |
| `WRAPPED_VENTANA_DIAS` | `js/core/wrapped-gate.js` |
