# Viewpoint - 3D RVs en Jill

Estado registrado: 2026-12-12. La ficha de Workshop 3820158673 declara Build 42.22, Nomad 0.9.3 y Dale 0.2.3; sigue marcada WIP. Exige DeadWorks Vehicle Framework 1.0.5, ZombieBuddy, Viewpoint y 6301 3D Models for Viewpoint. La pagina advierte que convertir un RV al cargarlo es irreversible y que si falta el framework puede quedar convertido en un auto normal. Comentarios recientes de Steam reportan problemas, asi que la configuracion no implica validacion runtime.

## Perfil configurado

Save: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_11_12_2026_11AM\mods.txt`.

Despues de `PZVoxelStudioViewpoint`, el orden es `DeadWorksVehicleFramework`, `DeadWorksNomadRV`, `DeadWorksDaleRV`. El save conserva `VERSION = 1,`, UTF-8 sin BOM, IDs unicos y `ZeroWeightKeys_B42` al final. SHA-256 del save configurado: `07F61898BBB5E8FD075AFF6943A82AC99CF2A186449150FCD2F97E96F4B293B5`.

La plantilla `kits/Zombicidio_Jill_B42/mods.txt` tiene el mismo bloque. SHA-256 actual: `DA7F1AC7A2B70664B37897E30C5CBC37508E942F393E23A9D70E374CDC7C1270`.

## Dependencia y compatibilidad

DeadWorks Vehicle Framework, Workshop 3825724093, ya se descargo en `steamapps/workshop/content/108600/3825724093`; `appworkshop_108600.acf` registra el item y `42/mod.info` declara `versionMin=42.22`, ID `DeadWorksVehicleFramework` y requisito de ZombieBuddy, Viewpoint y PZVoxelStudioViewpoint. Steam registra el archivo como instalado. Los originales Workshop no se modificaron. No se agregaron los otros candidatos: Workstations Overhaul (3828755546) tiene reportes de modelos ausentes con Viewpoint 0.1.7; Vanilla Steering (3835182791) tiene reportes de incompatibilidad con el Viewpoint nuevo e interiores; Railings 3D (3825682908) presenta descripcion ambigua entre 0.1.7 y 0.1.6.1 y un reporte de fallo; Fletcher bridge (3813857786) no declara Build 42.22/Viewpoint 0.1.7 y sus IDs no estan en Jill.

## Backup, instalacion y rollback

Antes de la edicion, la plantilla se respaldo en `backups/2026-12-12_11-39-24-0600/mods/kits/Zombicidio_Jill_B42/mods.txt`; SHA-256 original y backup: `6D6A6F0373FD09F02C775F4A81119DE27C9C859E9F065D801E9857F199EA9F51`. El save pre-edicion se respaldo en `backups/2026-12-12_11-39-24-0600/Saves/Sandbox/Jill_Valantine_10_12_2026_7PM/mods.txt`; SHA-256 original y backup: `93B873B7F3C7BF1350E7A8CBDED8B5B08E340D9C5958D6C7177C093500CEBA4D`. La carpeta del save fue renombrada posteriormente a `Jill_Valantine_11_12_2026_11AM`; el contenido configurado conserva la misma edicion.

El item 3825724093 ya esta instalado: su carpeta contiene `42/mod.info` y el manifiesto `appworkshop_108600.acf` lo registra. No cambiar archivos Workshop. Para revertir, con el juego cerrado y solo si no hubo cambios posteriores, restaurar ambos backups a sus rutas destino; volver a comprobar SHA-256, UTF-8 sin BOM, encabezado y orden de `ZeroWeightKeys_B42`. Si el save cambio despues, quitar solo `DeadWorksVehicleFramework`, `DeadWorksNomadRV` y `DeadWorksDaleRV` de su bloque en vez de sobrescribir el save completo.
## Correccion de la lista general de Sandbox

El 2026-12-12 se comprobo que el archivo `C:\Users\zyxsa\Zomboid\Saves\Sandbox\mods.txt` no tenia los tres IDs del paquete, aunque el `mods.txt` del save nombrado y la plantilla Jill si los tenian. Se agregaron `DeadWorksVehicleFramework`, `DeadWorksNomadRV` y `DeadWorksDaleRV` despues de `PZVoxelStudioViewpoint`. Backup previo: `backups/2026-12-12_13-34-53-0600/Saves/Sandbox/mods.txt`, SHA-256 original/backup `503B8DC7ACB13F26DE763F1114B7E66B84B6CE935FD1182318040E34C4AE7327`; resultado `C06261D0A6111EA458BA47CBAF08F5FBB04878C87A5747A602582DB5C609142D`. El archivo se valido UTF-8 sin BOM, encabezado `VERSION = 1,`, IDs unicos y `ZeroWeightKeys_B42` al final.

Para deshacer solo este cambio, si el archivo no tuvo ediciones posteriores, restaura el backup a `C:\Users\zyxsa\Zomboid\Saves\Sandbox\mods.txt` y verifica su SHA-256, encabezado y ausencia de BOM. El save nombrado ya tenia los tres IDs y no se altero en esta correccion. La descarga del Framework termino y se confirmo en el directorio Workshop y su manifiesto. La primera carga de Jill despues de estas correcciones aun no esta confirmada; comprobar solo que abra el save, sin entrar ni conducir los RVs.
