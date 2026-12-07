// 灵蕴唤灵（summon）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "summon",
        name: "灵蕴唤灵",
        category: "general",
        element: null,
        maxLevel: 3,
        baseEffectText: "释放召唤技能时，自身所有灵蕴伤害提高，持续数秒。",
        upgrades: ["释放召唤技能时，自身所有灵蕴伤害提高 10%，持续 8 秒【待S5确认】。", "召唤技能的基础伤害提高 10%【待S5确认】。", "召唤技能的召唤间隔减少 0.2 秒【待S5确认】。"],
        params: { lingyunDamageBonus: 0.1, duration: 8, summonBaseDamageBonus: 0.1, summonIntervalReduction: 0.2 },
        onEvent(engine, stone, eventType, event) {
            // 唤灵 1 级：释放召唤技能时，自身所有灵蕴伤害提高，持续数秒。
            if (eventType !== EVENTS.CRAFT_SUMMON) return;
            if (stone.level < 1) return;
            engine.addLingyunDamageBuff(
                stone.params.lingyunDamageBonus || 0,
                stone.params.duration || 8,
                event.sourceId || "summon"
            );
        },
        // 唤灵 2 级：召唤技能的基础伤害提高。
        summonBase(engine, stone) {
            return stone.level >= 2 ? 1 + (stone.params.summonBaseDamageBonus || 0) : 1;
        },
        // 唤灵 3 级：召唤技能的召唤间隔减少。
        summonInterval(engine, stone) {
            return stone.level >= 3 ? (stone.params.summonIntervalReduction || 0) : 0;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerCraftStone) Engine.registerCraftStone(def);
})(typeof self !== "undefined" ? self : globalThis);