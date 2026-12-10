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
        baseEffectText: "神雷激化后强化灵蕴伤害，并加快神雷效果节奏。",
        upgrades: ["神雷激化触发后 5 秒内，自身灵蕴伤害提高 20%【待S5确认】。", "雷增强提高 10%【待S5确认】。", "战斗中触发的神雷效果生效间隔减少 0.2 秒【待S5确认】。"],
        params: { lingyunDamageBonusOnAmplify: 0.2, duration: 5, thunderElementBonus: 0.1, intervalReductionAtLevel3: 0.2 },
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