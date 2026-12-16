// 烈焰突袭（fire-meteor）
(function (global) {
    const def = {
        id: "fire-meteor",
        name: "烈焰突袭",
        element: "fire",
        baseEffectText: "进入战斗时及之后每30秒召唤一个天火灵蕴，天火灵蕴召唤后会以较快的速度朝目标冲锋，冲锋至目标后自爆，对范围内敌人造成62640天火伤害；",
        upgradeText: "2/5：烈焰突袭的基础伤害提高37.5%；\n\n3/5：烈焰突袭的基础伤害提高37.5%，自爆后每秒造成13762天火伤害，持续10秒，并减速目标50%，持续2秒；\n\n4/5：烈焰突袭的基础伤害提高37.5%；\n\n5/5：烈焰突袭的基础伤害提高37.5%，自爆会对目标累积2000灵蕴值，释放烈焰突袭命中时，获得5层灵蕴洞察：下一次灵蕴技消耗所有洞察效果，每层洞察效果使该次灵蕴技造成的伤害提高3%。",
        mechanics: ["periodic_next_attack", "on_fire_amplify"],
        triggersOnBattleStart: true,
        params: { damage: { base: 62640, perStar: 23490 }, interval: 30, meter: 0, meterAtRank5: 2000, burnDamage: { base: 13762, perStar: 5160.75 }, burnDuration: 10, burnInterval: 1, insightStacksAtRank5: 5 },
        interval(engine, stone) {
            const p = stone.params;
            return Math.max(0.5, (p.interval || 30) * (1 - engine.getSummonIntervalReduction()));
        },
        tick(engine, stone) {
            engine.triggerFireMeteor(stone, "machine_periodic");
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (global.Engine && global.Engine.registerMachineStone) global.Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);