# Activacion de Vehicles HD en Jill

El 2026-12-19 se agrego Workshop 3828762413, `VehiclesHD`, al save `Jill_Valantine_19_12_2026_2PM`. El `mod.info` instalado declara `Vehicles HD`, version 1.0.0, `versionMin=42.21`, y contenido visual client-side. Recomienda `Options > Display > Vehicle Texture Size` en 2048. No se modificaron los archivos originales de Workshop.

## Archivo del save

- Ruta: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_19_12_2026_2PM\mods.txt`
- Backup previo: `backups/2026-12-19_14-54-35-0600/Saves/Sandbox/Jill_Valantine_19_12_2026_2PM/mods.txt`
- SHA-256 previo y backup verificado: `122386746E470F252506BBB90CF0136FB02BF9AB0F5C138002A30892D9138075`
- SHA-256 resultante: `90F10719832160E7C079363A8CF7325E7DE06AB390E2952C1E297AACAD2EB88C`
- El ID se inserto al inicio del bloque de mods locales, despues de los mods de terceros. Se verificaron encabezado literal `VERSION = 1,`, UTF-8 sin BOM, IDs unicos y `ZeroWeightKeys_B42` final.

## Reversa y validacion

Para retirar el mod, elimina `mod = VehiclesHD,` del archivo indicado. Para revertir todo el cambio de esta iteracion, restaura el backup listado arriba. En una carga completa de Jill, revisar que los vehiculos vanilla muestren las texturas/modelos y inspeccionar `console.txt` y `DebugLog.txt` al cerrar.
