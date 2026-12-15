// 灵蕴共鸣（resonance）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "resonance",
        name: "灵蕴共鸣",
        category: "general",
        element: null,
        maxLevel: 3,
        baseEffectText: "灵蕴技能对命中的目标触发共鸣效果，使目标在30秒内，每秒造成13347伤害；",
        upgrades: ["灵蕴技能对命中的目标触发共鸣效果，使目标在30秒内，每秒造成13347伤害；", "全元素增强提高6%，全元素抵抗提高6%；", "触发任意灵蕴激化后，灵蕴技能的冷却减少5%，该效果每5秒至多触发一次。"],
        params: { dotDamage: 13347, dotDuration: 30, dotInterval: 1, allElementBonus: 0.06, cooldownReductionPercent: 0.05, cooldownReductionICD: 5 },
        onEvent(engine, stone, eventType) {
            // 灵蕴共鸣 1 级：灵蕴技命中后，目标在30秒内每秒受到13347伤害。
            if (eventType === EVENTS.CRAFT_LINGYUN_CAST) {
                if (stone.level < 1) return;
                const p = stone.params;
                const damage = p.dotDamage || 0;
                const duration = Math.max(1, p.dotDuration || 30);
                const interval = Math.max(0.1, p.dotInterval || 1);
                for (let t = interval; t <= duration + 1e-9; t += interval) {
                    engine.scheduleEvent(engine.time + t, () => {
                        engine.addDamage(damage * engine.targetCount, stone.id, "craft_resonance_dot");
                    });
                }
                return;
            }
            // 灵蕴共鸣 3 级：触发激化后灵蕴技冷却减少 5%（按剩余冷却计），内置冷却 5 秒。
            if (eventType === EVENTS.CRAFT_AMPLIFY) {
                if (stone.level < 3 || engine.time < engine.resonanceIcdExpiresAt) return;
                const percent = stone.params.cooldownReductionPercent || 0.05;
                const icd = stone.params.cooldownReductionICD || 5;
                const before = engine.lingyunState.nextCastAt;
                const remaining = Math.max(0, before - engine.time);
                engine.lingyunState.nextCastAt = engine.time + remaining * (1 - percent);
                engine.resonanceIcdExpiresAt = engine.time + icd;
                engine.addLog("buff", stone.id, `灵蕴技冷却 -${Math.round(percent * 100)}%`, {
                    buff: "resonance_cdr",
                    cooldownBefore: Number(before.toFixed(1)),
                    cooldownAfter: Number(engine.lingyunState.nextCastAt.toFixed(1))
                });
            }
        },
        // 灵蕴共鸣 2 级：全元素增强。
        elementDamage(engine, stone, element) {
            return stone.level >= 2 ? (stone.params.allElementBonus || 0) : 0;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerCraftStone) Engine.registerCraftStone(def);
})(typeof self !== "undefined" ? self : globalThis);