# Recuperacion de chunks junto al Beetle y camper de Jill

Fecha: 2026-12-21 14:03:14 -06:00

## Diagnostico

En la partida `Jill_Valantine_21_12_2026_11PM` con Project Zomboid B42.23, el `DebugLog` final registro 425 `BufferUnderflowException` de `IsoChunk.LoadOrCreate` en 40 coordenadas de la celda 37_31. Los 40 archivos correspondientes bajo `map/<x>/<y>.bin` tenian longitud 0. La celda completa contenia 52 archivos `.bin` vacios, todos sin datos recuperables. `chunkdata/chunkdata_37_31.bin` tambien media 0 bytes y generaba EOF.

Error Magnifier estaba cargado, pero su reporte tenia cero errores porque esas excepciones se producen en Java y aparecen en `DebugLog.txt`/`console.txt`, fuera de su colector.

La base de datos `vehicles.db` paso `PRAGMA integrity_check` con `ok`. Conserva el Beetle `Base.63beetleBuggy` ID 664 en chunk 1197,1007 y el camper `Base.Trailer87Scamp16` ID 735 en chunk 1196,1007. Los archivos de esos dos chunks tenian datos; el chunk siguiente 1198,1007 estaba vacio. No se modifico `vehicles.db`.

## Reparacion aplicada

Con `ProjectZomboid64` cerrado, se hicieron copias individuales verificadas de los 52 chunks vacios, del archivo `chunkdata` vacio y de resguardo de `vehicles.db` en:

`C:\Users\zyxsa\Zomboid\mods\backups\2026-12-21_14-03-14_-0600\Saves\Sandbox\Jill_Valantine_21_12_2026_11PM\`

Los 52 archivos `map/<x>/<y>.bin` y el `chunkdata_37_31.bin` se renombraron con el sufijo `.corrupt-empty-2026-12-21-1403`. No se destruyeron; permanecen junto a sus rutas originales, fuera de los nombres que PZ carga. Los SHA-256 de todos los archivos vacios eran `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855` y cada copia coincide con su origen. `vehicles.db` se mantuvo intacto con SHA-256 `5C82688687DA40F45A1709EA14A4B2DF04D1A8ACFB175D3B0C0A4260B7132368`; la copia de resguardo tiene el mismo hash.

La clase B42.23 `IsoChunk` comprueba el archivo de chunk existente: si existe, llama `LoadFromDisk`; si no existe, `LoadOrCreate` llama `LoadBrandNew`, que obtiene el chunk mediante `CellLoader.LoadCellBinaryChunk` y los mapas activos. El nombre `.corrupt-empty...` permite que PZ trate la ruta `.bin` como ausente y regenere el chunk sin leer el archivo vacio.

## Validacion y rollback

En la siguiente carga completa de Jill, confirmar que desaparezcan los errores `BufferUnderflowException` y EOF de la celda, que ambos vehiculos sigan en su lugar y que el Beetle avance con el camper conectado. Revisar Error Magnifier, `console.txt` y el `DebugLog` de esa carga; la validacion de manejo es runtime.

Para revertir manualmente, cerrar PZ. Antes de restaurar un archivo en su ruta activa, mover el `.bin` que PZ haya regenerado a una carpeta de recuperacion aparte; despues retirar el sufijo `.corrupt-empty-2026-12-21-1403` de la copia original. Esto restaura el estado previo, pero tambien vuelve a activar la corrupcion conocida. La copia individual equivalente esta en `mods/backups/2026-12-21_14-03-14_-0600/`.
## Reparacion de chunks vacios en la ruta del Beetle (save V0)

Fecha: 2026-12-21 23:48:03 -06:00

### Diagnostico

Chila cerro ProjectZomboid64 y renombro la carpeta del save como `Jill_Valantine_21_12_2026_12PM_V0`. En la captura `Screenshots/screenshot_21-12-2026_23-29-33.png`, Jill aparecia a pie en una carretera con terreno negro delante. Al cerrar, `players.db` guardo x=8510.9834, y=9412.5850, z=0. La base `vehicles.db` paso `PRAGMA integrity_check=ok`; en la celda afectada conserva el Beetle `Base.63beetleBuggy` ID 664 (x=8512, y=9415.2344) y el trailer `Base.Trailer_Horsebox` ID 661 (x=8508.4922, y=9414.7422).

`Logs/2026-12-21_21-54_DebugLog.txt` y `console.txt` registraron 81 `BufferUnderflowException` de `IsoChunk.LoadOrCreate` en 55 coordenadas. El escaneo completo de `Saves/Sandbox/Jill_Valantine_21_12_2026_12PM_V0/map/**/*.bin` encontro 86 archivos de cero bytes, todos en la celda 33_36 (coords de chunk x=1065..1079, y=1158..1175); el resto de la carpeta map no tenia otros `.bin` vacios. Ningun `chunkdata/*.bin` estaba vacio; `chunkdata/chunkdata_33_36.bin` mide 2050 bytes. Los tres reportes Error Magnifier del 21-12 indicaron cero errores aunque el DebugLog y `console.txt` muestran la excepcion Java.

### Reparacion aplicada

Con ProjectZomboid64 cerrado, se copiaron individualmente los 86 `.bin` vacios a `mods/backups/2026-12-21_23-48-03-0600/Saves/Sandbox/Jill_Valantine_21_12_2026_12PM_V0/map/<x>/<y>.bin`. Se verifico el SHA-256 de cada copia contra su origen; los 86 originales tenian el hash de archivo vacio `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855`. El manifiesto `mods/backups/2026-12-21_23-48-03-0600/REPAIR_MANIFEST.txt` contiene cada ruta y hash.

Los archivos originales se conservaron en el save con sufijo `.corrupt-empty-2026-12-21_23-48-03`, fuera del nombre `.bin` que PZ carga. La verificacion posterior encontro cero `.bin` de cero bytes en todo el arbol `map` y 86 cuarentenas. `players.db`, `vehicles.db` y `chunkdata_33_36.bin` no se modificaron. Al encontrar ausente un `.bin`, B42.23 puede cargar/regenerar el chunk desde los datos vanilla y mods activos; los archivos vacios no contenian datos recuperables.

### Validacion runtime y rollback

La siguiente carga completa de Jill debe regenerar la zona. Confirmar que desaparezcan `BufferUnderflowException`/`Error loading chunk` y que el Beetle pase la carretera de ida y regreso con el trailer presente y conectado. Revisar Error Magnifier, `console.txt` y el DebugLog de la nueva sesion.

Para revertir, cerrar PZ, mover fuera de `map` cualquier `.bin` regenerado y retirar el sufijo `.corrupt-empty-2026-12-21_23-48-03` de los originales. Esto reactiva los archivos vacios previos. Las copias respaldadas estan en la carpeta arriba indicada.
