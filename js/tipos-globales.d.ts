// Solo para `npm run tipos` (tsc --checkJs): declara lo que los archivos revisados leen del global sin importarlo.
// Ver docs/arquitectura-archivos.md, sección «Tipos».
interface Window { Fecha: unknown }
