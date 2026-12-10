// 青芜浮生（verdant-life）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "verdant-life",
        name: "青芜浮生",
        element: "wood",
        castTime: 2,
        cooldown: 120,
        baseEffectText: "在目标位置召唤木引青灵，持续攻击并累加灵蕴值。",
        params: { damage: 279561, attackDamage: 36667, attacks: 6, attackInterval: 2.5, duration: 20, attackMeter: 400, meterPerCast: 5000 },
        cast(engine, skill, cast) {
            const { castEndAt, totalMultiplier } = cast;
            if (castEndAt <= engine.duration) {
                engine.scheduleEvent(castEndAt, () => {
                    engine.notifyCraftStoneCastEnd({ stoneId: skill.id });
                    engine.summonVerdantGiant(skill, totalMultiplier);
                    // 唤灵 1 级：释放召唤技能时，自身灵蕴伤害提高
                    engine.triggerSummonLingyunBuff("summon");
                });
                // 青芜浮生在读条完成后才开始计算冷却；唤灵 3 级缩短召唤间隔。
                return castEndAt + Math.max(0.5, (skill.cooldown || 0) - engine.getSummonIntervalReduction());
            }
            return engine.lingyunState.nextCastAt + (skill.cooldown || 0);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerLingyunSkill) Engine.registerLingyunSkill(def);
})(typeof self !== "undefined" ? self : globalThis);