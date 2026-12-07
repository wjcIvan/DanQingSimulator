// 爆焰燃空（flame-body）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "flame-body",
        name: "爆焰燃空",
        element: "fire",
        baseEffectText: "灼灼天炎每次造成伤害时有概率还会对命中目标触发一次爆焰燃空，对目标造成天火伤害；",
        upgradeText: "2/5：爆焰燃空的基础伤害提高；\n\n3/5：爆焰燃空的基础伤害提高，触发爆焰燃空的概率提升，爆焰燃空现在还会添加灵蕴值；\n\n4/5：爆焰燃空的基础伤害提高；\n\n5/5：爆焰燃空的基础伤害提高，自身的攻击有概率对攻击目标触发一次爆焰燃空，该效果有数秒冷却。",
        mechanics: ["periodic_next_attack"],
        params: { damage: { base: 120000, perStar: 45000 }, procChance: 0.35, procChanceAtRank3: 0.5, meterAtRank3: 1500, selfProcChanceAtRank5: 0.5, selfProcIcd: 4 }, // 【待S5确认】临时数值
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