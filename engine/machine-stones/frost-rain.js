// 霜刺寒雨（frost-rain）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "frost-rain",
        name: "霜刺寒雨",
        element: "ice",
        baseEffectText: "玄冰激化的冻结效果触发时，对目标释放霜刺寒雨效果：数枚冰锥从天而降，对目标和目标周围的敌人造成95955玄冰伤害，此效果由命中的所有敌人分摊；",
        upgradeText: "2/5：霜刺寒雨的基础伤害提高37.5%；\n\n3/5：霜刺寒雨的基础伤害提高37.5%，并在触发时使自身获得灵蕴催化效果：15秒内自身所有灵蕴累积效率提升10%；\n\n4/5：霜刺寒雨的基础伤害提高37.5%；\n\n5/5：霜刺寒雨的基础伤害提高37.5%，玄冰激化的基础伤害提高50%。",
        mechanics: ["on_ice_freeze"],
        params: { damage: { base: 95955, perStar: 35983.125 }, amplifyBonusAtRank5: 0.5, catalystBonus: 0.1, catalystDuration: 15 },
        init(engine, stone) {
            // 霜刺寒雨 5/5：提高玄冰激化基础伤害。
            if (stone.rank >= 5) {
                engine.effects.ice.amplifyDamageBonus += stone.params.amplifyBonusAtRank5 || 0;
            }
        },
        onEvent(engine, stone, eventType, event) {
            // 霜刺寒雨：冻结触发时造成伤害。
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