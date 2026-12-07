// 五雷珠（five-thunder-orb）
(function (global) {
    const def = {
        id: "five-thunder-orb",
        name: "五雷珠",
        element: "thunder",
        baseEffectText: "战斗中每经过数秒，向选中目标发射一枚五雷珠，抵达目标位置后会引爆，造成神雷伤害和神雷恢复效果，最多治疗10个目标，超过5个目标时治疗量大幅降低；",
        upgradeText: "2/5：五雷珠的基础伤害和气血恢复效果提高；\n\n3/5：五雷珠的基础伤害和气血恢复效果提高，被五雷珠命中的敌方目标，各灵蕴抵抗降低，持续数秒；\n\n4/5：五雷珠的基础伤害和气血恢复效果提高；\n\n5/5：五雷珠的基础伤害和气血恢复效果提高，五雷珠在追击过程中会持续电击周围目标，造成神雷伤害和神雷恢复，并且爆炸后会对命中敌人在数秒内造成神雷伤害和神雷恢复，并累积灵蕴值。",
        mechanics: ["periodic_attack"],
        params: { damage: { base: 60000, perStar: 22500 }, interval: 20, dotDamage: { base: 8000, perStar: 3000 }, dotDuration: 5, flightShockDamage: { base: 4000, perStar: 1500 }, dotMeterPerTick: 200 }, // 【待S5确认】临时数值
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