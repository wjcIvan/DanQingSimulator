// 裂地崩（earth-rift）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "earth-rift",
        name: "裂地崩",
        element: "wood",
        baseEffectText: "战斗中每经过数秒，会召唤一只苍木树人，召唤后能够使用一次裂地崩，对前方直线区域的所有敌人造成苍木伤害，并对周围最多10名队友产生苍木恢复效果（命中超过5名队友时恢复效果会大幅度降低），对命中的队友和敌方累加苍木值；",
        upgradeText: "2/5：裂地崩的基础伤害、气血恢复效果、苍木值累加效率提高；\n\n3/5：裂地崩的基础伤害、气血恢复效果、苍木值累加效率提高；裂地崩命中的敌方受到裂地崩·回响效果：在数秒内受到苍木伤害，并使周围气血最低的队友获得苍木恢复效果；\n\n4/5：裂地崩的基础伤害、气血恢复效果、苍木值累加效率提高；\n\n5/5：裂地崩的基础伤害、气血恢复效果、苍木值累加效率提高；苍木树人的召唤间隔减少数秒。",
        mechanics: ["on_wood_summon"],
        params: { damage: { base: 207708, perStar: 77890.5 }, interval: 20, echoDamage: { base: 10896, perStar: 4086 }, echoDuration: 6, meter: { base: 1000, perStar: 400 }, rank5IntervalReduction: 6 }, // 【待S5确认】临时数值
        interval(engine, stone) {
            const p = stone.params;
            const base = p.interval || 20;
            const rankAdjusted = stone.rank >= 5 ? Math.max(2, base - (p.rank5IntervalReduction || 0)) : base;
            // 唤灵 3 级：召唤间隔减少。
            return Math.max(0.5, rankAdjusted - engine.getSummonIntervalReduction());
        },
        tick(engine, stone) {
            engine.triggerEarthRift(stone);
        },
        describeInactive(engine, stone) {
            return `${stone.name} 未触发：本局未召唤苍木树人近似事件`;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);