// 苍木·绽放（wood-bloom）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "wood-bloom",
        name: "苍木·绽放",
        category: "element",
        element: "wood",
        maxLevel: 3,
        baseEffectText: "强化苍木类机巧石与苍木伤害。",
        upgrades: ["腐木瘴风、碧藤缚灵基础伤害提高 10%【待S5确认】。", "木增强提高 10%【待S5确认】。", "触发腐木瘴风时，额外造成 25042 苍木伤害，并使青芜浮生冷却减少 1 秒【待S5确认】。"],
        params: { machineBaseDamageBonus: 0.1, woodElementBonus: 0.1, rottenGaleExtraDamage: 25042, cooldownReduction: 1 },
        // 苍木·绽放 3 级：触发腐木瘴风时额外造成苍木伤害并减少青芜浮生冷却。
        onRottenGale(engine, stone) {
            if (stone.level < 3) return;
            engine.addDamage(
                (stone.params.rottenGaleExtraDamage || 0) * engine.targetCount,
                stone.id,
                "machine_rotten_gale"
            );
            // 冷却减少只作用于青芜浮生（召唤技）。
            if (engine.lingyunSkill && engine.lingyunSkill.id === "verdant-life") {
                const cd = stone.params.cooldownReduction || 0;
                engine.lingyunState.nextCastAt = Math.max(engine.time, engine.lingyunState.nextCastAt - cd);
            }
        },
        // 苍木·绽放 2 级：苍木伤害提高。
        elementDamage(engine, stone, element) {
            return engine.getElementCraftElementBonus(stone, element);
        },
        // 苍木·绽放 1 级：指定同元素机巧石基础伤害提高。
        machineBase(engine, stone, sourceId) {
            return engine.getElementCraftMachineBase(stone, sourceId, ["rotten-gale", "paper-forest"]);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerCraftStone) Engine.registerCraftStone(def);
})(typeof self !== "undefined" ? self : globalThis);