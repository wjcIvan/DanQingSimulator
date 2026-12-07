// 灼灼天炎（blazing-skyfire）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "blazing-skyfire",
        name: "灼灼天炎",
        element: "fire",
        castTime: 5,
        cooldown: 120,
        baseEffectText: "召唤大量陨石，短暂延迟后依次在目标位置造成范围伤害，并附加灵蕴值。",
        params: { damage: 693014, segmentCount: 6, meterPerCast: 5000 },
        cast(engine, skill, cast) {
            const { castTime, castEndAt, totalMultiplier } = cast;
            if (castEndAt <= engine.duration) {
                const segmentCount = skill.params.segmentCount || 6;
                // 烈火燎原 3/5：灼灼天炎本体基础伤害提高。
                const perSegmentDamage = ((skill.params.damage || 0) / segmentCount)
                    * (1 + (engine.effects.fire.craftStoneDamageBonus || 0));
                const flameBody = engine.machineStoneMap.get("flame-body");
                for (let i = 0; i < segmentCount; i += 1) {
                    const delay = segmentCount === 1 ? 0 : (castTime * i / (segmentCount - 1));
                    engine.scheduleEvent(engine.time + delay, () => {
                        engine.addDamage(perSegmentDamage * engine.targetCount * totalMultiplier, skill.id, "craft_stone");
                        // 爆焰燃空：灼灼天炎每次造成伤害时有概率触发一次额外天火伤害。
                        if (flameBody) engine.rollFlameBodyProc(flameBody);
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