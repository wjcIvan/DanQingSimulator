// 惊雷戟（thunder-spear）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "thunder-spear",
        name: "惊雷戟",
        element: "thunder",
        baseEffectText: "战斗中每经过数秒，向选中目标发射多发惊雷戟，每次造成神雷伤害；",
        upgradeText: "2/5：惊雷戟的基础伤害提高；\n\n3/5：惊雷戟的基础伤害提高，惊雷戟现在额外发射数次，并累计灵蕴值；\n\n4/5：惊雷戟的基础伤害提高；\n\n5/5：惊雷戟的基础伤害提高，惊雷戟会朝雷佑灵光期间触发的闪电链命中的目标发射。",
        mechanics: ["on_chain_hit"],
        params: { damage: { base: 15000, perStar: 5625 }, interval: 8, spears: 3, extraSpearsAtRank3: 2, meterAtRank3: 500 }, // 【待S5确认】临时数值
        interval(engine, stone) {
            return stone.params.interval || 8;
        },
        tick(engine, stone) {
            engine.triggerThunderSpear(stone);
        },
        onEvent(engine, stone, eventType, event) {
            // 惊雷戟 5/5：朝雷佑灵光期间触发的闪电链命中的目标补发；低星只保留周期发射。
            if (eventType !== EVENTS.CHAIN_LIGHTNING_HIT) return;
            if (stone.rank < 5) return;
            engine.addDamage((stone.params.damage || 0) * (event.targetsHit || 1), stone.id, "machine_chain");
        },
        describeInactive(engine, stone) {
            return `${stone.name} 未触发：本局连锁闪电命中次数不足`;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);