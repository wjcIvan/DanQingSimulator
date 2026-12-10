// 寒潮冰涌（cold-tide）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "cold-tide",
        name: "寒潮冰涌",
        element: "ice",
        baseEffectText: "进入战斗及之后每数秒获得寒潮冰涌效果：下一次攻击引发寒潮，向敌人位置推进，对命中的所有敌人造成玄冰伤害，并对命中的敌人累加玄冰值；",
        upgradeText: "2/5：寒潮冰涌的基础伤害提高；\n\n3/5：寒潮冰涌的基础伤害提高，凝冰霜华的基础伤害提高；\n\n4/5：寒潮冰涌的基础伤害提高；\n\n5/5：寒潮冰涌的基础伤害提高，凝冰霜华在其持续期间最多向前方释放数道寒潮，累积的灵蕴值提升。",
        mechanics: ["periodic_next_attack"],
        params: { damage: { base: 38144, perStar: 14304 }, interval: 15, chargeDelay: 2, frostGloryBonusAtRank3: 0.3, meter: { base: 1000, perStar: 250 }, wavesAtRank5: 4 }, // 【待S5确认】临时数值
        interval(engine, stone) {
            return stone.params.interval || 15;
        },
        tick(engine, stone) {
            engine.grantColdTideCharge(stone);
        },
        init(engine, stone) {
            // 寒潮冰涌 3/5：提高凝冰霜华本体伤害。
            if (stone.rank >= 3) {
                engine.effects.ice.craftStoneDamageBonus += stone.params.frostGloryBonusAtRank3 || 0;
            }
        },
        onEvent(engine, stone, eventType, event) {
            // 寒潮冰涌 5/5：凝冰霜华持续期间最多释放数道寒潮。
            if (eventType !== EVENTS.CRAFT_STONE_CAST_END) return;
            if (event.stoneId !== "frost-glory") return;
            if (stone.rank >= 5) engine.triggerColdTideCraftWaves(stone);
        },
        describeInactive(engine, stone) {
            return `${stone.name} 未触发：未产生可消耗的寒潮攻击机会`;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);