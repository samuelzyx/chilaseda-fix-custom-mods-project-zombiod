# Activacion de Animal Remaster en Jill

Para que el parche local del ganso canadiense pueda cargar sus definiciones, el save Jill debe activar el mod Workshop `AnimalRemasterApproved` (Workshop 3819478254). La plantilla `kits/Zombicidio_Jill_B42/mods.txt` ya contenia esta dependencia; el save activo `Jill_Valantine_19_12_2026_2PM` no.

## Cambio instalado

- Destino: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_19_12_2026_2PM\mods.txt`
- Fuente: `J:\SteamLibrary\steamapps\workshop\content\108600\3819478254\mods\RRAR\42\mod.info`
- Mod ID: `AnimalRemasterApproved`; version instalada: `1.0.11`.
- Se agrego una sola linea `mod = AnimalRemasterApproved,` antes del bloque de mods locales. `ChilaSeda_Fix_Viewpoint_B42` ya estaba activo y su `mod.info` carga despues de `AnimalRemasterApproved`.
- El archivo conserva `VERSION = 1,` al inicio, UTF-8 sin BOM, IDs unicos y `ZeroWeightKeys_B42` como ultima entrada.
- No se modifico el Workshop original ni la plantilla Jill.

## Respaldo y comprobacion

- Backup: `C:\Users\zyxsa\Zomboid\mods\backups\2026-12-19_18-10-46--0600\Saves\Sandbox\Jill_Valantine_19_12_2026_2PM\mods.txt`
- SHA-256 original y backup: `89E37694B8A0CE8282DB9DD5F716209E9AE711EEE515DC6A725958CB4E84F9B0`
- SHA-256 despues del cambio: `728E8891ABFF85F89F9B6DFB3DF0DAF55870D367105B7BF48925004DFAD026D0`
- El cotejo textual confirma que el unico cambio contra el backup es la linea de `AnimalRemasterApproved`.

## Rollback

Con Project Zomboid cerrado, si el destino no tuvo cambios posteriores, restaura el backup exacto a la ruta del save. Si el save avanzo, elimina unicamente la linea `mod = AnimalRemasterApproved,` agregada antes de los mods locales. En cualquier caso comprueba el encabezado `VERSION = 1,`, que no haya BOM, que los IDs no esten duplicados y que `ZeroWeightKeys_B42` siga al final.
