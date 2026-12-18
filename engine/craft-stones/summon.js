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
        baseEffectText: "释放召唤技能时，自身所有灵蕴伤害提高15%，持续15秒；",
        upgrades: ["释放召唤技能时，自身所有灵蕴伤害提高15%，持续15秒；", "召唤技能的基础伤害和气血恢复效果提高30%；", "召唤技能的召唤间隔减少10%。"],
        params: { lingyunDamageBonus: 0.15, duration: 15, summonBaseDamageBonus: 0.3, summonIntervalReductionPercent: 0.1 },
        onEvent(engine, stone, eventType, event) {
            // 唤灵 1 级：释放召唤技能时，自身所有灵蕴伤害提高15%，持续15秒。
            if (eventType !== EVENTS.CRAFT_SUMMON) return;
            if (stone.level < 1) return;
            // 同一块匠心石统一用自身 id 作为来源，多次召唤只刷新持续时间，不叠加层数。
            engine.addLingyunDamageBuff(
                stone.params.lingyunDamageBonus || 0.15,
                stone.params.duration || 15,
                stone.id,
                { refresh: true }
            );
        },
        // 唤灵 2 级：召唤技能的基础伤害提高。
        summonBase(engine, stone) {
            return stone.level >= 2 ? 1 + (stone.params.summonBaseDamageBonus || 0.3) : 1;
        },
        // 唤灵 3 级：召唤技能的召唤间隔减少（返回比例，0.1 = 10%）。
        summonInterval(engine, stone) {
            return stone.level >= 3 ? (stone.params.summonIntervalReductionPercent || 0.1) : 0;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerCraftStone) Engine.registerCraftStone(def);
})(typeof self !== "undefined" ? self : globalThis);