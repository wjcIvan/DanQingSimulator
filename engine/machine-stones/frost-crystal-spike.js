// 寒冰风暴（frost-crystal-spike）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "frost-crystal-spike",
        name: "寒冰风暴",
        element: "ice",
        baseEffectText: "进入战斗后每40秒在目标位置生成一席冰卷风，6秒内持续对目标周围敌人每秒造成15370玄冰伤害，并减速50%；",
        upgradeText: "2/5：寒冰风暴的基础伤害提高37.5%；\n\n3/5：寒冰风暴的基础伤害提高37.5%，寒冰风暴的持续时间延长至10秒，并会缓慢追踪选中目标；\n\n4/5：寒冰风暴的基础伤害提高37.5%；\n\n5/5：寒冰风暴的基础伤害提高37.5%，寒冰风暴每次造成伤害时，会累积300灵蕴值，并有50%概率产生一次小范围的碎裂，造成54509玄冰伤害。",
        mechanics: ["ice_arrow_counter"],
        triggersOnBattleStart: true,
        params: { damage: { base: 15370, perStar: 5763.75 }, interval: 40, duration: 6, durationAtRank3: 10, meterAtRank5: 300, shatterChanceAtRank5: 0.5, shatterDamage: { base: 54509, perStar: 20440.875 } },
        interval(engine, stone) {
            return stone.params.interval || 40;
        },
        tick(engine, stone) {
            engine.triggerFrostCrystalSpike(stone);
        },
        describeInactive(engine, stone) {
            return `${stone.name} 未触发：本局未生成寒冰风暴`;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);