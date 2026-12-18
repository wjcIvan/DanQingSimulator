// 机巧石关联生效单元测试。
// 目标：逐块验证机巧石描述中提到的「其他机巧石 / 匠心石 / 灵蕴技」是否真正接线生效。
// 运行：node --test machine-stones-synergy.test.js
const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const Engine = require("./engine.js");

const { CombatEngine, EVENTS } = Engine;

function createEngine(options = {}) {
    return new CombatEngine(
        {
            machineStones: options.machineStones || [],
            craftStone: options.craftStone || null,
            lingyunSkill: options.lingyunSkill || "blazing-skyfire"
        },
        {
            duration: options.duration ?? 10,
            targetCount: options.targetCount ?? 1,
            seed: options.seed ?? 20251210
        }
    );
}

function stoneOf(engine, id) {
    return engine.machineStoneMap.get(id);
}

function count(engine, mechanic) {
    return engine.breakdown.byMechanicCount[mechanic] || 0;
}

function damage(engine, mechanic) {
    return engine.breakdown.byMechanic[mechanic] || 0;
}

// 冻结灵蕴技施法，避免技能本体伤害/灵蕴值干扰。
function freezeLingyun(engine) {
    engine.lingyunState.nextCastAt = Number.POSITIVE_INFINITY;
}

// 冻结所有机巧石的周期触发，只保留事件联动。
function freezeStones(engine) {
    engine.machineStones.forEach(stone => {
        stone.nextAt = Number.POSITIVE_INFINITY;
    });
}

// 同时冻结灵蕴技与机巧石周期，仅验证手动派发的事件联动。
function quiesce(engine) {
    freezeLingyun(engine);
    freezeStones(engine);
}

// ===== 天火：灼灼天炎 ↔ 烈火燎原 / 爆焰燃空 =====
describe("天火关联：灼灼天炎 ↔ 烈火燎原 / 爆焰燃空", () => {
    test("烈火燎原：灼灼天炎结束时生成烈火燎原", () => {
        const engine = createEngine({
            machineStones: [{ id: "blazing-land", rank: 1 }],
            duration: 20
        });
        engine.simulate();
        assert.ok(count(engine, "machine_blazing_land") > 0, "灼灼天炎结束后应触发烈火燎原");
    });

    test("烈火燎原 5/5：灼灼天炎施法开始后提高自身灵蕴伤害", () => {
        const engine = createEngine({ machineStones: [{ id: "blazing-land", rank: 5 }] });
        quiesce(engine);
        assert.equal(engine.getLinyinMultiplier(), 1);
        engine.dispatchMachineStones(EVENTS.CRAFT_STONE_CAST_START, { stoneId: "blazing-skyfire" });
        assert.ok(engine.getLinyinMultiplier() > 1, "5/5 应获得灵蕴增伤窗口");
    });

    test("烈火燎原 3/5：提高灼灼天炎本体基础伤害", () => {
        const rank1 = createEngine({ machineStones: [{ id: "blazing-land", rank: 1 }] });
        const rank3 = createEngine({ machineStones: [{ id: "blazing-land", rank: 3 }] });
        assert.equal(rank1.effects.fire.craftStoneDamageBonus, 0);
        assert.ok(rank3.effects.fire.craftStoneDamageBonus > 0);
    });

    test("爆焰燃空：灼灼天炎每段伤害均触发一次额外天火伤害", () => {
        const engine = createEngine({
            machineStones: [{ id: "flame-body", rank: 1 }],
            duration: 10
        });
        engine.random = () => 0; // 必定触发
        engine.simulate();
        assert.equal(count(engine, "machine_flame_body"), 6, "6 段灼灼天炎应各触发一次爆焰燃空");
    });

    test("爆焰燃空 5/5：自身攻击（施法）可额外触发爆焰燃空，低星不触发", () => {
        const rank1 = createEngine({ machineStones: [{ id: "flame-body", rank: 1 }] });
        quiesce(rank1);
        rank1.random = () => 0;
        rank1.dispatchMachineStones(EVENTS.CRAFT_STONE_CAST_START, { stoneId: "blazing-skyfire" });
        assert.equal(count(rank1, "machine_flame_body_self"), 0);

        const rank5 = createEngine({ machineStones: [{ id: "flame-body", rank: 5 }] });
        quiesce(rank5);
        rank5.random = () => 0;
        rank5.dispatchMachineStones(EVENTS.CRAFT_STONE_CAST_START, { stoneId: "blazing-skyfire" });
        assert.equal(count(rank5, "machine_flame_body_self"), 1);
    });

    test("爆焰燃空 3/5：触发时累加天火灵蕴值", () => {
        const rank1 = createEngine({ machineStones: [{ id: "flame-body", rank: 1 }] });
        quiesce(rank1);
        const before1 = rank1.targets[0].meters.fire;
        rank1.triggerFlameBody(stoneOf(rank1, "flame-body"), "machine_flame_body");
        assert.equal(rank1.targets[0].meters.fire, before1);

        const rank3 = createEngine({ machineStones: [{ id: "flame-body", rank: 3 }] });
        quiesce(rank3);
        const before3 = rank3.targets[0].meters.fire;
        rank3.triggerFlameBody(stoneOf(rank3, "flame-body"), "machine_flame_body");
        assert.ok(rank3.targets[0].meters.fire > before3, "3/5 应累加灵蕴值");
    });
});

// ===== 天火激化 ↔ 赤焰天环 / 神火迸发 =====
describe("天火关联：天火激化 ↔ 赤焰天环 / 神火迸发", () => {
    test("赤焰天环：天火激化持续期间按间隔造成伤害", () => {
        const engine = createEngine({ machineStones: [{ id: "scarlet-ring", rank: 1 }], duration: 12 });
        quiesce(engine);
        engine.triggerAmplify("fire", "target");
        engine.simulate();
        assert.ok(count(engine, "machine_fire_tick") > 0, "天火激化期间应触发赤焰天环");
    });

    test("赤焰天环 5/5：生效间隔缩短、持续时间延长", () => {
        const rank1 = createEngine({ machineStones: [{ id: "scarlet-ring", rank: 1 }], duration: 14 });
        quiesce(rank1);
        rank1.triggerAmplify("fire", "target");
        rank1.simulate();

        const rank5 = createEngine({ machineStones: [{ id: "scarlet-ring", rank: 5 }], duration: 14 });
        quiesce(rank5);
        rank5.triggerAmplify("fire", "target");
        rank5.simulate();

        assert.ok(count(rank5, "machine_fire_tick") > count(rank1, "machine_fire_tick"),
            "5/5 的赤焰天环触发次数应更多");
    });

    test("神火迸发：天火激化影响的目标触发陨星", () => {
        const engine = createEngine({ machineStones: [{ id: "fireburst", rank: 1 }] });
        quiesce(engine);
        engine.triggerAmplify("fire", "target");
        assert.equal(count(engine, "machine_link"), 1);
    });

    test("神火迸发 5/5：延迟后额外造成一次伤害，低星不触发", () => {
        const rank1 = createEngine({ machineStones: [{ id: "fireburst", rank: 1 }], duration: 3 });
        quiesce(rank1);
        rank1.triggerAmplify("fire", "target");
        rank1.simulate();
        assert.equal(count(rank1, "machine_link_extra"), 0);

        const rank5 = createEngine({ machineStones: [{ id: "fireburst", rank: 5 }], duration: 3 });
        quiesce(rank5);
        rank5.triggerAmplify("fire", "target");
        rank5.simulate();
        assert.equal(count(rank5, "machine_link_extra"), 1);
    });

    test("神火迸发 3/5：提高天火激化基础伤害", () => {
        const rank1 = createEngine({ machineStones: [{ id: "fireburst", rank: 1 }] });
        const rank3 = createEngine({ machineStones: [{ id: "fireburst", rank: 3 }] });
        assert.equal(rank1.effects.fire.amplifyDamageBonus, 0);
        assert.ok(rank3.effects.fire.amplifyDamageBonus > 0);
    });
});

// ===== 玄冰：玄冰激化 ↔ 凛霜寒涌 / 霜刺寒雨 =====
describe("玄冰关联：玄冰激化 ↔ 凛霜寒涌 / 霜刺寒雨", () => {
    test("凛霜寒涌：玄冰激化触发寒气伤害", () => {
        const engine = createEngine({ machineStones: [{ id: "frost-surge", rank: 1 }], duration: 4 });
        quiesce(engine);
        engine.triggerAmplify("ice", "target");
        engine.simulate();
        assert.ok(count(engine, "machine_ice_amplify") > 0, "玄冰激化应激发凛霜寒涌");
    });

    test("凛霜寒涌 5/5：延迟后再次释放一次", () => {
        const rank1 = createEngine({ machineStones: [{ id: "frost-surge", rank: 1 }], duration: 5 });
        quiesce(rank1);
        rank1.triggerAmplify("ice", "target");
        rank1.simulate();
        assert.equal(count(rank1, "machine_ice_amplify_second"), 0);

        const rank5 = createEngine({ machineStones: [{ id: "frost-surge", rank: 5 }], duration: 5 });
        quiesce(rank5);
        rank5.triggerAmplify("ice", "target");
        rank5.simulate();
        assert.equal(count(rank5, "machine_ice_amplify_second"), 1);
    });

    test("凛霜寒涌 3/5：玄冰激化冻结命中累加灵蕴值", () => {
        const rank1 = createEngine({ machineStones: [{ id: "frost-surge", rank: 1 }] });
        const rank3 = createEngine({ machineStones: [{ id: "frost-surge", rank: 3 }] });
        assert.equal(rank1.effects.ice.freezeMeterBonus, 0);
        assert.ok(rank3.effects.ice.freezeMeterBonus > 0);
    });

    test("霜刺寒雨：玄冰激化冻结触发冰锥伤害", () => {
        const engine = createEngine({ machineStones: [{ id: "frost-rain", rank: 1 }], duration: 4 });
        quiesce(engine);
        engine.triggerAmplify("ice", "target");
        engine.simulate();
        assert.ok(count(engine, "machine_frost_rain") > 0, "冻结结算时应触发霜刺寒雨");
    });

    test("霜刺寒雨 3/5：触发时获得灵蕴催化", () => {
        const rank1 = createEngine({ machineStones: [{ id: "frost-rain", rank: 1 }], duration: 4 });
        quiesce(rank1);
        rank1.triggerAmplify("ice", "target");
        rank1.simulate();
        assert.equal(rank1.meterEfficiencyBuffs.length, 0);

        const rank3 = createEngine({ machineStones: [{ id: "frost-rain", rank: 3 }], duration: 4 });
        quiesce(rank3);
        rank3.triggerAmplify("ice", "target");
        rank3.simulate();
        assert.equal(rank3.meterEfficiencyBuffs.length, 1);
    });

    test("霜刺寒雨 5/5：提高玄冰激化基础伤害", () => {
        const rank1 = createEngine({ machineStones: [{ id: "frost-rain", rank: 1 }] });
        const rank5 = createEngine({ machineStones: [{ id: "frost-rain", rank: 5 }] });
        assert.equal(rank1.effects.ice.amplifyDamageBonus, 0);
        assert.ok(rank5.effects.ice.amplifyDamageBonus > 0);
    });
});

// ===== 凝冰霜华 ↔ 霜寒破裂 / 寒潮冰涌 =====
describe("玄冰关联：凝冰霜华 ↔ 霜寒破裂 / 寒潮冰涌", () => {
    test("霜寒破裂 3/5：凝冰霜华命中缩短其生效间隔", () => {
        const rank1 = createEngine({
            machineStones: [{ id: "frost-shatter", rank: 1 }],
            lingyunSkill: "frost-glory",
            duration: 10
        });
        rank1.simulate();

        const rank3 = createEngine({
            machineStones: [{ id: "frost-shatter", rank: 3 }],
            lingyunSkill: "frost-glory",
            duration: 10
        });
        rank3.simulate();

        assert.ok(count(rank3, "machine_frost_shatter") > count(rank1, "machine_frost_shatter"),
            "3/5 应因间隔缩短而多触发");
    });

    test("霜寒破裂 5/5：凝冰霜华施法时无视冷却额外召唤，低星不触发", () => {
        const rank1 = createEngine({
            machineStones: [{ id: "frost-shatter", rank: 1 }],
            lingyunSkill: "frost-glory",
            duration: 1
        });
        rank1.simulate();

        const rank5 = createEngine({
            machineStones: [{ id: "frost-shatter", rank: 5 }],
            lingyunSkill: "frost-glory",
            duration: 1
        });
        rank5.simulate();

        assert.equal(count(rank5, "machine_frost_shatter"), count(rank1, "machine_frost_shatter") + 1);
    });

    test("寒潮冰涌 3/5：提高凝冰霜华本体伤害", () => {
        const rank1 = createEngine({ machineStones: [{ id: "cold-tide", rank: 1 }] });
        const rank3 = createEngine({ machineStones: [{ id: "cold-tide", rank: 3 }] });
        assert.equal(rank1.effects.ice.craftStoneDamageBonus, 0);
        assert.ok(rank3.effects.ice.craftStoneDamageBonus > 0);
    });

    test("寒潮冰涌 5/5：凝冰霜华持续期间最多释放 4 道寒潮，低星不释放", () => {
        const rank1 = createEngine({
            machineStones: [{ id: "cold-tide", rank: 1 }],
            lingyunSkill: "frost-glory",
            duration: 6
        });
        rank1.simulate();
        assert.equal(stoneOf(rank1, "cold-tide").pendingCharges, 0);

        const rank5 = createEngine({
            machineStones: [{ id: "cold-tide", rank: 5 }],
            lingyunSkill: "frost-glory",
            duration: 6
        });
        rank5.simulate();
        assert.equal(stoneOf(rank5, "cold-tide").pendingCharges, 4);
    });
});

// ===== 苍木：苍木激化 ↔ 腐木瘴风 / 木引青灵 =====
describe("苍木关联：苍木激化 ↔ 腐木瘴风 / 木引青灵", () => {
    test("腐木瘴风：苍木激化绽放时触发", () => {
        const engine = createEngine({ machineStones: [{ id: "rotten-gale", rank: 1 }], duration: 8 });
        quiesce(engine);
        engine.triggerAmplify("wood", "target");
        engine.simulate();
        assert.ok(count(engine, "machine_rotten_gale") > 0, "苍木绽放应触发腐木瘴风");
    });

    test("腐木瘴风 3/5：提高苍木激化基础伤害", () => {
        const rank1 = createEngine({ machineStones: [{ id: "rotten-gale", rank: 1 }] });
        const rank3 = createEngine({ machineStones: [{ id: "rotten-gale", rank: 3 }] });
        assert.equal(rank1.effects.wood.amplifyDamageBonus, 0);
        assert.ok(rank3.effects.wood.amplifyDamageBonus > 0);
    });

    test("木引青灵：自身苍木激化触发时召唤木灵攻击", () => {
        const engine = createEngine({ machineStones: [{ id: "wood-spirit", rank: 1 }], duration: 5 });
        quiesce(engine);
        engine.triggerAmplify("wood", "self");
        engine.simulate();
        assert.ok(count(engine, "machine_wood_spirit") > 0, "自身苍木激化应召唤木引青灵");
    });

    test("木引青灵 5/5：木灵攻击缩短青芜浮生冷却", () => {
        const engine = createEngine({ machineStones: [{ id: "wood-spirit", rank: 5 }], duration: 5 });
        quiesce(engine);
        engine.lingyunState.nextCastAt = 100;
        engine.triggerAmplify("wood", "self");
        engine.simulate();
        assert.ok(engine.lingyunState.nextCastAt < 100, "5/5 木灵应缩短青芜浮生冷却");
    });
});

// ===== 青芜浮生 ↔ 碧藤缚灵 / 腐木瘴风 =====
describe("苍木关联：青芜浮生 ↔ 碧藤缚灵 / 腐木瘴风", () => {
    test("碧藤缚灵：青芜浮生施法结束触发藤蔓，单目标只命中 1 环", () => {
        const engine = createEngine({
            machineStones: [{ id: "paper-forest", rank: 1 }],
            lingyunSkill: "verdant-life",
            duration: 5
        });
        engine.simulate();
        assert.equal(count(engine, "machine_paper_forest"), 1);
    });

    test("碧藤缚灵：4 目标时 4 环依次命中，每目标只吃 1 次伤害", () => {
        const engine = createEngine({
            machineStones: [{ id: "paper-forest", rank: 1 }],
            lingyunSkill: "verdant-life",
            duration: 5,
            targetCount: 4
        });
        engine.simulate();
        assert.equal(count(engine, "machine_paper_forest"), 4);
        assert.ok(Math.abs(damage(engine, "machine_paper_forest") - 107213 * 4) < 1e-6);

        const buffEngine = createEngine({
            machineStones: [{ id: "paper-forest", rank: 3 }],
            lingyunSkill: "verdant-life",
            duration: 5,
            targetCount: 4
        });
        buffEngine.simulate();
        assert.equal(buffEngine.lingyunDamageBuffs.length, 1, "多环命中仍只保留 1 层灵蕴增伤");
        assert.ok(
            Math.abs(damage(buffEngine, "machine_paper_forest") - 107213 * 1.75 * 4 * 1.1) < 1e-6,
            "3/5 增伤应先于本次伤害结算，首次命中即吃到 10%"
        );
    });

    test("腐木瘴风 5/5：青芜浮生施法结束额外释放腐木瘴风", () => {
        const rank1 = createEngine({
            machineStones: [{ id: "rotten-gale", rank: 1 }],
            lingyunSkill: "verdant-life",
            duration: 2
        });
        rank1.simulate();
        assert.equal(count(rank1, "machine_rotten_gale"), 0);

        const rank5 = createEngine({
            machineStones: [{ id: "rotten-gale", rank: 5 }],
            lingyunSkill: "verdant-life",
            duration: 2
        });
        rank5.simulate();
        assert.equal(count(rank5, "machine_rotten_gale"), 1);
    });

    test("碧藤缚灵 5/5：命中目标附加持续伤害，低星不附加", () => {
        const rank1 = createEngine({
            machineStones: [{ id: "paper-forest", rank: 1 }],
            lingyunSkill: "verdant-life",
            duration: 12
        });
        rank1.simulate();
        assert.equal(count(rank1, "machine_paper_forest_dot"), 0);

        const rank5 = createEngine({
            machineStones: [{ id: "paper-forest", rank: 5 }],
            lingyunSkill: "verdant-life",
            duration: 12
        });
        rank5.simulate();
        assert.ok(count(rank5, "machine_paper_forest_dot") > 0, "5/5 应附加持续伤害");
    });
});

// ===== 神雷：神雷激化 ↔ 九霄雷动 / 雷霆震击 =====
describe("神雷关联：神雷激化 ↔ 九霄雷动 / 雷霆震击", () => {
    test("神雷激化：立刻伤害单目标只结算 1 次", () => {
        const engine = createEngine({ machineStones: [], duration: 5, targetCount: 1 });
        quiesce(engine);
        engine.triggerAmplify("thunder", "target");
        assert.equal(count(engine, "thunder_amplify"), 1);
        assert.ok(Math.abs(damage(engine, "thunder_amplify") - 128073) < 1e-6);
    });

    test("神雷激化：多目标时立刻伤害按目标数放大", () => {
        const engine = createEngine({ machineStones: [], duration: 5, targetCount: 3 });
        quiesce(engine);
        engine.triggerAmplify("thunder", "target");
        assert.equal(count(engine, "thunder_amplify"), 1);
        assert.ok(Math.abs(damage(engine, "thunder_amplify") - 128073 * 3) < 1e-6);
    });

    test("九霄雷动：神雷激化时降下雷电", () => {
        const engine = createEngine({ machineStones: [{ id: "nine-sky-thunder", rank: 1 }], duration: 5 });
        quiesce(engine);
        engine.triggerAmplify("thunder", "target");
        engine.simulate();
        assert.ok(count(engine, "machine_nine_sky_thunder") > 0, "神雷激化应触发九霄雷动");
    });

    test("九霄雷动 5/5：雷电由 2 道提高到 4 道", () => {
        const rank1 = createEngine({ machineStones: [{ id: "nine-sky-thunder", rank: 1 }], duration: 5 });
        quiesce(rank1);
        rank1.triggerAmplify("thunder", "target");
        rank1.simulate();
        assert.equal(count(rank1, "machine_nine_sky_thunder"), 2);

        const rank5 = createEngine({ machineStones: [{ id: "nine-sky-thunder", rank: 5 }], duration: 5 });
        quiesce(rank5);
        rank5.triggerAmplify("thunder", "target");
        rank5.simulate();
        assert.equal(count(rank5, "machine_nine_sky_thunder"), 4);
    });

    test("九霄雷动 3/5：触发时获得灵蕴催化", () => {
        const rank1 = createEngine({ machineStones: [{ id: "nine-sky-thunder", rank: 1 }], duration: 5 });
        quiesce(rank1);
        rank1.triggerAmplify("thunder", "target");
        rank1.simulate();
        assert.equal(rank1.meterEfficiencyBuffs.length, 0);

        const rank3 = createEngine({ machineStones: [{ id: "nine-sky-thunder", rank: 3 }], duration: 5 });
        quiesce(rank3);
        rank3.triggerAmplify("thunder", "target");
        rank3.simulate();
        assert.equal(rank3.meterEfficiencyBuffs.length, 1);
    });

    test("雷霆震击：神雷激化时造成多段雷击", () => {
        const engine = createEngine({ machineStones: [{ id: "thunder-shock", rank: 1 }], duration: 5 });
        quiesce(engine);
        engine.triggerAmplify("thunder", "target");
        engine.simulate();
        assert.ok(count(engine, "machine_thunder_shock") > 0, "神雷激化应触发雷霆震击");
    });

    test("雷霆震击 3/5：跳数翻倍", () => {
        const rank1 = createEngine({ machineStones: [{ id: "thunder-shock", rank: 1 }], duration: 5 });
        quiesce(rank1);
        rank1.triggerAmplify("thunder", "target");
        rank1.simulate();

        const rank3 = createEngine({ machineStones: [{ id: "thunder-shock", rank: 3 }], duration: 5 });
        quiesce(rank3);
        rank3.triggerAmplify("thunder", "target");
        rank3.simulate();

        assert.equal(count(rank3, "machine_thunder_shock"), count(rank1, "machine_thunder_shock") * 2);
    });
});

// ===== 雷佑灵光 ↔ 惊雷戟 / 雷暴云涌 =====
describe("神雷关联：雷佑灵光 ↔ 惊雷戟 / 雷暴云涌", () => {
    test("惊雷戟 5/5：连锁闪电命中触发额外惊雷戟，低星不触发", () => {
        const rank1 = createEngine({
            machineStones: [{ id: "thunder-spear", rank: 1 }],
            lingyunSkill: "thunder-aegis",
            duration: 6
        });
        rank1.simulate();
        assert.equal(count(rank1, "machine_chain"), 0);

        const rank5 = createEngine({
            machineStones: [{ id: "thunder-spear", rank: 5 }],
            lingyunSkill: "thunder-aegis",
            duration: 6
        });
        rank5.simulate();
        assert.ok(count(rank5, "machine_chain") > 0, "雷佑灵光连锁闪电应触发 5/5 惊雷戟");
    });

    test("雷暴云涌：雷佑灵光释放时生成雷云", () => {
        const rank1 = createEngine({
            machineStones: [{ id: "thunder-guard", rank: 1 }],
            lingyunSkill: "thunder-aegis",
            duration: 6
        });
        freezeStones(rank1); // 关闭自身周期触发，只验证施法联动
        rank1.simulate();
        assert.equal(count(rank1, "machine_thunder_guard_cloud"), 0);

        const rank5 = createEngine({
            machineStones: [{ id: "thunder-guard", rank: 5 }],
            lingyunSkill: "thunder-aegis",
            duration: 6
        });
        freezeStones(rank5);
        rank5.simulate();
        assert.ok(count(rank5, "machine_thunder_guard_cloud") > 0, "雷佑灵光释放应触发 5/5 雷暴云涌");
    });
});

// ===== 匠心石 ↔ 机巧石 =====
describe("匠心石关联：天火·熔火 ↔ 爆焰燃空 / 烈火燎原", () => {
    test("熔火 1 级：提高爆焰燃空与烈火燎原基础伤害", () => {
        const engine = createEngine({
            machineStones: [
                { id: "flame-body", rank: 1 },
                { id: "blazing-land", rank: 1 }
            ],
            craftStone: { id: "fire-melt", level: 1 }
        });
        assert.ok(Math.abs(engine.getCraftMachineBaseMultiplier("flame-body") - 1.4) < 1e-9);
        assert.ok(Math.abs(engine.getCraftMachineBaseMultiplier("blazing-land") - 1.4) < 1e-9);
        assert.equal(engine.getCraftMachineBaseMultiplier("rotten-gale"), 1);
    });

    test("熔火 3 级：灼灼天炎窗口内天火伤害概率追加熔火", () => {
        const level1 = createEngine({
            machineStones: [{ id: "flame-body", rank: 1 }],
            craftStone: { id: "fire-melt", level: 1 }
        });
        quiesce(level1);
        level1.random = () => 0;
        level1.fireMeltExpiresAt = 10;
        level1.triggerFlameBody(stoneOf(level1, "flame-body"), "machine_flame_body");
        assert.equal(count(level1, "craft_fire_melt"), 0);

        const level3 = createEngine({
            machineStones: [{ id: "flame-body", rank: 1 }],
            craftStone: { id: "fire-melt", level: 3 }
        });
        quiesce(level3);
        level3.random = () => 0;
        level3.fireMeltExpiresAt = 10;
        level3.triggerFlameBody(stoneOf(level3, "flame-body"), "machine_flame_body");
        assert.equal(count(level3, "craft_fire_melt"), 1);
    });
});

describe("匠心石关联：苍木·绽放 ↔ 腐木瘴风 / 碧藤缚灵", () => {
    test("绽放 1 级：提高腐木瘴风与碧藤缚灵基础伤害", () => {
        const engine = createEngine({
            machineStones: [
                { id: "rotten-gale", rank: 1 },
                { id: "paper-forest", rank: 1 }
            ],
            craftStone: { id: "wood-bloom", level: 1 }
        });
        assert.ok(Math.abs(engine.getCraftMachineBaseMultiplier("paper-forest") - 1.3) < 1e-9);
        assert.equal(engine.getCraftMachineBaseMultiplier("rotten-gale"), 1);
        assert.equal(engine.getCraftMachineBaseMultiplier("flame-body"), 1);
    });

    test("绽放 3 级：腐木瘴风额外造成伤害并缩短青芜浮生冷却", () => {
        const engine = createEngine({
            machineStones: [{ id: "rotten-gale", rank: 1 }],
            craftStone: { id: "wood-bloom", level: 3 },
            lingyunSkill: "verdant-life"
        });
        quiesce(engine);
        engine.lingyunState.nextCastAt = 100;
        const stone = stoneOf(engine, "rotten-gale");
        const before = damage(engine, "machine_rotten_gale");
        engine.triggerRottenGale(stone);
        assert.ok(damage(engine, "machine_rotten_gale") > before, "3/5 应追加苍木伤害");
        assert.equal(engine.lingyunState.nextCastAt, 99.5);
    });
});

describe("匠心石关联：玄冰·霜雪 ↔ 玄冰激化", () => {
    test("霜雪 1 级：玄冰激化触发寒冰风暴", () => {
        const engine = createEngine({
            machineStones: [{ id: "frost-surge", rank: 1 }],
            craftStone: { id: "ice-snow", level: 1 },
            duration: 4
        });
        quiesce(engine);
        engine.triggerAmplify("ice", "target");
        engine.simulate();
        assert.ok(count(engine, "ice_storm_frenzy") > 0, "玄冰激化应触发霜雪风暴");
    });

    test("霜雪 3 级：寒冰风暴触发时提高灵蕴伤害", () => {
        const engine = createEngine({
            machineStones: [{ id: "frost-surge", rank: 1 }],
            craftStone: { id: "ice-snow", level: 3 }
        });
        quiesce(engine);
        assert.equal(engine.lingyunDamageBuffs.length, 0);
        engine.triggerAmplify("ice", "target");
        assert.equal(engine.lingyunDamageBuffs.length, 1);
    });
});

describe("匠心石关联：神雷·雷诀 ↔ 雷系机巧石", () => {
    test("雷诀 1 级：神雷激化后提高自身灵蕴伤害", () => {
        const engine = createEngine({
            machineStones: [{ id: "nine-sky-thunder", rank: 1 }],
            craftStone: { id: "thunder-verse", level: 1 }
        });
        quiesce(engine);
        assert.equal(engine.lingyunDamageBuffs.length, 0);
        engine.triggerAmplify("thunder", "target");
        assert.equal(engine.lingyunDamageBuffs.length, 1);
    });

    test("雷诀 2 级：提高神雷伤害", () => {
        const engine = createEngine({
            machineStones: [{ id: "nine-sky-thunder", rank: 1 }],
            craftStone: { id: "thunder-verse", level: 2 }
        });
        assert.ok(Math.abs(engine.getCraftElementMultiplier("nine-sky-thunder") - 1.1) < 1e-9);
    });

    test("雷诀 3 级：雷系机巧石生效间隔减少 30%", () => {
        const base = createEngine({
            machineStones: [{ id: "thunder-spear", rank: 1 }],
            duration: 22
        });
        base.simulate();

        const buffed = createEngine({
            machineStones: [{ id: "thunder-spear", rank: 1 }],
            craftStone: { id: "thunder-verse", level: 3 },
            duration: 22
        });
        buffed.simulate();

        assert.equal(count(base, "machine_thunder_spear"), 3, "22 秒内触发 1 轮共 3 道");
        assert.equal(count(buffed, "machine_thunder_spear"), 6, "间隔缩短 30% 后触发 2 轮共 6 道");
    });
});

describe("匠心石关联：灵蕴唤灵 ↔ 召唤类机巧石", () => {
    test("唤灵 1 级：召唤类机巧石触发时提高自身灵蕴伤害", () => {
        const engine = createEngine({
            machineStones: [{ id: "fire-meteor", rank: 1 }],
            craftStone: { id: "summon", level: 1 }
        });
        quiesce(engine);
        assert.equal(engine.lingyunDamageBuffs.length, 0);
        engine.triggerFireMeteor(stoneOf(engine, "fire-meteor"));
        assert.equal(engine.lingyunDamageBuffs.length, 1);
        assert.ok(engine.getLinyinMultiplier() > 1);
    });

    test("唤灵 1 级：烈焰突袭先上灵蕴增伤再结算自爆伤害", () => {
        const engine = createEngine({
            machineStones: [{ id: "fire-meteor", rank: 1 }],
            craftStone: { id: "summon", level: 1 },
            duration: 1
        });
        freezeLingyun(engine);
        engine.simulate();
        const expected = 62640 * 1.15;
        assert.ok(Math.abs(damage(engine, "machine_periodic") - expected) < 1e-6);
    });

    test("唤灵 2 级：提高召唤技能基础伤害", () => {
        const engine = createEngine({ craftStone: { id: "summon", level: 2 } });
        assert.ok(Math.abs(engine.getSummonBaseMultiplier() - 1.3) < 1e-9);
    });

    test("唤灵 3 级：缩短召唤技能召唤间隔（作用于霜寒破裂）", () => {
        const base = createEngine({
            machineStones: [{ id: "frost-shatter", rank: 1 }],
            duration: 78
        });
        base.simulate();

        const buffed = createEngine({
            machineStones: [{ id: "frost-shatter", rank: 1 }],
            craftStone: { id: "summon", level: 3 },
            duration: 78
        });
        buffed.simulate();

        assert.equal(count(base, "machine_frost_shatter"), 2);
        assert.equal(count(buffed, "machine_frost_shatter"), 3);
    });

    test("唤灵 1 级：裂地崩召唤苍木树人时提高自身灵蕴伤害", () => {
        const engine = createEngine({
            machineStones: [{ id: "earth-rift", rank: 1 }],
            craftStone: { id: "summon", level: 1 }
        });
        quiesce(engine);
        assert.equal(engine.lingyunDamageBuffs.length, 0);
        engine.triggerEarthRift(stoneOf(engine, "earth-rift"));
        assert.equal(engine.lingyunDamageBuffs.length, 1);
    });

    test("唤灵 1 级：重复召唤只刷新持续时间，不叠加灵蕴增伤", () => {
        const engine = createEngine({
            machineStones: [
                { id: "fire-meteor", rank: 1 },
                { id: "earth-rift", rank: 1 }
            ],
            craftStone: { id: "summon", level: 1 }
        });
        quiesce(engine);
        engine.time = 2;
        engine.triggerFireMeteor(stoneOf(engine, "fire-meteor"));
        assert.equal(engine.lingyunDamageBuffs.length, 1);
        assert.equal(engine.lingyunDamageBuffs[0].expiresAt, 17);
        assert.ok(Math.abs(engine.getLinyinMultiplier() - 1.15) < 1e-9);

        engine.time = 10;
        engine.triggerEarthRift(stoneOf(engine, "earth-rift"));
        assert.equal(engine.lingyunDamageBuffs.length, 1, "再次召唤不应新增 buff 层数");
        assert.equal(engine.lingyunDamageBuffs[0].expiresAt, 25, "再次召唤应刷新持续时间");
        assert.ok(Math.abs(engine.getLinyinMultiplier() - 1.15) < 1e-9, "增伤不应叠加为 1.15²");
    });

    test("唤灵 1 级：青芜浮生不算召唤，不触发灵蕴增伤", () => {
        const engine = createEngine({
            craftStone: { id: "summon", level: 1 },
            lingyunSkill: "verdant-life",
            duration: 5
        });
        engine.simulate();
        assert.equal(engine.lingyunDamageBuffs.length, 0);
    });

    test("唤灵：青芜浮生不受 2/3 级召唤加成与间隔缩减影响", () => {
        const base = createEngine({ lingyunSkill: "verdant-life", duration: 4 });
        base.simulate();
        const summon = createEngine({
            craftStone: { id: "summon", level: 3 },
            lingyunSkill: "verdant-life",
            duration: 4
        });
        summon.simulate();
        assert.ok(Math.abs(summon.lingyunState.nextCastAt - base.lingyunState.nextCastAt) < 1e-9);
        assert.ok(Math.abs(damage(summon, "craft_stone") - damage(base, "craft_stone")) < 1e-6);
        assert.ok(Math.abs(damage(summon, "craft_stone_attack") - damage(base, "craft_stone_attack")) < 1e-6);
    });

    test("唤灵 1 级：木引青灵机巧石召唤时提高自身灵蕴伤害", () => {
        const engine = createEngine({
            machineStones: [{ id: "wood-spirit", rank: 1 }],
            craftStone: { id: "summon", level: 1 }
        });
        quiesce(engine);
        assert.equal(engine.lingyunDamageBuffs.length, 0);
        engine.triggerWoodSpirit(stoneOf(engine, "wood-spirit"), 1);
        assert.equal(engine.lingyunDamageBuffs.length, 1);
        assert.ok(engine.getLinyinMultiplier() > 1);
    });

    test("唤灵 2 级：提高木引青灵攻击伤害", () => {
        // 1 级与 2 级都触发唤灵 1 级的灵蕴增伤，只对比 2 级多出来的 30% 基础伤害。
        const base = createEngine({
            machineStones: [{ id: "wood-spirit", rank: 1 }],
            craftStone: { id: "summon", level: 1 },
            duration: 5
        });
        quiesce(base);
        base.triggerWoodSpirit(stoneOf(base, "wood-spirit"), 1);
        base.simulate();

        const buffed = createEngine({
            machineStones: [{ id: "wood-spirit", rank: 1 }],
            craftStone: { id: "summon", level: 2 },
            duration: 5
        });
        quiesce(buffed);
        buffed.triggerWoodSpirit(stoneOf(buffed, "wood-spirit"), 1);
        buffed.simulate();

        assert.equal(count(buffed, "machine_wood_spirit"), count(base, "machine_wood_spirit"));
        assert.ok(Math.abs(damage(buffed, "machine_wood_spirit") - damage(base, "machine_wood_spirit") * 1.3) < 1e-6);
    });

    test("唤灵 3 级：缩短木引青灵的召唤间隔", () => {
        const base = createEngine({ machineStones: [{ id: "wood-spirit", rank: 1 }] });
        const buffed = createEngine({
            machineStones: [{ id: "wood-spirit", rank: 1 }],
            craftStone: { id: "summon", level: 3 }
        });
        quiesce(base);
        quiesce(buffed);
        base.triggerAmplify("wood", "self");
        buffed.triggerAmplify("wood", "self");
        assert.equal(stoneOf(base, "wood-spirit").nextTriggerAt, 6);
        assert.ok(Math.abs(stoneOf(buffed, "wood-spirit").nextTriggerAt - 5.4) < 1e-9);
    });

    test("唤灵 2 级：提高裂地崩基础伤害", () => {
        const base = createEngine({ machineStones: [{ id: "earth-rift", rank: 1 }] });
        quiesce(base);
        base.triggerEarthRift(stoneOf(base, "earth-rift"));

        const buffed = createEngine({
            machineStones: [{ id: "earth-rift", rank: 1 }],
            craftStone: { id: "summon", level: 2 }
        });
        quiesce(buffed);
        buffed.triggerEarthRift(stoneOf(buffed, "earth-rift"));

        assert.ok(damage(buffed, "machine_earth_rift") > damage(base, "machine_earth_rift"));
    });

    test("唤灵 3 级：缩短裂地崩的召唤间隔", () => {
        const base = createEngine({
            machineStones: [{ id: "earth-rift", rank: 1 }],
            duration: 110
        });
        base.simulate();

        const buffed = createEngine({
            machineStones: [{ id: "earth-rift", rank: 1 }],
            craftStone: { id: "summon", level: 3 },
            duration: 110
        });
        buffed.simulate();

        assert.equal(count(base, "machine_earth_rift"), 2);
        assert.equal(count(buffed, "machine_earth_rift"), 3);
    });
});

describe("匠心石关联：灵蕴催化 ↔ 灵蕴激化 / 催化叠层", () => {
    test("催化 1 级：灵蕴催化上限提高到 2 层", () => {
        const base = createEngine({});
        const engine = createEngine({ craftStone: { id: "catalyst", level: 1 } });
        assert.equal(base.getMeterEfficiencyMaxStacks(), 1);
        assert.equal(engine.getMeterEfficiencyMaxStacks(), 2);
    });

    test("催化 2 级：灵蕴激化基础伤害提高 90%", () => {
        const base = createEngine({});
        const engine = createEngine({ craftStone: { id: "catalyst", level: 2 } });
        assert.equal(base.getAmplifyBaseMultiplier(), 1);
        assert.ok(Math.abs(engine.getAmplifyBaseMultiplier() - 1.9) < 1e-9);
    });

    test("催化 3 级：触发灵蕴激化后获得催化层数，最多 2 层", () => {
        const engine = createEngine({
            machineStones: [{ id: "nine-sky-thunder", rank: 1 }],
            craftStone: { id: "catalyst", level: 3 }
        });
        quiesce(engine);
        assert.equal(engine.catalystStacks, 0);
        engine.triggerAmplify("thunder", "target");
        assert.equal(engine.catalystStacks, 1);
        engine.triggerAmplify("thunder", "target");
        assert.equal(engine.catalystStacks, 2);
        engine.triggerAmplify("thunder", "target");
        assert.equal(engine.catalystStacks, 2, "不应超过 2 层");
    });
});

describe("匠心石关联：灵蕴洞察 ↔ 烈焰突袭 / 灵蕴技", () => {
    test("洞察 1 级：每 15 秒获得 3 层洞察", () => {
        const engine = createEngine({
            machineStones: [{ id: "fire-meteor", rank: 1 }],
            craftStone: { id: "insight", level: 1 },
            duration: 16
        });
        freezeStones(engine); // 关闭烈焰突袭周期，避免额外授予洞察
        engine.simulate();
        assert.equal(engine.insightStacks, 3);
    });

    test("洞察 2 级：消耗洞察时获得 12% 灵蕴增伤", () => {
        const level1 = createEngine({ craftStone: { id: "insight", level: 1 } });
        level1.grantInsight(1);
        level1.consumeInsight();
        assert.equal(level1.lingyunDamageBuffs.length, 0);

        const level2 = createEngine({ craftStone: { id: "insight", level: 2 } });
        level2.grantInsight(1);
        level2.consumeInsight();
        assert.equal(level2.lingyunDamageBuffs.length, 1);
        assert.ok(Math.abs(level2.craftStone.params.consumeDamageBonus - 0.12) < 1e-9);
    });

    test("洞察 3 级：每层洞察增伤额外提高 1%", () => {
        const level1 = createEngine({ craftStone: { id: "insight", level: 1 } });
        const level3 = createEngine({ craftStone: { id: "insight", level: 3 } });
        assert.ok(Math.abs(level1.insightBonusPerStack - 0.03) < 1e-9);
        assert.ok(Math.abs(level3.insightBonusPerStack - 0.06) < 1e-9);
    });

    test("烈焰突袭 5/5：触发时获得 5 层洞察，下次灵蕴技消耗", () => {
        const engine = createEngine({
            machineStones: [{ id: "fire-meteor", rank: 5 }],
            craftStone: { id: "insight", level: 1 },
            duration: 1
        });
        freezeStones(engine);
        engine.triggerFireMeteor(stoneOf(engine, "fire-meteor"));
        assert.equal(engine.insightStacks, 5, "5/5 烈焰突袭应授予 5 层洞察");
        engine.simulate();
        assert.equal(engine.insightStacks, 0, "灵蕴技施法应消耗洞察");
    });
});

describe("匠心石关联：灵蕴共鸣 ↔ 灵蕴技 / 灵蕴激化", () => {
    test("共鸣 1 级：灵蕴技命中触发持续伤害", () => {
        const engine = createEngine({
            machineStones: [{ id: "blazing-land", rank: 1 }],
            craftStone: { id: "resonance", level: 1 },
            duration: 6
        });
        engine.simulate();
        assert.equal(count(engine, "craft_resonance_dot"), 5);
    });

    test("共鸣 2 级：全元素增强 6%", () => {
        const base = createEngine({});
        const engine = createEngine({ craftStone: { id: "resonance", level: 2 } });
        assert.equal(base.getCraftElementMultiplier("blazing-skyfire"), 1);
        assert.ok(Math.abs(engine.getCraftElementMultiplier("blazing-skyfire") - 1.06) < 1e-9);
    });

    test("共鸣 3 级：灵蕴激化后缩短灵蕴技冷却，5 秒内只触发一次", () => {
        const engine = createEngine({
            machineStones: [{ id: "nine-sky-thunder", rank: 1 }],
            craftStone: { id: "resonance", level: 3 }
        });
        quiesce(engine);
        engine.lingyunState.nextCastAt = 100;
        engine.triggerAmplify("thunder", "target");
        assert.equal(engine.lingyunState.nextCastAt, 95);
        engine.triggerAmplify("thunder", "target");
        assert.equal(engine.lingyunState.nextCastAt, 95, "内置冷却内不应再次缩短");
    });
});

// ===== 对照 tianjipan_data 补充的遗漏断言 =====
describe("数据查漏补缺：描述中的细节效果", () => {
    test("爆焰燃空 5/5：自身触发有内置冷却，短时间多次施法只触发一次", () => {
        const engine = createEngine({ machineStones: [{ id: "flame-body", rank: 5 }] });
        quiesce(engine);
        engine.random = () => 0;
        engine.dispatchMachineStones(EVENTS.CRAFT_STONE_CAST_START, { stoneId: "blazing-skyfire" });
        engine.dispatchMachineStones(EVENTS.CRAFT_STONE_CAST_START, { stoneId: "blazing-skyfire" });
        assert.equal(count(engine, "machine_flame_body_self"), 1);
    });

    test("神木骰 3/5：脉冲累加灵蕴值，低星不累加", () => {
        const rank1 = createEngine({
            machineStones: [{ id: "wood-dice", rank: 1 }],
            lingyunSkill: "verdant-life"
        });
        quiesce(rank1);
        rank1.triggerWoodDicePulse(stoneOf(rank1, "wood-dice"));
        assert.equal(rank1.targets[0].meters.wood, 0);

        const rank3 = createEngine({
            machineStones: [{ id: "wood-dice", rank: 3 }],
            lingyunSkill: "verdant-life"
        });
        quiesce(rank3);
        rank3.triggerWoodDicePulse(stoneOf(rank3, "wood-dice"));
        assert.ok(rank3.targets[0].meters.wood > 0);
    });

    test("神木骰 5/5：脉冲消耗神木骰效果并使伤害提高 200%", () => {
        const plain = createEngine({
            machineStones: [{ id: "wood-dice", rank: 5 }],
            lingyunSkill: "verdant-life"
        });
        quiesce(plain);
        plain.triggerWoodDicePulse(stoneOf(plain, "wood-dice"));

        const lucky = createEngine({
            machineStones: [{ id: "wood-dice", rank: 5 }],
            lingyunSkill: "verdant-life"
        });
        quiesce(lucky);
        stoneOf(lucky, "wood-dice").pulseStacks = 1;
        lucky.triggerWoodDicePulse(stoneOf(lucky, "wood-dice"));

        assert.equal(stoneOf(lucky, "wood-dice").pulseStacks, 0);
        assert.equal(
            damage(lucky, "machine_wood_dice_pulse"),
            damage(plain, "machine_wood_dice_pulse") * 3
        );
    });

    test("神木骰：脉冲灵蕴值 3/5 起 800，灵蕴催化仅 5/5 消耗神木骰效果时获得", () => {
        const rank1 = createEngine({
            machineStones: [{ id: "wood-dice", rank: 1 }],
            lingyunSkill: "verdant-life"
        });
        quiesce(rank1);
        rank1.triggerWoodDicePulse(stoneOf(rank1, "wood-dice"));
        assert.equal(rank1.targets[0].meters.wood, 0);
        assert.equal(rank1.meterEfficiencyBuffs.length, 0);

        const rank3 = createEngine({
            machineStones: [{ id: "wood-dice", rank: 3 }],
            lingyunSkill: "verdant-life"
        });
        quiesce(rank3);
        rank3.triggerWoodDicePulse(stoneOf(rank3, "wood-dice"));
        assert.equal(rank3.targets[0].meters.wood, 800);

        const rank5 = createEngine({
            machineStones: [{ id: "wood-dice", rank: 5 }],
            lingyunSkill: "verdant-life"
        });
        quiesce(rank5);
        const stone = stoneOf(rank5, "wood-dice");
        rank5.triggerWoodDicePulse(stone);
        assert.equal(rank5.meterEfficiencyBuffs.length, 0, "未消耗神木骰效果时不给催化");
        stone.pulseStacks = 1;
        rank5.triggerWoodDicePulse(stone);
        assert.equal(rank5.meterEfficiencyBuffs.length, 1);
    });

    test("灵蕴伤害提高按乘法合并：同源两次 10% 为 1.21 倍", () => {
        const engine = createEngine({ machineStones: [] });
        engine.addLingyunDamageBuff(0.1, 10, "test-source");
        engine.addLingyunDamageBuff(0.1, 10, "test-source");
        assert.equal(Number(engine.getLinyinMultiplier().toFixed(6)), 1.21);
    });

    test("裂地崩 5/5：累加 2000 灵蕴值", () => {
        const rank1 = createEngine({
            machineStones: [{ id: "earth-rift", rank: 1 }],
            lingyunSkill: "verdant-life"
        });
        quiesce(rank1);
        rank1.triggerEarthRift(stoneOf(rank1, "earth-rift"));

        const rank5 = createEngine({
            machineStones: [{ id: "earth-rift", rank: 5 }],
            lingyunSkill: "verdant-life"
        });
        quiesce(rank5);
        rank5.triggerEarthRift(stoneOf(rank5, "earth-rift"));

        assert.equal(rank1.targets[0].meters.wood, 0);
        assert.ok(rank5.targets[0].meters.wood > 0);
    });

    test("霜刺寒雨：触发时不再累计灵蕴值", () => {
        const engine = createEngine({
            machineStones: [{ id: "frost-rain", rank: 1 }],
            lingyunSkill: "frost-glory"
        });
        quiesce(engine);
        engine.triggerFrostRain(stoneOf(engine, "frost-rain"));
        assert.equal(engine.targets[0].meters.ice, 0);
    });

    test("寒潮冰涌：3/5 起累加 1000 灵蕴值，5/5 提升至 2000", () => {
        const expected = { 1: 0, 2: 0, 3: 1000, 4: 1000, 5: 2000 };
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine({
                machineStones: [{ id: "cold-tide", rank }],
                lingyunSkill: "frost-glory",
                duration: 4
            });
            quiesce(engine);
            engine.grantColdTideCharge(stoneOf(engine, "cold-tide"));
            engine.simulate();
            assert.equal(engine.targets[0].meters.ice, expected[rank], `${rank} 星寒潮灵蕴值`);
        }
    });

    test("惊雷戟 3/5：额外发射并累计 300 灵蕴值", () => {
        const rank1 = createEngine({
            machineStones: [{ id: "thunder-spear", rank: 1 }],
            lingyunSkill: "thunder-aegis"
        });
        quiesce(rank1);
        rank1.triggerThunderSpear(stoneOf(rank1, "thunder-spear"));

        const rank3 = createEngine({
            machineStones: [{ id: "thunder-spear", rank: 3 }],
            lingyunSkill: "thunder-aegis"
        });
        quiesce(rank3);
        rank3.triggerThunderSpear(stoneOf(rank3, "thunder-spear"));

        assert.equal(rank1.targets[0].meters.thunder, 0);
        assert.equal(rank3.targets[0].meters.thunder, 300);
    });

    test("雷霆震击 5/5：结束时爆炸并累计灵蕴值", () => {
        const engine = createEngine({
            machineStones: [{ id: "thunder-shock", rank: 5 }],
            lingyunSkill: "thunder-aegis",
            duration: 31
        });
        quiesce(engine);
        engine.triggerThunderShock(stoneOf(engine, "thunder-shock"));
        engine.simulate();
        assert.equal(count(engine, "machine_thunder_shock_burst"), 1);
        assert.ok(engine.targets[0].meters.thunder > 0);
    });

    test("雷暴云涌 5/5：每次电击累计灵蕴值，低星不累计", () => {
        const rank1 = createEngine({
            machineStones: [{ id: "thunder-guard", rank: 1 }],
            lingyunSkill: "thunder-aegis",
            duration: 2
        });
        quiesce(rank1);
        rank1.triggerThunderGuardCloud(stoneOf(rank1, "thunder-guard"));
        rank1.simulate();

        const rank3 = createEngine({
            machineStones: [{ id: "thunder-guard", rank: 3 }],
            lingyunSkill: "thunder-aegis",
            duration: 2
        });
        quiesce(rank3);
        rank3.triggerThunderGuardCloud(stoneOf(rank3, "thunder-guard"));
        rank3.simulate();

        const rank5 = createEngine({
            machineStones: [{ id: "thunder-guard", rank: 5 }],
            lingyunSkill: "thunder-aegis",
            duration: 2
        });
        quiesce(rank5);
        rank5.triggerThunderGuardCloud(stoneOf(rank5, "thunder-guard"));
        rank5.simulate();

        assert.equal(rank1.targets[0].meters.thunder, 0);
        assert.equal(rank3.targets[0].meters.thunder, 0);
        assert.ok(rank5.targets[0].meters.thunder > 0);
    });

    test("五雷珠 5/5：追击与持续伤害累计灵蕴值", () => {
        const engine = createEngine({
            machineStones: [{ id: "five-thunder-orb", rank: 5 }],
            lingyunSkill: "thunder-aegis",
            duration: 8
        });
        quiesce(engine);
        engine.triggerFiveThunderOrb(stoneOf(engine, "five-thunder-orb"));
        engine.simulate();
        assert.ok(count(engine, "machine_thunder_orb_dot") > 0);
        assert.ok(engine.targets[0].meters.thunder > 0);
    });

    test("元素匠心石 2 级：对应元素增强提高（火/冰 12%、木 10%）", () => {
        const fire = createEngine({
            machineStones: [{ id: "flame-body", rank: 1 }],
            craftStone: { id: "fire-melt", level: 2 }
        });
        const ice = createEngine({
            machineStones: [{ id: "frost-surge", rank: 1 }],
            craftStone: { id: "ice-snow", level: 2 }
        });
        const wood = createEngine({
            machineStones: [{ id: "rotten-gale", rank: 1 }],
            craftStone: { id: "wood-bloom", level: 2 }
        });
        assert.ok(Math.abs(fire.getCraftElementMultiplier("flame-body") - 1.12) < 1e-9);
        assert.ok(Math.abs(ice.getCraftElementMultiplier("frost-surge") - 1.12) < 1e-9);
        assert.ok(Math.abs(wood.getCraftElementMultiplier("rotten-gale") - 1.1) < 1e-9);
    });

    test("灵蕴催化 1 级：每层提高灵蕴累积效率", () => {
        const base = createEngine({});
        base.addMeter("fire", 1000, "test");

        const one = createEngine({ craftStone: { id: "catalyst", level: 1 } });
        one.addMeter("fire", 1000, "test");

        const two = createEngine({ craftStone: { id: "catalyst", level: 1 } });
        two.catalystStacks = 2;
        two.addMeter("fire", 1000, "test");

        assert.equal(base.targets[0].meters.fire, 1000);
        assert.ok(Math.abs(one.targets[0].meters.fire - 1100) < 1e-6);
        assert.ok(Math.abs(two.targets[0].meters.fire - 1200) < 1e-6);
    });
});