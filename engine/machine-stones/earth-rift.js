// 裂地崩（earth-rift）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "earth-rift",
        name: "裂地崩",
        element: "wood",
        baseEffectText: "战斗中每经过60秒，会召唤一只苍木树人，召唤后能够使用一次裂地崩，对前方直线区域的所有敌人造成136288苍木伤害，并对周围最多10名队友产生45429苍木恢复效果（命中超过5名队友时恢复效果会大幅度降低）；",
        upgradeText: "2/5：裂地崩的基础伤害和气血恢复效果提高37.5%；\n\n3/5：裂地崩的基础伤害和气血恢复效果提高37.5%；裂地崩命中的敌方受到裂地崩·回响效果：在15秒内每1秒受到10024苍木伤害，并使周围气血最低的队友获得3341苍木恢复效果；\n\n4/5：裂地崩的基础伤害和气血恢复效果提高37.5%；\n\n5/5：裂地崩的基础伤害和气血恢复效果提高37.5%；苍木树人的召唤间隔减少至30秒，对命中的队友和敌方累加2000灵蕴值。",
        mechanics: ["on_wood_summon"],
        triggersOnBattleStart: true,
        params: { damage: { base: 136288, perStar: 51108 }, interval: 60, echoDamage: { base: 10024, perStar: 3759 }, echoDuration: 15, meterAtRank5: 2000, rank5Interval: 30 },
        interval(engine, stone) {
            const p = stone.params;
            const base = stone.rank >= 5 ? (p.rank5Interval || 30) : (p.interval || 60);
            // 唤灵 3 级：召唤间隔减少（按比例）。
            return Math.max(0.5, base * (1 - engine.getSummonIntervalReduction()));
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