// 腐木瘴风（rotten-gale）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "rotten-gale",
        name: "腐木瘴风",
        element: "wood",
        baseEffectText: "苍木激化触发苍木激化·绽放时额外触发腐木瘴风效果，敌方触发的腐木瘴风对周围5米的敌方造成22036苍木伤害；友方触发的腐木瘴风对最多10名队友产生7345苍木恢复效果（命中超过5名队友时恢复效果会大幅度降低），该效果由命中的所有玩家分摊；",
        upgradeText: "2/5：腐木瘴风的基础伤害和气血恢复效果提高37.5%；\n\n3/5：腐木瘴风的基础伤害和气血恢复效果提高37.5%；腐木瘴风和苍木激化造成的伤害和气血恢复效果提高20%，并累积500灵蕴值；\n\n4/5：腐木瘴风的基础伤害和气血恢复效果提高37.5%；\n\n5/5：腐木瘴风的基础伤害和气血恢复效果提高37.5%；青芜浮生命中的目标会在6秒内施加3次腐木瘴风效果。",
        mechanics: ["on_wood_bloom"],
        params: { damage: { base: 22036, perStar: 8263.5 }, amplifyBonusAtRank3: 0.2, meterAtRank3: 500, repeatCountAtRank5: 3, repeatWindowAtRank5: 6 },
        init(engine, stone) {
            // 腐木瘴风 3/5：提高腐木瘴风与苍木激化伤害。
            if (stone.rank >= 3) {
                engine.effects.wood.amplifyDamageBonus += stone.params.amplifyBonusAtRank3 || 0;
            }
        },
        onEvent(engine, stone, eventType, event) {
            // 腐木瘴风：苍木激化·绽放时额外触发。
            if (eventType === EVENTS.WOOD_BLOOM) {
                engine.triggerRottenGale(stone);
                return;
            }
            // 腐木瘴风 5/5：青芜浮生命中的目标在6秒内施加3次腐木瘴风。
            if (eventType === EVENTS.CRAFT_STONE_CAST_END && event.stoneId === "verdant-life" && stone.rank >= 5) {
                const repeats = Math.max(1, stone.params.repeatCountAtRank5 || 3);
                const window = Math.max(1, stone.params.repeatWindowAtRank5 || 6);
                for (let i = 0; i < repeats; i += 1) {
                    const at = (window * i) / repeats;
                    engine.scheduleEvent(engine.time + at, () => engine.triggerRottenGale(stone));
                }
            }
        },
        describeInactive(engine, stone) {
            return `${stone.name} 未触发：本局未触发苍木激化·绽放`;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);