// 烈火燎原（blazing-land）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "blazing-land",
        name: "烈火燎原",
        element: "fire",
        baseEffectText: "灼灼天炎效果结束时生成持续数秒的烈焰之地，造成天火伤害；",
        upgradeText: "2/5：烈焰之地的基础伤害提高；\n\n3/5：烈焰之地的基础伤害提高，灼灼天炎基础伤害提高；\n\n4/5：烈焰之地的基础伤害提高；\n\n5/5：烈焰之地的基础伤害提高，灼灼天炎使自身造成的所有灵蕴伤害提高，持续数秒。",
        mechanics: ["on_craft_fire_end"],
        params: { damage: { base: 29308, perStar: 10990.5 }, duration: 8, interval: 1, linyinBonus: 0.33, linyinDuration: 15, skyfireBonusAtRank3: 0.2 }, // 【待S5确认】临时数值
        init(engine, stone) {
            // 烈火燎原 3/5：提高灼灼天炎本体伤害。
            if (stone.rank >= 3) {
                engine.effects.fire.craftStoneDamageBonus += stone.params.skyfireBonusAtRank3 || 0;
            }
        },
        onEvent(engine, stone, eventType, event) {
            if (event.stoneId !== "blazing-skyfire") return;
            // 烈火燎原 5/5：灼灼天炎使自身所有灵蕴伤害提高一段时间。
            if (eventType === EVENTS.CRAFT_STONE_CAST_START) {
                if (stone.rank >= 5) engine.startBlazingLandLinyin(stone);
                return;
            }
            // 烈火燎原：灼灼天炎结束时生成烈焰之地。
            if (eventType === EVENTS.CRAFT_STONE_CAST_END) {
                engine.triggerBlazingLand(stone);
            }
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerMachineStone) Engine.registerMachineStone(def);
})(typeof self !== "undefined" ? self : globalThis);