# Activacion de Clothes HD y Detailed Vanilla Models Part 1 en Jill

El 2026-12-19 se agregaron dos mods solicitados al save `Jill_Valantine_19_12_2026_2PM`:

- Workshop 3825705636, `ClothesHD` 1.0.1, `versionMin=42.0`. El paquete local cambia texturas de ropa; la pagina de Steam actualmente indica que el item fue retirado y es incompatible. Mantener este aviso como riesgo de la siguiente carga.
- Workshop 3825976597, `DetailedModels` 2.2.1, `versionMin=42.21`, Part 1: luces y mochilas. El paquete tambien contiene `DetailedModelsALICE` 2.1.1 como addon opcional; ese ID no fue activado. `VanillaGearExpanded` no esta activo en este perfil, por lo que no hay objetivo presente para su orden relativo `loadModAfter`/`loadModBefore`; ninguno de estos mods declara `require` duro de VGE.

Ambos IDs se insertaron antes del bloque de mods locales. El archivo final conserva `VERSION = 1,`, UTF-8 sin BOM, IDs unicos y `ZeroWeightKeys_B42` como ultima entrada.

## Archivo, backup y rollback

- Save: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_19_12_2026_2PM\mods.txt`
- Backup previo: `backups/2026-12-19_15-12-11-0600/Saves/Sandbox/Jill_Valantine_19_12_2026_2PM/mods.txt`
- SHA-256 previo y backup verificado: `90F10719832160E7C079363A8CF7325E7DE06AB390E2952C1E297AACAD2EB88C`
- SHA-256 resultante: `0190D4C706C91E5CD350F9E0DC6AEAD1AEB0FDC70D3E43664AA57379AE9E627F`
- Para revertir estos dos mods y conservar VehiclesHD, restaura el backup listado arriba con Project Zomboid cerrado.

La siguiente carga completa de Jill debe comprobar texturas de ropa, modelos de luces y mochilas, el aviso/incompatibilidad de Clothes HD y posibles conflictos visuales. Al cerrar, revisar Error Magnifier, `console.txt` y `DebugLog.txt`.
