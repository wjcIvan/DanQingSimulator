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
        baseEffectText: "自身所有灵蕴累积效率提升；灵蕴催化最多叠加 2 层。",
        upgrades: ["灵蕴催化可叠加至 2 层，每层使灵蕴累积效率提高 10%【待S5确认】。", "灵蕴激化的基础伤害提高 10%【待S5确认】。", "触发任意灵蕴激化后，获得 1 层灵蕴催化。"],
        params: { meterEfficiencyPerStack: 0.1, maxStacks: 2, amplifyBaseBonus: 0.1, stacksOnAmplify: 1 },
        onEvent(engine, stone, eventType) {
            // 灵蕴催化 3 级：触发任意灵蕴激化后获得 1 层催化（最多 2 层）。
            if (eventType !== EVENTS.CRAFT_AMPLIFY) return;
            if (stone.level < 3) return;
            const maxStacks = stone.params.maxStacks || 2;
            if (engine.catalystStacks >= maxStacks) return;
            engine.catalystStacks += (stone.params.stacksOnAmplify || 1);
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
            const stacks = Math.max(1, Math.min(engine.catalystStacks || 0, maxStacks));
            return 1 + stacks * (stone.params.meterEfficiencyPerStack || 0);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerCraftStone) Engine.registerCraftStone(def);
})(typeof self !== "undefined" ? self : globalThis);