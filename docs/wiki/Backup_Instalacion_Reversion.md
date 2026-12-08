# Backup, instalacion y reversion de parches externos

Esta guia del repositorio explica como respaldar, instalar y revertir cambios
que afecten archivos fuera de la carpeta de un mod.

## Regla para archivos fuera de `mods`

Antes de cambiar, reemplazar o mover cualquier archivo fuera de `mods` o del
sandbox escribible:

1. Cierra el juego o la aplicacion que pueda tener el archivo abierto.
2. Identifica cada archivo afectado. No copies carpetas completas de partidas.
3. Copia cada archivo a `mods/backups/<timestamp>/`, conservando su ruta
   relativa y nombre. No sobrescribas ni borres backups anteriores.
4. Registra ruta original, ruta del backup, version/fuente y SHA-256 antes del
   cambio.
5. Documenta el cambio, el metodo para instalarlo y el procedimiento de
   rollback en `.ai-memory/MEMORY.md` y en esta Wiki.
6. Tras el cambio, registra la nueva version/hash y comprueba que el archivo
   original sigue recuperable.

Modificar una partida, un perfil o sus opciones requiere autorizacion explicita.

## Preferir un parche distribuible

Project Zomboid y los archivos originales de Workshop deben permanecer intactos.
Implementa una correccion como un mod local dentro de `mods`, con un ID, version,
dependencias, orden de carga e instrucciones en `mod.info` y `README.md`. No
copies una correccion a un JAR del juego como cambio exclusivo de la computadora:
Steam puede restaurar el JAR al verificar integridad y los demas usuarios no
recibiran esa correccion.

Cuando una correccion realmente necesite un archivo externo, manten el respaldo
individual anterior y documenta en esta pagina el destino exacto, el archivo de
origen versionado, la version/hash esperado, los pasos de instalacion y rollback.
No declares la correccion distribuida hasta que el artefacto versionado incluya
los archivos necesarios.

## Distribucion y validacion

Una correccion local no equivale a una version publicada. Primero completa las
comprobaciones locales; despues, Chila valida el mod dentro de Jill. Solo tras esa
confirmacion se agrega una entrada fechada al changelog y se prepara un Release
separado que contenga un ZIP con la carpeta del mod.

## Incidente de Viewpoint del 25 de noviembre de 2026

La caida al construir la escena durante rebusqueda se debio a que Viewpoint llamo
`ForagingArrowCameraProjection.traceFallback`, declarado privado en el JAR local
2.0.147. El arreglo local 2.0.148 lo hace publico y no cambia el JAR del juego ni
los originales de Workshop. La validacion runtime en Jill sigue pendiente.

## Prueba aislada de Inventory Tetris en Jill - 2026-11-26

Se retiro temporalmente solo el ID local ChilaSeda_InventoryTetrisSizeCap_B42
del mods.txt del save activo para comparar transferencias con los originales
de Workshop. INVENTORY_TETRIS y EQUIPMENT_UI_B42 siguen activos. El parche
local proviene de ChilaSeda_InventoryTetrisSizeCap_B42 version 1.4.6.

- Destino: C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_25_11_2026_4PM\mods.txt
- Backup previo: C:\Users\zyxsa\Zomboid\mods\backups\2026-11-26_11-33-26-0600\Saves\Sandbox\Jill_Valantine_25_11_2026_4PM\mods.txt
- SHA-256 previo y del backup: BC2553B9B522A79A36A24E8792E3B2BB7806BA28D620DFE27DD3F59DF94BEA56
- SHA-256 resultante: C05CEA62179F357DCED5699037AB714200F12E0EA2C8EEBC6D003A18D1D1E918

Para aplicar la prueba, iniciar Jill con el archivo resultante y guardar los
registros de la sesion. Para revertirla, cerrar el juego y copiar el backup exacto
al destino. Verificar que VERSION = 1, sean los primeros bytes, que no exista
BOM UTF-8, que INVENTORY_TETRIS y EQUIPMENT_UI_B42 sigan presentes y que
ZeroWeightKeys_B42 permanezca al final.

## Configuracion de Equipment UI y restauracion de Inventory Tetris - 2026-11-26

Se actualizaron la plantilla Jill y el mods.txt del save activo con la variante
EQUIPMENT_UI del Workshop 3682936016, que corresponde a Inventory Tetris. Se
retiro EQUIPMENT_UI_B42; no activar ambas variantes. El Workshop original de
Notloc 2950902979 no aparece en la instalacion/manifest local consultados. Se
restaura ChilaSeda_InventoryTetrisSizeCap_B42 y su organizador de comida local
1.4.7; ORGANIZER_ENABLED=true ofrece de nuevo orden por frescura y calorias.
Contratos locales: 17/17. La sesion de Jill aun debe validar el resultado.

- Plantilla: C:\Users\zyxsa\Zomboid\mods\kits\Zombicidio_Jill_B42\mods.txt
  - Backup: C:\Users\zyxsa\Zomboid\mods\backups\2026-11-26_11-53-34-0600\kits\Zombicidio_Jill_B42\mods.txt
  - SHA-256 previo/backup: D4CDDE2C845F0D24C132478F294A873956B1553511E93E67D5EE6BF3F748A805
  - SHA-256 resultante: 4A96ABDE46F68F34EBF63550F235A41A1171DFA8209DCD65C3A4DCA665ABCF7B
- Save: C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_25_11_2026_4PM\mods.txt
  - Backup: C:\Users\zyxsa\Zomboid\mods\backups\2026-11-26_11-53-34-0600\Saves\Sandbox\Jill_Valantine_25_11_2026_4PM\mods.txt
  - SHA-256 previo/backup: C05CEA62179F357DCED5699037AB714200F12E0EA2C8EEBC6D003A18D1D1E918
  - SHA-256 resultante: F63941F87050D21536FF09AC0A34AA5D908D89172D30A68A9DA347033AD816AB

Para revertir, cierra Jill y copia el backup de cada archivo sobre su destino.
Comprueba que VERSION = 1, sean los primeros bytes, que no haya BOM UTF-8 y
que INVENTORY_TETRIS, EQUIPMENT_UI, ChilaSeda_InventoryTetrisSizeCap_B42
y ZeroWeightKeys_B42 permanezcan en el orden esperado. El ID local
ChilaSeda_InventoryTetrisSizeCap_B42 debe quedar tras Inventory Tetris y
Equipment UI.
## Prueba temporal sin Inventory Tetris en Jill - 2026-11-26

Para aislar los drops al equipar bolsas, con Project Zomboid cerrado se retiraron
solo INVENTORY_TETRIS (Workshop 3775513231) y su parche requerido
ChilaSeda_InventoryTetrisSizeCap_B42 (version 1.4.8) del mods.txt del save activo.
No se modifico la plantilla del kit ni las suscripciones de Workshop.

- Destino: C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_25_11_2026_4PM\mods.txt
- Backup: C:\Users\zyxsa\Zomboid\mods\backups\2026-11-26_13-50-19--0600\Saves\Sandbox\Jill_Valantine_25_11_2026_4PM\mods.txt
- SHA-256 previo y backup: 284040C4C94240A14BBC68CBF98846398B76AF1EE729D6FD1C7303C1ED7E882D
- SHA-256 resultante: BB3242D2A1A1426CDF439BF3608AE1C6CC952641F12D4EAB4E56D9B9F81EFC66

Para probar, inicia Jill con el mods.txt resultante y verifica si una cartera o
cangurera se puede equipar y llenar sin caer al piso. Para revertir, cierra el
juego y copia el backup exacto al destino. Verifica SHA-256
284040C4C94240A14BBC68CBF98846398B76AF1EE729D6FD1C7303C1ED7E882D,
VERSION = 1, al inicio, UTF-8 sin BOM, INVENTORY_TETRIS y
ChilaSeda_InventoryTetrisSizeCap_B42 restaurados, y ZeroWeightKeys_B42 al final.
La prueba runtime sigue pendiente.

## Mods de Workshop agregados a la partida Jill - 2026-11-26

A solicitud de Chila se modifico solo el `mods.txt` del save activo
`Jill_Valantine_26_11_2026_2PM`; la plantilla del kit no se cambio. Los cinco
mods ya estaban descargados. Sunshi's Cooler System contiene dos IDs, y para
Project Zomboid 42.22.2 se activo solo `LVGGSunshiCS` (versionMin 42.22), no el
ID legado `SunshiCS` (versionMin 42.20). Tambien se activaron
`JullesPortableLadders`, `GetInTheDamnCar`, `TerziMasasi` y `GrapplingRope`.
Los mods se colocaron antes del bloque local; esto deja GetInTheDamnCar antes
del parche Viewpoint que consulta sus modulos. Sus `mod.info` no declaran
dependencias `require` ni restricciones `loadModAfter`.

- Workshop: 3682702613, 3836958908, 3802614552, 3841859057 y 3842199842.
- Destino: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_26_11_2026_2PM\mods.txt`.
- Backup: `C:\Users\zyxsa\Zomboid\mods\backups\2026-11-26_15-40-23-0600\Saves\Sandbox\Jill_Valantine_26_11_2026_2PM\mods.txt`.
- SHA-256 original y backup: `BB3242D2A1A1426CDF439BF3608AE1C6CC952641F12D4EAB4E56D9B9F81EFC66`.
- SHA-256 resultante: `5CBA7D811ABB40AD6D8A7C29F1C30DB247BEBA2EEFE1145CFC4DC42A324027A5`.

El archivo resultante conserva `VERSION = 1,` al inicio, UTF-8 sin BOM y
`ZeroWeightKeys_B42` como ultima entrada. Para revertir, cierra Project Zomboid,
copia el backup sobre el destino y verifica el SHA-256 original, el encabezado,
la ausencia de BOM y que `ZeroWeightKeys_B42` vuelva a quedar al final. La nueva
carga y el comportamiento de los mods aun requieren validacion en Jill.

## Inventory Tetris pausado en Jill por auto-drop al vestir mochilas - 2026-11-26

La traza `Logs/2026-11-26_13-27_DebugLog.txt` registra que
`Base.Bag_Satchel` y `KnoxPacks.KP_Bag_FieldRuck` completan Vestir con
`result=true`, pero `GridAutoDropSystem` las manda al suelo con
`unpositioned-no-grid-fit`; despues `item:isEquipped` aparece como false. Chila
confirmo que, al desactivar Inventory Tetris, pudo equipar todos los objetos.
La causa confirmada es el auto-drop por falta de espacio en las rejillas de
Inventory Tetris, no una restriccion de peso.

El workaround actual deja `INVENTORY_TETRIS` y
`ChilaSeda_InventoryTetrisSizeCap_B42` apagados en el save activo
`Jill_Valantine_26_11_2026_2PM`; ambos siguen en la plantilla del kit. El parche
local Size Cap 1.4.9 protege la ropa equipada antes de llamar al drop original,
consultando `IsoGameCharacter.isEquippedClothing` y `WornItems.contains`; sus
contratos y suite local pasan 19/19, pero aun falta validarlo en Jill. Mantener
el workaround durante la carga actual de prueba. Cuando esa sesion termine, se
puede hacer una carga aislada con Inventory Tetris y Size Cap 1.4.9 activados,
con un respaldo nuevo del save antes de editar su `mods.txt`.

## AnimalRemasterApproved opcional con AnimalBalance activo en Jill - 2026-11-27

A solicitud de Chila se retiro solo el mod Workshop `AnimalRemasterApproved`
(item 3819478254, version instalada 1.0.11) del `mods.txt` del save activo
`Jill_Valantine_26_11_2026_2PM`. `ChilaSeda_AnimalBalance_B42` 2.3.8 permanece
activo y ya no declara RRAR en `require`; RRAR sigue en `loadModAfter` como orden
opcional. No se cambio la plantilla, las suscripciones de Workshop ni otros IDs.

- Destino: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_26_11_2026_2PM\mods.txt`.
- Backup: `C:\Users\zyxsa\Zomboid\mods\backups\2026-11-27_10-38-23-0600\Saves\Sandbox\Jill_Valantine_26_11_2026_2PM\mods.txt`.
- SHA-256 original/backup: `5785AA91E955F59664F57D2533B73C3180044FEC5A05AAC5C98DD166A435EFDC`.
- SHA-256 resultante: `5448AFA8FC8FF03CD3083B6F67F5542E6E2DB30CFD94251F5A6575928DFF77CD`.

La comprobacion por bytes confirma que el resultado es el backup menos la unica
linea `mod = AnimalRemasterApproved,`. Conserva `VERSION = 1,` como primeros
bytes, UTF-8 sin BOM, una entrada `ChilaSeda_AnimalBalance_B42` y
`ZeroWeightKeys_B42` al final. Los contratos locales de AnimalBalance pasan
14/14. Para instalar otra vez esta configuracion, con Jill cerrada, conserva el
mod local 2.3.8 activo y deja ausente solo el ID `AnimalRemasterApproved`. Para
revertir, cierra Project Zomboid, copia el backup sobre el destino y verifica
que su SHA-256 vuelva a ser
`5785AA91E955F59664F57D2533B73C3180044FEC5A05AAC5C98DD166A435EFDC`, el
encabezado y la ausencia de BOM. La retirada evita cargar el modelo de ganso de
RRAR; no repara ese modelo.

## Parche de nivel de zanjas Moats en Jill - 2026-11-27

Se agrego solo el ID local `ChilaSeda_MoatsFillLevel_B42` 0.1.1 al save activo `Jill_Valantine_26_11_2026_2PM`. El parche se inserto despues de `ChilaSeda_Fix_Viewpoint_B42`; sus dependencias MoatsB42, Viewpoint y el fix estaban activos. Viewpoint Workshop 3809306528 declara 0.1.7 y Moats Workshop 3550032314 declara 1.7. No se cambio la plantilla ni archivos de Workshop.

- Destino: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_26_11_2026_2PM\mods.txt`.
- Backup: `C:\Users\zyxsa\Zomboid\mods\backups\2026-11-27_10-58-26-0600\Saves\Sandbox\Jill_Valantine_26_11_2026_2PM\mods.txt`.
- SHA-256 original/backup: `5448AFA8FC8FF03CD3083B6F67F5542E6E2DB30CFD94251F5A6575928DFF77CD`.
- SHA-256 resultante: `3452DEB7360E65845B4DB414E6204D4B71232FC893EA59F7D449224F099D81C8`.

El unico cambio en el perfil fue insertar el ID del parche despues de Viewpoint Fix. Se comprobo el encabezado `VERSION = 1,`, UTF-8 sin BOM, dependencias antes del parche y `ZeroWeightKeys_B42` como ultimo mod. Para revertir, con Project Zomboid cerrado, copia el backup sobre el destino y confirma que el SHA-256 regrese al valor original. El contrato local pasa 1/1; el valor visible y su tooltip siguen pendientes de validacion en Jill.

## View3dfix y Visible Loot en Jill - 2026-11-28

A solicitud de Chila se agregaron `View3dfix` y `ViewpointVisibleLoot` al
`mods.txt` del save activo `Jill_Valantine_28_11_2026_2PM`. Viewpoint Workshop
3809306528 instalado declara version 0.1.7, compatible con Build 42.22.
`View3dfix` Workshop 3824199038 instalado declara version 0.0.1,
`versionMin=42.21` y `require=Viewpoint`. `ViewpointVisibleLoot` Workshop
3818189653 instalado declara version 1.6.8, `versionMin=42.21`,
`require=Viewpoint` y `loadModAfter=PZVoxelStudioViewpoint`.

Los nuevos IDs quedaron en este orden despues de las dependencias de Viewpoint:
`Viewpoint`, `PZVoxelStudioViewpoint`, `ViewpointVisibleLoot`, `View3dfix`.
`VisibleLootRealGlass` es opcional y no se agrego. Para usarlo en juego,
habilitar los modelos de View3dfix desde las opciones de Viewpoint y activar una
vez el recurso `Viewpoint - Visible Loot` en Graphics > Resource Packs.

- Destino: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_28_11_2026_2PM\mods.txt`.
- Backup: `C:\Users\zyxsa\Zomboid\mods\backups\2026-11-28_16-02-59-0600\Saves\Sandbox\Jill_Valantine_28_11_2026_2PM\mods.txt`.
- SHA-256 original y backup: `3452DEB7360E65845B4DB414E6204D4B71232FC893EA59F7D449224F099D81C8`.
- SHA-256 resultante: `A70CABEF2F1C94B3BBCC182AC858A04EE26046D297EF550DC7CF6B2517E74FE2`.

El archivo conserva `VERSION = 1,` como primeros bytes, UTF-8 sin BOM y
`ZeroWeightKeys_B42` como ultima entrada. Para revertir, cierra Project Zomboid,
copia el backup sobre el destino y verifica que el SHA-256 vuelva al valor
original, que el encabezado siga intacto, que no haya BOM y que
`ZeroWeightKeys_B42` quede al final. La carga del juego y la activacion de ambos
recursos en las opciones de Viewpoint se verifican en Jill.
## Overlay OBS Zombicidio: incrementos de progreso - 2026-11-30

Estado: instalado en el destino OBS autorizado. El HTML no tenia una version declarada. Durante la preparacion, el progreso de "A puro empujon" cambio de 27 a 31; se conservo ese dato en el archivo preparado.

La fuente actual es `D:\Archivos\Stream\BackupsOBS\RecursosOBSStream\OverlayChilaSedaZombicidio.html`, SHA-256 `5A06F407A70165F21559F811D2C391F7F37E91B74161F134A8C90E5AA8AECA64`. La revision `progress-steps-2026-11-30-01` muestra todos los incrementos en tarjetas consecutivas con el nombre del desafio y campos `ANTES`, `SUMA` y `AHORA`; reemplaza el resumen que mostraba dos y ocultaba el resto como `+ mas`. Cada tarjeta dura 7 segundos. `node --check` del JavaScript embebido paso. El HTML copiado tuvo SHA-256 `C0932FEC345EB80504722377829D95C2E87421F4F47D107250E9728E42A5342D`; despues, Chila actualizo el progreso de "A puro empujon" a `32/110 bajas` sin quitar la revision visual. El archivo actual tiene SHA-256 `697C252539C99C0FAF1DD0843CE1B073D999B6AE055C53C15979D5B2BB8C969C`.

- Backup previo a la revision: `C:\Users\zyxsa\Zomboid\mods\backups\2026-11-30_19-27-10-0600\D\Archivos\Stream\BackupsOBS\RecursosOBSStream\OverlayChilaSedaZombicidio.html`.
- SHA-256 de la fuente y backup: `5A06F407A70165F21559F811D2C391F7F37E91B74161F134A8C90E5AA8AECA64`.
- Se conserva tambien el primer backup, de antes del avance 27 -> 31: `C:\Users\zyxsa\Zomboid\mods\backups\2026-11-30_19-20-16-0600\D\Archivos\Stream\BackupsOBS\RecursosOBSStream\OverlayChilaSedaZombicidio.html`, SHA-256 `8CD87BFB7626CBCF946F010836B565D6723F1DF7314E5E8944D3DF4FCD3E6145`.
- Archivo preparado: `C:\Users\zyxsa\Zomboid\mods\.tmp\OverlayChilaSedaZombicidio.review.html`.
- Destino autorizado: `D:\Archivos\Stream\BackupsOBS\RecursosOBSStream\OverlayChilaSedaZombicidio.html`.

El destino se verifico antes de copiar y el hash del archivo instalado coincidio con la revision preparada. Para revertir solo la revision visual, restaura el backup de 19:27 (hash `5A06F407A70165F21559F811D2C391F7F37E91B74161F134A8C90E5AA8AECA64`) y vuelve a poner el progreso de "A puro empujon" en `32/110 bajas`, que Chila actualizo despues. El preview visual quedo bloqueado: Computer Use devolvio `Computer Use native pipe is unavailable` dos veces y repitio el error tras reiniciar.
### Revision 02 preparada: duracion de suma y tarjeta

Instalada en el destino autorizado. Revision `progress-steps-2026-11-30-02`, basada en la fuente actual SHA-256 `1E132D5AAE60848276017934F787CB82E71D1BA05F9AB1D4A4C5FF941CFF2E8F` y conserva el avance `32/110` de "A puro empujon". La tarjeta dura 15 segundos; la suma y el resultado permanecen visibles durante todo ese tiempo, y `=` tiene visibilidad explicita. Se quito el timer de 2.3 segundos que borraba la clase de animacion antes de ocultar la tarjeta. `node --check` pasa. HTML instalado y verificado en el destino: SHA-256 `856082C906376869F241F16BEB1A8CB97ABAF7B951FCAF003F150D599E3FE5F9`. Conserva `32/110` para "A puro empujon".

Backup previo: `C:\Users\zyxsa\Zomboid\mods\backups\2026-11-30_19-39-12-0600\D\Archivos\Stream\BackupsOBS\RecursosOBSStream\OverlayChilaSedaZombicidio.html`, SHA-256 `1E132D5AAE60848276017934F787CB82E71D1BA05F9AB1D4A4C5FF941CFF2E8F`. Destino: `D:\Archivos\Stream\BackupsOBS\RecursosOBSStream\OverlayChilaSedaZombicidio.html`. La copia se verifico: hash destino igual al esperado. Para revertir, restaurar ese backup; conserva `32/110`.

## Retos 09 y 23 del overlay - 2026-12-01

Estado: instalado en el destino OBS autorizado. El archivo fuente no declara version. SHA-256 instalado `81475BDCE39687A0C246EB57477FBAF7A87A461607165D95217DCD3F34AF9CA1`.

El reto 09 `Rescate sobre ruedas` permite que Chila elija la variante al asignarlo: reparar, abastecer y conducir un vehiculo averiado fuera de la zona; o recuperar un trailer, engancharlo y remolcarlo fuera. Se migraron las tres asignaciones sin progreso (`Pierre rosario`, `N i`, `Oscar Emanuel Sifu`) a `0/1 rescate`. El reto 23 ahora ofrece tres rutas: lanza con punta de cuchillo, punta de piedra tallada, o ambas; cada tipo requiere 5 bajas y el objetivo puede crecer en incrementos de 2 hasta 9 por tipo. Todas requieren obtener comida y ramas con Trees Have Loot y salir del bosque con vida.

`node --check` del JavaScript embebido pasa. La revision estructural confirma que no quedan referencias al reto de bombero, hay tres filas activas migradas, ambas variantes de rescate estan presentes y el HTML final no tiene BOM UTF-8.

- Destino: `D:\Archivos\Stream\BackupsOBS\RecursosOBSStream\OverlayChilaSedaZombicidio.html`.
- Backup previo: `C:\Users\zyxsa\Zomboid\mods\backups\2026-12-01_14-38-45-0600\D\Archivos\Stream\BackupsOBS\RecursosOBSStream\OverlayChilaSedaZombicidio.html`.
- SHA-256 del original y backup: `A06207C21F6DE694CD9A5416CD95C3DF84978911DAEAED3D1C0D0A817D299C04`.
- SHA-256 instalado: `81475BDCE39687A0C246EB57477FBAF7A87A461607165D95217DCD3F34AF9CA1`.

Para revertir, restaura el backup sobre el destino si no hubo cambios posteriores en el overlay y verifica que el SHA-256 vuelva al original. Antes de reemplazar cualquier edicion posterior, conserva y combina sus cambios de estado.

## Parche WayMoreCars para huesos de animacion - 2026-12-01

El mod local `ChilaSeda_Fix_WayMoreCars_B42` version `0.1.0` reemplaza dos FBX de la carpeta B42 de `WayMoreCars` (Workshop 3520758551): `Bob_ClimbCar_Pickup_Left.fbx` y `Bob_ClimbCar_Pickup_Right.fbx`. La copia local elimina las curvas dirigidas a 23 huesos auxiliares que el esqueleto de Project Zomboid no reconoce; preserva los 60 nodos `Model`, la malla, los deformadores y las curvas de los huesos principales. El Workshop permanece intacto. El `mod.info` declara `loadModAfter=WayMoreCars`.

La fuente original no declara `modversion`. Los SHA-256 de los FBX fuente son `654C9A55612A07FC67FA89B80CC6737BBE889F1D11EBB8528D2FDF3EFFF2AF35` (Left) y `7DA08FA5A6468831097D3BACCBEB3FDF26AF14361E788E8DFB0FEE5F3756CD8D` (Right). El contrato FBX pasa 2/2 y la traza Lua compila con Kahlua. La validacion de inicio y de `DebugLog` en Jill sigue pendiente; no tratar los avisos como resueltos hasta esa confirmacion.

El ID `ChilaSeda_Fix_WayMoreCars_B42` se agrego despues de los mods de terceros y antes de `ZeroWeightKeys_B42` en estas listas:

- Plantilla: `C:\Users\zyxsa\Zomboid\mods\kits\Zombicidio_Jill_B42\mods.txt`; resultado SHA-256 `EC58170714FC46D72061B4C89BE15C20AD721726E270C9B85ED641036C6FF076`.
- Save activo: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_30_11_2026_4PM\mods.txt`; resultado SHA-256 `E4FE9F4ABE705E4A8A907B993BD356B885142B7C568FDD7010A319D1EDD1BD8F`.

Ambas listas conservan `VERSION = 1,` como primeros bytes, estan en UTF-8 sin BOM, mantienen `WayMoreCars` antes del parche y `ZeroWeightKeys_B42` como ultima entrada. Para desactivar el parche, quita su ID de ambas listas. Los backups previos son `backups/2026-12-01_15-46-47-0600/mods/kits/Zombicidio_Jill_B42/mods.txt` (SHA-256 `F30ECE086A88145CC8340ED621F5A3333D19D62F7CB17EAE38C1D40CAED40A1C`) y `backups/2026-12-01_15-46-47-0600/Saves/Sandbox/Jill_Valantine_30_11_2026_4PM/mods.txt` (SHA-256 `1DEC863567E84883E395DEACCDD7FDE5D1DF97A4527FDA19D7F8DA060A37580C`). Si no hubo cambios posteriores en esas listas, tambien puedes restaurar los backups; verifica encabezado, BOM y orden tras revertir.

## Sincronizacion de contadores y reloj de Jill - 2026-12-02

El mod local `ChilaSeda_Fix_StatsWidgetsSync_B42` 1.0.0 integra `WKCS_UI` (Workshop 3674605106, version 1.0.0) y `SurvivorBriefing` (Workshop 3808944882, version 1.13.0). Coloca el parche despues de ambos en `mods.txt`; `ZeroWeightKeys_B42` debe seguir al final. El parche alinea el contador WKCS con `player:getZombieKills()` y actualiza en pantalla el reloj de la tarjeta Cyberpunk mediante `Card:liveClock()`. No cambia Workshop. El contador 48 del icono de lesiones es una metrica distinta y debe permanecer como lesiones.

Activacion realizada en:

- Plantilla: `C:\Users\zyxsa\Zomboid\mods\kits\Zombicidio_Jill_B42\mods.txt`.
- Save: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_2_12_2026_4PM\mods.txt`.

Backups previos verificados y hashes resultantes:

- Plantilla backup `backups/2026-12-02_16-38-09-0600/mods/kits/Zombicidio_Jill_B42/mods.txt`, SHA-256 previo/backup `C39B2C1920441857E1650924D6B9B7CEC2CEEA1BB8837878146E84F30AB5E376`; resultado `D4ABF37F234158D5CFF9504DA02DB44BD4D1E7E8AAFE2918A6A4426228D6563B`.
- Save backup `backups/2026-12-02_16-38-09-0600/Saves/Sandbox/Jill_Valantine_2_12_2026_4PM/mods.txt`, SHA-256 previo/backup `69B749D366B0DBFC034C0A2DC1013A5FE0C13DA64114281FC18940C67349BC59`; resultado `24820A5FC5B0C160BA80551A151F14082E2EB60C0D5B10628021B6882142A3A0`.

Ambas listas conservan UTF-8 sin BOM, `VERSION = 1,` como primeros bytes, el parche despues de sus dependencias y `ZeroWeightKeys_B42` al final. Para revertir, quita `ChilaSeda_Fix_StatsWidgetsSync_B42` de ambas listas. Se pueden restaurar los backups exactos solo si no hubo ediciones posteriores; luego verifica encabezado, BOM, duplicados y orden. Requiere iniciar un proceso nuevo de Jill para cargar el parche.

## Sonido de vida perdida del overlay Zombicidio - 2026-12-03

El HTML autorizado `D:\Archivos\Stream\BackupsOBS\RecursosOBSStream\OverlayChilaSedaZombicidio.html` usa el sonido MyInstants `FAIL SOUND MEME` (pagina: https://www.myinstants.com/en/instant/fail-sound-meme-1336/; archivo servido: https://www.myinstants.com/media/sounds/fail-sound-effect.mp3) cuando el estado `bajoVida` activa el sonido existente `sonidoVidaPerdida`. Si el audio remoto falla, se conserva como fallback `super-mario-world-game-over-82.mp3`.

La sintaxis del JavaScript embebido pasa `node --check`. Hash instalado: `A0401F2BD365930266BAB5BE2E957A2DCDB14AD0CF5CF8603A68385E55A3E0ED`. Backup previo y verificado: `C:\Users\zyxsa\Zomboid\mods\backups\2026-12-03_18-13-05-0600\D\Archivos\Stream\BackupsOBS\RecursosOBSStream\OverlayChilaSedaZombicidio.html`, SHA-256 `E18389FE04864EA4B042307F2B93BB339B5FB125B1DA70F8ADD649BD80E59186`.

Para revertir, con el overlay cerrado, copia el backup sobre el destino y comprueba que el hash vuelva al original. Recarga la fuente Browser en OBS para cargar el nuevo HTML. La reproduccion en runtime sigue pendiente de confirmacion.
## Parche de menu Edificio en Jill - 2026-12-04

Se activo `ChilaSeda_Fix_BuildingMenu_B42_Vanilla` version `0.1.0` en el save `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_3_12_2026_5PM\mods.txt`. El parche local fuerza el refresco de requisitos al moverse y ordena las recetas por `LastUsed`. En `mods.txt` queda despues de los mods locales y antes de `ZeroWeightKeys_B42`. Su contrato Node/Kahlua pasa 4/4; la carga y el comportamiento en juego siguen pendientes de Chila.

Antes de editar, se respaldo el destino en `backups/2026-12-04_11-54-32-0600/Saves/Sandbox/Jill_Valantine_3_12_2026_5PM/mods.txt`. SHA-256 original/backup: `0A04093D18FF29987B248FA20C7A47DA8FDCBD3ED295888B7DEB96E3A360A1C4`. SHA-256 instalado: `394C2115EB7CA8F56C07E89788C50CA07E3D50B3B3E4504F1C589A1A6EDCAC37`. El archivo conserva `VERSION = 1,`, UTF-8 sin BOM y no tiene IDs duplicados.

Para cargarlo, inicia un proceso nuevo de Project Zomboid. Para revertir, con el juego cerrado y solo si `mods.txt` no recibio cambios posteriores, restaura el backup sobre el destino y verifica que su SHA-256 vuelva a `0A04093D18FF29987B248FA20C7A47DA8FDCBD3ED295888B7DEB96E3A360A1C4`; comprueba tambien encabezado, BOM e IDs.

## Rediseño del overlay informativo de Project Zomboid - 2026-12-07

Se actualizo `OverlayProjectZomboidInfo.html` en `D:\Archivos\Stream\BackupsOBS\RecursosOBSStream\OverlayProjectZomboidInfo.html` con una tarjeta oscura translucida, logotipo grande con silueta y tipografia ampliada inspirados en la pantalla de pausa `codex-clipboard-u4SlED.png`. Se conservaron la configuracion externa, los eventos de visibilidad/activacion de OBS y el temporizador de 30 segundos. SHA-256 instalado: `DEFC2FADA007AA83E6763650E02DB1536BB6BEAB33C5992C0AC21EC14018809C`. La configuracion `OverlayProjectZomboidInfo.config.js` no cambio y conserva el SHA-256 `4F64F42B5CBCF9F5238898AFEA2014E868EAE8D5A825BEED34D0CA661EBF4C29`.

Antes de instalar se respaldaron y verificaron el HTML y la configuracion en `C:\Users\zyxsa\Zomboid\mods\backups\2026-12-07_16-21-13-0600\D\Archivos\Stream\BackupsOBS\RecursosOBSStream\`. El HTML previo tiene SHA-256 `762D9D33FDA1BC71A23A31143F6E115F13A52270B780DD1FE5153C2C47D82174` y la configuracion `4F64F42B5CBCF9F5238898AFEA2014E868EAE8D5A825BEED34D0CA661EBF4C29`.

Para desplegar de nuevo, copia `C:\Users\zyxsa\Zomboid\mods\OverlayProjectZomboidInfo.html` al destino anterior y verifica el SHA-256 instalado. Para revertir, restaura el HTML del backup indicado sobre el destino solo si no hubo ediciones posteriores; verifica que el hash vuelva al original. La configuracion no necesita restaurarse. En OBS, actualiza la fuente Browser local para cargar el archivo.
