// 腐木瘴风（rotten-gale）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "rotten-gale",
        name: "腐木瘴风",
        element: "wood",
        baseEffectText: "苍木激化触发苍木激化·绽放时额外触发腐木瘴风效果，敌方触发的腐木瘴风对周围敌方造成苍木伤害；友方触发的腐木瘴风对最多10名队友产生苍木恢复效果（命中超过5名队友时恢复效果会大幅度降低）；",
        upgradeText: "2/5：腐木瘴风的基础伤害和气血恢复效果提高；\n\n3/5：腐木瘴风的基础伤害和气血恢复效果提高；腐木瘴风和苍木激化造成的伤害和气血恢复效果提高，腐木瘴风的范围提升；\n\n4/5：腐木瘴风的基础伤害和气血恢复效果提高；\n\n5/5：腐木瘴风的基础伤害和气血恢复效果提高；青芜浮生释放后，立刻对命中的目标施加一次腐木瘴风效果。",
        mechanics: ["on_wood_bloom"],
        params: { damage: { base: 25042, perStar: 9390.75 }, amplifyBonusAtRank3: 0.4 },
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
            // 腐木瘴风 5/5：青芜浮生释放后立刻施加一次腐木瘴风。
            if (eventType === EVENTS.CRAFT_STONE_CAST_END && event.stoneId === "verdant-life" && stone.rank >= 5) {
                engine.triggerRottenGale(stone);
            }
        },
        describeInactive(engine, stone) {
            return `${stone.name} 未触发：本局未触发苍木激化·绽放`;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);