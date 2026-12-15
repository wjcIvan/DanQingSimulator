// 惊雷戟（thunder-spear）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "thunder-spear",
        name: "惊雷戟",
        element: "thunder",
        baseEffectText: "战斗中每经过15秒，向选中目标发射3发惊雷戟，每次造成4762神雷伤害；",
        upgradeText: "2/5：惊雷戟的基础伤害提高37.5%；\n\n3/5：惊雷戟的基础伤害提高37.5%，惊雷戟现在额外发射3次，并累计300灵蕴值；\n\n4/5：惊雷戟的基础伤害提高37.5%；\n\n5/5：惊雷戟的基础伤害提高37.5%，惊雷戟会朝雷佑灵光期间触发的闪电链命中的目标发射。",
        mechanics: ["on_chain_hit"],
        params: { damage: { base: 4762, perStar: 1785.75 }, interval: 15, spears: 3, extraSpearsAtRank3: 3, meterAtRank3: 300 },
        interval(engine, stone) {
            return stone.params.interval || 15;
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