// 雷佑灵光（thunder-aegis）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "thunder-aegis",
        name: "雷佑灵光",
        element: "thunder",
        castTime: 1.3,
        cooldown: 60,
        baseEffectText: "以自身为中心释放神雷，造成伤害并多次触发连锁闪电，累计灵蕴值。",
        params: { damage: 187960, chainDuration: 10, chainInterval: 2, meterPerCast: 5000 },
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