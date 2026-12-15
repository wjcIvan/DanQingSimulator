// 神雷·雷诀（thunder-verse）
(function (global) {
    const Engine = global.Engine;
    const EVENTS = Engine && Engine.EVENTS;
    const def = {
        id: "thunder-verse",
        name: "神雷·雷诀",
        category: "element",
        element: "thunder",
        maxLevel: 3,
        baseEffectText: "神雷激化触发后，自身的灵蕴伤害提高6%，持续30秒；",
        upgrades: ["神雷激化触发后，自身的灵蕴伤害提高6%，持续30秒；", "雷增强提高10%；", "战斗中周期触发的神雷效果的触发间隔减少30%。"],
        params: { lingyunDamageBonusOnAmplify: 0.06, duration: 30, thunderElementBonus: 0.1, intervalReductionPercentAtLevel3: 0.3 },
        onEvent(engine, stone, eventType, event) {
            // 神雷·雷诀 1 级：神雷激化后提高自身灵蕴伤害。
            if (eventType !== EVENTS.CRAFT_AMPLIFY) return;
            if (event.element !== "thunder" || stone.level < 1) return;
            engine.addLingyunDamageBuff(
                stone.params.lingyunDamageBonusOnAmplify || 0,
                stone.params.duration || 5,
                stone.id
            );
        },
        // 神雷·雷诀 2 级：神雷伤害提高。
        elementDamage(engine, stone, element) {
            return engine.getElementCraftElementBonus(stone, element);
        }
    };
    if (typeof module !== "undefined" && module.exports) module.exports = def;
    if (Engine && Engine.registerCraftStone) Engine.registerCraftStone(def);
})(typeof self !== "undefined" ? self : globalThis);