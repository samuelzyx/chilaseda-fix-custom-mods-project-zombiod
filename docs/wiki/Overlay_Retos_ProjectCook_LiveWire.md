# Retos del overlay: Project Cook y LiveWire

## Cambio instalado

- Reto 16: prepara con Project Cook dos recetas distintas de al menos cinco ingredientes y come una porcion de cada una. Base 2, incremento +1, maximo 4.
- Reto 20: progresa por cinco etapas LiveWire. Base 1 etapa, incremento +1, maximo 5. Cada nivel suma la etapa siguiente: 1) instala un panel solar, 2) instala un inversor, 3) incorpora una bateria, 4) conecta panel, inversor y bateria a la misma red, 5) comprueba que aumenta la carga de la bateria.

El mod LiveWire inspeccionado es la version 2.3.5 para Build 42.21. La receta `LWMakeSolarPanelKit` exige Electricidad 3, 10 celulas solares, chapa, 2 cables electricos, tornillos y pegamento. La condicion final verifica que la bateria efectivamente reciba carga.

## Archivo, respaldo y reversa

Destino instalado: `D:\Archivos\Stream\BackupsOBS\RecursosOBSStream\OverlayChilaSedaZombicidio.html`

SHA-256 instalado: `66DABDD21E2CF4AA2300C954E1B9D803A1D3DFFD2FAE75CBFC1822B77407862B`

Respaldo inmediato previo a esta iteracion: `backups/2026-12-15_13-21-16-0600/D/Archivos/Stream/BackupsOBS/RecursosOBSStream/OverlayChilaSedaZombicidio.html`; SHA-256 `13B331ECE6D03212BAE93E81213EDC0A9D21D5615117CD86581FFB5198210CEE`.

Respaldo del HTML original: `backups/2026-12-15_13-15-51-0600/D/Archivos/Stream/BackupsOBS/RecursosOBSStream/OverlayChilaSedaZombicidio.html`; SHA-256 `6E3C7A33B8FC8218C1FF73051333A8190EB7B9AC792A0CF9D4D80069708B12F4`.

Restaura el respaldo inmediato para deshacer solo la progresion por etapas, o el respaldo original para revertir los cambios a los retos 16 y 20; hazlo solo si el destino no tuvo cambios posteriores. `node --check` del JavaScript embebido paso. Recarga la fuente Browser en OBS para la comprobacion visual.