// 灵蕴催化（catalyst）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "catalyst",
        name: "灵蕴催化",
        category: "general",
        element: null,
        maxLevel: 3,
        baseEffectText: "灵蕴催化效果现在可以至多叠加至2层。灵蕴催化：15秒内自身所有灵蕴累积效率提升10%；",
        upgrades: ["灵蕴催化效果现在可以至多叠加至2层。灵蕴催化：15秒内自身所有灵蕴累积效率提升10%；", "灵蕴激化的基础伤害和气血恢复效果提高90%；", "触发任意灵蕴激化后，获得一层灵蕴催化。"],
        params: { meterEfficiencyPerStack: 0.1, maxStacks: 2, amplifyBaseBonus: 0.9, stacksOnAmplify: 1, stackDuration: 15 },
        onEvent(engine, stone, eventType) {
            // 灵蕴催化 3 级：触发任意灵蕴激化后获得 1 层催化（最多 2 层，持续 15 秒）。
            if (eventType !== EVENTS.CRAFT_AMPLIFY) return;
            if (stone.level < 3) return;
            const maxStacks = stone.params.maxStacks || 2;
            if (engine.catalystStacks >= maxStacks) {
                engine.catalystExpiresAt = engine.time + (stone.params.stackDuration || 15);
                return;
            }
            engine.catalystStacks += (stone.params.stacksOnAmplify || 1);
            engine.catalystExpiresAt = engine.time + (stone.params.stackDuration || 15);
            engine.addLog("buff", stone.id, `灵蕴催化 ${engine.catalystStacks} 层`, {
                buff: "catalyst",
                stacks: engine.catalystStacks
            });
        },
        // 灵蕴催化 2 级：激化基础伤害提高。
        amplifyBase(engine, stone) {
            return stone.level >= 2 ? 1 + (stone.params.amplifyBaseBonus || 0) : 1;
        },
        // 灵蕴催化 1 级：至少获得 1 层催化，每层催化提高灵蕴累积效率。
        meterEfficiency(engine, stone) {
            if (stone.level < 1) return 1;
            const maxStacks = stone.params.maxStacks || 2;
            let stacks = Math.min(engine.catalystStacks || 0, maxStacks);
            // 催化 buff 持续 15 秒，过期后仅保留 1 级保底 1 层。
            if (engine.catalystExpiresAt && engine.time > engine.catalystExpiresAt) {
                stacks = 0;
                engine.catalystStacks = 0;
            }
            stacks = Math.max(1, stacks);
            return 1 + stacks * (stone.params.meterEfficiencyPerStack || 0);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerCraftStone) Engine.registerCraftStone(def);
})(typeof self !== "undefined" ? self : globalThis);