# Guía de diseño · Mis finanzas (versión 3)

Única guía de rediseño: reglas y medidas para rediseñar toda la app con el estilo de **Inicio** (secciones 1 a 22) y dónde se cambia cada cosa en el código (sección 23). El avance va en `seguimiento-rediseno.md`.
Referencias visuales: lienzos «Mis Finanzas — Inicio rediseñado» (https://claude.ai/artifact/KsCYTPz3NjLd7nwRmKwjfQ) y «Mis Finanzas — Cuentas» (https://claude.ai/artifact/D6btvh4vtSumDoYKqEJKsg).

Todas las medidas están en **px** y salen del prototipo.

- **[Decidido]**: Sebas lo aprobó o lo pidió. No se cambia sin preguntarle.
- **[Prototipo]**: está dibujado y aún se puede ajustar.
- **[Propuesto]**: sugerencia sin dibujar o sin confirmar.

## Contenido

1. Principios
2. Color
3. Tipografía
4. Espacio, radios y sombras
5. Iconos y logos
6. Componentes comunes
7. Estructura en celular
8. Inicio en celular
9. Pantallas de detalle
10. Bienvenida (primer uso)
11. Configuración
12. PC
13. Contenido, privacidad y accesibilidad
14. Variables CSS
15. Cambios pendientes en la app
16. Cómo diseñar otra sección
17. Cuentas
18. Arranque y logo
19. Bienvenida: logo, saldo inicial y secciones
20. Análisis financiero
21. Cambios en Inicio y Cuentas
22. Gastos
23. En el código

---

## 1. Principios

1. **Es una aplicación, no una página web.** Navegación fija, scroll solo en el contenido, hojas inferiores en celular; en PC, tercera columna para ver y ventana centrada para llenar.
2. **El prototipo no muestra nada que la app no tenga**, salvo lo que Sebas pida o apruebe.
3. **Los textos son los de la app** (`salud.js`, `reglas.js`, `index.html`). No se inventan consejos ni avisos.
4. **Los cálculos salen de una sola fuente** (`patrimonio.js`, `salud.js`, `reglas.js`).
5. **Cada dato aparece una vez por pantalla.**
6. **Vista previa y detalle:** el resumen dice cómo vas; el porqué está al tocar. **[Decidido]**
7. **Toda lista sin límite tiene tope** y un «Ver N más».
8. **El usuario elige** lo que es de gusto: iconos y barra de abajo. **[Decidido]**

---

## 2. Color

Solo tema oscuro. La jerarquía se marca con el tono de la superficie, no con bordes.

### 2.1 Superficies

| Nombre | Valor | Uso |
|---|---|---|
| `fondo` | `#0f0f0f` | Fondo de pantalla |
| `barra` | `#161616` | Barra inferior, menú lateral, panel de bienvenida PC |
| `tarjeta` | `#191919` | Tarjetas y filas de opción |
| `hoja` | `#1b1b1b` | Hojas inferiores, buscador PC |
| `botón-redondo` | `#1d1d1d` | Botones de icono |
| `panel` | `#202020` | Panel «Registrar» de PC |
| `bloque` | `#222222` | Bloque dentro de tarjeta, campo de texto |
| `bloque-2` | `#232323` | Cifras de detalle |
| `mosaico` | `#252525` | Opciones dentro de una hoja |
| `pista` | `#2c2c2c` | Fondo de barras, anillos y progreso |
| `divisor` | `#272727` | Línea entre filas |
| `borde-barra` | `#262626` | Línea superior de la barra |
| `borde-campo` | `#333333` | Borde de campos |
| `apagado` | `#3a3a3a` | Interruptor apagado |
| `velo` | negro al 68 % (hoja) · 55 % (panel PC) | Fondo detrás de hojas y paneles |

### 2.2 Texto

| Nombre | Valor | Uso |
|---|---|---|
| `texto` | `#f0ede8` | Títulos y cifras |
| `texto-medio` | `#d4d1ca` | Párrafo destacado, rótulos de grupo |
| `texto-claro` | `#c4c2b8` | Menú lateral, iconos neutros |
| `texto-2` | `#a8a89e` | Subtítulos y ayudas |
| `texto-3` | `#8e8e84` | Flechas y datos terciarios |
| `flecha-fila` | `#77776f` | Flecha de fila de lista |

### 2.3 Colores con significado

| Nombre | Valor | Significa | Texto encima |
|---|---|---|---|
| `acento` | `#c8f060` | Acción principal, selección, va bien | `#14180a` |
| `rojo` | `#f58080` | Vencido, déficit, urgente | `#1c0707` |
| `ámbar` | `#f0b840` | Conviene mirarlo | — |
| `azul` | `#70b8f4` | Informativo, sin juicio | — |

Variantes:

| Uso | Valor |
|---|---|
| Fondo suave de icono | el color al 13 % |
| Fondo de etiqueta | el color al 14 % |
| Fondo de logo | el color de la marca al 18 % |
| Caja de icono neutro verde | `#252a17` |
| Acción urgente secundaria | fondo `#3a2323`, texto `#ffc4c4` |
| Spotify | `#5fdc8a` |

> En el código actual `--red` es `#f06868` y `--blue` es `#60b0f0`. El prototipo usa tonos más claros. **[Prototipo]**

### 2.4 Tarjeta principal teñida **[Decidido]**

| Tono | Fondo | Texto secundario | Acento | Franja interna | Línea |
|---|---|---|---|---|---|
| Bien | `#1b2013` | `#b3bf98` | `#c8f060` | `#12150d` | `#2b3120` |
| Alerta | `#231d11` | `#c9b78f` | `#f0b840` | `#18140b` | `#362e1c` |
| Sin datos | `#191919` | `#b4b4aa` | `#c8f060` | `#121212` | `#2a2a2a` |

Estado en pantallas de detalle: Estable `#1b2013`, Atención `#231d11`, Presión `#2a1717`.

### 2.5 Reglas

- Verde, ámbar y rojo comunican estado. No decoran. (El color propio de cada cuenta o sección sí identifica.)
- El color nunca va solo: lo acompaña un texto o un icono.
- Sin datos: neutro o azul.
- Un solo botón relleno de acento por bloque.
- Nunca un bloque grande relleno de color intenso.

---

## 3. Tipografía

### 3.1 Familias

| Familia | Pesos | Uso |
|---|---|---|
| **DM Sans** | 400, 500, 600, 700 | Todo |
| **DM Mono** | 400, 500 | Atajos, «3m / 6m / 12m», iniciales |

Respaldo: `system-ui, sans-serif`. Cifras: `font-variant-numeric: tabular-nums`.

### 3.2 Escala en celular

| Estilo | Tamaño | Peso | Interletra | Interlínea |
|---|---|---|---|---|
| Cifra principal | 40 (34 si el texto pasa de 12 caracteres) | 700 | −1,6 | 1,05 |
| Título de pantalla | 28 | 700 | −0,8 | — |
| Cifra de balance | 28 | 700 | −0,8 | — |
| Estado en detalle | 26 | 700 | −0,6 | — |
| Número en anillo grande | 24 | 700 | — | — |
| Título de detalle | 21 | 700 | −0,4 | — |
| Título de hoja | 20 | 600 | −0,2 | — |
| Cifra de media tarjeta | 20 | 700 | −0,6 | — |
| Título de tarjeta | 16 | 600 | −0,2 | — |
| Cifra de fila y de franja | 15 | 600 | — | — |
| Botón principal | 15 | 700 | — | — |
| Título de detalle en tarjeta | 15 | 600 | — | — |
| Fila de lista y aviso | 14 | 500 (avisos 400) | — | 1,35 |
| Título de opción | 14 | 700 | — | — |
| Título en resumen | 14–15 | 700 | — | 1,3 |
| Subtítulo de bienvenida | 14 | 400 | — | 1,4 |
| Botón de texto | 13 | 600 | — | — |
| Título de media tarjeta | 13 | 600 | — | — |
| Secundario | 12 | 400 | — | 1,4 |
| Mensaje de estado | 12,5 | 600 | — | 1,35 |
| Fórmula, apoyo en resumen | 11,5 | 400 | — | 1,35 |
| Etiqueta (chip) | 11–12 | 600 | — | — |
| Barra inferior | 11 | 700 activo, 500 resto | — | — |
| Mínimo | 10 solo en etiqueta de resumen; 11 en el resto | | | |

### 3.3 Escala en PC

| Estilo | Tamaño | Peso |
|---|---|---|
| Cifra principal | 42 | 700 |
| Título de bienvenida | 28 | 700 |
| Título de pantalla | 22 (interlínea 1,2; −0,6) | 700 |
| Estado de Salud | 18 | 700 |
| Título de tarjeta | 16 | 600 |
| Fila de cuenta | 14 / cifra 15 | 500 / 600 |
| Buscador | 13 | 400 |
| Menú lateral | 13 | 400 (activo 700) |
| Avisos | 12,5 | 400 |
| Consejos | 12 | 400 |
| Rótulo de grupo del menú | 11 | 600 |

---

## 4. Espacio, radios y sombras

### 4.1 Espacio

Pasos usados: **4 · 6 · 8 · 10 · 12 · 14 · 16 · 20 · 24**.

| Dónde | Celular | PC |
|---|---|---|
| Margen lateral del contenido | 14 | 22 izquierda, 8 derecha |
| Separación entre tarjetas | 10 | 10 |
| Separación entre columnas | — | 12 |
| Relleno de tarjeta | 16 (10–14 en resumidas) | 12–16 |

### 4.2 Radios

| Elemento | Radio |
|---|---|
| Tarjeta principal | 28 |
| Tarjeta | 24 |
| Tarjeta de detalle | 22 |
| Tarjeta resumida, mosaico de hoja | 20 |
| Fila de opción, opción seleccionable | 18 |
| Botón + de la barra | 17 (flotante 18) |
| Bloque interno, cifra, cuenta del catálogo | 14–16 |
| Caja de icono | 10 (32 px) · 12 (34–40 px) · 13–14 (38–40 en menús) |
| Campo de texto | 12 |
| Hoja inferior | 30 arriba |
| Botones, etiquetas, barras | píldora |

**[Decidido] Redondeo en Inicio** (aplicado). Intermedio solo en: botones Buscar, ojo y «Más» (14; en PC, buscador y ojo 12), tarjeta del patrimonio (20) y su franja (14), las demás tarjetas (16) y sus cuadros de icono (11). **Siguen redondos o como estaban:** candado, etiquetas y contadores, botón +, hojas que suben y cerrar. **Volver** ahora también es intermedio (14), igual que Buscar/ojo/Más. No es una regla para todo: cada otra zona o sección se muestra antes y se decide. La tabla de arriba es la anterior para lo no listado aquí. **Cuentas: aplicado con la misma regla** (botones de icono del encabezado incluido volver 14, en PC 12; tarjeta principal 20 y su franja 14; tarjetas 16; cuadros de icono 11; sin tocar candado, etiquetas, botón +, hojas, cerrar).
- **[Propuesto]** El redondeo no se configura por usuario por ahora; se puede ver más adelante (conviene que la app use variables CSS para los radios).

### 4.3 Sombras

Solo en lo que flota:

- Botón flotante: `0 8px 24px rgba(0,0,0,.5)`
- Panel de PC: `0 20px 50px rgba(0,0,0,.6)`

### 4.4 Zonas táctiles

Mínimo **44 × 44**. Excepciones de dibujo (candado 32, interruptor 46 × 28, cerrar 32): el área que responde debe ser 44 al implementar.

### 4.5 Movimiento **[Propuesto]**

- Hoja inferior: 320 ms (ya existe `--sheet-in-ms`).
- Plegar, seleccionar y cambiar de paso: 200–250 ms.
- Respetar «reducir movimiento».

---

## 5. Iconos y logos

### 5.1 Iconos

- De línea, caja 24 × 24, grosor **2**, puntas y uniones redondeadas.

| Dónde | Tamaño | Grosor |
|---|---|---|
| Barra inferior | 23 | 2,3 activo · 1,8 resto |
| Botón + | 26 | 2,6 |
| Cabecera | 20 | 2 |
| Opción y mosaico | 20–21 | 2 |
| Lista | 19 | 2 |
| Aviso | 17 (PC 15) | 2 |
| Flecha | 14–16 | 2 |

«Más» usa siempre el icono de cuadros, arriba y en la barra (no tres puntos). **[Decidido]**

### 5.2 Iconos de cuentas: solo logos **[Decidido 2026-12-15]**

Ya no es una opción: siempre se ven los logos del catálogo `ICONOS_CUENTA` de `js/core/iconos-cuenta.js`.

- Caja: 40 en listas de celular, 34 en PC, 36–38 en selectores. Radio 12.
- Los logos se toman del catálogo; no se redibujan.
- **Efectivo** usa el billete ámbar. **[Decidido]**
- Una cuenta sin logo muestra iniciales (máximo 2) en DM Mono 15.
- Contraste: Daviplata se aclara a `#ff6b72` para que se lea. **[Prototipo]**

Iconos genéricos:

| Cuenta | Icono | Color | Fondo |
|---|---|---|---|
| Nu | tarjeta | `#dca8f6` | `#2f2238` |
| Nequi | celular | `#f79acb` | `#38202e` |
| Efectivo | billete | `#f0b840` | `#332a17` |
| Bancolombia | banco | `#70b8f4` | `#192c3c` |

---

## 6. Componentes comunes

### Botones

| Tipo | Medidas | Estilo |
|---|---|---|
| Principal | alto 50 en bienvenida, 44 en tarjetas; píldora | acento, texto `#14180a`, 700 |
| Urgente | alto mín. 44 (48 en detalle), radio 12–14 | relleno rojo, flecha a la derecha |
| Urgente secundario | igual | `#3a2323` / `#ffc4c4` |
| De texto | alto 44 | acento, 600 («Ver todo», «Omitir», «Ver N más») |
| Redondo | 44 (PC 40) | `#1d1d1d` |

### Etiqueta
Píldora, relleno 4–5 × 10, 600, fondo del color al 14 %. Máximo dos por tarjeta.

### Contador
Píldora, relleno 1 × 9, fondo rojo o ámbar, texto `#180808`.

### Fila de opción
Alto mín. 62, relleno 12 × 14, radio 18. Caja de icono 38, título 14/700, explicación 12. A la derecha, interruptor o nada.

### Interruptor
46 × 28. Perilla 22, a 3 del borde. Encendido: pista acento, perilla `#14180a`. Apagado: pista `#3a3a3a`, perilla `#c4c2b8`.

### Opción seleccionable
Borde de 2: acento si está elegida, transparente si no. Marca redonda de 20 (rellena con chulo, o aro `#4a4a4a`). El borde no es la única señal.

### Campo de saldo
38 de alto, 120 de ancho (86 en PC), radio 12, borde `#333`, fondo `#222`, cifra 14/600 a la derecha.

### Barra de progreso
- Uso de tarjeta: alto 6, píldora. Rojo sobre 80 %, ámbar sobre 50 %, verde el resto.
- Pasos de bienvenida: 6 tramos de alto 5, separados 5.

### Anillo de Salud
46 en resumen, 76 en detalle, 64 en PC. Verde desde 75, ámbar desde 50, rojo debajo.

### Estado vacío
Caja de icono 48–56, título corto, una frase y un botón si hay algo que hacer.

---

## 7. Estructura en celular

Referencia: **406 × 784**. **[Decidido]**

```
Cabecera   (se desplaza con el contenido)
Contenido  (zona con scroll, alto 706)
Barra      (fija, alto 78)
```

### Cabecera
Título 28/700 y fecha 12 debajo. Botones redondos de 44, separados 8. Relleno 8 × 4.

### Barra de abajo: la elige el usuario **[Decidido]**

| Opción | Composición |
|---|---|
| **+ al centro** (predeterminada) | Inicio · Cuentas · **+** · Gastos · Prestado. «Más» en la cabecera. |
| **Botón flotante** | Inicio · Cuentas · Gastos · Prestado · Más. + flotando. |

Al elegirla (bienvenida y Configuración): dos tarjetas con dibujo simple, «Más» arriba / «Más» abajo, y debajo la vista «Así queda» de la opción marcada, con icono y nombre de cada botón y «Más» resaltado. **[Decidido]**

- Barra: fondo `#161616`, línea `#262626`, relleno 0 6 8. Cada pestaña mide 56 de alto.
- + central: 56 × 48, radio 17.
- + flotante: 54 × 54, radio 18, a 16 de la derecha y 90 de abajo. El contenido deja 80 libres al final.

### Hojas inferiores («Registrar» y «Más opciones»)
Radio 30, relleno 10 16 22, alto máx. 700. Asa 38 × 4 `#444`. Título 20 y cerrar. Rejilla de 2 columnas, separación 10. Mosaico `#252525`, relleno 14, alto mín. 128 («Registrar») o 116 («Más»), caja de icono 40, nombre 14/700, explicación 11,5.

---

## 8. Inicio en celular **[Decidido]**

Mismo orden en todas las situaciones.

| # | Bloque | Forma |
|---|---|---|
| 1 | Patrimonio | Intermedia |
| 2 | Necesita atención | Completa y plegable |
| 3 | Cuentas | Lista |
| 4 | Gastos del mes + Tarjetas | Dos medias tarjetas |
| 5 | Salud financiera | Resumen |
| 6 | Proyección | Un mensaje |

### 8.1 Patrimonio
Radio 28, relleno 14 18 10, separación 6.

1. Fila de 32: punto de 8 y nombre (12,5/600); a la derecha, etiqueta de aviso y candado de 32.
2. Cifra 40.
3. Mensaje de estado (12,5/600, color de acento), solo si la app lo da.
4. Fórmula (11,5), solo con lo que la persona tiene.
5. Franja: radio 20, relleno 4; cada parte alto mín. 48; rótulo 11, cifra 15/600; separadas por una línea.

La etiqueta de aviso va arriba, junto al candado, **en celular y en PC**; nunca debajo de la cifra. **[Decidido]**
CDTs aparece solo si hay un CDT real.
Sin datos no lleva ningún texto para invitar a crear cuentas. **[Decidido]**

### 8.2 Necesita atención
- Relleno 8 × 16. Encabezado de 44 con contador; tocarlo pliega.
- Fila: relleno 9, separación 12, caja 32 (radio 10), texto 14.
- Tope 3 (PC 4). Si sobra solo uno, se muestran todos.
- Con recorte, los rojos van primero.
- Sin avisos, la tarjeta no aparece.

- La fórmula dice «Efectivo» (no «Cuentas») cuando es la única cuenta. **[Decidido]**

### 8.3 Cuentas
- Relleno 14 16 8. Título y «Neto de tarjetas».
- Fila: alto mín. 58, caja 40, nombre en una línea con «…», cifra 15/600, flecha.
- Tope 4 (PC 5). Botón «Ver N cuentas más · $suma». Si sobra solo una, se muestran todas.
- Efectivo siempre existe (`asegurarEfectivo`): nunca hay cero cuentas. En el primer uso se ve solo Efectivo y «Agregar cuenta».

### 8.4 Medias tarjetas
Dos columnas, separación 8. Radio 20, relleno 10 14 12. Título 13, cifra 20, una línea de contexto de 11. Si queda una sola, ocupa todo el ancho.

- Gastos: comparación con el mes anterior **a la misma fecha**.
- Tarjetas: deuda, barra y cupo disponible. Con varias: cantidad, la más usada y la cobertura que falte.

### 8.5 Salud (resumen)
Radio 20, relleno 10 × 14. Anillo 46, rótulo 11, estado 15/700, aviso principal 11,5, flecha. En presión o crisis, además la primera acción urgente.

Estados de `salud.js`: Empezando (neutro), Creciendo y Estable (verde), Atención (ámbar), Presión y Crisis (rojo). **Un solo veredicto**: no se añade «Excelente» ni «Regular».

### 8.6 Proyección (resumen)
Radio 20. Caja 46 (radio 16, icono 22), rótulo y etiqueta, mensaje 14/700, apoyo 11,5.

| Situación | Mensaje |
|---|---|
| Bajando y con plata disponible | «Tu plata duraría unos N meses» |
| Bajando hacia números rojos | «En 6 meses pasarías a números rojos» |
| Bien | «En 6 meses tendrías $X» |
| Menos de 30 días | «Tendencia en construcción» |
| Sin datos | «Sin datos suficientes» |

- «Tu plata disponible quedaría en…» va solo en «Necesita atención».
- Si allí ya sale «Cubres X meses de gastos», aquí se muestra el valor a 6 meses.
- Etiqueta: ESTABLE (verde) o estimación (ámbar).

---

## 9. Pantallas de detalle **[Decidido]**

Cabecera: volver (44), título 21, subtítulo 12 y ojo. Relleno 10 14 14, separación 10. La barra inferior se mantiene.

**Salud financiera**
1. Estado: radio 24, relleno 16; nombre 26 en su color, frase, acciones urgentes.
2. Puntaje: anillo 76 y hasta 3 consejos (fila `#222`, radio 14, alto mín. 48, texto 13).
3. Los cuatro pilares: tarjeta con punto de 10, título 14/700 y texto 12,5. Sin deudas propias no se muestra «Deuda».

**Proyección (dentro de Análisis)**
1. Tendencia mensual y 3 meses · 6 meses · 1 año.
2. Próximos 30 días: Hoy · lo más bajo · En 30 días, y el aviso de déficit.
3. Cómo se calcula: días de historial y deuda descontada; si aplica, compras grandes y ritmo irregular.
4. Después, el resto de Análisis.

Cajas de cifras: `#232323`, radio 14, relleno 10 × 8, rótulo 11, cifra 14/700.

---

## 10. Bienvenida (primer uso)

Aparece **solo la primera vez** que se inicia sesión. **[Decidido]**
Los textos y el orden de los pasos son **[Prototipo]**.

| Pantalla | Contenido | Botones |
|---|---|---|
| 1 · Bienvenida | Marca y tres beneficios | Empezar · Importar un respaldo |
| 2 · Cómo funciona | Inicio, Cuentas, Gastos, Prestado, +, Más, ojo | Continuar · Omitir |
| 3 · Apariencia | Barra de abajo | Continuar · Omitir |
| 4 · Cuentas | Catálogo y saldo inicial de las elegidas | Continuar · Omitir |
| 5 · Secciones | Tarjetas, Encargos, Plata comprometida, Alcancía, Mesada, Spotify | Continuar · Omitir |
| 6 · Déjalo listo | Lo que ya se tiene hoy en las secciones activas | Continuar · Omitir |
| 7 · Seguridad | Candado, huella, notificaciones | Continuar · Omitir |
| 8 · Listo | Resumen de lo elegido | Ir a Inicio |

### Reglas
- Todo es opcional y todo se puede cambiar después.
- Del catálogo no viene ninguna cuenta creada; solo existe Efectivo, que es permanente.
- Seguridad empieza apagada.
- «Omitir» salta ese paso y usa lo predeterminado: + al centro, solo Efectivo. **[Propuesto]**
- Se guarda que ya se vio, para no repetirla en otro dispositivo. **[Propuesto]**
- Pedir permiso del sistema (huella, notificaciones) solo cuando se enciende. **[Propuesto]**

### Déjalo listo **[Decidido]**
- Un solo paso, con un bloque por cada sección activa que tenga algo que cargar: Tarjetas (cupo y deuda), Prestado (siempre), Encargos, Mesada (valor de cada uno) y Spotify (costo y personas). Plata comprometida y Alcancía solo se activan.
- Cada bloque usa el mismo formulario de su sección; no hay formularios propios de la bienvenida.

### Cómo se comporta
- Si ya hay datos, no aparece sola; se abre desde Configuración → «Ver la bienvenida» y no cambia lo que ya estaba elegido.
- Una sección con datos no se puede ocultar (su plata seguiría contando en el patrimonio).

### Celular
- Pasos 2–7: volver (44), «Paso N de 6», «Omitir» y barra de 6 tramos.
- Primera y última: marca o chulo de 64, centrado.
- Título 28, subtítulo 14, separación 14, margen 14.
- Pie fijo: botón principal a todo el ancho (50), relleno 10 16 18.
- Catálogo: fichas en fila con «+» (las que ya se eligieron pasan a la lista de saldos, con una equis para quitarlas).
- Cada fila lleva su icono en una caja de 38 tintada; el botón de volver es un círculo de 44.
- Apariencia: opciones en 2 columnas.

### PC
- «Déjalo listo»: bloques en 2 columnas.
- Panel izquierdo de 260 (`#161616`): marca y lista de 8 pasos (alto 40, número en círculo de 22; hechos con chulo).
- Contenido centrado: ancho 940 (640 en Secciones, Seguridad y Listo), relleno 32 40 22.
- Pie: «Volver» a la izquierda; «Omitir» y botón principal (mín. 180) a la derecha.
- Fichas del catálogo en fila; saldos, beneficios y «Así funciona» en 3 columnas; secciones y «Déjalo listo» en 2. «Omitir» arriba a la derecha; «Volver» e «Importar un respaldo» a la izquierda del pie.

---

## 11. Configuración

Nueva sección **Apariencia**, de primera. **[Decidido]**

| Ajuste | Opciones | Predeterminado |
|---|---|---|
| Barra de abajo (celular) | + al centro · Botón flotante | + al centro |

Cada opción se muestra con una miniatura. El cambio se aplica al instante. **[Propuesto]**

Las demás secciones que ya tiene la app (Cuenta, Seguridad, Módulos activos, Categorías, Datos, Copia de seguridad, Herramientas, Zona de peligro) se conservan. El prototipo solo dibuja Apariencia, Seguridad y Módulos.

---

## 12. PC

Referencia: **1366 × 639** sin desplazamiento de página y **1351 × 624** con barra de desplazamiento. **[Decidido]** La distribución de PC se activa desde 900 de ancho.

### Menú lateral
**[Decidido]** 216 de ancho, fijo, `#161616`. Logo 30. Opciones de 32 de alto (se encogen a 31 cuando la ventana mide 624), radio 11, separación 11, texto 13, icono 18. Activa: fondo acento. Sin contadores. Grupos: Mi plata · Con otras personas · Planear y entender. Abajo, Configuración (engranaje) y el cuadro de sincronización: fondo `#222222`, radio 12, relleno 8 10, texto 11,5 `#aeaba2`, punto 7 acento con brillo (copiado del prototipo original).

### Cabecera
44 de alto, fija. Título y **fecha debajo**. Buscador 360 × 40 con «Ctrl K», ojo (40) y + (40, acento). **[Decidido]**

### Contenido
Relleno 10 8 0 22. Solo él se desplaza.

| Columna | Ancho | Bloques |
|---|---|---|
| 1 | 380 | Patrimonio, Cuentas |
| 2 | 357 | Gastos, Tarjetas, Proyección |
| 3 | 330 | Necesita atención, Salud |

- Cada bloque conserva su sitio en todas las situaciones. **[Decidido]**
- Tarjetas ajustadas al contenido. Sin datos, las últimas llegan hasta abajo. **[Decidido]**
- Medidas compactas: filas de cuenta 46 (38 si hay menos de 3), caja 34; avisos con caja 26 y texto 12,5.
- «Registrar»: panel de 340, a 22 de la derecha y 60 de arriba, radio 24, filas de 58.
- Configuración: dos columnas de 480 y 420.

### Salud en PC **[Decidido]**
Tarjeta compacta, relleno 12 × 14, separación 8:
1. Título y «Ver detalle» (12/600, acento).
2. Anillo 56, estado 17/700 y el aviso principal (12); si no hay aviso, la frase del estado.
3. La primera acción urgente, si la hay (alto mín. 36, radio 12).
4. Los cuatro pilares en 2 × 2 (alto mín. 32, radio 11): punto, nombre y «Bien» (verde), «Revisar» (ámbar) o «Urgente» (rojo). La explicación va en el detalle.

Esas tres palabras son solo para los pilares; el veredicto general sigue siendo uno.

### Proyección en PC **[Decidido]**
1. Título, etiqueta y «Ver en Análisis».
2. Caja 44 (radio 15, icono 22), mensaje 14/700 y apoyo 11,5 (mismos mensajes que en celular).
3. Tres cifras: 3 meses · 6 meses · 1 año (radio 12, rótulo 11, cifra 13,5/700).

### Detalle en PC **[Decidido]**
- **Salud:** panel lateral derecho de 760 × alto completo, radio 28 a la izquierda, sobre Inicio oscurecido (negro 62 %). Cerrar (40) arriba a la derecha. Dos columnas (352 y 362): estado y pilares · puntaje y consejos. Si no cabe, se desplaza por dentro.
- **Proyección:** abre Análisis (activo en el menú). Columnas 380 · 357 · 330: balance del mes y cómo se calcula · proyección · próximos 30 días. Después, el resto de Análisis.

Sin datos, ambas tarjetas muestran su mensaje vacío y llegan hasta abajo.

---

## 13. Contenido, privacidad y accesibilidad

- Voz: de tú, frases cortas, sin regaños. «Plata» como en la app.
- Dinero: `$1.234.567`; negativo `−$850.000`, sin partir la línea tras el signo.
- Fechas: «14 nov»; en cabecera, completa.
- El ojo difumina los montos (`blur 6px`) y recuerda la elección. Todo monto nuevo queda cubierto, también dentro de una frase.
- La Alcancía no se suma al patrimonio visible ni se delata.
- Botones de solo icono con nombre accesible; interruptores y opciones anuncian su estado.
- Nombres largos: una línea con «…»; las cifras no se recortan.

---

## 14. Variables CSS

```css
:root{
  /* superficies */
  --bg:#0f0f0f; --bar:#161616; --card:#191919; --sheet:#1b1b1b;
  --icon-btn:#1d1d1d; --panel:#202020; --block:#222222; --block-2:#232323;
  --tile:#252525; --track:#2c2c2c; --divider:#272727; --field-border:#333333;
  /* texto */
  --text:#f0ede8; --text-mid:#d4d1ca; --text-soft:#c4c2b8;
  --text-2:#a8a89e; --text-3:#8e8e84;
  /* significado */
  --accent:#c8f060; --on-accent:#14180a;
  --red:#f58080; --on-red:#1c0707;
  --amber:#f0b840; --blue:#70b8f4;
  /* letra */
  --font:'DM Sans',system-ui,sans-serif; --font-mono:'DM Mono',monospace;
  /* radios */
  --r-hero:28px; --r-card:24px; --r-card-sm:20px; --r-option:18px;
  --r-block:14px; --r-field:12px; --r-sheet:30px; --r-pill:999px;
  /* medidas */
  --gap:10px; --pad-x:14px; --tap:44px; --bar-h:78px;
  --side-w:216px; --head-h-pc:44px;
}
.hero.ok{background:#1b2013;--soft:#b3bf98;--ac:#c8f060;--in:#12150d;--ln:#2b3120}
.hero.warn{background:#231d11;--soft:#c9b78f;--ac:#f0b840;--in:#18140b;--ln:#362e1c}
.hero.empty{background:#191919;--soft:#b4b4aa;--ac:#c8f060;--in:#121212;--ln:#2a2a2a}
```

---

## 15. Cambios pendientes en la app

El prototipo los asume. Los puntos 1, 3 y 4 (bienvenida y apariencia) ya están en la app (2026-12-14).

1. Bienvenida de primer uso (reemplaza abrir «Nueva cuenta» como primer paso).
2. Quitar la invitación «Agrega tu banco, Nequi o cuenta de ahorro…» (`refresh.js`).
3. Ajuste de iconos de cuentas (logos o genéricos).
4. Ajuste de barra de abajo.
5. ~~Mostrar CDTs solo si existe algún CDT (`refresh.js`).~~ Hecho (2026-12-15).
6. Topes «Ver N más» y rojos primero.
7. Comparar gastos con la misma fecha del mes anterior.
8. Un solo veredicto en Salud.
9. Resúmenes en Inicio (celular y PC), detalle de Salud (pantalla en celular, panel lateral en PC) y Proyección en Análisis.
10. ~~PC en tres columnas (`disposicion-pc.js`, `pc.css`).~~ Hecho para Inicio (2026-12-15).

### Pendiente de verificar (código, fuera del diseño)

- **Por verificar en el celular:** combinar icono A con pantalla C. Idea a probar: dos iconos `maskable` en el manifiesto, uno de unos 332 px con el diseño A (para el icono) y otro de 512 px con el diseño C (para la pantalla). Puede que Android 12 o superior use el mismo icono para las dos cosas. Si el icono muestra borde o la pantalla no cambia, usar solo el diseño A.

- **Pendiente:** mostrar primero lo guardado en el celular mientras llegan los datos. Para revisarlo: `firebase-sync.js`, `persistencia.js`, `main.js`, `arranque-ui.js` y `bootstrap.js`.
- **Corregido (2026-12-13):** si el módulo del PIN tardaba más de 5 segundos se cargaban los datos sin pedir el PIN. Ahora, con PIN puesto, no se cargan (`esperarPantallaDelPin`).

---

## 16. Cómo diseñar otra sección **[Propuesto]**

1. Reunir sus archivos y listar todo lo que muestra y en qué casos.
2. Separar: qué se atiende ya, qué es resumen y qué es detalle.
3. Armar con los componentes de esta guía. Si falta uno, proponerlo y añadirlo aquí.
4. Orden: cifra principal → avisos → lista → resúmenes.
5. Filtros y pestañas: píldoras bajo la cabecera.
6. Formularios: hoja inferior en celular, ventana centrada en PC; un solo botón principal.
7. Borrar: rojo y con confirmación.
8. Dibujar: normal, con presión, sin datos, muchos datos y nombres largos.

### Revisión

- [ ] ¿Todo lo que se ve existe en la app o fue aprobado?
- [ ] ¿Los textos salen del código?
- [ ] ¿Algún dato se repite?
- [ ] ¿Funciona con cero y con cincuenta elementos?
- [ ] ¿Funciona con logos y con iconos, y con las dos barras?
- [ ] ¿Las zonas táctiles miden 44?
- [ ] ¿El ojo oculta todos los montos?
- [ ] ¿Cabe en 406 × 784 y en 1366 × 639 (o 1351 × 624 con desplazamiento)?

---

## 17. Cuentas **[Prototipo]**

### Lista
- Cabecera de sección (título y fecha), luego «Selecciona una cuenta» y la píldora «Ordenar» (desde 2 cuentas).
- Una tarjeta con filas de 64: logo 40, nombre, «Total» (ahorro, incluye CDTs) o «Saldo», cifra y flecha.
- Debajo: «Agregar cuenta» (borde punteado) y «Cuentas archivadas (N)».
- Ordenar: filas separadas con borde punteado del color de la cuenta y agarradera de 44.

### Cuenta
- Cabecera: volver, logo 36, nombre, ojo y «⋯» (Editar; Archivar o Eliminar según el caso). Efectivo solo permite editar.
- Tarjeta principal teñida con el color de la cuenta al 13 %, radio 28: rótulo, cifra 40 y **[Decidido]** una barra única «Agregar · Retirar · Transferir» (48 en celular, 44 en PC), icono al lado del texto; «Agregar» en acento. Sin opción para cambiar el estilo de los botones.
- Acciones sin saldo: apagadas al 40 %. Archivada: sin acciones, aviso ámbar y «Reactivar».
- Saldo inicial: fila con «Corregir» o «Registrar saldo inicial».
- Movimientos: buscador, botón de fechas, píldoras de tipo y lista agrupada por día. Fila de 56: icono del color del tipo, nombre (eslabón si es automático), tipo y categoría, cifra. Eliminar vive en el detalle.

### Ahorro
- **[Decidido]** Tasa EA dentro de la tarjeta, junto a los intereses (píldora de 40); «Chequeo rápido» en la cabecera de Cajitas. Orden en celular: tarjeta, Cajitas, movimientos. Sin tasa: el campo en ámbar y el aviso dentro de la tarjeta.
- Cajita: tarjeta principal, accesos «Meta» y «CDTs», nombre editable. Meta y CDTs son pantallas propias.
- CDT vencido: tarjeta con fondo `#251a1a` y «Cobrar CDT».

### PC
- **[Decidido]** Distribución 1: lista 300 · la cuenta dentro de un cuadro 370 · movimientos 426 (separación 12; alto 565 en 1366 × 639). El cuadro: tarjeta `#1b1b1b`, radio 22, relleno 8 6, separación 10; las tarjetas de adentro en `#232323`. Si el contenido no cabe, se desplaza solo el cuadro. Con encargos en ahorro, se aprieta (relleno 5, separación 5).
- Cajita: lista 300 · cajita en su cuadro 370 · movimientos de la cajita 426. Meta y CDT se abren en la tercera columna, uno a la vez. Nunca meta y CDT en columnas junto a la cajita.
- Lienzo de PC: 1366 × 639 (sin desplazamiento de página); con barra de desplazamiento, 1351 × 624.
- Menú lateral sin contadores; Configuración con icono de engranaje.
- Eliminar un movimiento: se toca la fila, se abre el detalle y «Eliminar movimiento» pide confirmar. Sin caneca en la fila y sin explicarlo en la bienvenida: tocar una fila para ver su detalle es el gesto esperado y borrar es ocasional.
- Ahorro: la tasa EA va dentro de la tarjeta principal; el chequeo rápido, en la cabecera de Cajitas.
- Ver «Ventanas en PC». Confirmaciones: diálogo centrado de 330.

### Rótulos
- «Saldo disponible» en banco, billetera, Efectivo y cajita. «Total en ahorro» solo en la cuenta de ahorro (suma cajitas y CDTs). En la app, Efectivo dice «Disponible en efectivo»: cambio pendiente.

### Búsqueda
- Buscar o filtrar solo cambia la lista. La tarjeta principal, sus acciones y el saldo inicial se quedan.

### Cajitas
- Máximo 10 por cuenta (`estado.js`). Contador «N/10 cajitas»; al llegar, «Límite alcanzado (10/10)» y sin botón de agregar.
- **[Decidido]** Elegir cajita: en celular, una fila selectora (52) que abre una hoja con rejilla de 2 columnas; en PC, la rejilla va a la izquierda dentro de la ventana de 760. Sin selección previa, salvo que haya una sola cajita.

### Mover plata **[Decidido]**
- Una sola ventana «Mover plata» con pestañas Agregar · Retirar · Transferir (segmentado de 40). El botón principal repite el monto («Agregar $50.000»).
- Celular: hoja inferior. PC: ventana centrada de 720 (760 con cajitas), dos columnas.
- «Más opciones» (44) guarda: saldo inicial, extraordinario y nota (al agregar); nota (al retirar). Transferir muestra fecha y nota.
- Chequeo rápido corto: una fila por cajita con lo que debería verse y el estado («Cuadra» o la diferencia); la explicación larga queda tras «¿Cómo funciona el chequeo?».

### Ventanas en PC **[Decidido]**
- **Lo que se mira → tercera columna** (426, reemplaza los movimientos, con flecha de volver): detalle del movimiento, meta, CDT y encargos.
- **Lo que se llena o confirma → ventana centrada** (fondo oscurecido, X arriba): Mover plata (720; 760 en ahorro), nueva cuenta (760, dos columnas), editar cuenta y crear CDT (560), configurar meta (560), chequeo y cambio de tasa (520), saldo inicial y cobrar CDT (480), confirmaciones.
- En Cuentas no hay paneles laterales porque la tercera columna cumple ese papel. Donde no hay tercera columna y se abre algo grande para mirar (Salud en Inicio), va un panel lateral derecho de 760. **[Decidido]**

### Encargos **[Prototipo]**
- Solo aparece si la cuenta guarda plata de encargos. Fila azul de 56: título, número de personas y total.
- Al tocar: hoja (celular) o tercera columna (PC) con los textos y datos de `renderEncargosEnCuenta`. En ahorro: una fila por encargo y cajita, interés diario, acumulado y totales.
- En la app es un bloque desplegado; la fila resumen es un cambio de diseño.

## 18. Arranque y logo

Lienzo: https://claude.ai/artifact/LE1xwhs6ccEYVyTCBZtGpw

- **[Decidido]** Logo: propuesta 1, «M que sube».
- **[Decidido]** Carga: esqueleto con forma de Inicio, visible mientras llegan los datos para que la app se sienta rápida.
- **[Decidido]** PIN: opción A1. El de la app con la M en vez del candado, teclado de 270 de ancho, teclas de 66 de alto con radio 18 (antes 14; cambiado el 2026-12-12) y separación 10, huella dentro del teclado. Descartadas: teclas redondas, rejilla sin redondeo y el botón ancho de huella.
- **[Decidido]** «¿Olvidaste el PIN?»: hoja inferior con «Cancelar» con fondo (`#2e2e2e`).
- **[Decidido]** Radios del arranque (opción C): botones y teclas 18, compactos 16, tarjetas y diálogos 20, etiquetas 9. Si esto vale para otras secciones está **por decidir** (hoy mandan las reglas del §4.2).
- **[Decidido]** «¿Olvidaste el PIN?» en PC: diálogo centrado.
- **[Decidido]** El esqueleto de carga se programa junto con el Inicio nuevo. Su dibujo está en el lienzo de Inicio («Móvil · cargando»), ya no en el de arranque.
- **[Decidido]** Inicio de sesión, carga con logo, aviso de versión nueva y pantallas de arranque en PC: aprobadas como están dibujadas.
- **[Decidido]** Icono en el celular: A (verde completo con la M oscura), **nunca con borde oscuro**. Al tocar el icono: intentar C (cuadrado verde) con una imagen aparte y probar en el celular; si no se puede, queda A también ahí (se ve en círculo).

## 19. Bienvenida: logo, saldo inicial y secciones

**[Decidido] Logo (M que sube)** en la bienvenida del celular, en la bienvenida de PC (arriba del título), y en el menú lateral de PC (bienvenida, Inicio y Cuentas).

**[Propuesto] Saldo inicial.** Texto nuevo (también en Configuración): "Un aviso en cada cuenta para registrar el dinero que ya tenías antes de usar la app, así no cuenta como ingreso."
- Si en el paso Cuentas el usuario puso saldos → en Secciones el interruptor sale **apagado** con la recomendación "Ya pusiste el saldo de Nu, Nequi y Efectivo en el paso anterior. No necesitas activar esto otra vez."
- Si omitió los saldos → sale **activado** y avisa que se lo recordarán en cada cuenta sin saldo.
- El paso Cuentas ahora explica: "Lo que ya tenían antes de usar la app. No cuenta como ingreso."
- La pantalla final muestra "Secciones activas" y "Aviso de saldo inicial".

**[Propuesto] Secciones que se pueden apagar** (por defecto): Tarjetas de crédito (sí), Encargos (no), Plata comprometida (no), Alcancía (no), Mesada de papás (no), Spotify compartido (no).
Siempre activas: Inicio, Cuentas, Gastos, Análisis financiero (solo lectura, no estorba, se quitó de la lista), Configuración. Prestado queda fuera de esta primera versión: está en la barra de abajo y alimenta Salud y los avisos.

**Dependencias revisadas en el código**
- Tarjetas: aparecen en Inicio (resumen y deuda en patrimonio) y como medio de pago en Encargos y Plata comprometida. Apagarlas solo quita esas opciones. Mensaje al apagar (sin nombres de secciones que el usuario nuevo no conoce): "Ocultaremos las tarjetas de crédito: no podrás registrar compras ni deudas con ellas. Puedes activarlas cuando quieras en Configuración."
- Encargos y Plata comprometida: afectan el saldo "disponible" de las cuentas y el patrimonio. Con datos existentes no deben poder apagarse en silencio.
- Alcancía, Análisis, Mesada y Spotify: independientes.
- Regla en Configuración (pendiente de diseñar): si la sección ya tiene datos o deuda, no apagar sin avisar (ej. "Tienes tarjetas con deuda").

**Textos de "qué dejarás de tener"** (solo se dibujó el de Tarjetas; el resto es propuesta): Encargos "No podrás guardar plata de otras personas dentro de tus cuentas"; Plata comprometida "No podrás apartar ingresos futuros con un destino"; Alcancía "No tendrás el ahorro oculto"; Análisis "No verás si ganas o pierdes plata cada mes".
Siempre: "Lo que apagues se oculta, no se borra. Puedes volver a activarlo cuando quieras en Configuración."

**Pendiente:** lista de secciones en Configuración (celular y PC) con los mismos interruptores y el caso "no se puede apagar".

---

## 20. Análisis financiero **[Decidido]**

Lienzo: https://claude.ai/artifact/Ja8TPdD6wd3q1pXNbZciUQ

- **Estructura elegida (B):** pestañas Mes · Gastos · Plata · Historial. La Proyección va **debajo de Patrimonio** (pestaña Plata), no arriba.
- **Proyección:** título + insignia (ej. ESTABLE), selector «Tendencia mensual | Próximos 30 días». Tendencia: cambio mensual y a 3 meses, 6 meses y 1 año. Próximos 30 días: Hoy, fecha del punto más bajo (ámbar) y En 30 días. «Cómo se calcula» desplegable: «Basado en N días de historial.» y «Deuda TC: $X ya descontada del patrimonio.» Desde Inicio, la tarjeta de Proyección abre Análisis en Plata (nota de diseño; no dibujado en Inicio).
- **Patrimonio que no cuadra:** «Quedan $X sin explicar: revisa movimientos sin cuenta, préstamos y ajustes de ese mes.» dentro de «¿Por qué cambió tu patrimonio?».
- **Ingresos fijos (fila expandida):** sin cobrar → «Registrar cobro» (botón verde, no repite el nombre del ingreso) + Editar y Eliminar con icono, todo en una fila; cobrado → línea de info («1 nov · cubre noviembre · Nequi +$3.000.000») + Editar/Eliminar a la derecha.
- **PC:** resumen arriba + pestañas Gastos / Plata. Gastos = Gastos | Simulador. Plata = [Patrimonio + Proyección] | [¿Por qué cambió? + Historial + Ingresos]. **Regla:** columnas independientes y balanceadas, sin huecos a mitad de página.
- Eliminadas las propuestas A/C y las versiones PC 1, 2 y Mezcla.

## 21. Cambios en Inicio y Cuentas (esta ronda)

Lienzo Inicio: https://claude.ai/artifact/KsCYTPz3NjLd7nwRmKwjfQ · Cuentas: https://claude.ai/artifact/D6btvh4vtSumDoYKqEJKsg

- **[Decidido]** Se quitó la opción de elegir logos/iconos de cuentas en Apariencia y Configuración: la persona elige el ícono al crear la cuenta.
- **[Decidido]** Paso 4 de bienvenida «Cuentas»: ya no es «elegir de una lista fija». Chips para activar las cuentas sugeridas (Nu, Nequi, Efectivo, por defecto activas) + hoja «Nueva cuenta» (Ícono, Nombre de la cuenta, Saldo inicial, Color, «Crear cuenta»). Los textos marcados como placeholder se deben confirmar.
- Cuentas: selector de ícono/color con la regla de redondeo B; PC con selector A (ver §17).

## 22. Gastos **[Propuesto]**

Lienzo: https://claude.ai/artifact/2bLoSRKtWqovHz973Hd1uJ · Fuente: `gastos.js`, `styles.css`, `pc.css`, `index.html` (pantalla `#screen-gastos` y hojas gasto-var, gasto-fijo, bien, pagar-gasto-fijo).

**Qué hay en la app hoy:** pestañas «Gastos» / «Fijos mensuales» (en PC ambos paneles a la vez, con 3 cifras arriba: «Total gastado este mes», «Variables», «Fijos»); chips de mes («Todos», «nov 2026»…, solo con ≥2 meses con gastos); lista agrupada por día («Hoy», «Ayer», «sáb 19 sep») con subtotal y «+ $X en TC»; «Mostrar más (N restantes)»; «Total filtrado»; «Total mensual fijo».

**Cambios de diseño propuestos (no existen en la app):**
1. **Barra inferior** igual a la de Inicio (Inicio · Cuentas · + · Gastos · Prestado), «Gastos» activo. El «+» abre «Registrar gasto»; se quita el botón verde fijo de abajo.
2. **Resumen arriba** (celular y PC): total del mes con barra Variables/Fijos (en la app solo existía en PC).
3. **Lista:** icono de color por categoría, categoría y cuenta debajo del nombre, fecha de día pegada al hacer scroll, gastos del día agrupados en una tarjeta (opción B: lista plana sin tarjetas — elegir una).
4. **Acciones por toque:** «Marcar grande» / «Quitar «grande»», «Registrar como bien» y eliminar salen al tocar el gasto, no siempre visibles.
5. **Fijos:** primero los urgentes (vencido en rojo, próximo en ámbar), pagado atenuado al final; total con barra de pagado; Editar/Eliminar al tocar; «Agregar gasto fijo» como fila punteada al final.
6. **Hojas:** el monto va grande arriba; categorías como chips en vez de menú desplegable.
7. **PC:** franja de resumen ancha; lista de gastos | Fijos mensuales (380 px); «Registrar gasto» como ventana centrada.

**Textos nuevos míos (confirmar):** «1 de 4» y «Pagado $X» en la barra de Fijos. **Placeholders entre corchetes** (los calcula la app): mensaje de impacto del gasto, resumen de saldo al pagar un fijo (`Plata.resumenSalida`, o «Deuda: X → Y» si es TC), y datos del mes cerrado (ingresos, gastos, balance, «Más gasto»).

**Estados dibujados:** normal, «Sin gastos registrados», «Sin gastos fijos», mes cerrado.
**Reglas del código a respetar:** gasto «Automático» (viene de Cuentas · Restar dinero) lleva candado y no se borra aquí; «Generado automáticamente — elimínalo desde Cuentas · Restar dinero». Validaciones: «La descripción es obligatoria», «Ingresa un monto mayor a 0», «Selecciona de dónde salió la plata».
**Pendiente:** hojas de PC (Gasto fijo, Pagar, Bien); elegir tarjeta por día vs. lista plana; confirmar textos nuevos.

---

## 23. En el código

Estado de la app antes de un rediseño visual (2026-12-12): dónde vive cada cosa visual, qué se cambia en un solo sitio y qué sigue repartido. Todo lo de abajo está medido, no supuesto.

### Dónde cambiar la paleta

Todo color de marca sale de `:root` en `css/styles.css`:

- Colores base: `--bg --bg2 --bg3 --bg4 --border --border2 --text --text2 --text3 --accent --amber --blue --red --purple --nu-light`.
- **Canales para tintes**: `--accent-rgb --amber-rgb --blue-rgb --red-rgb --purple-rgb --nu-rgb` (formato `200,240,96`). Todo color con transparencia se escribe `rgba(var(--accent-rgb),.12)`; hay unos 580 usos. Cambiar un color base y su canal repinta toda la app, incluidos los tintes que pone JS en `.style.background`.
- Texto sobre relleno de color: `--on-accent` (sobre acento y ámbar) y `--on-color` (sobre rojo y azul).
- Marcas de terceros: `--spotify`, `--nequi`. Toasts: `--toast-fondo`, `--toast-ok/err/warn/info`. Tooltip: `--tooltip-fondo`, `--tooltip-borde`.
- Formas: `--radius`, `--radius-sm`.

**Hay dos copias del `:root`.** El `<style>` crítico de `index.html` (primer pintado: carga, login, PIN, toasts, antes de que llegue `styles.css`, que es asíncrono) debe tener el mismo `:root`. `tests/tokens-color.test.js` falla si se desfasan: copiar la línea de `styles.css` al `<head>`.

Reglas que vigilan las pruebas: cada `--x-rgb` coincide con su `--x`; no se escribe `rgba(200,240,96,…)` literal; no hay `style=""` nuevo (`tests/interfaz.test.js`); lo que está en el `<head>` y en `styles.css` no se contradice (`tests/critico-css.test.js`); el trinquete de `scripts/convenciones-css.js` impide subir los `!important` (41) y los hex fuera de `:root` (8).

### Orden para cambiar la paleta

1. Editar el `:root` de `css/styles.css` (color base y su canal) y copiarlo al `<head>` de `index.html`.
2. `npm test` (comprueba que canal y base coincidan).
3. `node scripts/pruebas-navegador.js`: axe revisa el contraste de 12 pantallas y 55 hojas con la paleta nueva. Es la red principal para un rediseño de color.
4. `npm run escenarios`: los 56 estados de Inicio y Análisis.
5. En celular, `PRUEBAS-AL-FINAL.md`.

### Lo que NO se cambia solo con el `:root`

- **Colores de datos**: las cuentas y personas guardan su color como hex (`#60b0f0`…, paletas en `js/modules/personas.js`, `js/modules/cuentas.js`, `js/core/cuentas-fuentes.js`). Es dato de la persona, no tema; `colorLegible()` los ajusta para que se lean. Un rediseño que cambie los colores base no los toca.
- **Íconos de marca** (Nu, Spotify, bancos en `cuentas.js`) llevan sus colores propios dentro del SVG.
- **Visibilidad por JS**: unos 246 `.style.display = …` conmutan bloques; funcionan igual con cualquier diseño, pero si se quiere que el CSS mande la visibilidad hay que pasarlos a `hidden` o a clases (ver pendientes).
- **Nombres de clase opacos**: 169 clases del tipo `ix-div-185`, `ix-button-272` o `ix-fs11-ctext3` (561 con prefijo `ix-`), nacidas al sacar estilos inline. Solo existen en `index.html` y `styles.css` (nunca en JS ni en pruebas), así que renombrarlas es un reemplazo de texto; se hace por pantalla al rediseñarla (ver más abajo y `docs/guia-de-renombres.md`).
- 41 `!important` y 8 hex sueltos (colores de la paleta elegible de cuentas y botones sobre blanco).

### Dónde vive el CSS

- `css/styles.css` (≈2 550 líneas): todo lo común y las pantallas; carga asíncrona (`js/core/async-css.js`).
- `css/pc.css`: solo escritorio (menú lateral, riel, ficha).
- `css/wrapped.css`: la historia anual; se enlaza al abrirla.
- `css/fa-subset.css` y la fuente: íconos Font Awesome recortados.
- Estilos que JS arma en tiempo de ejecución: solo valores calculados (anchos de barras, `--cuenta-rgb`, alturas por teclado) mediante variables CSS.

### Convivencia con el diseño viejo: capas CSS

Todo el CSS actual está dentro de `@layer legado { … }` (`css/styles.css`, `css/pc.css`, `css/wrapped.css`, el `<style>` crítico de `index.html` y las reglas de color de cada cuenta que inyecta `cuentas-fuentes.js`). El orden se declara una vez en el `<head>`: `@layer legado, nuevo;`.

- Una regla **sin capa** o dentro de `@layer nuevo { … }` le gana a cualquier regla de `legado`, sin subir la especificidad ni usar `!important` (comprobado en Chromium con `.header`). Se puede rediseñar una pantalla escribiendo CSS nuevo encima y, cuando esté lista, borrar sus reglas de `legado`.
- Cuidado: las declaraciones `!important` **invierten** el orden de capas. Los 41 `!important` de `legado` le ganan a CSS nuevo normal. Si el CSS nuevo choca con uno, hay que quitarlo en `legado` (no pelear con otro `!important`).
- Los estilos que pone JS con `.style.x = …` ganan a todo (salvo `!important`). Mientras existan, una pantalla rediseñada puede ver su `display` forzado desde JS (ver abajo).
- Un `<link>` nuevo al CSS del rediseño debe ir en `index.html` junto a los otros y entrar en `scripts/preparar-despliegue.js` (copia `css/` entera y lo minifica; el Service Worker lo precachea solo).
- Si el navegador no entiende `@layer` (anterior a Chrome 99 y Safari 15.4, 2022) pierde todos los estilos. Para el uso previsto (celulares actuales) no es problema; dejarlo dicho.

### Red de seguridad: capturas

`npm run capturas -- <carpeta>` guarda 28 capturas (14 pantallas, móvil y escritorio, datos sintéticos, reloj fijo; deterministas). `npm run capturas -- --comparar <A> <B>` lista las que difieren. Antes de tocar una pantalla, guardar la carpeta «antes»; un cambio que no debe verse (renombrar clases, mover reglas de capa) tiene que dar «capturas idénticas». Con esto se comprobó que envolver todo en `@layer legado` y minificar el build no cambian ni un píxel. No cubre hojas inferiores (sheets), login ni PIN: esas se revisan a mano.

### Cómo trabajar cada pantalla (orden recomendado)

1. `npm run capturas -- /tmp/antes` y abrir la pantalla en `index.html`.
2. Reescribir su HTML y su CSS nuevo (capa `nuevo` o sin capa), usando solo los tokens de `:root`.
3. En esa misma pantalla, y solo en ella: pasar a clases o a `hidden` los `.style.display = …` que la afectan (hay 246 en total; solo unos 25 fuerzan `'flex'`/`'block'`, que son los que pisan un `display` nuevo, y unos 90 son condicionales), y renombrar sus clases `ix-<etiqueta>-NNN` por función (169 en `index.html`; son los antiguos `style=""` extraídos: al reescribir la pantalla desaparecen).
4. Borrar de `legado` las reglas que ya no se usan (`grep -rn "<clase>" index.html js css` debe quedar vacío).
5. `npm run repintado` (tiempo de `refresh()` con 5 años y CPU frenada; referencia 63 a 146 ms): una pantalla rediseñada no debería subirlo. Si se agrega un cálculo que recorra todo el historial, pedirlo a través de `Periodo` (memorizado durante el repintado) y no recorrerlo por cuenta propia.
6. `npm test`, `node scripts/pruebas-navegador.js` (axe + 66 botones tocados de verdad), `npm run escenarios` y `npm run capturas -- --comparar` contra las pantallas que NO se tocaron (deben seguir idénticas).

Se decidió **no** hacer antes, de golpe, ni el renombrado de las 169 clases ni la conversión de los 246 `.style.display`: son paquetes de estilo que un rediseño total reescribe de todos modos, y un cambio masivo sin ver cada elemento da nombres mediocres y arriesga bugs que el rediseño heredaría.

### Cambiar el logo y la identidad

El logo sale de `scripts/generar-iconos.js`: se edita ahí y se corre `npm run iconos` (escribe `icons/logo.svg`, `logo-marca.svg` y los PNG). `tests/logo.test.js` avisa si quedan desfasados. Los colores de fondo del manifest, `theme-color` y `:root` se cambian aparte. Para ver el icono nuevo en el celular hay que reinstalar la app.

Qué pantalla de arranque se ve (carga o login) lo decide solo `js/core/pantallas-arranque.js`.

### Mover elementos y agregar pantallas

La app no asume una estructura fija de pantallas; estas son las piezas que hay que tocar (verificadas):

1. **La pantalla:** una `<section id="screen-<nombre>">` en `index.html`; `showScreen('<nombre>')` (`js/core/navegacion.js`) la activa por ese id.
2. **Carga:** una pantalla que no aparece en `GROUPS` de `js/core/lazy-loader.js` carga de entrada desde `js/main.js`; si aparece, carga bajo demanda y muestra `.screen-loading`. Un módulo nuevo sigue `docs/plantilla-modulo.md` y se registra con `Events` (cada `data-action` escrito en una plantilla debe estar registrado y viceversa: lo exige `tests/convenciones.test.js`).
3. **Cómo se llega:** menú inferior, menú lateral de escritorio (`data-screen` en `index.html`), menú «Más» (`js/core/mas-menu.js`) y los botones `ir` de los consejos de Salud (`'pantalla'` o `'pantalla/detalle'`, resueltos por `_irADestino` en `js/modules/inicio.js`).
4. **Salud en pantalla propia:** el cálculo (`js/core/salud.js`, `Salud.puntaje`) es puro y no depende de dónde se pinte; solo hay que mover `renderHealthScore` y la tarjeta `#health-score-card` a la pantalla nueva y dejar en Inicio un resumen con un botón. Los escenarios de Inicio leen esa tarjeta por su selector (`leer` en `scripts/escenarios/verificar.js`): si cambia el selector, se actualiza ahí y las expectativas de `scripts/escenarios/lista.js` siguen valiendo.
5. **Pruebas que listan pantallas a mano:** `PANTALLAS` en `scripts/pruebas-navegador.js` y en `scripts/capturas-pantallas.js`; añadir la nueva para que axe, los botones tocados de verdad y las capturas la cubran. Quitar una pantalla del menú sin quitarla de esas listas da falsos fallos.
6. **Datos:** una pantalla nueva que guarde algo nuevo en el estado necesita su validación (`js/core/validar-estado.js`) y, si es una lista, su regla en `js/core/fusion.js`; sin eso la sincronización entre dispositivos puede perderla. Como no hay datos de nadie, se puede cambiar el modelo sin migrar.

### Pendiente (no bloquea empezar)

- Reescribir a mano los 79 comentarios que citan `auditoria-tecnica` (dejar solo el estado actual).
- Partir `wrapped.js` (ver `docs/pendientes-y-decisiones.md`).
- Bajar los 41 `!important` y los 8 hex sueltos a medida que cada pantalla se rediseñe.
