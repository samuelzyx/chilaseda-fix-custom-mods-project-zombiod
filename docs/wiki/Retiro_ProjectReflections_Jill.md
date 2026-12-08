# Retiro de Project Reflections del save Jill

## Mod retirado

- Workshop: [Project Reflections](https://steamcommunity.com/sharedfiles/filedetails/?id=3835034413)
- Workshop ID: `3835034413`
- ID que cargaba el save: `ProjectReflectionsNightly`
- Version instalada: `1.1.15` (rama Stable del paquete Workshop)
- Ruta de Workshop: `J:\SteamLibrary\steamapps\workshop\content\108600\3835034413\mods\ProjectReflectionsNightly\42`
- El `mod.info` declara dependencia de ZombieBuddy y Viewpoint.
- Motivo del retiro: Chila observo perdida de FPS y pidio quitarlo de Jill. La suscripcion y la carpeta de Workshop no se modificaron.

## Save modificado

Se retiro la entrada `mod = ProjectReflectionsNightly,` de:

`C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_8_12_2026_1PM\mods.txt`

La plantilla `kits/Zombicidio_Jill_B42/mods.txt` no contenia ningun ID de Project Reflections y no se modifico.

## Backup y hashes

Antes de editar, se respaldo el archivo del save en:

`backups/2026-12-08_16-32-17-0600/Saves/Sandbox/Jill_Valantine_8_12_2026_1PM/mods.txt`

El SHA-256 original y el del backup coinciden: `5055FBE142F60FF935BB4DBF48FA76AE35E95F03E813F4604285C5DD5CE94F4F`.

El SHA-256 del `mods.txt` resultante es `AA3B448B6C4F00C9DF92BC699F6BF06E7D6419675A85E4BF35263879651785A2`. Se verificaron UTF-8 sin BOM, `VERSION = 1,` como primeros bytes, IDs unicos, ausencia de IDs `ProjectReflections` y `ZeroWeightKeys_B42` como ultima entrada.

## Rollback

Cierra Project Zomboid y restaura el backup anterior sobre el save activo. Verifica de nuevo el encabezado, el UTF-8 sin BOM y el SHA-256 `5055FBE142F60FF935BB4DBF48FA76AE35E95F03E813F4604285C5DD5CE94F4F`. La carpeta original de Workshop no se altero.
