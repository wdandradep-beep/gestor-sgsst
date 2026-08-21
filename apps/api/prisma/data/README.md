# Catálogo oficial pendiente

El seed no contiene numerales, criterios, modos de verificación ni pesos detallados inventados.

Para incorporar el catálogo verificado, crear en esta carpeta el archivo:

`resolution-0312-2019.catalog.json`

El seed detectará y cargará automáticamente ese archivo. Debe tener esta estructura y conservar una referencia verificable en `source`:

```json
{
  "normCode": "RES_0312_2019",
  "versionCode": "V1_INITIAL",
  "source": "Referencia o URL de la fuente oficial verificada",
  "sections": [
    {
      "code": "CODIGO_OFICIAL",
      "name": "Nombre oficial",
      "phvaCode": "P",
      "parentCode": null,
      "sectionType": null,
      "sortOrder": 1,
      "active": true
    }
  ],
  "items": [
    {
      "numeral": "NUMERAL_OFICIAL",
      "title": "Título oficial",
      "criterion": "Criterio oficial",
      "verificationMode": "Modo de verificación oficial",
      "baseWeight": "0.00",
      "sortOrder": 1,
      "mandatory": true,
      "active": true,
      "sectionCode": "CODIGO_OFICIAL",
      "phvaCode": "P",
      "profiles": [
        {
          "code": "BASIC_7",
          "mode": "MANUAL_EVALUATION",
          "visibleInUi": true,
          "weightOverride": null,
          "criterionOverride": null,
          "verificationOverride": null,
          "sortOrder": 1
        }
      ]
    }
  ]
}
```

Los códigos PHVA admitidos son `P`, `H`, `V` y `A`. Los perfiles preparados son `BASIC_7`, `INTERMEDIATE_21` y `FULL`.

No debe crearse este archivo a partir de memoria o contenido inferido. Su revisión regulatoria queda fuera del seed técnico.

