// 凝冰霜华（frost-glory）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "frost-glory",
        name: "凝冰霜华",
        element: "ice",
        castTime: 4,
        cooldown: 90,
        baseEffectText: "引导霜冻射线，对前方区域的所有敌人持续造成7段114286伤害，并附加4200灵蕴值。",
        params: { damage: 800002, segmentCount: 7, meterPerCast: 4200 },
        cast(engine, skill, cast) {
            const { castTime, castEndAt, totalMultiplier } = cast;
            if (castEndAt <= engine.duration) {
                const segmentCount = skill.params.segmentCount || 7;
                // 寒潮冰涌 3/5：凝冰霜华本体伤害提高。
                const perTick = ((skill.params.damage || 0) / segmentCount)
                    * (1 + (engine.effects.ice.craftStoneDamageBonus || 0));
                for (let i = 1; i <= segmentCount; i += 1) {
                    const delay = castTime * i / segmentCount;
                    engine.scheduleEvent(engine.time + delay, () => {
                        engine.addDamage(perTick * engine.targetCount * totalMultiplier, skill.id, "craft_stone");
                        engine.consumeColdTideCharge();
                        // 霜寒破裂 3/5：凝冰霜华命中时缩短其生效间隔。
                        engine.reduceFrostShatterInterval();
                    });
                }
                engine.scheduleEvent(castEndAt, () => {
                    engine.notifyCraftStoneCastEnd({ stoneId: skill.id });
                });
            }
            return engine.lingyunState.nextCastAt + (skill.cooldown || 0);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerLingyunSkill) Engine.registerLingyunSkill(def);
})(typeof self !== "undefined" ? self : globalThis);