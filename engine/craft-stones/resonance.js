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
        baseEffectText: "灵蕴技能命中的目标获得共鸣效果，在数秒内每秒受到伤害。",
        upgrades: ["灵蕴技能命中目标时触发共鸣：目标在 5 秒内每秒受到 20000 伤害【待S5确认】。", "全元素增强提高 5%，全元素抵抗提高 5%【待S5确认】。", "触发任意灵蕴激化后，灵蕴技能冷却减少 5 秒，该效果每 5 秒至多触发一次。"],
        params: { dotDamage: 20000, dotDuration: 5, dotInterval: 1, allElementBonus: 0.05, cooldownReductionOnAmplify: 5, cooldownReductionICD: 5 },
        onEvent(engine, stone, eventType) {
            // 灵蕴共鸣 1 级：灵蕴技命中后，目标在数秒内每秒受到伤害。
            if (eventType === EVENTS.CRAFT_LINGYUN_CAST) {
                if (stone.level < 1) return;
                const p = stone.params;
                const damage = p.dotDamage || 0;
                const duration = Math.max(1, p.dotDuration || 5);
                const interval = Math.max(0.1, p.dotInterval || 1);
                for (let t = interval; t <= duration + 1e-9; t += interval) {
                    engine.scheduleEvent(engine.time + t, () => {
                        engine.addDamage(damage * engine.targetCount, stone.id, "craft_resonance_dot");
                    });
                }
                return;
            }
            // 灵蕴共鸣 3 级：触发激化后灵蕴技冷却减少，内置冷却 5 秒。
            if (eventType === EVENTS.CRAFT_AMPLIFY) {
                if (stone.level < 3 || engine.time < engine.resonanceIcdExpiresAt) return;
                const cd = stone.params.cooldownReductionOnAmplify || 0;
                const icd = stone.params.cooldownReductionICD || 5;
                const before = engine.lingyunState.nextCastAt;
                engine.lingyunState.nextCastAt = Math.max(engine.time, before - cd);
                engine.resonanceIcdExpiresAt = engine.time + icd;
                engine.addLog("buff", stone.id, `灵蕴技冷却 -${cd}s`, {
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