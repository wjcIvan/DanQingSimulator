// 五雷珠（five-thunder-orb）
(function (global) {
    const def = {
        id: "five-thunder-orb",
        name: "五雷珠",
        element: "thunder",
        baseEffectText: "战斗中每经过20秒，向选中目标发射一枚五雷珠，抵达目标位置后会引爆，造成62848神雷伤害和22616神雷恢复效果，最多治疗10个目标，超过5个目标时治疗量大幅降低；",
        upgradeText: "2/5：五雷珠的基础伤害和气血恢复效果提高37.5%；\n\n3/5：五雷珠的基础伤害和气血恢复效果提高37.5%，五雷珠命中后使自身灵蕴伤害提高3%，持续20秒；\n\n4/5：五雷珠的基础伤害和气血恢复效果提高37.5%；\n\n5/5：五雷珠的基础伤害和气血恢复效果提高37.5%，五雷珠在追击过程中会持续电击周围目标，每秒造成18454神雷伤害和6151神雷恢复，并且爆炸后会对命中敌人在6秒内每秒造成18454神雷伤害，并累积200灵蕴值。",
        mechanics: ["periodic_attack"],
        params: { damage: { base: 62848, perStar: 23568 }, interval: 20, dotDamage: { base: 18454, perStar: 6920.25 }, dotDuration: 6, flightShockDamage: { base: 18454, perStar: 6920.25 }, dotMeterPerTick: 200, lingyunBonusAtRank3: 0.03, lingyunBuffDuration: 20 },
        interval(engine, stone) {
            return stone.params.interval || 20;
        },
        tick(engine, stone) {
            engine.triggerFiveThunderOrb(stone);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (global.Engine && global.Engine.registerMachineStone) global.Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);