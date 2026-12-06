# Pruebas en el celular (hazlas UNA vez, al final)

Orden: aplica TODOS los zips pendientes en orden (fase9 hasta fase27, sin la 21: está obsoleta, la reemplaza la 23; la 26 la incluye la 27), corre `bash subir.sh` (si usas el CI sin `subir.sh`: `npm test`, `npm run lint`, `npm run tipos`), espera el CI verde y abre la app ya desplegada. Todo lo de abajo son cosas que el entorno de Claude NO puede verificar (celular real, Firebase real, iOS, GitHub Pages). Lo demás (lógica, saldos, accesibilidad, humos) ya lo cubren las pruebas automáticas.

## Imprescindibles (10 minutos)
0. **PRIMERO, fase14 (arranque):** inicia sesión con Google, espera a que salga «sincronizado», cierra la app y vuelve a abrirla; prueba el PIN/huella si lo tienes activado. Si algo del login o el sync se rompe, es esta fase (o la 16: sin esperas). Prueba también con el PIN activado: poner, quitar, olvidé mi PIN.
1. **Arranque:** abre la app con sesión iniciada. Debe cargar Inicio con tus datos, sin pantalla en blanco. Cierra y abre de nuevo (también sin internet: debe abrir).
2. **Menú «+» y «Transferir»:** abren y hacen una transferencia entre dos cuentas.
3. **Cajitas de Nu con intereses y CDT:** abre Nu; los intereses y vencimientos deben aparecer.
4. **Borrar con aviso exacto (fases 10-12):** ingresa plata a una cuenta, gasta parte de ella, y borra el ingreso: debe salir «Descuadraría tu historial» con la cuenta y fecha. Borra un movimiento antiguo con saldo de sobra: solo una confirmación suave, sin bloqueo.
5. **Préstamos (fase 13):** elimina un abono de «Me deben» y un pago de «Yo debo»: un solo diálogo que dice cómo cambia la deuda. Borra un perdón: desaparece el gasto/ingreso que creó.
6. **Gasto con tarjeta de crédito:** crear y borrar.
7. **Editar una persona:** cambia el nombre y revisa que se repinten Encargos y Préstamos.
7b. **Alcancía (fase15):** abre «Más» y entra a Alcancía, arrastra su hoja de depósito hacia abajo para cerrarla, y borra un depósito desde el historial de la cuenta.
7d. **Préstamos y Spotify (fase19):** (a) «Yo debo»: registra «Me prestó» repartido en 2 cuentas y un pago; cada cuenta debe mostrar su fila con la otra en «otras cuentas»; bórralo DESDE el historial de la cuenta (pide confirmación, devuelve ambos saldos). (b) «Me deben»: abono con extra guardado en la MISMA cuenta → una sola fila por el total; toca la fila y mira «Del mismo movimiento»; bórralo y todo vuelve. (c) Spotify: cobro con extra a una cuenta → fila «Extra de Spotify» en la cuenta y en Actividad reciente; borra el cobro y el saldo vuelve.
7c. **Mesada e Ingresos fijos (fase18):** registra un pago de mesada a una cuenta y un cobro de ingreso fijo; mira que cada uno aparezca en el historial de esa cuenta con su texto y que el saldo suba. Bórralos DESDE el historial de la cuenta (debe pedir confirmación y devolver el saldo) y también desde su pantalla.
8. **Sheets y teclado:** abre un sheet largo y uno corto, escribe en un campo, abre «Eliminar cuenta» con el teclado puesto. Revisa `#sheetdebug` (debe decir `build sheets-2026-12-02-v16`).

## Fase27 (Firebase empaquetado): lo más importante de verificar
- Tras subir y esperar el CI: abre la app (idealmente con la caché borrada o en incógnito), inicia sesión con Google, espera «sincronizado», cierra y abre; prueba con modo avión (debe abrir). Si el login o el sync fallan, es esta fase.
- Lighthouse con sesión iniciada (perfil limpio, sin extensiones; en incógnito no hay sesión) y 3 corridas: compara con el del 12-05 (Performance 41, LCP 7,2 s, TBT 2 880 ms). En la pestaña de red ya no debe aparecer `www.gstatic.com/firebasejs`.

## Solo si tienes iPhone / quieres cerrar bien
8b. **Arranque (fases 20–23):** (a) abrir la app: debe verse Inicio con bloques grises brillantes, sin cifras, y luego los datos reales del servidor (sin parpadeo de números viejos); mientras está gris no responde a toques. (b) Activar notificaciones en Configuración y confirmar que funcionan. (c) Con modo avión: debe pasar a modo lectura tras unos segundos, sin quedarse gris.
8c. **Empaquetado (fase25):** (a) tras subir, abrir la app ya instalada: debe actualizarse (aviso «Actualizar») y funcionar; (b) abrir TODAS las pantallas una vez (Cuentas, Préstamos, Análisis, Config, Historial, Encargos, Tarjetas, Spotify, Mesada) — si alguna queda en blanco, es un módulo lazy mal cargado; (c) modo avión: la app abre y navega igual; (d) en incógnito, Lighthouse: comparar nº de peticiones.
9. Instalar la PWA en iOS y abrirla desde el icono.
10. Volver a correr **Lighthouse** (perfil limpio, con sesión, 3 corridas) para comparar con el primero.

Si algo falla: dime el paso y qué viste (captura si puedes); no hace falta más.
