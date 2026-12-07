// 凛霜寒涌（frost-surge）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "frost-surge",
        name: "凛霜寒涌",
        element: "ice",
        baseEffectText: "玄冰激化现在会激发凛霜寒涌：在目标处释放一道缓慢扩散的寒气，在短暂的延迟后对触碰到的所有敌人造成玄冰伤害，此效果由命中的所有敌人分摊；",
        upgradeText: "2/5：凛霜寒涌的基础伤害提高；\n\n3/5：凛霜寒涌的基础伤害提高，凛霜寒涌现在会在数秒延迟后再次释放一次；\n\n4/5：凛霜寒涌的基础伤害提高；\n\n5/5：凛霜寒涌的基础伤害提高，玄冰激化的冻结效果对命中的敌人累加灵蕴值。",
        mechanics: ["on_ice_amplify"],
        params: { damage: { base: 75540, perStar: 28327.5 }, firstDelay: 0.5, secondWaveDelay: 2, freezeMeterAtRank5: 3000 }, // 【待S5确认】临时数值
        init(engine, stone) {
            // 凛霜寒涌 5/5：冻结命中累加灵蕴值。
            if (stone.rank >= 5) {
                engine.effects.ice.freezeMeterBonus += stone.params.freezeMeterAtRank5 || 0;
            }
        },
        onEvent(engine, stone, eventType, event) {
            // 凛霜寒涌：玄冰激化激发。
            if (eventType !== EVENTS.ELEMENT_AMPLIFY) return;
            if (event.element !== "ice") return;
            engine.triggerFrostSurge(stone);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);