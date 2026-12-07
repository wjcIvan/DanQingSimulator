// 霜寒破裂（frost-shatter）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "frost-shatter",
        name: "霜寒破裂",
        element: "ice",
        baseEffectText: "进入战斗时及之后的每数秒，召唤一只冰霜灵蕴，向选中目标发射霜寒破裂，造成玄冰伤害；",
        upgradeText: "2/5：霜寒破裂的基础伤害提高；\n\n3/5：霜寒破裂的基础伤害提高，凝冰霜华命中时，减少霜寒破裂的生效间隔数秒；\n\n4/5：霜寒破裂的基础伤害提高；\n\n5/5：霜寒破裂的基础伤害提高，凝冰霜华现在会无视冷却召唤一只冰霜灵蕴。",
        mechanics: ["on_ice_elemental"],
        params: { damage: { base: 60632, perStar: 22737 }, interval: 12, rank3IntervalReduction: 3 }, // 【待S5确认】临时数值
        interval(engine, stone) {
            const p = stone.params;
            return Math.max(0.5, (p.interval || 12) - engine.getSummonIntervalReduction());
        },
        tick(engine, stone) {
            engine.triggerFrostShatter(stone);
        },
        onEvent(engine, stone, eventType, event) {
            // 霜寒破裂 5/5：凝冰霜华施法时无视冷却额外召唤一只。
            if (eventType !== EVENTS.CRAFT_STONE_CAST_START) return;
            if (event.stoneId !== "frost-glory") return;
            if (stone.rank >= 5) engine.triggerFrostShatter(stone);
        },
        describeInactive(engine, stone) {
            return `${stone.name} 未触发：本局未出现冰霜灵蕴`;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);