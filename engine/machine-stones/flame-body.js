// 爆焰燃空（flame-body）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "flame-body",
        name: "爆焰燃空",
        element: "fire",
        baseEffectText: "灼灼天炎每次造成伤害时有30%概率还会对命中目标触发一次爆焰燃空，对目标造成60273天火伤害；",
        upgradeText: "2/5：爆焰燃空的基础伤害提高37.5%；\n\n3/5：爆焰燃空的基础伤害提高37.5%，触发爆焰燃空的概率提升至100%，爆焰燃空现在还会添加500灵蕴值；\n\n4/5：爆焰燃空的基础伤害提高37.5%；\n\n5/5：爆焰燃空的基础伤害提高37.5%，自身的攻击有50%概率对攻击目标触发一次爆焰燃空，该效果有15秒冷却。",
        mechanics: ["periodic_next_attack"],
        params: { damage: { base: 60273, perStar: 22602.375 }, procChance: 0.3, procChanceAtRank3: 1, meterAtRank3: 500, selfProcChanceAtRank5: 0.5, selfProcIcd: 15 },
        onEvent(engine, stone, eventType, event) {
            // 爆焰燃空 5/5：自身普攻有概率触发（以施法近似），带内置冷却。
            if (eventType !== EVENTS.CRAFT_STONE_CAST_START) return;
            if (event.stoneId !== "blazing-skyfire") return;
            if (stone.rank >= 5) engine.triggerFlameBodySelfProc(stone);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);