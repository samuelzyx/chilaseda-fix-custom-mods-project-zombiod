# ChilaSeda - Smart Radial Native Options (B42)

Parche local para Smart Radial Menu. Conserva las opciones nativas de inventario y
los iconos de Drink Smart.

## Version 1.1.17

- Rejects timed actions whose `character` is null before they enter the native queue. Valid actions keep the original queue path. The bounded marker `[ChilaSeda_SmartRadialNativeOptions_B42] event=queue-action-rejected` records the reason and `fallback=skip`; disable `QUEUE_GUARD_TRACE_ENABLED` after Jill confirms the result.

## Version 1.1.16

- Preflights vanilla `ISDrinkFluidAction:isValidStart()` before calling the original drink callback. If drinking cannot begin, the callback does not remove the mask or queue transfers. The guard is installed from the mod lifecycle and retains vanilla callback arguments.
- Keeps a bounded `[ChilaSeda_SmartRadialDrinkStartGuard]` trace for the diagnosis; disable `TRACE_ENABLED` after Jill confirms the result.

## Version 1.1.15

- Añade trazas acotadas para Drink Smart desde el radial: registra si la selección invoca la acción, el orden de transferencia, quitar máscara, beber y volver a ponerla, además de validación, finalización o cancelación. No reemplaza el callback nativo de bebida.

## Version 1.1.14

- Mantiene sincronizados el orden que se ve en el radial y la tabla Lua de callbacks al promover Drink Smart al primer lugar. Antes solo se movia la tabla Lua, por lo que una seleccion podia ejecutar el callback de otra opcion.

## Version 1.1.12

- Las acciones de beber vuelven a ejecutar directamente el callback original de
  Smart Radial Menu. Se retiro la reconstruccion temporal del menu contextual y
  la invocacion manual de sus callbacks, que podia dejar una accion a medias.
- Antes de ejecutar cada opcion radial, revisa las listas de objetos de Smart
  Radial. Si una lista llega como coleccion Java en vez de tabla Lua, la convierte
  conservando sus elementos. Esto evita que el ordenamiento por cubetas aplique
  `#` a una coleccion no compatible.
- Los iconos de Drink Smart en el menu contextual se mantienen.

## Version 1.1.13

- Drink Smart ocupa el primer lugar en el submenu radial de bebidas, incluso cuando
  Smart Radial Menu agrega esa accion despues de las opciones nativas.
- La accion aparece como `Beber`, manteniendo el porcentaje, la cantidad, el icono
  y el callback original de Drink Smart.
- Las opciones nativas copiadas al radial tambien colocan Drink Smart primero.

## Revision en Jill

Abre una bebida y una comida desde Smart Radial; confirma que la accion concluya,
que el item o el liquido cambie como corresponde y que no quede una accion activa
atascada. Abre tambien la categoria de especias. Revisa `DebugLog.txt` por el
marcador `native Smart Radial actions preserved` y confirma que no reaparezca
`bucketSort` / `__len not defined`.
