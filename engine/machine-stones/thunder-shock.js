// 雷霆震击（thunder-shock）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "thunder-shock",
        name: "雷霆震击",
        element: "thunder",
        baseEffectText: "神雷激化（敌）生效时，每1秒对目标和目标周围的1名目标造成额外持续神雷伤害，每下3520神雷伤害；",
        upgradeText: "2/5：雷霆震击的基础伤害提高37.5%；\n\n3/5：雷霆震击的基础伤害提高37.5%，雷霆震击的生效频率提高100%，并且额外命中1名敌人；\n\n4/5：雷霆震击的基础伤害提高37.5%；\n\n5/5：雷霆震击的基础伤害提高37.5%，雷霆震击结束时，发生爆炸，造成81918范围神雷伤害并累积200灵蕴值，该效果由命中的所有敌人分摊。",
        mechanics: ["on_thunder_amplify"],
        params: { damage: { base: 3520, perStar: 1320 }, duration: 30, interval: 1, burstDamage: { base: 81918, perStar: 30719.25 }, burstMeterAtRank5: 200 },
        onEvent(engine, stone, eventType, event) {
            // 雷霆震击：神雷激化触发。
            if (eventType !== EVENTS.ELEMENT_AMPLIFY) return;
            if (event.element !== "thunder") return;
            engine.triggerThunderShock(stone, event.targetIndex);
        },
        describeInactive(engine, stone) {
            return `${stone.name} 未触发：本局未达成神雷激化`;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);