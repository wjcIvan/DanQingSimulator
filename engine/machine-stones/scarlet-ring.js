// 赤焰天环（scarlet-ring）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "scarlet-ring",
        name: "赤焰天环",
        element: "fire",
        baseEffectText: "天火激化持续期间，在目标脚下生成赤焰天环，每2秒对目标和目标周围的敌人造成15587天火伤害，此效果由命中的所有敌人分摊；",
        upgradeText: "2/5：赤焰天环的基础伤害提高37.5%；\n\n3/5：赤焰天环的基础伤害提高37.5%，赤焰天环现在额外触发1次，造成2倍伤害；\n\n4/5：赤焰天环的基础伤害提高37.5%；\n\n5/5：赤焰天环的基础伤害提高37.5%，赤焰天环和天火激化的生效间隔缩短0.5秒，持续时间延长2秒。",
        mechanics: ["during_fire_amplify"],
        params: { damage: { base: 15587, perStar: 5845.125 }, interval: 2, extraTicksAtRank3: 1, extraTickMultiplier: 2 },
        onEvent(engine, stone, eventType) {
            // 赤焰天环：天火激化持续期间每2秒造成伤害。
            if (eventType !== EVENTS.FIRE_AMPLIFY_TICK) return;
            engine.triggerScarletRing(stone);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);