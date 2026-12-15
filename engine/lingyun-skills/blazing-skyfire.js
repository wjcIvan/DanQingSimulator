// 灼灼天炎（blazing-skyfire）
(function (global) {
    const Engine = global.Engine;
    const def = {
        id: "blazing-skyfire",
        name: "灼灼天炎",
        element: "fire",
        castTime: 5,
        cooldown: 120,
        baseEffectText: "召唤大量陨石，短暂的延迟后，在目标位置造成6段伤害，前5段造成167252伤害并附加900灵蕴值，最后一段造成325214伤害并附加1500灵蕴值。",
        params: { damage: 1161474, segmentCount: 6, lastSegmentDamage: 325214, meterPerSegment: 900, meterLastSegment: 1500, meterPerCast: 0 },
        cast(engine, skill, cast) {
            const { castTime, castEndAt, totalMultiplier } = cast;
            if (castEndAt <= engine.duration) {
                const segmentCount = skill.params.segmentCount || 6;
                const lastSegmentDamage = skill.params.lastSegmentDamage || 0;
                // 前 5 段均分，末段单独取值（末段更重）。
                const perSegmentDamage = ((skill.params.damage || 0) - lastSegmentDamage)
                    / Math.max(1, segmentCount - 1)
                    * (1 + (engine.effects.fire.craftStoneDamageBonus || 0));
                const lastDamage = lastSegmentDamage
                    * (1 + (engine.effects.fire.craftStoneDamageBonus || 0));
                const flameBody = engine.machineStoneMap.get("flame-body");
                for (let i = 0; i < segmentCount; i += 1) {
                    const delay = segmentCount === 1 ? 0 : (castTime * i / (segmentCount - 1));
                    const isLast = i === segmentCount - 1;
                    engine.scheduleEvent(engine.time + delay, () => {
                        const damage = isLast ? lastDamage : perSegmentDamage;
                        engine.addDamage(damage * engine.targetCount * totalMultiplier, skill.id, "craft_stone");
                        // 每段分别累加灵蕴值（前 5 段 900，末段 1500）。
                        engine.addMeter(skill.element, isLast
                            ? (skill.params.meterLastSegment || 0)
                            : (skill.params.meterPerSegment || 0), skill.id);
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