// 天火·熔火（fire-melt）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "fire-melt",
        name: "天火·熔火",
        category: "element",
        element: "fire",
        maxLevel: 3,
        baseEffectText: "爆焰燃空、烈火燎原基础伤害提高40%；",
        upgrades: ["爆焰燃空、烈火燎原基础伤害提高40%；", "火增强提高12%；", "释放灼灼天炎后的60秒内，所有天火伤害都有50%概率对目标追加一次熔火效果，造成38536天火伤害。"],
        params: { machineBaseDamageBonus: 0.4, fireElementBonus: 0.12, meltProcChance: 0.5, meltDuration: 60, meltDamage: 38536 },
        onEvent(engine, stone, eventType, event) {
            // 天火·熔火 3 级：灼灼天炎后的 60 秒内，天火伤害概率追加熔火。
            if (eventType !== EVENTS.CRAFT_LINGYUN_CAST_END) return;
            if (event.stoneId !== "blazing-skyfire" || stone.level < 3) return;
            engine.fireMeltExpiresAt = engine.time + (stone.params.meltDuration || 60);
        },
        onDamage(engine, stone, cardId, mechanic) {
            // 用 mechanic 自身标记防止熔火伤害再次触发熔火，避免递归。
            if (mechanic === "craft_fire_melt") return;
            if (!(engine.fireMeltExpiresAt > 0) || engine.time > engine.fireMeltExpiresAt + 1e-9) return;
            if (stone.level < 3) return;
            if (engine.getDamageElement(cardId) !== "fire") return;
            if (engine.random() >= (stone.params.meltProcChance || 0)) return;
            engine.addDamage((stone.params.meltDamage || 0) * engine.targetCount, stone.id, "craft_fire_melt");
        },
        // 天火·熔火 2 级：天火伤害提高。
        elementDamage(engine, stone, element) {
            return engine.getElementCraftElementBonus(stone, element);
        },
        // 天火·熔火 1 级：指定同元素机巧石基础伤害提高。
        machineBase(engine, stone, sourceId) {
            return engine.getElementCraftMachineBase(stone, sourceId, ["flame-body", "blazing-land"]);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerCraftStone) Engine.registerCraftStone(def);
})(typeof self !== "undefined" ? self : globalThis);