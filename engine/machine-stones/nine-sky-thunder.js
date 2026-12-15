// 九霄雷动（nine-sky-thunder）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "nine-sky-thunder",
        name: "九霄雷动",
        element: "thunder",
        baseEffectText: "神雷激化触发时获得九霄雷动效果，在其后的2秒内，额外召唤2道雷电打击目标造成19652神雷伤害和6550神雷恢复效果；",
        upgradeText: "2/5：雷电的基础伤害和气血恢复效果提高37.5%；\n\n3/5：雷电的基础伤害和气血恢复效果提高37.5%，九霄雷动现在会累积400灵蕴值，并使自己获得灵蕴催化效果：15秒内自身所有灵蕴累积效率提升10%；\n\n4/5：雷电的基础伤害和气血恢复效果提高37.5%；\n\n5/5：雷电的基础伤害和气血恢复效果提高37.5%，九霄雷动召唤的雷电数量+2。",
        mechanics: ["on_thunder_amplify"],
        params: { damage: { base: 19652, perStar: 7369.5 }, bolts: 2, duration: 2, boltsAtRank5: 2, meterAtRank3: 400, catalystBonus: 0.1, catalystDuration: 15 },
        onEvent(engine, stone, eventType, event) {
            // 九霄雷动：神雷激化触发。
            if (eventType !== EVENTS.ELEMENT_AMPLIFY) return;
            if (event.element !== "thunder") return;
            engine.triggerNineSkyThunder(stone);
        },
        describeInactive(engine, stone) {
            return `${stone.name} 未触发：本局未达成神雷激化`;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);