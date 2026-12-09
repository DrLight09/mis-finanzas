# Sheets y teclado en celular

Cómo suben y bajan los sheets con el teclado, y las reglas para no romperlo. Motor: `js/core/sheet-teclado.js`. CSS: `css/styles.css`
(bloque «Sheets y teclado»). Gesto de cierre: `js/core/sheet-behavior.js`. Prueba en Chromium con teclado simulado: `npm run teclado`.

## Cómo funciona

1. **Un solo modo de teclado, fijado una vez.** `navigator.virtualKeyboard.overlaysContent = true` y `<meta name="viewport" … interactive-widget=overlays-content>`:
   el teclado se dibuja ENCIMA y el layout nunca se achica. Nunca se alterna entre modos (alternar con el teclado a medias hacía temblar el sheet).
   En PC (≥ 900 px, igual que `css/pc.css`) no se activa: no hay teclado en pantalla y los modales van centrados.
2. **El sheet solo se mueve con `translate`** (compositor, sin relayout). Su caja nunca cambia de tamaño. Cada `.overlay` abierto recibe:
   - `--lift`: cuánto sube el sheet (los pequeños suben enteros sobre el teclado; los altos suben solo lo que les sobra de espacio libre arriba);
   - `--pad`: lo que queda tapado por el teclado, como relleno inferior, para poder scrollear hasta ahí sin mover nada.
3. **El teclado se mide** (`virtualKeyboard.boundingRect`, o `visualViewport` si no hay esa API) descontando lo que el navegador ya encoge por su cuenta, y se
   ignoran lecturas absurdas (> 60 % de la pantalla). La altura estable de cada orientación y tipo de teclado (numérico / texto) se aprende y se guarda en el teléfono
   (`localStorage`, claves `sheetKb.*`) para filtrar lecturas infladas al abrir.
4. **Un solo scroll para mostrar el campo enfocado**, con la geometría final y `behavior: 'smooth'`. Pasar de un campo a otro no baja el sheet.
5. **El alto del overlay y de `.app` es estable** (`--ovh`, `--apph`): la barra del navegador que se esconde un instante (784 ↔ 820) no estira el overlay ni mueve la
   barra de abajo. Si el teclado ENCOGE la ventana (Chrome con `resizes-content`) el overlay mide lo que mide la ventana y el cambio se anima con un FLIP (`--flip`).
6. **Fondo del overlay** = su `::before`, que solo anima `opacity` (el gesto de cierre baja `--ov-k`). Sin `backdrop-filter`.
7. **Fuera de los sheets:** `.scroll-area` gana `padding-bottom: var(--kb)` y se scrollea al campo; el buscador global (`.ix-busqueda-overlay`) y los diálogos
   centrados (`#dialog-overlay`, `#del-account-overlay`) suben su `padding-bottom` con `--kb`.
8. iOS / sin VirtualKeyboard API: se sigue `visualViewport` sin transición (puede verse un salto seco); los campos miden 16 px para que Safari no haga zoom.

## Reglas para el futuro

- El teclado SOLO mueve el sheet con `translate`/`transform`/`opacity`. Nunca transicionar `height`, `max-height`, `padding`, `margin`, `top` ni `bottom`.
- No usar `100vh`/`100dvh` para el alto del overlay ni de `.app`: el motor los fija con `--ovh` y `--apph`.
- No leer `visualViewport`/`innerHeight` para posicionar un sheet ni escribir `--lift`/`--pad`/`--kb` desde otro sitio.
- Cada sheet es un `.overlay` (con clase `open` abierto y `sheet-background` si hay otro encima) que contiene un `.sheet`. Todo hijo directo del `.overlay` debe ser
  posicionado (como `.sheet`), o el fondo (`::before`, posicionado) se pintaría encima.
- Para enfocar el primer campo de un sheet: `focusSheetField('id')` (o el elemento; `{select:true}` selecciona el contenido). Nunca `setTimeout(...focus(), 200)`:
  la función enfoca en el frame correcto, reintenta si el sheet aún se está armando y, con un teclado ya abierto, pasa el foco sin cerrarlo.
- Un campo de texto fuera de un sheet debe vivir dentro de `.scroll-area`, o tener su regla `html.kb-open …` con `--kb` como las del buscador.
- Si cambias el motor, corre `npm run teclado` antes de subirlo.

## Diagnóstico

- Panel en el celular: abrir `…/mis-finanzas/#sheetdebug` (build, caché, modo, `--kb`, `--lift`, `--pad`, altura del overlay, barra aprendida, ajuste).
- Registro en consola: `window.SHEET_KB_DEBUG = true` antes de cargar la página.
- Hueco o solape de unos píxeles en un navegador concreto: `SheetTeclado.ajustar(-4)` / `ajustar(4)` desde la consola (se guarda en el teléfono).
- Tras un deploy abre la app dos veces (la primera instala el Service Worker nuevo) y confirma el build con `#sheetdebug`.

## Probado y no probado

- `npm run teclado` (Chromium móvil emulado, teclado simulado que imita `navigator.virtualKeyboard`, sobre los sheets reales de la app): campo visible sobre el
  teclado en sheets pequeños, grandes y apilados; reposo exacto al cerrar el teclado; barra de abajo inmóvil; buscador y diálogos accesibles; PC sin cambios.
- El motor v16 se probó además en un Android 10 real (Quetta y Chrome) con un laboratorio aparte, en los dos modos (el teclado avisa por VirtualKeyboard, o encoge la ventana).
- **No probado:** iOS real, pantallas plegables, tabletas ≥ 900 px con teclado en pantalla, ni este motor dentro de la app en un teléfono real.

## Límites conocidos

- Arrastre con teclado abierto: desde el agarre cierra el teclado y, pasados 14 px, la hoja sigue al dedo (se resta lo que baja sola con el teclado). Desde el cuerpo de la hoja el dedo scrollea el formulario.
- Gesto «atrás» mantenido: el teléfono avisa `h=0` al empezar el gesto; el sheet baja y vuelve a subir si lo cancelas.
- Durante ~0,4 s al abrir, el teclado puede solapar ~34 px el borde del sheet (el teléfono informa 354 y luego 320).
- Primer uso en un teléfono, sin altura aprendida: una lectura 354 → 320 hace subir y bajar 34 px una vez; desde la segunda apertura no.
- Teclados que cambian de altura (barra de sugerencias, emojis): el sheet se reajusta, suave, a cada cambio.
