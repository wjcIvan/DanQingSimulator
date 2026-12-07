// 雷暴云涌（thunder-guard）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "thunder-guard",
        name: "雷暴云涌",
        element: "thunder",
        baseEffectText: "战斗中每经过数秒，向选中目标和一个血量最低友方头顶产生一个雷暴云，雷暴云在数秒内持续电击，每秒造成神雷伤害和神雷治疗；",
        upgradeText: "2/5：雷暴云的基础伤害和气血恢复效果提高；\n\n3/5：雷暴云的基础伤害和气血恢复效果提高，雷暴云的电击频率提高，每次电击时累计灵蕴值；\n\n4/5：雷暴云的基础伤害和气血恢复效果提高；\n\n5/5：雷暴云的基础伤害和气血恢复效果提高，天雷护佑释放时，可以无视冷却产生一次雷暴云。",
        mechanics: ["during_craft_thunder"],
        params: { damage: { base: 15000, perStar: 5625 }, interval: 15, duration: 6, cloudInterval: 1, cloudIntervalAtRank3: 0.5, meterPerTickAtRank3: 300 }, // 【待S5确认】临时数值
        interval(engine, stone) {
            return stone.params.interval || 15;
        },
        tick(engine, stone) {
            engine.triggerThunderGuardCloud(stone);
        },
        onEvent(engine, stone, eventType, event) {
            // 雷暴云涌 5/5：天雷护佑释放时无视冷却再生成一次。
            if (eventType !== EVENTS.CRAFT_STONE_CAST_END) return;
            if (event.stoneId !== "thunder-aegis") return;
            if (stone.rank >= 5) engine.triggerThunderGuardCloud(stone);
        },
        describeInactive(engine, stone) {
            return `${stone.name} 未单列伤害：当前作为连锁闪电增伤窗口生效`;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);