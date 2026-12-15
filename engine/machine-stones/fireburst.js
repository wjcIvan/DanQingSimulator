// 神火迸发（fireburst）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "fireburst",
        name: "神火迸发",
        element: "fire",
        baseEffectText: "受到天火激化影响的目标体内会喷发数枚陨星，砸向目标周围的区域，造成192864伤害。此效果由命中的所有敌人分摊；",
        upgradeText: "2/5：神火迸发的基础伤害提高37.5%；\n\n3/5：神火迸发的基础伤害提高37.5%，天火激化的基础伤害提高20%；\n\n4/5：神火迸发的基础伤害提高37.5%；\n\n5/5：神火迸发的基础伤害提高37.5%，并且变得更加激烈，因此会在短暂的延迟后额外造成1次伤害。",
        mechanics: ["on_fire_amplify"],
        params: { damage: { base: 192864, perStar: 72324 }, amplifyBonusAtRank3: 0.2, extraDelayAtRank5: 1.5 },
        init(engine, stone) {
            // 神火迸发 3/5：提高天火激化基础伤害。
            if (stone.rank >= 3) {
                engine.effects.fire.amplifyDamageBonus += stone.params.amplifyBonusAtRank3 || 0;
            }
        },
        onEvent(engine, stone, eventType, event) {
            // 神火迸发：天火激化影响的目标喷发陨星。
            if (eventType !== EVENTS.ELEMENT_AMPLIFY) return;
            if (event.element !== "fire") return;
            engine.triggerFireburst(stone);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);