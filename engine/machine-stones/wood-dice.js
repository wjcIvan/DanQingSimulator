// 神木骰（wood-dice）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "wood-dice",
        name: "神木骰",
        element: "wood",
        baseEffectText: "战斗每经过数秒，触发脉冲，对周围敌人造成苍木伤害，对周围最多10名队友造成苍木恢复效果。承伤职能气血恢复效果降低，输出职能气血恢复效果降低。对命中的队友和敌方累加灵蕴值，释放后获得灵蕴催化效果：自身所有灵蕴累积效率提升；",
        upgradeText: "2/5：脉冲的基础伤害和气血恢复效果提高；\n\n3/5：脉冲的基础伤害和气血恢复效果提高；进入战斗的数秒内总计触发多次脉冲；\n\n4/5：脉冲的基础伤害和气血恢复效果提高；\n\n5/5：脉冲的基础伤害和气血恢复效果提高；累积触发多次脉冲后，神木骰根据投掷的点数使自身获得3层或6层六六大顺效果，脉冲会消耗1层六六大顺效果，造成的伤害和气血恢复效果增加。",
        mechanics: ["pulse_counter"],
        params: { damage: { base: 30000, perStar: 11250 }, interval: 8, openingPulses: 3, openingWindow: 6, diceThreshold: 3, luckMin: 3, luckMax: 6, damageBonus: { base: 0.4, perStar: 0.15000000000000002 }, meter: 800, catalystBonus: 0.1, catalystDuration: 4 }, // 【待S5确认】临时数值
        interval(engine, stone) {
            return stone.params.interval || 8;
        },
        tick(engine, stone) {
            engine.triggerWoodDicePulse(stone);
        },
        init(engine, stone) {
            // 神木骰 3/5：进入战斗后短时间内额外触发多次脉冲。
            if (stone.rank < 3) return;
            const pulses = Math.max(0, stone.params.openingPulses || 0);
            const window = Math.max(1, stone.params.openingWindow || 6);
            for (let i = 1; i <= pulses; i += 1) {
                const at = (window * i) / (pulses + 1);
                engine.scheduleEvent(engine.time + at, () => engine.triggerWoodDicePulse(stone));
            }
        },
        describeInactive(engine, stone) {
            return `${stone.name} 未触发：本局未产生苍木脉冲`;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);