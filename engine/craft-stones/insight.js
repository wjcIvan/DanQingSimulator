// 灵蕴洞察（insight）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "insight",
        name: "灵蕴洞察",
        category: "general",
        element: null,
        maxLevel: 3,
        baseEffectText: "进入战斗后每数秒获得 1 层灵蕴洞察；下一次灵蕴技消耗所有洞察，每层使其伤害提高。",
        upgrades: ["进入战斗后每 4 秒获得 1 层灵蕴洞察，每层使下一次灵蕴技伤害提高 3%【待S5确认】。", "灵蕴技能的基础伤害提高 10%【待S5确认】。", "灵蕴洞察每层对灵蕴技的伤害提高效果额外提升 1%【待S5确认】。"],
        params: { grantInterval: 4, insightBonusPerStack: 0.03, skillDamageBonus: 0.1, insightBonusPerStackUpgrade: 0.01 },
        init(engine, stone) {
            // 灵蕴洞察 1 级：进入战斗后每 grantInterval 秒获得 1 层洞察。
            if (stone.level < 1) return;
            let perStack = stone.params.insightBonusPerStack || 0;
            // 3 级：每层对灵蕴技的伤害提高效果额外提升。
            if (stone.level >= 3) {
                perStack += stone.params.insightBonusPerStackUpgrade || 0;
            }
            // 装备灵蕴洞察匠心石时，以匠心石数值覆盖默认每层增伤。
            engine.insightBonusPerStack = perStack;
            engine.insightGrantNextAt = stone.params.grantInterval || 4;
        },
        tick(engine, stone) {
            if (stone.level < 1 || engine.time < engine.insightGrantNextAt) return;
            const interval = stone.params.grantInterval || 4;
            engine.grantInsight(1, stone.id);
            engine.insightGrantNextAt += interval;
            if (engine.insightGrantNextAt <= engine.time) engine.insightGrantNextAt = engine.time + interval;
        },
        // 灵蕴洞察 2 级：灵蕴技能基础伤害提高。
        castDamage(engine, stone) {
            return stone.level >= 2 ? 1 + (stone.params.skillDamageBonus || 0) : 1;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerCraftStone) Engine.registerCraftStone(def);
})(typeof self !== "undefined" ? self : globalThis);