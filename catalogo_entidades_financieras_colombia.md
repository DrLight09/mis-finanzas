# Catálogo de cuentas y productos para guardar dinero en Colombia

> **Propósito:** catálogo para una aplicación de finanzas personales. Incluye únicamente bancos, entidades o marcas mediante las cuales una persona puede mantener dinero disponible en una cuenta de depósito, cuenta de ahorro o depósito electrónico.
>
> **Criterio de inclusión:** debe existir un producto que permita conservar un saldo de dinero a nombre del usuario. No basta con que la empresa ofrezca tarjetas de crédito, préstamos, pagos, transferencias, procesamiento de pagos o servicios financieros en general.

## 1. Alcance del catálogo

Este catálogo no pretende listar todas las entidades financieras del país. Está enfocado en los lugares donde un usuario puede tener dinero guardado y consultar un saldo.

| Tipo | Se incluye cuando… |
|---|---|
| Banco | Ofrece cuentas de ahorro, cuentas corrientes u otros depósitos para clientes. |
| Compañía de financiamiento | Ofrece cuentas o depósitos autorizados en los que el cliente puede mantener dinero. |
| SEDPE | Ofrece depósitos electrónicos o una cuenta donde el usuario conserva un saldo. |
| Billetera o marca digital | Permite mantener un saldo de dinero dentro de una cuenta o depósito asociado. Debe identificarse también la entidad legal que lo respalda. |

**No incluir:** emisores que solo ofrecen crédito, pasarelas de pago, adquirentes, procesadores de pagos, plataformas de inversión sin saldo transaccional/de depósito, ni marcas que únicamente permiten pagar desde una cuenta externa.

**Importante:** una marca comercial, una aplicación y la entidad legal que presta el servicio no siempre son lo mismo. La categoría legal debe verificarse en la Superintendencia Financiera de Colombia (SFC). La cobertura del seguro de depósitos debe comprobarse por separado en Fogafín o Fogacoop; no se debe asumir por aparecer en este catálogo.

## 2. Catálogo inicial

La tabla es una base de trabajo. Antes de publicar el catálogo, confirma que el producto de depósito siga disponible, quién lo ofrece legalmente y cuál es su clasificación vigente.

| Nombre visible | Producto que permite guardar dinero | Tipo de entidad / marca | Sitio oficial | Logo / fuente de consulta |
|---|---|---|---|---|
| Bancolombia | Cuenta de ahorros / cuenta corriente | Banco | https://www.bancolombia.com/ | Consultar recursos oficiales de marca |
| Davivienda | Cuenta de ahorros / cuenta corriente | Banco | https://www.davivienda.com/ | Consultar recursos oficiales de marca |
| Banco de Bogotá | Cuenta de ahorros / cuenta corriente | Banco | https://www.bancodebogota.com/ | Consultar recursos oficiales de marca |
| BBVA Colombia | Cuenta de ahorros / cuenta corriente | Banco | https://www.bbva.com.co/ | https://brandfetch.com/bbva.com.co |
| Banco de Occidente | Cuenta de ahorros / cuenta corriente | Banco | https://www.bancodeoccidente.com.co/ | Consultar recursos oficiales de marca |
| Banco Agrario de Colombia | Cuenta de ahorros / cuenta corriente | Banco | https://www.bancoagrario.gov.co/ | Consultar recursos oficiales de marca |
| Banco Popular | Cuenta de ahorros / cuenta corriente | Banco | https://www.bancopopular.com.co/ | Consultar recursos oficiales de marca |
| Itaú Colombia | Cuenta de ahorros / cuenta corriente | Banco | https://www.itau.co/ | https://brandfetch.com/itau.com.co |
| Banco Caja Social | Cuenta de ahorros / cuenta corriente | Banco | https://www.bancocajasocial.com/ | Consultar recursos oficiales de marca |
| AV Villas | Cuenta de ahorros / cuenta corriente | Banco | https://www.avvillas.com.co/ | Consultar recursos oficiales de marca |
| Lulo Bank | Lulo cuenta / depósitos de ahorro | Banco digital | https://www.lulobank.com/ | https://brandfetch.com/lulobank.com |
| Nu Colombia | Cuenta Nu / depósitos de ahorro | Compañía de financiamiento | https://nu.com.co/ | https://brandfetch.com/nu.com.co |
| Nequi | Cuenta / depósito de bajo monto o producto de depósito vigente | Marca operada por entidad financiera | https://www.nequi.com.co/ | https://brandfetch.com/nequi.com.co |
| Dale! | Depósito electrónico / cuenta Dale! | Marca de SEDPE | https://dale.com.co/ | https://brandfetch.com/dale.com.co |
| Ualá Colombia | Cuenta de depósito / producto de ahorro vigente | Compañía de financiamiento | https://www.uala.com.co/ | https://brandfetch.com/uala.com.co |
| RappiPay | Cuenta o depósito disponible bajo la marca, si continúa ofrecido | Marca / entidad financiera | https://www.rappipay.co/ | https://brandfetch.com/rappipay.co |
| Mercado Pago | Cuenta Mercado Pago / saldo en cuenta, según producto disponible en Colombia | Marca / entidad financiera | https://www.mercadopago.com.co/ | Consultar recursos oficiales de marca |
| MOVii | Depósito electrónico / cuenta MOVii | SEDPE | https://www.movii.com.co/ | Consultar recursos oficiales de marca |
| Daviplata | Depósito electrónico / cuenta DaviPlata | Marca / producto de depósito de Davivienda | https://www.daviplata.com/ | Consultar recursos oficiales de marca |

### Elementos excluidos del catálogo

- **Bold:** no se incluye por defecto. Sus servicios de pagos y adquirencia no bastan para cumplir el criterio. Solo debe añadirse si se confirma un producto vigente que permita al usuario mantener un saldo de depósito propio.
- Otras pasarelas, procesadores de pagos, aplicaciones de crédito y plataformas de inversión deben evaluarse con el mismo criterio: ¿el usuario puede conservar allí un saldo de dinero en una cuenta o depósito a su nombre?

### Sobre los logos

- Prioriza el kit de marca, sala de prensa o recurso de identidad visual oficial de cada entidad.
- Los enlaces de Brandfetch son fuentes de consulta de marca de terceros, no una garantía de que el archivo sea oficial, esté actualizado o tenga licencia de uso adecuada.
- No se incluyen enlaces directos a archivos SVG cuando no se ha podido verificar que el archivo exista y corresponda al logo vigente.
- Descarga y almacena el SVG en el proyecto después de revisar su procedencia, licencia y versión. Si no existe un SVG oficial, usa un formato alternativo de buena calidad en vez de convertir automáticamente una imagen pequeña.

## 3. Modelo de datos recomendado

Separa la **marca visible**, la **entidad legal** y el **producto que guarda el dinero**. Una misma entidad puede ofrecer varios productos, y una marca puede ser operada por una entidad legal cuyo nombre es diferente.

Ejemplo conceptual:

```json
{
  "id": "nu-colombia",
  "displayName": "Nu",
  "brandName": "Nu",
  "country": "CO",
  "website": "https://nu.com.co/",
  "legalEntityName": "Verificar razón social vigente",
  "entityType": "financing_company",
  "moneyProducts": [
    {
      "id": "nu-account",
      "displayName": "Cuenta Nu",
      "productType": "savings_deposit",
      "status": "active_to_verify"
    }
  ],
  "logo": {
    "path": "assets/financial-institutions/nu.svg",
    "sourceUrl": null,
    "sourceType": "official",
    "lastVerifiedAt": null
  },
  "status": "active_to_verify",
  "lastVerifiedAt": null,
  "sources": []
}
```

Valores sugeridos:

- `entityType`: `bank`, `financing_company`, `sedpe`, `other`, `to_verify`.
- `productType`: `savings_account`, `checking_account`, `electronic_deposit`, `low_amount_deposit`, `savings_deposit`, `other_deposit`.
- `status`: `active`, `renamed`, `merged`, `acquired`, `closed`, `to_verify`.
- `moneyProducts`: productos concretos en los que el usuario puede mantener dinero.

Evita clasificar a una empresa como banco solo porque tenga una aplicación con saldo. La naturaleza jurídica se registra por separado del producto.

## 4. Cómo mantener actualizado el catálogo

Para una aplicación personal, recomiendo mantener un catálogo local versionado y revisarlo periódicamente. No dependas de enlaces externos de logos en tiempo de ejecución.

### Fuentes de verificación

1. **Superintendencia Financiera de Colombia (SFC):** fuente principal para comprobar entidades vigiladas, naturaleza jurídica y estado de autorización.  
   https://www.superfinanciera.gov.co/

2. **Fogafín:** para comprobar si una entidad está inscrita y qué productos están cubiertos por el seguro de depósitos. No se debe inferir cobertura por el simple hecho de aparecer en este catálogo.  
   https://www.fogafin.gov.co/

3. **Fogacoop:** para entidades cooperativas inscritas, si se incorporan cooperativas al catálogo.  
   https://www.fogacoop.gov.co/

4. **Sitio oficial de cada entidad:** para comprobar que la cuenta o depósito siga disponible, consultar condiciones del producto, nombre comercial, cambios de marca y recursos de identidad visual.

5. **Documentos legales y comunicados oficiales:** para cambios de razón social, fusiones, adquisiciones, transformación de licencia o cierre.

### Frecuencia sugerida

| Revisión | Frecuencia | Qué comprobar |
|---|---|---|
| Entidad legal y clasificación | Cada 3 meses | Registro SFC y naturaleza jurídica |
| Disponibilidad de cuentas y depósitos | Cada 3 meses | Que el producto permita mantener saldo y siga vigente |
| Logos y nombre comercial | Cada 3 meses | Sitio oficial, kit de marca y comunicados |
| Enlaces y dominios | Cada 3 meses | Que el sitio oficial siga vigente |
| Cambios extraordinarios | Cuando haya un anuncio | Fusión, adquisición, cambio de nombre o cierre |

Para una app personal, una revisión trimestral es razonable. Si el catálogo se usa en una aplicación pública o comercial, conviene establecer un proceso de revisión más formal.

## 5. Flujo para actualizar una entidad o producto

Cuando detectes un posible cambio:

1. **Detectar:** identificar el cambio en el sitio oficial, un comunicado o el registro de la SFC.
2. **Confirmar:** comprobarlo con una fuente oficial. Para la categoría legal, prioriza la SFC; para las características del producto, el proveedor.
3. **Actualizar:** modificar el producto, la marca o la entidad legal según corresponda. No mezclar esos cambios.
4. **Revisar el logo:** descargar el nuevo recurso oficial y comprobar que sea el correcto.
5. **Registrar:** guardar fecha, fuente y descripción del cambio.
6. **Probar:** comprobar que las cuentas existentes sigan vinculadas al identificador correcto y que el logo se muestre bien.

Si una entidad deja de ofrecer un producto, no borres las cuentas históricas de los usuarios. Marca el producto como `inactive` o `discontinued` y conserva su identificador para que los movimientos antiguos sigan teniendo sentido.

## 6. Historial de cambios

Mantén un archivo `CHANGELOG.md` o un campo `history` por entidad y producto. Ejemplo:

```json
{
  "date": "2026-12-03",
  "institutionId": "nu-colombia",
  "productId": "nu-account",
  "change": "product_verified",
  "description": "Se verificó que el producto de depósito continúa disponible.",
  "source": "https://nu.com.co/",
  "verified": true
}
```

Tipos de cambio que conviene registrar:

- `name_changed`
- `logo_updated`
- `legal_entity_changed`
- `entity_type_changed`
- `product_added`
- `product_changed`
- `product_discontinued`
- `website_changed`
- `merged`
- `acquired`
- `closed`
- `status_changed`

## 7. Recomendación técnica para la aplicación

- Guarda los logos dentro del proyecto, por ejemplo en `assets/financial-institutions/`.
- Usa identificadores estables (`id`) que no dependan del nombre visible.
- Guarda por separado `brandName` y `legalEntityName`.
- Modela cada cuenta o depósito como un producto asociado a una entidad o marca.
- Mantén `lastVerifiedAt`, `sources` y un historial de cambios.
- Define un logo genérico como fallback para entidades no reconocidas.
- No elimines entidades o productos antiguos si ya existen cuentas o movimientos asociados; márcalos como inactivos y conserva sus identificadores.
- Permite añadir entidades personalizadas si el usuario tiene una cuenta en una institución que todavía no está en el catálogo.

### Qué no automatizar a ciegas

Se puede automatizar la comprobación de enlaces y detectar diferencias en archivos de logo, pero no conviene cambiar automáticamente la naturaleza jurídica ni dar por disponible un producto leyendo solo el nombre de una página o un resultado de búsqueda. Confirma esos cambios con fuentes oficiales.

## 8. Lista de comprobación antes de publicar una actualización

- [ ] La entidad legal está identificada.
- [ ] La naturaleza jurídica está verificada.
- [ ] Existe un producto concreto que permite mantener dinero.
- [ ] El producto sigue disponible en Colombia.
- [ ] El sitio web oficial está comprobado.
- [ ] El logo y su procedencia están revisados.
- [ ] La fecha de verificación está actualizada.
- [ ] El cambio está registrado en el historial.
- [ ] Las cuentas y movimientos existentes siguen siendo compatibles.

---

**Estado de este catálogo:** versión inicial enfocada exclusivamente en cuentas y productos de depósito o saldo almacenado. Las entidades y productos marcados para verificación deben confirmarse individualmente antes de tratarse como datos definitivos.
