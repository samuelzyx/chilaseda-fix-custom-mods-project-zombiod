# Activacion de Mexican Ancient Armory B42 en Jill

## Fuente y parche

- Workshop: `2861943662`, mod ID `MexicanMeleeAncientWepons`.
- La copia instalada no declara `modversion` y no incluye una carpeta `42`; su Lua de foraging y `ISForageAction` usa el contrato de Build 41.
- Parche local: `ChilaSeda_MexicanMeleeAncientWepons_B42`, version `0.1.1`, compatible con B42.22 a B42.22.2.
- Shim local: `MexicanMeleeAncientWepons_B42Shim`, version `0.1.0`, aporta metadatos B42 para el ID original y enlaza su contenido Workshop instalado.
- El parche no copia archivos ni assets del Workshop. Usa las tablas de foraging de B42, adapta las zonas antiguas y restaura el constructor/inicio cliente nativos; B42 mantiene `perform` y `complete`.
- B42.22.2 busca `mod.info` dentro de `42/` o `common/` y omite el `mod.info` de raiz del Workshop. El shim proporciona `42/mod.info` con `id=MexicanMeleeAncientWepons` y el junction `common/media` hacia la carpeta `media` Workshop; no modifica ni copia el original.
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

La lista raiz y el save activo contienen `MexicanMeleeAncientWepons` y `ChilaSeda_MexicanMeleeAncientWepons_B42`; ambos IDs son unicos y `ZeroWeightKeys_B42` sigue al final. El save recibio la copia de Chila el 2026-12-08. El launcher de esa sesion ya estaba abierto desde las 16:58, antes de la copia, por lo que no habia descubierto el shim nuevo.

El enlace se repara desde el workspace con `MexicanMeleeAncientWepons_B42Shim/Install-MediaLink.ps1`. El script busca la carpeta Workshop por su `mod.info` ID, verifica que `media` exista y crea un junction local. Se verifico que la clase B42 `PZModFolder` resuelve ese junction y ve `MexicanMeleeAncientWepons_items.txt`.

## Validacion runtime pendiente

Despues de cerrar completamente PZ y abrir un proceso nuevo, confirma que Jill llega al mundo sin aviso de mod ausente ni errores Lua; rebusca Obsidiana y Silex; comprueba el loot y crafteo de las armas; y revisa la apariencia de armas, ropa y modelos en Viewpoint. Al cerrar, revisar Error Magnifier, `console.txt`, `DebugLog.txt` y Weight Monitor.

## Reversa

Para restaurar el preset, con PZ cerrado copia el backup verificado sobre `C:\Users\zyxsa\Zomboid\Saves\Sandbox\mods.txt` y confirma que el SHA-256 vuelva a `93B873B7F3C7BF1350E7A8CBDED8B5B08E340D9C5958D6C7177C093500CEBA4D`. Si el archivo ya se copio al save, respalda primero ese destino; restaura su propio backup si existe o quita solamente los dos IDs agregados, conservando los cambios posteriores del perfil.
