// 霜刺寒雨（frost-rain）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "frost-rain",
        name: "霜刺寒雨",
        element: "ice",
        baseEffectText: "玄冰激化的冻结效果触发时，对目标释放霜刺寒雨效果：数枚冰锥从天而降，对目标和目标周围的敌人造成玄冰伤害，并累计灵蕴值，此效果由命中的所有敌人分摊；",
        upgradeText: "2/5：霜刺寒雨的基础伤害提高；\n\n3/5：霜刺寒雨的基础伤害提高，玄冰激化的基础伤害提高；\n\n4/5：霜刺寒雨的基础伤害提高；\n\n5/5：霜刺寒雨的基础伤害提高，并在触发时使自身获得持续数秒的灵蕴催化效果：自身所有灵蕴累积效率提升。",
        mechanics: ["on_ice_freeze"],
        params: { damage: { base: 81740, perStar: 30652.5 }, amplifyBonusAtRank3: 0.3, meter: 800, catalystBonus: 0.15, catalystDuration: 6 }, // 【待S5确认】临时数值
        init(engine, stone) {
            // 霜刺寒雨 3/5：提高玄冰激化基础伤害。
            if (stone.rank >= 3) {
                engine.effects.ice.amplifyDamageBonus += stone.params.amplifyBonusAtRank3 || 0;
            }
        },
        onEvent(engine, stone, eventType, event) {
            // 霜刺寒雨：冻结触发时造成伤害并累加灵蕴值。
            if (eventType !== EVENTS.ICE_AMPLIFY_FREEZE) return;
            engine.triggerFrostRain(stone, event);
        },
        describeInactive(engine, stone) {
            return `${stone.name} 未触发：本局未触发玄冰冻结`;
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);