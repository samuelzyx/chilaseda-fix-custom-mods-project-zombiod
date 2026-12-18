# Activacion de Mexican Ancient Armory B42 en Jill

## Fuente y parche

- Workshop: `2861943662`, mod ID `MexicanMeleeAncientWepons`.
- La copia instalada no declara `modversion` y no incluye una carpeta `42`; su Lua de foraging y `ISForageAction` usa el contrato de Build 41.
- Parche local: `ChilaSeda_MexicanMeleeAncientWepons_B42`, version `0.1.3`, compatible con B42.22 a B42.23.
- Shim local: `MexicanMeleeAncientWepons_B42Shim`, version `0.1.1`, compatible con B42.22 a B42.23 y aporta metadatos B42 para el ID original y enlaza su contenido Workshop instalado.
- El parche local usa las tablas de foraging de B42, adapta las zonas antiguas y restaura el constructor/inicio cliente nativos; B42 mantiene `perform` y `complete`. Tambien incluye una conversion de las 12 recetas y una copia local del script de armas con masas ajustadas para sus 16 IDs.
- B42.23 busca `mod.info` dentro de `42/` o `common/` y omite el `mod.info` de raiz del Workshop. El shim proporciona `42/mod.info` con `id=MexicanMeleeAncientWepons` y una copia fisica de `common/media` dentro del shim. `Install-MediaCopy.ps1` genera la copia y aplica los dos overrides; los archivos originales de Workshop quedan intactos.
- Auditoria de API: el mod usa `ISForageAction:new` con 3 argumentos frente a los 5 de B42; su `forage()` llama `giveItemXP` (retirado) y `addOrDropItems` con 4 argumentos (B42 acepta 3). El puente restaura `new` y `start` nativos, quita `forage` y conserva `perform`/`complete`. La unica clave de loot renombrada entre sus 27 distribuciones es `BedroomSideTable` -> `BedroomSidetable`, ahora aliasada antes de cargar el Lua server del Workshop.
- Se revisaron permisos publicos y parametros Java de `ItemContainer:AddItems(String,int)`, `IsoGameCharacter`, `InventoryItem`, `DrainableComboItem`, `Food`, `Texture` y `ArrayList` con el JAR instalado; todos los llamados activos del mod coinciden. Eventos de muerte/distribucion y las tablas de pelo/zombies existen en B42. El contrato Java/Kahlua verifica estas firmas y el mapeo de la clave de loot.
- Dependencias: `ZombieBuddy` y `Viewpoint`; `loadModBefore=\MexicanMeleeAncientWepons` ordena el bootstrap antes del mod B41.
- Commit del parche: `53df21b`, publicado directamente en `main`.

## Activacion preparada

Se agregaron `MexicanMeleeAncientWepons` despues de `Viewpoint` y `ChilaSeda_MexicanMeleeAncientWepons_B42` al final de los mods locales, justo antes de `ZeroWeightKeys_B42`, en:

`C:\Users\zyxsa\Zomboid\Saves\Sandbox\mods.txt`

El archivo conserva `VERSION = 1,` como primeros bytes, UTF-8 sin BOM, IDs unicos y `ZeroWeightKeys_B42` como ultimo mod. SHA-256 resultante: `503B8DC7ACB13F26DE763F1114B7E66B84B6CE935FD1182318040E34C4AE7327`.

Backup previo, con ruta relativa preservada:

`backups/2026-12-08_17-17-01-0600/Saves/Sandbox/mods.txt`

SHA-256 del original y del backup: `93B873B7F3C7BF1350E7A8CBDED8B5B08E340D9C5958D6C7177C093500CEBA4D`.

## Instalacion en el save

El 2026-12-16 se activaron ambos IDs en la plantilla `kits/Zombicidio_Jill_B42/mods.txt` y el save activo `Jill_Valantine_15_12_2026_5PM/mods.txt`, despues de terceros y antes de `ZeroWeightKeys_B42`. Ambos archivos son UTF-8 sin BOM, conservan `VERSION = 1,` al inicio y tienen IDs unicos. Backups verificados: `backups/2026-12-16_09-52-06-0600/kits/Zombicidio_Jill_B42/mods.txt` (SHA-256 `DA7F1AC7A2B70664B37897E30C5CBC37508E942F393E23A9D70E374CDC7C1270`) y `backups/2026-12-16_09-52-06-0600/Saves/Sandbox/Jill_Valantine_15_12_2026_5PM/mods.txt` (SHA-256 `0A3FE82809BC071E633AAA0A38CA5485B6612BC5D41A9A2CAEC16E3B84F89EB3`). El contrato enfocado Kahlua/B42 pasa 1/1 e incluye la lectura de 12 recetas y 16 bloques de armas con ScriptParser. La traza acotada sigue activa para Jill. La carga de hoy rechazo la junction externa y recetas heredadas B41; el cambio local reemplaza la junction por copia fisica y convierte las recetas. No hubo `Error_2026-12-16_*.txt` ni DebugLog nuevo despues del cierre; `console.txt` muestra que Error Magnifier se cargo y que PZ salio del GameThread, pero no se confirmo el resultado runtime de los nuevos overrides.

La copia se instala/refresca desde `MexicanMeleeAncientWepons_B42Shim/Install-MediaCopy.ps1`. El 16/12 copio 148 archivos y valido los dos overrides; `PZModFolder` resuelve `common/media` dentro del shim. No usar el junction externo: B42.23 lo rechazo con `leaves the folder`.

## Validacion runtime pendiente

Despues de cerrar completamente PZ y abrir un proceso nuevo, confirma que Jill llega al mundo sin aviso de mod ausente ni errores Lua; rebusca Obsidiana y Silex; comprueba el loot y crafteo de las armas; y revisa la apariencia de armas, ropa y modelos en Viewpoint. Al cerrar, revisar Error Magnifier, `console.txt`, `DebugLog.txt` y Weight Monitor.

## Reversa

Para restaurar el preset, con PZ cerrado copia el backup verificado sobre `C:\Users\zyxsa\Zomboid\Saves\Sandbox\mods.txt` y confirma que el SHA-256 vuelva a `93B873B7F3C7BF1350E7A8CBDED8B5B08E340D9C5958D6C7177C093500CEBA4D`. Si el archivo ya se copio al save, respalda primero ese destino; restaura su propio backup si existe o quita solamente los dos IDs agregados, conservando los cambios posteriores del perfil.
