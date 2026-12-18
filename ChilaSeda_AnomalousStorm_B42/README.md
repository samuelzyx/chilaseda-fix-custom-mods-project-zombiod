Anomalous Storm - port local para Build 42

<div align="center">

[🏠 Repo](../README.md) · [🤝 Contribuir](../CONTRIBUTING.md) · [🚀 Releases](../docs/releases/README.md)

</div>

---


Port de [Anomalous Storm en Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=2779946812), cuyo concepto y codigo original son de Soul Filcher. Los archivos originales de Workshop permanecen intactos. Viewpoint True Weathers es opcional. El mismo rectangulo rojo fullscreen del mod original se dibuja en isometrica y Viewpoint; el mod deja intactos el shader y sus ajustes.

## Que recupera y que anade el port local

Este port vuelve a llevar Anomalous Storm a Build 42 sin reemplazar ni editar la carpeta del mod original. Conserva la tormenta y su mascara roja en pantalla completa, incluso al cambiar entre la vista isometrica y Viewpoint. El dibujo del rojo no modifica el shader activo ni los perfiles o ajustes de Viewpoint True Weathers.

Ademas del efecto original sobre el personaje, el port incorpora ralentizacion temporal y dano gradual por exposicion para zombis y animales. Sus tiempos y umbrales se ajustan en Sandbox; Viewpoint True Weathers sigue siendo opcional. La lista de cambios y la prueba rapida mas abajo describen el comportamiento implementado y los puntos que aun requieren validacion en partida.

## Ciclo de la emision

Las transiciones de trueno, lluvia tranquila y desvanecimiento son idempotentes tras recargas de Lua. Una fase electrica ya vencida no vuelve a anunciarse en cada minuto de juego.

Por defecto no hay una fase roja separada: `STAGE_STORM` y el primer tinte rojo comienzan juntos. Build 42 aumenta la intensidad de la lluvia gradualmente; una hora despues comienzan los truenos y la tormenta electrica. La mascara roja sube entonces de alfa 0.2 a 0.4, siguiendo la fase electrica. Las quemaduras del jugador, el dano y la ralentizacion de zombis expuestos empiezan con `Thunder`; la ralentizacion persiste hasta que termina la lluvia. La fase electrica dura lo que indique `AnomalousStormLength` (1 hora por defecto); despues cesan los truenos, sigue una hora de lluvia tranquila y el rojo se desvanece durante otra hora. `AnomalousStormWarningMinutes` permite agregar una fase roja sin lluvia, con valor predeterminado 0.

El rojo usa el rectangulo fullscreen original en ambas vistas: llega a alfa 0.2 al comenzar `STAGE_STORM`, sube gradualmente a 0.4 con `Thunder`, vuelve a 0.15 al terminar los truenos y se desvanece al final. Como la mascara se dibuja sobre la vista, cambiar entre isometrica y Viewpoint no cambia ni pierde el rojo. True Weathers conserva sus perfiles y ajustes.

Los truenos y el periodo de tormenta vienen del ClimateManager de Build 42. Durante el aviso no hay daño por lluvia. El daño del jugador conserva las tiradas del original y comienza cuando la tormenta alcanza la fase fuerte: solo si el personaje esta afuera y a pie, cada actualizacion del jugador elige una parte del cuerpo; una tirada 1/600 llama a `setBurned()` y las cinco siguientes aplican dano aleatorio de 1 a 3.

El codigo Workshop original no modifica a los zombis. En este port, los zombis expuestos quedan ralentizados al porcentaje configurable de velocidad normal cuando inicia `Thunder` (10 % por defecto) y recuperan su velocidad previa al entrar bajo techo o al terminar la lluvia. Zombis y animales expuestos reciben dano gradual actualizado cada minuto: el valor configurable 10 conserva una base de 0.10 por cada diez minutos, repartida entre minutos. Cada actor recibe un multiplicador aleatorio estable entre 0.75 y 2.25. Al alcanzar el porcentaje configurable de exposicion letal (75 % por defecto), el dano aumenta progresivamente hasta 11.5 veces la base al final de los truenos. Los actores mas vulnerables pueden morir antes y los demas por dano acumulado cerca del final; no se fuerza la muerte de todos en una sola actualizacion. El valor de dano 0 desactiva ese dano.

La exposicion omite actores cuya square ya no conserva un chunk cargado. Esto evita aplicar dano, cambiar velocidad o iniciar la ruta de muerte durante la ventana en que PZ descarga el chunk.

Las opciones Sandbox permiten agregar una fase roja inicial (0 minutos por defecto, como en el original), cambiar la demora de los truenos, la lluvia tranquila y el desvanecimiento rojo. Viewpoint True Weathers conserva sus perfiles y opciones; el mismo rectangulo rojo fullscreen se dibuja en ambas vistas.

Los avisos Halo de las fases y de la eliminacion de todos los actores expuestos tambien se envian en un jugador; necesitan un personaje local vivo. El mod intenta cargar `ChilaSeda_ViewpointHaloNotifications.showFixed`; si la API no acepta el texto, usa `HaloTextHelper` como respaldo. El primer aviso aceptado registra una sola vez en consola la ruta usada.

Requiere Project Zomboid Build 42.21. Viewpoint True Weathers es opcional; la mascara fullscreen funciona tambien en sus camaras sin modificar sus ajustes. No actives simultaneamente la version original B41. El rojo, la lluvia visible, los truenos y las reacciones de zombis requieren validacion en partida.

## Prueba rapida en un mundo nuevo

Crea un mundo descartable con este mod y Viewpoint True Weathers. No hace falta `-debug`, opcion Sandbox ni permisos de administrador.

Pulsa `Ctrl+Shift+F11`: limpia el clima anterior y comienza de nuevo con STAGE_STORM; la lluvia arranca leve y sube gradualmente. Los truenos empiezan una hora despues, cuando comienzan las quemaduras y los efectos a zombis. Con una hora de fase electrica, sigue una hora de lluvia tranquila y una hora de desvanecimiento rojo. Pulsa la misma combinacion para detener el ciclo. El comando Lua `AnomalousStormDebug.start()`, `AnomalousStormDebug.status()` y `AnomalousStormDebug.stop()` tambien esta disponible.

Para probar la presentacion, inicia el ciclo y cambia entre isometrica y Viewpoint con True Weathers activo: la misma mascara roja debe permanecer y cambiar de intensidad con las fases, sin alterar los ajustes del shader.

Para revisar la ralentizacion al nivel acordado, en el mundo descartable comprueba que `AnomalousStormZombieSlowPercent` este en 10. La partida Jill registrada en `DebugLog` tiene ese valor en 70, que conserva el 70 % de velocidad normal (solo 30 % de reduccion). El atajo de prueba no altera los valores Sandbox guardados.

## Diagnostico del HUD grande durante tormentas

La version local 0.4.25 agrega `zzzz_ChilaSeda_AnomalousStorm_HudTrace.lua`, una traza de solo lectura para comparar cambios de escala del HUD con la camara durante una emision. Registra cada segundo si cambian la resolucion, `Core.scale`, tamano de fuente, opcion de zoom, zoom/viewport de camara, modo de Viewpoint y dimensiones/alfa de la mascara roja. Emite una muestra periodica cada 15 segundos (hasta 120 por ciclo) y limita a 80 los eventos de cambio. La version 0.4.26 detecta antes si Kahlua carece de `luajava.bindClass`, registra un solo fallback y continua con las metricas Lua disponibles, sin lanzar una excepcion por cada clase.

Busca `[Anomalous Storm HUD Trace] event=loaded`, `event=cycle-start`, `event=sample`, `event=metrics-change`, `event=fallback` y `event=cycle-end` en `DebugLog.txt`. Esta instrumentacion no modifica la escala, la camara ni el overlay y no confirma por si sola la causa; sirve para capturar el siguiente ciclo de tormenta.

## Capa roja al ocultar el HUD

Desde 0.4.27, al usar Toggle UI desaparecen los elementos del HUD pero la capa roja de Anomalous Storm permanece visible hasta que termina el efecto. La traza opcional de este comportamiento esta apagada por defecto; para reactivarla cambia `HUD_TRACE_ENABLED = false` en `ChilaSeda_AnomalousStorm_Rect.lua` a `true`. Busca `[Anomalous Storm HUD] event=visibility-hook-installed`, `event=overlay-preserved` o `fallback=ISUIHandler.setVisibleAllUI-unavailable` en `DebugLog.txt`.
