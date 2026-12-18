# Ajuste de los gorros de Santa para la skin RE3 Jill

Fecha de actualizacion: 2026-12-17

## Estado actual: parche local 1.2.0

- Build objetivo: Project Zomboid B42.22-B42.23.
- El alcance incluye `Base.Hat_SantaHatGreen` y `Base.Hat_SantaHat` (verde y rojo) solo cuando los lleva un `IsoPlayer` que viste `Base.RE3_Jill` de Workshop 2964630045.
- Se verifico el flujo de la skin: `RE3_Jill.xml` define un modelo skinned separado para el item corporal `Base.RE3_Jill`; cada gorro se procesa como modelo estatico propio unido a `Bip01_Head`. Modificar el FBX de Jill afectaria otras prendas, por eso el parche actua sobre la matriz de render de la instancia del gorro.
- La instancia del gorro recibe giro de 28 grados alrededor de X y descenso local Z de 0.025 unidades. Otros personajes, otros gorros y los modelos de mundo/suelo no cumplen la condicion y conservan su transformacion.
- Los modelos locales rojo y verde vuelven a la matriz vanilla. Los XML locales conservan GUID, texturas y attachment; el rojo conserva `498c460c-cef2-4e76-a784-6252bd218e02` y el verde `bf681ec8-a092-4aa0-8f52-10665a25f1c3`.
- El JAR `42/media/java/client/ChilaSedaSantaHatJill-1.2.0.jar` requiere ZombieBuddy y carga despues. SHA-256: `C95DBCEFCC0E4448A6E4E5AE0E9925D6BF7FDED314A0569DAF70133AEFEBE6B5`.
- Contrato local enfocado: 1/1; compila Java contra los JAR instalados de B42.23 y ZombieBuddy, ejecuta 5/5 comprobaciones de alcance/matriz, valida el callback del JAR con `javap -p -c`, consulta el API publico con `javap`, ejecuta `jar tf` y parsea los dos XML de ropa y `fileGuidTable.xml`. No modifica los originales de Workshop.
- El save `Jill_Valantine_17_12_2026_1PM` ya incluye una vez `ZombieBuddy`, `RE3_Jill` y `ChilaSeda_Fix_SantaHatGreen_Angle_B42`, con `ZeroWeightKeys_B42` al final; UTF-8 sin BOM y encabezado `VERSION = 1,`.
- La apariencia requiere confirmacion visual: en una carga completa nueva, revisar gorros rojo y verde de frente, perfil y espalda; comprobar que otro personaje con el mismo gorro y el objeto tirado no reciben el ajuste. No usar Lua Reload. El log `[ChilaSeda_SantaHatJillRender] result=adjusted` confirma que se aplico la rama Jill; esta limitado a 8 lineas.
- Para retirar el ajuste, desactivar `ChilaSeda_Fix_SantaHatGreen_Angle_B42` y reiniciar. No hay que restaurar archivos de Workshop.

## Historial de la activacion inicial

- Juego: Project Zomboid Build 42.23, instalado en `J:\SteamLibrary\steamapps\common\ProjectZomboid`.
- El XML y modelo originales del gorro vanilla se conservaron intactos.
- El primer parche local `ChilaSeda_Fix_SantaHatGreen_Angle_B42` version 1.0.0 cambio globalmente la matriz del modelo verde a 12 grados. Versiones posteriores probaron un angulo global de 28 grados, pero la captura del 17-12-2026 siguio mostrando el gorro practicamente horizontal. Ese enfoque se retiro en 1.2.0 y no se considera la solucion actual.
- Se agrego el ID local antes de `ZeroWeightKeys_B42` en la plantilla y en un save Jill anterior. Ambos archivos permanecieron UTF-8 sin BOM, con `VERSION = 1,` al inicio e IDs unicos.

## Respaldos de la activacion inicial

- Plantilla: `backups/2026-12-16_11-53-24-0600/mods/kits/Zombicidio_Jill_B42/mods.txt`; SHA-256 `49E731CB8150B6C0774BEE81DF203E568FB6A2767C176DB5A189D5AEB65B2038`.
- Save: `backups/2026-12-16_11-53-24-0600/Saves/Sandbox/Jill_Valantine_15_12_2026_5PM/mods.txt`; SHA-256 `2014B5B7E447E5ED92EC0EECFE47A8E57614BD2DBE49E447F4AF7025411B5C0D`.
- Hashes tras agregar el ID: plantilla `98C1B9252FD18E7B0437FEAA8F2E1EC8E102A8720424EBCC0838F93CC5B3D3F7`; save `60876ADCDA6DA8CEB90E8707AF31F4657BD6C7972B5F03C0D2947ACEB90E0B46`.

## Reversion

Para desactivar la correccion, quita `ChilaSeda_Fix_SantaHatGreen_Angle_B42` de la plantilla o del save correspondiente y reinicia Jill. No desactives ZombieBuddy si otro parche del perfil aun lo requiere. No modifiques ni restaures archivos de Workshop.
