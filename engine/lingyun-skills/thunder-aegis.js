// 雷佑灵光（thunder-aegis）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "thunder-aegis",
        name: "雷佑灵光",
        element: "thunder",
        castTime: 1.3,
        cooldown: 60,
        baseEffectText: "引动雷电，立刻震击周围的所有敌人和队友，造成216000伤害和86400神雷恢复效果，并在10秒内每2秒触发一次连锁闪电命中最多3队友和3名敌人，造成64800神雷伤害或25920神雷恢复效果，每次累计1500灵蕴值，承伤职能气血恢复效果降低50%，输出职能气血恢复效果降低75%。自身还会立刻获得27000神雷护盾，承伤职能的护盾效果提高500%。",
        params: { damage: 216000, chainDuration: 10, chainInterval: 2, chainDamage: 64800, chainMeterPerHit: 1500, maxChainTargets: 3, meterPerCast: 0 },
        cast(engine, skill, cast) {
            const { castEndAt, totalMultiplier } = cast;
            if (castEndAt <= engine.duration) {
                engine.scheduleEvent(castEndAt, () => {
                    engine.notifyCraftStoneCastEnd({ stoneId: skill.id });
                    engine.addDamage((skill.params.damage || 0) * engine.targetCount * totalMultiplier, skill.id, "craft_stone");
                    engine.scheduleThunderAegisChains(skill, totalMultiplier);
                });
            }
            // 雷佑灵光在读条完成后进入冷却；其余灵蕴技维持固定节奏。
            return castEndAt + (skill.cooldown || 0);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerLingyunSkill) Engine.registerLingyunSkill(def);
})(typeof self !== "undefined" ? self : globalThis);