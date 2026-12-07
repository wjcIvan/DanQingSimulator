// 寒冰风暴（frost-crystal-spike）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "frost-crystal-spike",
        name: "寒冰风暴",
        element: "ice",
        baseEffectText: "进入战斗后每数秒在目标位置生成一席冰卷风，一段时间内持续对目标周围敌人造成伤害，减速并累积灵蕴值；",
        upgradeText: "2/5：寒冰风暴的基础伤害提高；\n\n3/5：寒冰风暴的基础伤害提高，寒冰风暴的持续时间延长数秒，并会缓慢追踪选中目标；\n\n4/5：寒冰风暴的基础伤害提高；\n\n5/5：寒冰风暴的基础伤害提高，寒冰风暴每次造成伤害时，都有概率产生一次小范围的碎裂，造成玄冰伤害。",
        mechanics: ["ice_arrow_counter"],
        params: { damage: { base: 20000, perStar: 7500 }, interval: 15, duration: 5, durationBonus: 3, shatterChanceAtRank5: 0.25, shatterDamage: { base: 12000, perStar: 4500 } }, // 【待S5确认】临时数值
        interval(engine, stone) {
            return stone.params.interval || 15;
        },
        tick(engine, stone) {
            engine.triggerFrostCrystalSpike(stone);
        },
        describeInactive(engine, stone) {
            return `${stone.name} 未触发：冰箭数量不足 ${stone.params.arrowThreshold || 10} 枚，或未消费寒冰风暴效果`;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);