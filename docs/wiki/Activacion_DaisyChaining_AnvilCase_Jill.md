# Mods Workshop agregados al save activo de Jill

Fecha: 2026-12-08 16:42:01 -06:00
Save: C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_8_12_2026_1PM\mods.txt

## Daisy Chaining

- Workshop 3841951888; ID DaisyChaining; version 0.1.1; ersionMin=42.22.
- Requiere ZombieBuddy (activo). mod.info ordena despues de VisibleVehicleCouplingB42, VVCViewpoint y Viewpoint; se agrego inmediatamente despues de Viewpoint.
- Backup: ackups/2026-12-08_16-39-46--0600/Saves/Sandbox/Jill_Valantine_8_12_2026_1PM/mods.txt; SHA-256: $h1.

## Anvil Case

- Workshop 3849938931; ID TorontoCase; version 2.0.17; ersionMin=42.20.
- mod.info ordena despues de TorontoNV; se agrego despues de ese mod, que ya estaba en el perfil.
- Backup: ackups/2026-12-08_16-41-15--0600/Saves/Sandbox/Jill_Valantine_8_12_2026_1PM/mods.txt; SHA-256: $h2.

## Resultado y rollback

SHA-256 final de mods.txt: $hf. Se verifico UTF-8 sin BOM, VERSION = 1,, IDs unicos y ZeroWeightKeys_B42 como ultima entrada. La plantilla no se cambio. Jill seguia abierto; los mods se cargaran al iniciar despues de cerrar. Si el juego sobrescribe el archivo al salir, agregarlos de nuevo con backup actualizado.

Para revertir tras cerrar el juego, restaura el backup anterior al primer cambio solo si no hay cambios posteriores que conservar; si los hay, elimina unicamente mod = DaisyChaining, y mod = TorontoCase,.
## [B42] Camping & Hiking Expanded

- Workshop 3849842429; ID CampingHikingExpanded; version 1.9.1.
- Se agrego despues de TorontoCase; su mod.info de B42 no declara dependencias ni orden de carga adicional.
- Alta: 2026-12-08 16:42:45 -06:00. Backup previo: ackups/2026-12-08_16-42-45--0600/Saves/Sandbox/Jill_Valantine_8_12_2026_1PM/mods.txt; SHA-256: $bh. SHA-256 del save resultante: $result.
- Jill seguia abierto al editar; comprobar carga en la proxima partida. Reversion: retirar solo mod = CampingHikingExpanded, o restaurar el backup si no hubo cambios posteriores.
## KINETICS - Parkour

- Workshop 3849888641; ID KineticsParkour; la pagina indica version 1.2.19.
- La pagina indica Build 42, compatible con Viewpoint y vanilla; ZombieBuddy es opcional y agrega animacion/modelos para puertas. No declara un orden de carga obligatorio; se agrego junto a los mods de Viewpoint.
- Alta: 2026-12-08 16:44:02 -06:00. Backup: ackups/2026-12-08_16-44-02--0600/Saves/Sandbox/Jill_Valantine_8_12_2026_1PM/mods.txt; SHA-256 backup: $bh; SHA-256 resultante: $result.
- Al editar, Jill seguia abierto. El directorio Workshop 3849888641 aun no estaba descargado localmente; Steam debe completar la descarga antes de que el mod pueda cargarse.
- Reversion: elimina solo mod = KineticsParkour, o restaura el backup si no hubo cambios posteriores.
## Inicio detenido en confirmacion de mods - 2026-12-08

La captura C:\Users\zyxsa\Zomboid\Screenshots\screenshot_08-12-2026_16-44-30.png muestra el selector de partida de Jill con los cuatro IDs nuevos en rojo y el dialogo de confirmacion Si/No. No muestra un crash ni un error dentro del mundo.

Logs/2026-12-08_16-36_DebugLog.txt y console.txt pertenecen al proceso que empezo a las 16:36, antes de editar el mods.txt desde las 16:39. En ese proceso ZombieBuddy reporto lista Java vacia aparte de su agente, por lo que Daisy Chaining no pudo activarse ahi. GameThread exited a las 16:44:51 indica salida normal; no hay Error_2026-12-08_*.txt ni marcador Error Magnifier en ese DebugLog. La causa confirmada es intentar activar los nuevos mods desde un proceso ya iniciado. Cierra por completo y abre PZ de nuevo; despues acepta la lista de mods al cargar Jill. Los cuatro directorios Workshop ya estan presentes.

Check-WorkshopFixUpdates.ps1 se ejecuto despues de esa sesion y no encontro cambios nuevos.