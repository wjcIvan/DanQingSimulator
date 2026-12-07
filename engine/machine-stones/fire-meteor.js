// 烈焰突袭（fire-meteor）
(function (global) {
    const def = {
        id: "fire-meteor",
        name: "烈焰突袭",
        element: "fire",
        baseEffectText: "进入战斗时及之后每数秒召唤一个天火灵蕴，天火灵蕴召唤后会以较快的速度朝目标冲锋，冲锋至目标后自爆，对范围内敌人造成天火伤害，并累计灵蕴值；",
        upgradeText: "2/5：烈焰突袭的基础伤害提高；\n\n3/5：烈焰突袭的基础伤害提高，自爆后每秒造成天火伤害，持续数秒，并减速目标，持续数秒；\n\n4/5：烈焰突袭的基础伤害提高；\n\n5/5：烈焰突袭的基础伤害提高，累计的灵蕴值提升，释放烈焰突袭命中时，获得灵蕴洞察：下一次灵蕴技消耗所有洞察效果，每层洞察效果使该次灵蕴技造成的伤害提高。",
        mechanics: ["periodic_next_attack", "on_fire_amplify"],
        params: { damage: { base: 26594, perStar: 9972.75 }, interval: 20, meter: 2000, meterAtRank5: 3000, burnDamage: 5342, burnDuration: 10, burnInterval: 1, insightStacksAtRank5: 1 }, // 【待S5确认】临时数值
        interval(engine, stone) {
            const p = stone.params;
            return Math.max(0.5, (p.interval || 20) - engine.getSummonIntervalReduction());
        },
        tick(engine, stone) {
            engine.triggerFireMeteor(stone, "machine_periodic");
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (global.Engine && global.Engine.registerMachineStone) global.Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);