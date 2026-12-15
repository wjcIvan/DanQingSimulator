// 灵蕴洞察（insight）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "insight",
        name: "灵蕴洞察",
        category: "general",
        element: null,
        maxLevel: 3,
        baseEffectText: "进入战斗后，每15秒获得3层灵蕴洞察效果。灵蕴洞察：下一次灵蕴技消耗所有洞察效果，每层洞察效果使该次灵蕴技造成的伤害提高3%；",
        upgrades: ["进入战斗后，每15秒获得3层灵蕴洞察效果。灵蕴洞察：下一次灵蕴技消耗所有洞察效果，每层洞察效果使该次灵蕴技造成的伤害提高3%；", "消耗灵蕴洞察时，使自身在60秒内获得12%灵蕴伤害提高的效果；", "灵蕴洞察每层对灵蕴技能的伤害提高效果提升至6%。"],
        params: { grantInterval: 15, grantStacks: 3, insightBonusPerStack: 0.03, insightBonusPerStackAtLevel3: 0.06, consumeDamageBonus: 0.12, consumeDamageDuration: 60 },
        init(engine, stone) {
            // 灵蕴洞察 1 级：进入战斗后每 grantInterval 秒获得 grantStacks 层洞察。
            if (stone.level < 1) return;
            // 3 级：每层对灵蕴技的伤害提高效果提升至 6%。
            engine.insightBonusPerStack = stone.level >= 3
                ? (stone.params.insightBonusPerStackAtLevel3 || 0.06)
                : (stone.params.insightBonusPerStack || 0.03);
            engine.insightGrantNextAt = stone.params.grantInterval || 15;
            engine.insightGrantStacks = stone.params.grantStacks || 3;
        },
        tick(engine, stone) {
            if (stone.level < 1 || engine.time < engine.insightGrantNextAt) return;
            const interval = stone.params.grantInterval || 15;
            engine.grantInsight(stone.params.grantStacks || 3, stone.id);
            engine.insightGrantNextAt += interval;
            if (engine.insightGrantNextAt <= engine.time) engine.insightGrantNextAt = engine.time + interval;
        },
        // 灵蕴洞察 2 级：消耗洞察时获得 60 秒的灵蕴伤害提高。
        onInsightConsume(engine, stone) {
            if (stone.level < 2) return;
            engine.addLingyunDamageBuff(
                stone.params.consumeDamageBonus || 0.12,
                stone.params.consumeDamageDuration || 60,
                stone.id
            );
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerCraftStone) Engine.registerCraftStone(def);
})(typeof self !== "undefined" ? self : globalThis);