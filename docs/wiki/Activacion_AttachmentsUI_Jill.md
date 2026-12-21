# Attachments UI en Jill

## Compatibilidad revisada

Workshop 3816324722, ID `AttachmentsUI`, esta instalado en version 1.0.11 y declara `versionMin=42.21`; la partida usa Build 42.23. No declara `require` ni `loadModAfter`. Incluye packs para armas vanilla, Vanilla Firearms Expansion, Vanilla Firearms Rework y Guns of Marz; el save actual no tiene addons de armas de fuego activos, pero el menu tambien cubre armas vanilla.

Attachments UI agrega su opcion mediante `Events.OnFillInventoryObjectContextMenu`. Viewpoint 0.1.7.2 delega su menu de inventario a `ISInventoryPaneContextMenu.createMenu`; B42.23 dispara el mismo evento desde ese menu. El contrato local de pilas de Viewpoint conserva los grupos antes de llamar al menu vanilla, que `ISInventoryPane.getActualItems` usa para reconocer el arma. No se encontro conflicto de carga en el codigo revisado y no se modifico Workshop.

## Activacion y verificacion

El ID se agrego al save activo despues de `CarWeaponFix` y antes del bloque de mods locales. El archivo sigue UTF-8 sin BOM, con `VERSION = 1,`, 220 IDs unicos y `ZeroWeightKeys_B42` al final. La compatibilidad esta comprobada por el flujo de codigo local; falta validacion visual en Jill.

- Save: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_21_12_2026_11PM\mods.txt`
- Backup: `backups/2026-12-21_13-43-16_-0600/Saves/Sandbox/Jill_Valantine_21_12_2026_11PM/mods.txt`
- SHA previo / backup: `C7E702338A8ABADA008C9C7414F2687B6A49E1894B5653E7A86F78C8EC47DC87`
- SHA resultante: `5CC1C65C6D7E4F63269D62682A80EB0BC7BEAB176DF7A4FA8D05E3964657631D`

En Jill, abre el menu contextual de un arma de fuego que admita accesorios desde la pestaña de Viewpoint y desde el inventario vanilla. Comprueba que aparezca `Attachments`, que abra el banco, y que instalar o retirar un accesorio conserve las reglas/acciones vanilla. Revisa `console.txt` y `DebugLog.txt` al cerrar.

## Rollback

Con Project Zomboid cerrado, restaura el backup sobre el save solo si el archivo no ha cambiado despues de esta edicion. Si tuvo otros cambios, quita solo la linea `mod = AttachmentsUI,` y conserva el resto, `VERSION = 1,`, UTF-8 sin BOM, IDs unicos y `ZeroWeightKeys_B42` final.
