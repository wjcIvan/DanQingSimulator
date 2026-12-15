// 神木骰（wood-dice）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "wood-dice",
        name: "神木骰",
        element: "wood",
        baseEffectText: "战斗每经过15秒，触发脉冲，对周围敌人造成48088苍木伤害，对周围最多10名队友造成16029苍木恢复效果。承伤职能气血恢复效果降低50%，输出职能气血恢复效果降低75%；",
        upgradeText: "2/5：脉冲的基础伤害和气血恢复效果提高37.5%；\n\n3/5：脉冲的基础伤害和气血恢复效果提高37.5%；进入战斗的6秒内总计触发3次脉冲，脉冲对命中的队友和敌方累加800灵蕴值；\n\n4/5：脉冲的基础伤害和气血恢复效果提高37.5%；\n\n5/5：脉冲的基础伤害和气血恢复效果提高37.5%；累积触发3次脉冲后获得神木骰效果，脉冲会消耗1层神木骰效果，造成的伤害和气血恢复效果和累积灵蕴值增加200%。消耗神木骰效果的脉冲为自己获得灵蕴催化效果：15秒内自身所有灵蕴累积效率提升10%。",
        mechanics: ["pulse_counter"],
        params: { damage: { base: 48088, perStar: 18033 }, interval: 15, openingPulses: 3, openingWindow: 6, diceThreshold: 3, damageBonus: 2, meterAtRank3: 800, catalystBonus: 0.1, catalystDuration: 15 },
        interval(engine, stone) {
            return stone.params.interval || 15;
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