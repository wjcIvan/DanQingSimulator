// 机巧石 1-5 星效果单元测试。
// 目标：逐块验证各星级效果是否实现，并确保低星不会误触发高星专属效果。
// 运行：node --test machine-stones.test.js
const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const Engine = require("./engine.js");

const { CombatEngine, EVENTS, getMachineStoneDefs } = Engine;
const ALL_DEFS = getMachineStoneDefs();
const ALL_IDS = ALL_DEFS.map(def => def.id);

function createEngine(id, rank, options = {}) {
    return new CombatEngine(
        {
            machineStones: [{ id, rank }],
            lingyunSkill: options.lingyunSkill || "blazing-skyfire"
        },
        {
            duration: options.duration ?? 10,
            targetCount: options.targetCount ?? 1,
            clusterCount: options.clusterCount,
            seed: options.seed ?? 20251210
        }
    );
}

// 冻结灵蕴技施法，避免技能本体伤害/灵蕴值干扰机巧石计数。
function freezeLingyun(engine) {
    engine.lingyunState.nextCastAt = Number.POSITIVE_INFINITY;
}

// 同时冻结灵蕴技与机巧石周期触发，便于只验证手动触发的分支。
function quiesce(engine) {
    freezeLingyun(engine);
    engine.machineStones.forEach(stone => {
        stone.nextAt = Number.POSITIVE_INFINITY;
    });
}

function stoneOf(engine, id) {
    return engine.machineStoneMap.get(id);
}

function count(engine, mechanic) {
    return engine.breakdown.byMechanicCount[mechanic] || 0;
}

function collectScaledFields(value, prefix = [], out = []) {
    if (value && typeof value === "object" && !Array.isArray(value)
        && typeof value.base === "number" && typeof value.perStar === "number") {
        out.push({ path: prefix, base: value.base, perStar: value.perStar });
        return out;
    }
    if (value && typeof value === "object" && !Array.isArray(value)) {
        Object.keys(value).forEach(key => collectScaledFields(value[key], [...prefix, key], out));
    }
    return out;
}

function getPath(target, path) {
    return path.reduce((current, key) => (current == null ? current : current[key]), target);
}

describe("机巧石定义与星级参数", () => {
    test("注册表包含 20 块机巧石，且 2/5-5/5 升级文案齐全", () => {
        assert.equal(ALL_IDS.length, 20);
        for (const def of ALL_DEFS) {
            assert.ok(def.baseEffectText, `${def.id} 缺少基础效果文案`);
            for (const tier of ["2/5", "3/5", "4/5", "5/5"]) {
                assert.ok(def.upgradeText.includes(tier), `${def.id} 缺少 ${tier} 文案`);
            }
        }
    });

    for (const def of ALL_DEFS) {
        test(`${def.name}：所有 base/perStar 参数按 1-5 星线性展开`, () => {
            const fields = collectScaledFields(def.params);
            assert.ok(fields.length > 0, `${def.id} 没有可验证的星级成长参数`);
            for (let rank = 1; rank <= 5; rank += 1) {
                const engine = createEngine(def.id, rank);
                const params = stoneOf(engine, def.id).params;
                for (const field of fields) {
                    const expected = field.base + field.perStar * (rank - 1);
                    assert.equal(
                        getPath(params, field.path),
                        expected,
                        `${def.id}.${field.path.join(".")} 在 ${rank} 星应为 ${expected}`
                    );
                }
            }
        });
    }

    test("星级越界会被夹到 1-5 星", () => {
        assert.equal(stoneOf(createEngine("fire-meteor", 0), "fire-meteor").rank, 1);
        assert.equal(stoneOf(createEngine("fire-meteor", 9), "fire-meteor").rank, 5);
    });
});

describe("星级门控：init 常驻效果", () => {
    const gates = [
        { id: "frost-surge", path: ["ice", "freezeMeterBonus"], from: 3 },
        { id: "frost-rain", path: ["ice", "amplifyDamageBonus"], from: 5 },
        { id: "cold-tide", path: ["ice", "craftStoneDamageBonus"], from: 3 },
        { id: "fireburst", path: ["fire", "amplifyDamageBonus"], from: 3 },
        { id: "blazing-land", path: ["fire", "craftStoneDamageBonus"], from: 3 },
        { id: "rotten-gale", path: ["wood", "amplifyDamageBonus"], from: 3 }
    ];

    for (const gate of gates) {
        test(`${gate.id}：${gate.from} 星起才写入 ${gate.path.join(".")}`, () => {
            for (let rank = 1; rank <= 5; rank += 1) {
                const engine = createEngine(gate.id, rank);
                const value = getPath(engine.effects, gate.path);
                if (rank < gate.from) {
                    assert.equal(value, 0, `${gate.id} ${rank} 星不应有 ${gate.path.join(".")}`);
                } else {
                    assert.ok(value > 0, `${gate.id} ${rank} 星应启用 ${gate.path.join(".")}`);
                }
            }
        });
    }
});

describe("冰系机巧石", () => {
    test("凛霜寒涌：5/5 起释放第二段，1-4 星没有", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("frost-surge", rank, { duration: 4 });
            quiesce(engine);
            engine.triggerAmplify("ice", "target");
            engine.simulate();
            assert.equal(count(engine, "machine_ice_amplify"), 1, `${rank} 星第一段`);
            assert.equal(count(engine, "machine_ice_amplify_second"), rank >= 5 ? 1 : 0, `${rank} 星第二段`);
        }
    });

    test("霜寒破裂：5/5 凝冰霜华施法时额外召唤，低星不触发", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("frost-shatter", rank, { duration: 1 });
            quiesce(engine);
            engine.dispatchMachineStones(EVENTS.CRAFT_STONE_CAST_START, { stoneId: "frost-glory" });
            engine.simulate();
            assert.equal(count(engine, "machine_frost_shatter"), rank >= 5 ? 1 : 0, `${rank} 星`);
        }
    });

    test("霜寒破裂：3/5 起凝冰霜华命中缩短生效间隔", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("frost-shatter", rank);
            const stone = stoneOf(engine, "frost-shatter");
            stone.nextAt = 20;
            engine.reduceFrostShatterInterval();
            assert.equal(stone.nextAt, rank >= 3 ? 15 : 20, `${rank} 星`);
        }
    });

    test("霜刺寒雨：冻结触发伤害；3/5 起获得灵蕴催化", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("frost-rain", rank, { duration: 4 });
            quiesce(engine);
            engine.triggerAmplify("ice", "target");
            engine.simulate();
            assert.equal(count(engine, "machine_frost_rain"), 1, `${rank} 星伤害`);
            assert.equal(engine.meterEfficiencyBuffs.length, rank >= 3 ? 1 : 0, `${rank} 星灵蕴催化`);
        }
    });

    test("寒冰风暴：3/5 起持续 10 秒，5/5 每跳概率碎裂", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("frost-crystal-spike", rank, { duration: 12 });
            quiesce(engine);
            engine.random = () => 0;
            engine.triggerFrostCrystalSpike(stoneOf(engine, "frost-crystal-spike"));
            engine.simulate();
            const ticks = rank >= 3 ? 10 : 6;
            assert.equal(count(engine, "machine_frost_crystal_spike"), ticks, `${rank} 星跳数`);
            assert.equal(count(engine, "machine_frost_crystal_shatter"), rank >= 5 ? ticks : 0, `${rank} 星碎裂`);
        }
    });

    test("寒潮冰涌：5/5 凝冰霜华结束追加 4 道寒潮，低星不追加", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("cold-tide", rank);
            quiesce(engine);
            engine.dispatchMachineStones(EVENTS.CRAFT_STONE_CAST_END, { stoneId: "frost-glory" });
            assert.equal(stoneOf(engine, "cold-tide").pendingCharges, rank >= 5 ? 4 : 0, `${rank} 星`);
        }
    });

    test("寒潮冰涌：充能延迟后消耗并造成一次伤害", () => {
        const engine = createEngine("cold-tide", 1, { duration: 4 });
        quiesce(engine);
        engine.grantColdTideCharge(stoneOf(engine, "cold-tide"));
        engine.simulate();
        assert.equal(count(engine, "machine_cold_tide"), 1);
    });
});

describe("火系机巧石", () => {
    test("烈焰突袭：3/5 起附带灼烧；5/5 获得洞察并提高灵蕴值", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("fire-meteor", rank, { duration: 12 });
            quiesce(engine);
            engine.triggerFireMeteor(stoneOf(engine, "fire-meteor"), "machine_periodic");
            assert.equal(engine.insightStacks, rank >= 5 ? 5 : 0, `${rank} 星洞察`);
            assert.equal(engine.targets[0].meters.fire, rank >= 5 ? 2000 : 0, `${rank} 星灵蕴值`);
            engine.simulate();
            assert.equal(count(engine, "machine_periodic"), 1, `${rank} 星主伤害`);
            assert.equal(count(engine, "machine_fire_meteor_burn"), rank >= 3 ? 10 : 0, `${rank} 星灼烧`);
        }
    });

    test("赤焰天环：3/5 起每次额外触发一次", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("scarlet-ring", rank);
            quiesce(engine);
            engine.triggerScarletRing(stoneOf(engine, "scarlet-ring"));
            assert.equal(count(engine, "machine_fire_tick"), rank >= 3 ? 2 : 1, `${rank} 星`);
        }
    });

    test("赤焰天环：5/5 天火激化间隔缩短且持续延长", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("scarlet-ring", rank);
            quiesce(engine);
            engine.triggerAmplify("fire", "target");
            assert.equal(engine.fireAmplifyState.interval, rank >= 5 ? 1.5 : 2, `${rank} 星间隔`);
            assert.equal(engine.fireAmplifyState.activeUntilAt, rank >= 5 ? 12 : 10, `${rank} 星持续`);
        }
    });

    test("烈火燎原：天火结束生成烈火燎原；5/5 施法开始才有灵蕴增伤", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("blazing-land", rank, { duration: 9 });
            quiesce(engine);
            engine.dispatchMachineStones(EVENTS.CRAFT_STONE_CAST_START, { stoneId: "blazing-skyfire" });
            assert.equal(stoneOf(engine, "blazing-land").linyinExpiresAt || 0, rank >= 5 ? 15 : 0, `${rank} 星灵蕴增伤`);
            engine.dispatchMachineStones(EVENTS.CRAFT_STONE_CAST_END, { stoneId: "blazing-skyfire" });
            engine.simulate();
            assert.equal(count(engine, "machine_blazing_land"), 8, `${rank} 星烈火燎原`);
        }
    });

    test("爆焰燃空：3/5 起触发时累加灵蕴值", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("flame-body", rank);
            quiesce(engine);
            engine.triggerFlameBody(stoneOf(engine, "flame-body"), "machine_flame_body");
            assert.equal(engine.targets[0].meters.fire, rank >= 3 ? 500 : 0, `${rank} 星`);
        }
    });

    test("爆焰燃空：3/5 触发概率提升", () => {
        for (const rank of [1, 3]) {
            const engine = createEngine("flame-body", rank);
            quiesce(engine);
            engine.random = () => 0.4;
            engine.rollFlameBodyProc(stoneOf(engine, "flame-body"));
            assert.equal(count(engine, "machine_flame_body"), rank >= 3 ? 1 : 0, `${rank} 星`);
        }
    });

    test("爆焰燃空：5/5 自身施法有概率触发，低星不触发", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("flame-body", rank);
            quiesce(engine);
            engine.random = () => 0;
            engine.dispatchMachineStones(EVENTS.CRAFT_STONE_CAST_START, { stoneId: "blazing-skyfire" });
            assert.equal(count(engine, "machine_flame_body_self"), rank >= 5 ? 1 : 0, `${rank} 星`);
        }
    });

    test("神火迸发：5/5 延迟额外伤害，低星没有", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("fireburst", rank, { duration: 3 });
            quiesce(engine);
            engine.triggerFireburst(stoneOf(engine, "fireburst"));
            engine.simulate();
            assert.equal(count(engine, "machine_link"), 1, `${rank} 星主伤害`);
            assert.equal(count(engine, "machine_link_extra"), rank >= 5 ? 1 : 0, `${rank} 星额外伤害`);
        }
    });
});

describe("木系机巧石", () => {
    test("腐木瘴风：苍木绽放触发；5/5 青芜浮生结束在 6 秒内额外触发 3 次", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const bloomEngine = createEngine("rotten-gale", rank, { duration: 7 });
            quiesce(bloomEngine);
            bloomEngine.triggerAmplify("wood", "target");
            bloomEngine.simulate();
            assert.equal(count(bloomEngine, "machine_rotten_gale"), 3, `${rank} 星绽放触发`);

            const castEngine = createEngine("rotten-gale", rank, { duration: 10 });
            quiesce(castEngine);
            castEngine.dispatchMachineStones(EVENTS.CRAFT_STONE_CAST_END, { stoneId: "verdant-life" });
            castEngine.simulate();
            assert.equal(count(castEngine, "machine_rotten_gale"), rank >= 5 ? 3 : 0, `${rank} 星施法额外触发`);
        }
    });

    test("碧藤缚灵：3/5 起叠灵蕴增伤，5/5 才附带持续伤害", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("paper-forest", rank, { duration: 20 });
            quiesce(engine);
            engine.triggerPaperForest(stoneOf(engine, "paper-forest"));
            engine.simulate();
            // 单目标只被其中一环命中一次，不会吃满 4 波伤害。
            assert.equal(count(engine, "machine_paper_forest"), 1, `${rank} 星藤蔓命中`);
            assert.equal(engine.lingyunDamageBuffs.length, rank >= 3 ? 1 : 0, `${rank} 星灵蕴增伤层数`);
            // 单目标仅第一环命中，15 秒 DOT 共 15 跳。
            assert.equal(count(engine, "machine_paper_forest_dot"), rank >= 5 ? 15 : 0, `${rank} 星持续伤害`);
        }
    });

    test("神木骰：3/5 起进入战斗额外脉冲，1-2 星没有", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("wood-dice", rank);
            assert.equal(engine.delayedEvents.length, rank >= 3 ? 3 : 0, `${rank} 星开场脉冲`);
        }
    });

    test("神木骰：5/5 累积 3 次脉冲后获得神木骰效果，低星没有", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("wood-dice", rank);
            quiesce(engine);
            engine.random = () => 0;
            const stone = stoneOf(engine, "wood-dice");
            for (let i = 0; i < 3; i += 1) engine.triggerWoodDicePulse(stone);
            assert.equal(stone.pulseStacks || 0, rank >= 5 ? 1 : 0, `${rank} 星神木骰`);
        }
    });

    test("木引青灵：5/5 起持续时间延长，攻击次数增加", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("wood-spirit", rank, { duration: 37 });
            quiesce(engine);
            engine.triggerWoodSpirit(stoneOf(engine, "wood-spirit"), 1);
            engine.simulate();
            assert.equal(count(engine, "machine_wood_spirit"), rank >= 5 ? 8 : 4, `${rank} 星攻击次数`);
        }
    });

    test("木引青灵：3/5 起攻击时减少青芜浮生冷却，低星不减少", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("wood-spirit", rank, { duration: 37 });
            quiesce(engine);
            engine.lingyunState.nextCastAt = 100;
            engine.triggerWoodSpirit(stoneOf(engine, "wood-spirit"), 1);
            engine.simulate();
            const expected = rank >= 5 ? 92 : (rank >= 3 ? 96 : 100);
            assert.equal(engine.lingyunState.nextCastAt, expected, `${rank} 星冷却`);
        }
    });

    test("裂地崩：3/5 起附带回响，1-2 星没有", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("earth-rift", rank, { duration: 17 });
            quiesce(engine);
            engine.triggerEarthRift(stoneOf(engine, "earth-rift"));
            engine.simulate();
            assert.equal(count(engine, "machine_earth_rift_echo"), rank >= 3 ? 15 : 0, `${rank} 星回响`);
        }
    });

    test("裂地崩：5/5 召唤间隔由 60 秒缩短为 30 秒", () => {
        for (const rank of [1, 5]) {
            const engine = createEngine("earth-rift", rank, { duration: 70 });
            freezeLingyun(engine);
            engine.simulate();
            assert.equal(count(engine, "machine_earth_rift"), rank >= 5 ? 3 : 2, `${rank} 星召唤次数`);
        }
    });

    test("周期触发时机：五雷珠 20 秒首次触发，开局类机巧石立即触发", () => {
        const orbEarly = createEngine("five-thunder-orb", 1, { duration: 10 });
        freezeLingyun(orbEarly);
        orbEarly.simulate();
        assert.equal(count(orbEarly, "machine_thunder_orb"), 0, "10 秒内五雷珠不应触发");

        const orbAt20 = createEngine("five-thunder-orb", 1, { duration: 20 });
        freezeLingyun(orbAt20);
        orbAt20.simulate();
        assert.equal(count(orbAt20, "machine_thunder_orb"), 1, "20 秒时首次触发");

        const openingStones = [
            ["fire-meteor", "machine_periodic"],
            ["earth-rift", "machine_earth_rift"],
            ["frost-crystal-spike", "machine_frost_crystal_spike"],
            ["thunder-guard", "machine_thunder_guard_cloud"]
        ];
        for (const [id, mechanic] of openingStones) {
            const engine = createEngine(id, 1, { duration: 2 });
            freezeLingyun(engine);
            engine.simulate();
            assert.ok(count(engine, mechanic) > 0, `${id} 应开局触发`);
        }
    });
});

describe("雷系机巧石", () => {
    test("惊雷戟：3/5 起额外发射 3 发", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("thunder-spear", rank, { duration: 1 });
            quiesce(engine);
            engine.triggerThunderSpear(stoneOf(engine, "thunder-spear"));
            engine.simulate();
            assert.equal(count(engine, "machine_thunder_spear"), rank >= 3 ? 6 : 3, `${rank} 星`);
        }
    });

    test("惊雷戟：5/5 连锁闪电命中时补发，低星不补发", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("thunder-spear", rank);
            quiesce(engine);
            engine.dispatchMachineStones(EVENTS.CHAIN_LIGHTNING_HIT, { targetsHit: 2 });
            assert.equal(count(engine, "machine_chain"), rank >= 5 ? 1 : 0, `${rank} 星`);
        }
    });

    test("雷霆震击：3/5 起频率翻倍，5/5 结束时爆炸", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("thunder-shock", rank, {
                duration: 31,
                targetCount: 3,
                clusterCount: 3
            });
            quiesce(engine);
            const stone = stoneOf(engine, "thunder-shock");
            engine.triggerThunderShock(stone, 0);
            engine.simulate();
            assert.equal(count(engine, "machine_thunder_shock"), rank >= 3 ? 60 : 30, `${rank} 星跳数`);
            // 3/5 起额外命中 1 名敌人：总伤害 = 单跳伤害 × 命中数 × 跳数。
            const targets = rank >= 3 ? 3 : 2;
            const ticks = rank >= 3 ? 60 : 30;
            const expectedDamage = stone.params.damage * targets * ticks;
            assert.ok(
                Math.abs(engine.breakdown.byMechanic.machine_thunder_shock - expectedDamage) < 1e-6,
                `${rank} 星总伤害应包含 ${targets} 个命中目标`
            );
            assert.equal(count(engine, "machine_thunder_shock_burst"), rank >= 5 ? 1 : 0, `${rank} 星爆炸`);
        }
    });

    test("五雷珠：5/5 才有追击电击与爆炸后持续伤害", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("five-thunder-orb", rank, { duration: 10 });
            quiesce(engine);
            engine.triggerFiveThunderOrb(stoneOf(engine, "five-thunder-orb"));
            engine.simulate();
            assert.equal(count(engine, "machine_thunder_orb"), 1, `${rank} 星主伤害`);
            assert.equal(count(engine, "machine_thunder_orb_flight"), rank >= 5 ? 1 : 0, `${rank} 星追击电击`);
            assert.equal(count(engine, "machine_thunder_orb_dot"), rank >= 5 ? 6 : 0, `${rank} 星持续伤害`);
        }
    });

    test("雷暴云涌：3/5 起电击频率提高 50%", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("thunder-guard", rank, { duration: 12 });
            quiesce(engine);
            engine.triggerThunderGuardCloud(stoneOf(engine, "thunder-guard"));
            engine.simulate();
            assert.equal(count(engine, "machine_thunder_guard_cloud"), rank >= 3 ? 15 : 10, `${rank} 星`);
        }
    });

    test("雷暴云涌：5/5 雷佑灵光结束额外生成一次雷暴云", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("thunder-guard", rank, { duration: 12 });
            quiesce(engine);
            engine.dispatchMachineStones(EVENTS.CRAFT_STONE_CAST_END, { stoneId: "thunder-aegis" });
            engine.simulate();
            assert.equal(count(engine, "machine_thunder_guard_cloud"), rank >= 5 ? 15 : 0, `${rank} 星`);
        }
    });

    test("九霄雷动：5/5 雷电数量增加，3/5 起获得灵蕴催化", () => {
        for (const rank of [1, 2, 3, 4, 5]) {
            const engine = createEngine("nine-sky-thunder", rank, { duration: 5 });
            quiesce(engine);
            engine.triggerNineSkyThunder(stoneOf(engine, "nine-sky-thunder"));
            assert.equal(engine.meterEfficiencyBuffs.length, rank >= 3 ? 1 : 0, `${rank} 星灵蕴催化`);
            engine.simulate();
            assert.equal(count(engine, "machine_nine_sky_thunder"), rank >= 5 ? 4 : 2, `${rank} 星雷电数量`);
        }
    });
});