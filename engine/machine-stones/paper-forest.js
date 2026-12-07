// 碧藤缚灵（paper-forest）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "paper-forest",
        name: "碧藤缚灵",
        element: "wood",
        baseEffectText: "释放青芜浮生时，会产生从内扩散至外的藤蔓，对命中的敌人造成伤害，并定身；",
        upgradeText: "2/5：碧藤缚灵的基础伤害提高；\n\n3/5：碧藤缚灵的基础伤害提高，藤蔓每次命中时，使自身在数秒内造成的灵蕴伤害提高，该效果有叠加层数上限；\n\n4/5：碧藤缚灵的基础伤害提高；\n\n5/5：碧藤缚灵的基础伤害提高，被藤蔓命中的目标会在数秒内每秒受到苍木伤害，并累计灵蕴值。",
        mechanics: ["periodic_summon"],
        params: { damage: { base: 250000, perStar: 93750 }, vineWaves: 5, waveInterval: 0.2, vineBuffBonus: 0.05, vineBuffDuration: 6, vineBuffMaxStacks: 5, dotDamage: { base: 12000, perStar: 4500 }, dotDuration: 5, dotMeterPerTick: 300 }, // 【待S5确认】临时数值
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