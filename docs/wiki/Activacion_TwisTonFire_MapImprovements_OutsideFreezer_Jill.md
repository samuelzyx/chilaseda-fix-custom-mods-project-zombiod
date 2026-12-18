# Activacion de TwisTonFire Map Improvements y Outside Freezer en Jill

Fecha: 2026-12-13 20:08:27 -06:00

## Cambio aplicado

Se modifico solo el `mods.txt` del save activo `Jill_Valantine_13_12_2026_8PM`:

`C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_13_12_2026_8PM\mods.txt`

- Workshop 3627539752, `TwisTonFire - Map Improvements`, Mod ID `twistmapimprovements`. La carpeta instalada `42.20/mod.info` declara `versionMin=42.20` e incompatibilidad con `MapSymbolSizeSlider`.
- Workshop 3566244478, `TwisTonFire - Outside Freezer`, version SP beta de Build 42.21+, Mod ID `twistoutsidefreezerstable`. Para B42.22.2 se usa la carpeta instalada `TwisTonFire - Outside Freezer STABLE/42.21`; la variante legacy usa otro Mod ID y no se activo.
- Se retiro `MapSymbolSizeSlider` y el parche local `ChilaSeda_MapSymbolSizeSlider_ExtraMapSymbolsFix_B42`, que requiere el slider anterior. Se conserva `ChilaSeda_RecentMapSymbols_ExtraMapSymbols_B42`.
- La plantilla `kits/Zombicidio_Jill_B42/mods.txt` no se modifico.

Outside Freezer declara que es solo para singleplayer y requiere `DaysForRottenFoodRemoval=-1` (Never); la descripcion dice que ese es el valor vanilla y que la eliminacion automatica de comida podrida queda desactivada en todo el save. No se cambiaron Sandbox Options. El valor guardado no se verifico localmente: `SandboxOptions` no pudo inicializarse fuera del juego porque depende del hilo Lua (`LuaManager.thread = null`). Confirmar el valor dentro de Jill antes de depender de la conservacion del mod.

## Respaldo y hashes

- Backup previo verificado: `C:\Users\zyxsa\Zomboid\mods\backups\2026-12-13_20-07-07-0600\Saves\Sandbox\Jill_Valantine_13_12_2026_8PM\mods.txt`
- SHA-256 original y backup: `915568E871331F4E0350CF917A50CCBB128F64DE4F39E1DA25A60C09CB62CD1B`
- SHA-256 del `mods.txt` modificado: `3FBFF06F5BC2F148A873C306F5BDA48D7CB17F86ECC98A7D98BE820A55455907`
- El resultado conserva UTF-8 sin BOM, `VERSION = 1,` como primeros bytes, IDs unicos y `ZeroWeightKeys_B42` como ultimo mod.

## Instalacion y comprobacion

1. Conserva las suscripciones Workshop 3627539752 y 3566244478; ambas carpetas se verificaron instaladas localmente.
2. Cierra Project Zomboid completamente antes de editar `mods.txt`.
3. Usa el save activo de Jill. Si se restaura manualmente, incluye `twistmapimprovements` y `twistoutsidefreezerstable` en el bloque de mods Workshop y conserva los mods locales al final, antes de `ZeroWeightKeys_B42`.
4. Inicia Jill en un proceso nuevo. Confirma que Map Improvements aparezca activo y que muestre un solo control de tamano de simbolos. Confirma que Outside Freezer aparezca activo solo en singleplayer y que `DaysForRottenFoodRemoval` sea Never (-1).
5. No declares confirmada la preservacion de alimentos hasta observarla en Jill. Este cambio solo activa el mod; no altera Sandbox Options.

## Reversion

1. Cierra Project Zomboid completamente.
2. Si `mods.txt` no tiene cambios posteriores, restaura el backup indicado arriba y verifica que su SHA-256 sea `915568E871331F4E0350CF917A50CCBB128F64DE4F39E1DA25A60C09CB62CD1B`.
3. Si el save tuvo cambios posteriores, no reemplaces todo el archivo: quita `twistmapimprovements` y `twistoutsidefreezerstable`, restaura `MapSymbolSizeSlider` y `ChilaSeda_MapSymbolSizeSlider_ExtraMapSymbolsFix_B42`, y deja el resto de los mods como esta.
4. No se modificaron archivos del Workshop ni la plantilla Jill; no requieren reversion.
