// 木引青灵（wood-spirit）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "wood-spirit",
        name: "木引青灵",
        element: "wood",
        baseEffectText: "自身的苍木激化触发时召唤1只木引青灵，持续10秒，攻击每次造成7648苍木伤害并对气血最低的队友产生2549苍木恢复效果；",
        upgradeText: "2/5：木引青灵自身技能的基础伤害和气血恢复效果提高37.5%；\n\n3/5：木引青灵自身技能的基础伤害和气血恢复效果提高37.5%；木引青灵攻击时，青芜浮生的冷却时间减少1秒；\n\n4/5：木引青灵自身技能的基础伤害和气血恢复效果提高37.5%；\n\n5/5：木引青灵自身技能的基础伤害和气血恢复效果提高37.5%；木引青灵持续时间增加10秒。",
        mechanics: ["on_wood_amplify"],
        params: { damage: { base: 7648, perStar: 2868 }, duration: 10, attackInterval: 2.5, durationBonusAtRank5: 10, internalCooldown: 6, cooldownReductionAtRank3: 1 },
        onEvent(engine, stone, eventType, event) {
            // 木引青灵：自身苍木激化触发时召唤。
            if (eventType !== EVENTS.ELEMENT_AMPLIFY) return;
            if (event.element !== "wood" || event.source !== "self") return;
            if (engine.time < (stone.nextTriggerAt || 0)) return;
            const icd = stone.params.internalCooldown || 6;
            stone.nextTriggerAt = engine.time + Math.max(0.5, icd * (1 - engine.getSummonIntervalReduction()));
            engine.triggerWoodSpirit(stone, 1);
        },
        describeInactive(engine, stone) {
            return `${stone.name} 未触发：本局未达成苍木激化`;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);