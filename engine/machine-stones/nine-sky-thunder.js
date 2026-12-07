// 九霄雷动（nine-sky-thunder）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "nine-sky-thunder",
        name: "九霄雷动",
        element: "thunder",
        baseEffectText: "神雷激化触发时获得九霄雷动效果，在其后的数秒内，额外召唤雷电打击目标造成神雷伤害和神雷恢复效果；",
        upgradeText: "2/5：雷电的基础伤害和气血恢复效果提高；\n\n3/5：雷电的基础伤害和气血恢复效果提高，九霄雷动现在会累积神雷值，并使自身获得数秒的灵蕴催化效果：自身所有灵蕴累积效率提升；\n\n4/5：雷电的基础伤害和气血恢复效果提高；\n\n5/5：雷电的基础伤害和气血恢复效果提高，九霄雷动召唤的雷电数量增加。",
        mechanics: ["on_thunder_amplify"],
        params: { damage: { base: 27506, perStar: 10314.75 }, bolts: 3, duration: 4, boltsAtRank5: 2, catalystBonus: 0.15, catalystDuration: 5 }, // 【待S5确认】临时数值
        onEvent(engine, stone, eventType, event) {
            // 九霄雷动：神雷激化触发。
            if (eventType !== EVENTS.ELEMENT_AMPLIFY) return;
            if (event.element !== "thunder") return;
            engine.triggerNineSkyThunder(stone, event.targetIndex);
        },
        describeInactive(engine, stone) {
            return `${stone.name} 未触发：本局未达成神雷激化`;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);