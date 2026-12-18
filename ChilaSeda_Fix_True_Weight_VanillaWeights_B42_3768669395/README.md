# ChilaSeda Fix · pesos vanilla y overrides (B42) 2.1.11

## Version 2.1.11
- Revises the empty 10 L red plastic PetrolCan tare from the vanilla 1.60 kg to 0.80 kg, rounded from a comparable red HDPE fuel can (0.82 kg). Fuel contents remain added separately by the game; Weight Monitor audits the same tare.

## Version 2.1.10
- Sets the two vanilla cotton tank tops (`Base.Vest_DefaultTEXTURE` and `_TINT`) to 0.15 kg and includes them in the bounded definition trace.
- Keeps the Weight Monitor target aligned with the fix.

## Version 2.1.9

- PetrolCan actual weight remains the 1.60 kg empty-can tare. The game adds fluid contents to carried weight, so fuel is counted once (about 1 kg/L in game). Weight Monitor audits that tare separately.

## Version 2.1.8

- Preserves lipid-based custom weights for tallow created by the local LTP recipe integration; ordinary `Base.Tallow` remains targeted at 0.20 kg.
- Weight Monitor treats marked conversion outputs as dynamic and checks their current custom weight.

## Version 2.1.7

- Sets the LTP edible animal-fat item `Base.Tallow` to 0.20 kg.
- Sets `Base.HandAxe`, `Base.HandAxeForged`, and `Base.HandAxe_Old` to 0.75 kg each, matching a comparable 35-36 cm camping hatchet.
- Keeps the Weight Monitor targets aligned and loads after Long Term Preservation Extended when it is active.

## Version 2.1.6

- Keeps `Base.Key1` and `Base.CarKey` at 0 kg to match the active `ZeroWeightKeys_B42` mod; this prevents the sleep rebalance from restoring their positive weights between key scans.
- Adds bounded key instance counts to the load and sleep rebalance markers for runtime verification.

## Version 2.1.5

- Waits for restored items in the character inventory or accessible loot containers (including nearby ground bags) before rebalancing saved instances, retrying at bounded intervals instead of consuming the one-time pass against empty inventories.
- Retries a failed pass at bounded intervals and logs whether it completed, is waiting, or reached its fallback limit.
- Keeps the existing full-health, once-per-sleep rebalance for items acquired later.
- Adds explicit 1.00 kg targets for the 21 Authentic Z upgrade duffels listed in the weight manual.

## Contenido del paquete

Incluye VanillaWeightFix y los overrides de peso para Any Wall Flags y Posters. Weight Monitor ahora forma parte de `ChilaSeda_AuditSuite_B42`.

## Reajuste de instancias

Al cargar al personaje, el parche reajusta una vez los objetos accesibles que ya estaban guardados, sin depender de la salud. Para objetos recogidos despues, el reajuste sigue corriendo una sola vez por episodio de sueno y solo si la salud esta completa (100). No hay sondeo periodico mientras el personaje juega. Las llaves `Base.Key1` y `Base.CarKey` se mantienen en 0 kg para concordar con `ZeroWeightKeys_B42`.

## Metas de peso documentadas

- `Base.Magazine_Rich` (`Alto Volador`): 0.10 kg. Es una estimación razonada a partir de revistas impresas comparables. La meta equivalente y su evidencia están en `docs/Manual_Pesos_B42_y_Monitor.md`.
- `Base.Ginseng`: meta de 0.02 kg para una raiz fresca, en lugar de los 0.10 kg vanilla; Weight Monitor 1.9.9 comprueba la misma meta.
- `Base.Machete` y `Base.Machete_Crude`: 0.71 kg; `Base.MacheteBlade_NoTang`, sin terminar: 0.48 kg. Las estimaciones usan la referencia de fabricación de UNIDO para un machete completo de 0.71 kg y un cuerpo de 0.48 kg. Weight Monitor 1.9.9 usa las mismas metas, incluida la nueva meta de ginseng.

## Dependencias opcionales

`TrueWeight`, `ThisIsYourLife`, `ExtendedVanillaWeapons`, `AnimalRemasterApproved`, `DGVFlags` y `DGVPosters` son opcionales. Las correcciones recorren las definiciones de objetos cargadas e ignoran los objetivos de mods ausentes; no hay requisitos estrictos.

Consulta `docs/Manual_Pesos_B42_y_Monitor.md` para ver las metas y su evidencia.

---

### 🔗 Otros enlaces de interés

- [🏠 Inicio del repositorio](../README.md)
- [🤝 Cómo contribuir](../CONTRIBUTING.md)
- [🚀 Releases de mods](../docs/releases/README.md)
