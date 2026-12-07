// 玄冰·霜雪（ice-snow）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "ice-snow",
        name: "玄冰·霜雪",
        category: "element",
        element: "ice",
        maxLevel: 3,
        baseEffectText: "玄冰激化触发寒冰风暴，并强化冰伤与灵蕴伤害。",
        upgrades: ["玄冰激化触发时，以 50% 效能触发一次寒冰风暴，持续 3 秒【待S5确认】。", "冰增强提高 10%【待S5确认】。", "寒冰风暴触发时，自身灵蕴伤害提高 10%，持续 5 秒【待S5确认】。"],
        params: { amplifyStormEfficiency: 0.5, stormDuration: 3, iceElementBonus: 0.1, lingyunDamageBonusOnStorm: 0.1, stormBuffDuration: 5 },
        // 玄冰·霜雪 1 级：玄冰激化触发一次低效能寒冰风暴。
        onIceAmplify(engine, stone) {
            if (stone.level < 1) return;
            const p = stone.params;
            // 3 级：寒冰风暴触发时提高自身灵蕴伤害。
            if (stone.level >= 3) {
                engine.addLingyunDamageBuff(
                    p.lingyunDamageBonusOnStorm || 0,
                    p.stormBuffDuration || 5,
                    stone.id
                );
            }
            const efficiency = p.amplifyStormEfficiency || 0;
            const stormDuration = Math.max(1, p.stormDuration || 3);
            // 以 128000 为基础风暴伤害，按效能与持续秒数均分（【待S5确认】）。
            const perTick = (128000 * efficiency) / stormDuration;
            for (let i = 0; i < stormDuration; i += 1) {
                engine.scheduleEvent(engine.time + i, () => {
                    engine.addDamage(perTick * engine.targetCount, stone.id, "ice_storm_frenzy");
                });
            }
        },
        // 玄冰·霜雪 2 级：玄冰伤害提高。
        elementDamage(engine, stone, element) {
            return engine.getElementCraftElementBonus(stone, element);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerCraftStone) Engine.registerCraftStone(def);
})(typeof self !== "undefined" ? self : globalThis);