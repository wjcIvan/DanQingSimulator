// 烈火燎原（blazing-land）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "blazing-land",
        name: "烈火燎原",
        element: "fire",
        baseEffectText: "灼灼天炎效果结束时生成持续8秒的烈火燎原，每1秒造成31752天火伤害；",
        upgradeText: "2/5：烈火燎原的基础伤害提高37.5%；\n\n3/5：烈火燎原的基础伤害提高37.5%，灼灼天炎基础伤害提高20%；\n\n4/5：烈火燎原的基础伤害提高37.5%；\n\n5/5：烈火燎原的基础伤害提高37.5%，灼灼天炎使自身造成的所有灵蕴伤害提高30%，持续15秒。",
        mechanics: ["on_craft_fire_end"],
        params: { damage: { base: 31752, perStar: 11907 }, duration: 8, interval: 1, linyinBonus: 0.3, linyinDuration: 15, skyfireBonusAtRank3: 0.2 },
        init(engine, stone) {
            // 烈火燎原 3/5：提高灼灼天炎本体伤害。
            if (stone.rank >= 3) {
                engine.effects.fire.craftStoneDamageBonus += stone.params.skyfireBonusAtRank3 || 0;
            }
        },
        onEvent(engine, stone, eventType, event) {
            if (event.stoneId !== "blazing-skyfire") return;
            // 烈火燎原 5/5：灼灼天炎使自身所有灵蕴伤害提高30%，持续15秒。
            if (eventType === EVENTS.CRAFT_STONE_CAST_START) {
                if (stone.rank >= 5) engine.startBlazingLandLinyin(stone);
                return;
            }
            // 烈火燎原：灼灼天炎结束时生成烈火燎原。
            if (eventType === EVENTS.CRAFT_STONE_CAST_END) {
                engine.triggerBlazingLand(stone);
            }
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);