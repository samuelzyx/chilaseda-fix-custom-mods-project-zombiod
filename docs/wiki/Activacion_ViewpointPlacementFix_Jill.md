# Activacion de Viewpoint Placement Fix en Jill

## Fuente y dependencia

- Workshop: [Viewpoint Placement Fix](https://steamcommunity.com/sharedfiles/filedetails/?id=3816521966)
- Workshop ID: `3816521966`
- Mod ID: `ViewpointPlacementFix`
- Version instalada: `0.2.8`
- Carpeta instalada: `J:\SteamLibrary\steamapps\workshop\content\108600\3816521966\mods\ViewpointPlacementFix\42`
- `mod.info` declara `require=\ZombieBuddy`. La pagina del Workshop indica que se cargue despues de Project Viewpoint; ambos ya preceden esta entrada en los perfiles.

## Perfiles modificados

Se agrego `mod = ViewpointPlacementFix,` inmediatamente despues de `mod = Viewpoint,` en:

- Plantilla: `kits/Zombicidio_Jill_B42/mods.txt`
- Save activo: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_8_12_2026_1PM\mods.txt`

`FishingView` no aparece en ninguno de los dos perfiles. Chila informo que retiro la suscripcion de Viewpoint Fishing, cuyo minijuego nativo ya cubre su uso.

## Backups y hashes

Los archivos se respaldaron antes de editar bajo `backups/2026-12-08_13-44-17-0600/`, conservando sus rutas relativas. Los SHA-256 del respaldo coincidieron con los originales.

| Archivo | SHA-256 original/backup | SHA-256 despues |
| --- | --- | --- |
| Plantilla `kits/Zombicidio_Jill_B42/mods.txt` | `D4ABF37F234158D5CFF9504DA02DB44BD4D1E7E8AAFE2918A6A4426228D6563B` | `6D6A6F0373FD09F02C775F4A81119DE27C9C859E9F065D801E9857F199EA9F51` |
| Save activo `Saves/Sandbox/Jill_Valantine_8_12_2026_1PM/mods.txt` | `9B133D1FBC2FFB52E4FD3C1168ACFDE786CAF9E74BCC1F836E5A18928F07273B` | `5055FBE142F60FF935BB4DBF48FA76AE35E95F03E813F4604285C5DD5CE94F4F` |

## Verificacion y rollback

Ambos perfiles conservan `VERSION = 1,` como primeros bytes y UTF-8 sin BOM. Se comprobaron IDs unicos, `ViewpointPlacementFix` despues de Viewpoint, y `ZeroWeightKeys_B42` como ultima entrada.

Para revertir, restaura cada backup sobre su archivo original:

- `backups/2026-12-08_13-44-17-0600/kits/Zombicidio_Jill_B42/mods.txt`
- `backups/2026-12-08_13-44-17-0600/Saves/Sandbox/Jill_Valantine_8_12_2026_1PM/mods.txt`

Cierra Project Zomboid antes de restaurar y verifica de nuevo el encabezado y el SHA-256. La copia de Workshop queda intacta.
