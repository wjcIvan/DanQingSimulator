// 碧藤缚灵（paper-forest）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "paper-forest",
        name: "碧藤缚灵",
        element: "wood",
        baseEffectText: "释放青芜浮生时，会产生从内扩散至外的藤蔓，3.2秒后扩散至最远，每0.8秒对命中的敌人造成107213伤害，并定身1秒，并对命中的友方造成37071苍木恢复效果。承伤职能气血恢复效果降低50%，输出职能气血恢复效果降低75%；",
        upgradeText: "2/5：碧藤缚灵的基础伤害和气血恢复效果提高37.5%；\n\n3/5：碧藤缚灵的基础伤害和气血恢复效果提高37.5%，藤蔓每次命中时，使自身在45秒内造成的灵蕴伤害提高10%，该效果最多叠加2层；\n\n4/5：碧藤缚灵的基础伤害和气血恢复效果提高37.5%；\n\n5/5：碧藤缚灵的基础伤害和气血恢复效果提高37.5%，被藤蔓命中的目标会在15秒内每秒受到32256苍木伤害和10752苍木恢复，并累计400灵蕴值。",
        mechanics: ["periodic_summon"],
        params: { damage: { base: 107213, perStar: 40204.875 }, vineWaves: 4, waveInterval: 0.8, vineBuffBonus: 0.1, vineBuffDuration: 45, vineBuffMaxStacks: 2, dotDamage: { base: 32256, perStar: 12096 }, dotDuration: 15, dotMeterPerTick: 400 },
        onEvent(engine, stone, eventType, event) {
            // 碧藤缚灵：青芜浮生释放时藤蔓扩散。
            if (eventType !== EVENTS.CRAFT_STONE_CAST_END) return;
            if (event.stoneId !== "verdant-life") return;
            engine.triggerPaperForest(stone);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);