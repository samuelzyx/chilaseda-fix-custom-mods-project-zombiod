# Simple Silencers en Jill

## Variante y compatibilidad

Workshop 3309896124 incluye la variante B42.20 `SimpleSilencers` 2.1 con `versionMin=42.20.0`, seleccionada por el perfil mediante el ID `SimpleSilencers`. B42.23 satisface ese minimo. La variante 42.15 tambien esta en el paquete pero no se activa. No hay dependencias declaradas.

Steam actualmente muestra el elemento como retirado de la comunidad e incompatible; es una advertencia de distribucion vigente aunque el `mod.info` instalado declara soporte B42.20+. El contenido Workshop no se modifico. El perfil actual no tiene addons de armas activos, asi que la validacion inicial es con armas vanilla.

## Compatibilidad con Attachments UI y Viewpoint

Simple Silencers registra `SimpleSilencersSilencerContext.inventoryMenu` en `OnPreFillInventoryObjectContextMenu` y agrega sus opciones llamando `ISInventoryPaneContextMenu.onUpgradeWeapon`. Attachments UI agrega su opcion en `OnFillInventoryObjectContextMenu`, con `hideExtraMenu=false` por defecto; por eso el menu de supresor no se oculta con la configuracion inicial. Viewpoint llama `ISInventoryPaneContextMenu.createMenu` para su menu de inventario, por lo que ambos callbacks participan tambien en esa ruta. Simple Silencers tambien redefine `ISUpgradeWeapon`; Attachments UI no usa ese tipo para su flujo de panel, pero se debe comprobar en Jill que instalar y retirar accesorios conserva resultado y sincronizacion.

## Activacion y verificacion

El ID se agrego despues de `AttachmentsUI` en el bloque de mods de terceros y antes de los mods locales. El save conserva UTF-8 sin BOM, `VERSION = 1,`, 221 IDs unicos y `ZeroWeightKeys_B42` al final.

- Save: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_21_12_2026_11PM\mods.txt`
- Backup: `backups/2026-12-21_13-45-40_-0600/Saves/Sandbox/Jill_Valantine_21_12_2026_11PM/mods.txt`
- SHA previo / backup: `5CC1C65C6D7E4F63269D62682A80EB0BC7BEAB176DF7A4FA8D05E3964657631D`
- SHA resultante: `415C50DF2FE187E96313C7A6294E48F12BBB2D38884720EA2066622F2B21497B`

En una carga nueva, usar una pistola o rifle vanilla con un supresor y destornillador. Probar `Attach Suppressor` desde Viewpoint y el inventario vanilla; comprobar que `Attachments` abra el banco, que retirar siga funcionando y que disparar conserve la reduccion de sonido. Revisar `console.txt` y `DebugLog.txt` al cerrar. La nota Steam retirada/incompatible debe considerarse al evaluar el resultado.

## Rollback

Con Project Zomboid cerrado, restaura el backup solo si el save no cambio despues de esta edicion. Si tuvo cambios posteriores, quita solo `mod = SimpleSilencers,` y conserva los demas IDs y las invariantes del perfil.
