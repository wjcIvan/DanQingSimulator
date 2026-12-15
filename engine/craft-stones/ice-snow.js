// 玄冰·霜雪（ice-snow）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "ice-snow",
        name: "玄冰·霜雪",
        category: "element",
        element: "ice",
        maxLevel: 3,
        baseEffectText: "玄冰激化触发时触发小型寒冰风暴，每秒造成30%效能的伤害，无法累积灵蕴值，持续3秒；",
        upgrades: ["玄冰激化触发时触发小型寒冰风暴，每秒造成30%效能的伤害，无法累积灵蕴值，持续3秒；", "冰增强提高12%；", "任意一种寒冰风暴触发时，自身的灵蕴伤害提高15%，持续15秒。"],
        params: { amplifyStormEfficiency: 0.3, stormDuration: 3, fallbackStormDamage: 15370, iceElementBonus: 0.12, lingyunDamageBonusOnStorm: 0.15, stormBuffDuration: 15 },
        // 玄冰·霜雪 1 级：玄冰激化触发一次低效能寒冰风暴。
        onIceAmplify(engine, stone) {
            if (stone.level < 1) return;
            this.onIceStorm(engine, stone);
            const p = stone.params;
            const efficiency = p.amplifyStormEfficiency || 0;
            const stormDuration = Math.max(1, p.stormDuration || 3);
            const frostStorm = engine.machineStoneMap.get("frost-crystal-spike");
            const stormBase = (frostStorm && frostStorm.params.damage) || p.fallbackStormDamage || 0;
            // 小型寒冰风暴按效能折算每秒伤害，不累积灵蕴值。
            const perTick = stormBase * efficiency;
            for (let i = 0; i < stormDuration; i += 1) {
                engine.scheduleEvent(engine.time + i, () => {
                    engine.addDamage(perTick * engine.targetCount, stone.id, "ice_storm_frenzy");
                });
            }
        },
        // 玄冰·霜雪 3 级：任意寒冰风暴触发时提高自身灵蕴伤害。
        onIceStorm(engine, stone) {
            if (stone.level < 3) return;
            const p = stone.params;
            engine.addLingyunDamageBuff(
                p.lingyunDamageBonusOnStorm || 0,
                p.stormBuffDuration || 15,
                stone.id
            );
        },
        // 玄冰·霜雪 2 级：玄冰伤害提高。
        elementDamage(engine, stone, element) {
            return engine.getElementCraftElementBonus(stone, element);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerCraftStone) Engine.registerCraftStone(def);
})(typeof self !== "undefined" ? self : globalThis);