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
                    // 唤灵 1 级：释放召唤技能时，自身灵蕴伤害提高
                    engine.triggerSummonLingyunBuff("summon");
                });
                // 青芜浮生在读条完成后才开始计算冷却；唤灵 3 级按比例缩短召唤间隔。
                return castEndAt + Math.max(0.5, (skill.cooldown || 0) * (1 - engine.getSummonIntervalReduction()));
            }
            return engine.lingyunState.nextCastAt + (skill.cooldown || 0);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerLingyunSkill) Engine.registerLingyunSkill(def);
})(typeof self !== "undefined" ? self : globalThis);