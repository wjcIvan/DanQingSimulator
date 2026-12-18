// 青芜浮生（verdant-life）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "verdant-life",
        name: "青芜浮生",
        element: "wood",
        castTime: 2,
        cooldown: 120,
        baseEffectText: "呼唤苍灵，立刻触发一次扩散的冲击波，造成194322苍木伤害和对队友产生64774苍木恢复效果，并召唤2只木引青灵，持续10秒，木引青灵攻击每次造成12648苍木伤害并对周围1名队友产生4216苍木恢复效果，对命中的队友和敌方累加50灵蕴值。承伤职能气血恢复效果降低50%，输出职能气血恢复效果降低75%。",
        params: { damage: 194322, attackDamage: 12648, attackInterval: 2.5, duration: 10, attackMeter: 50, spiritCount: 2, meterPerCast: 0 },
        cast(engine, skill, cast) {
            const { castEndAt, totalMultiplier } = cast;
            if (castEndAt <= engine.duration) {
                engine.scheduleEvent(castEndAt, () => {
                    engine.notifyCraftStoneCastEnd({ stoneId: skill.id });
                    engine.summonVerdantGiant(skill, totalMultiplier);
                });
                // 青芜浮生不算召唤技能，不触发唤灵，也不受唤灵 3 级间隔缩减影响。
                return castEndAt + Math.max(0.5, skill.cooldown || 0);
            }
            return engine.lingyunState.nextCastAt + (skill.cooldown || 0);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerLingyunSkill) Engine.registerLingyunSkill(def);
})(typeof self !== "undefined" ? self : globalThis);