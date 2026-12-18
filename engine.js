(function (global) {
    // ===== 单位模块注册表 =====
    // 每个机巧石 / 匠心石 / 灵蕴技一个模块文件，加载时通过 global.Engine.register* 自注册。
    // 浏览器按 <script> 顺序加载模块；Node 由本文件末尾的 UNIT_FILES 自动 require。
    const registry = {
        machineStones: new Map(),
        craftStones: new Map(),
        lingyunSkills: new Map()
    };

    function registerUnit(type, def) {
        if (!def || !def.id) {
            throw new Error(`Invalid ${type} module definition: missing id`);
        }
        registry[type].set(def.id, def);
    }

    function registerMachineStone(def) {
        registerUnit("machineStones", def);
    }

    function registerCraftStone(def) {
        registerUnit("craftStones", def);
    }

    function registerLingyunSkill(def) {
        registerUnit("lingyunSkills", def);
    }

    function getMachineStoneModule(id) {
        return registry.machineStones.get(id) || null;
    }

    function getCraftStoneModule(id) {
        return registry.craftStones.get(id) || null;
    }

    function getLingyunSkillModule(id) {
        return registry.lingyunSkills.get(id) || null;
    }

    

    // 把 { base, perStar } 按星级展开；其余值原样返回（支持嵌套对象/数组）。
    function resolveValue(value, starLevel) {
        if (value && typeof value === "object" && !Array.isArray(value)
            && Object.prototype.hasOwnProperty.call(value, "base")
            && Object.prototype.hasOwnProperty.call(value, "perStar")) {
            return value.base + value.perStar * starLevel;
        }
        if (Array.isArray(value)) {
            return value.map(item => resolveValue(item, starLevel));
        }
        if (value && typeof value === "object") {
            const resolved = {};
            Object.keys(value).forEach(key => {
                resolved[key] = resolveValue(value[key], starLevel);
            });
            return resolved;
        }
        return value;
    }

    // 机巧石参数按星级展开：1 级取 base，5 级取 base + 4 * perStar。
    function resolveMachineStoneParams(stoneDef, rank) {
        const level = Math.max(1, Math.min(5, parseInt(rank, 10) || 1));
        return resolveValue((stoneDef && stoneDef.params) || {}, level - 1);
    }

    // Node 下需要自动加载的模块文件（浏览器由 index.html / worker.js 的加载清单负责）。
    const UNIT_FILES = [
        "./engine/machine-stones/frost-surge.js",
        "./engine/machine-stones/frost-shatter.js",
        "./engine/machine-stones/frost-rain.js",
        "./engine/machine-stones/frost-crystal-spike.js",
        "./engine/machine-stones/cold-tide.js",
        "./engine/machine-stones/fire-meteor.js",
        "./engine/machine-stones/scarlet-ring.js",
        "./engine/machine-stones/blazing-land.js",
        "./engine/machine-stones/flame-body.js",
        "./engine/machine-stones/fireburst.js",
        "./engine/machine-stones/rotten-gale.js",
        "./engine/machine-stones/paper-forest.js",
        "./engine/machine-stones/wood-dice.js",
        "./engine/machine-stones/wood-spirit.js",
        "./engine/machine-stones/earth-rift.js",
        "./engine/machine-stones/thunder-spear.js",
        "./engine/machine-stones/thunder-shock.js",
        "./engine/machine-stones/five-thunder-orb.js",
        "./engine/machine-stones/thunder-guard.js",
        "./engine/machine-stones/nine-sky-thunder.js",
        "./engine/craft-stones/catalyst.js",
        "./engine/craft-stones/insight.js",
        "./engine/craft-stones/summon.js",
        "./engine/craft-stones/resonance.js",
        "./engine/craft-stones/fire-melt.js",
        "./engine/craft-stones/ice-snow.js",
        "./engine/craft-stones/wood-bloom.js",
        "./engine/craft-stones/thunder-verse.js",
        "./engine/lingyun-skills/blazing-skyfire.js",
        "./engine/lingyun-skills/frost-glory.js",
        "./engine/lingyun-skills/verdant-life.js",
        "./engine/lingyun-skills/thunder-aegis.js"
    ];

    // Public API
    const ELEMENT_LABELS = {
        fire: "天火",
        ice: "玄冰",
        wood: "苍木",
        thunder: "神雷"
    };

    const TICK_MS = 100;
    const TICK_SECONDS = TICK_MS / 1000;
    // 首轮预读（参考 S4 口径）：开局按已读条一部分计时，缩短首次施法完成时间。
    const OPENING_PRECAST_SECONDS_BY_SKILL = Object.freeze({
        "verdant-life": 2,
        "thunder-aegis": 1.3
    });
    
    const EVENTS = {
        CHAIN_LIGHTNING_HIT: "chain_lightning_hit",
        ELEMENT_AMPLIFY: "element_amplify",
        ICE_AMPLIFY_FREEZE: "ice_amplify_freeze",
        FIRE_AMPLIFY_TICK: "fire_amplify_tick",
        WOOD_BLOOM: "wood_bloom",
        CRAFT_STONE_CAST_START: "craft_stone_cast_start",
        CRAFT_STONE_CAST_END: "craft_stone_cast_end",
        // 匠心石内部事件
        CRAFT_LINGYUN_CAST: "craft_lingyun_cast",
        CRAFT_LINGYUN_CAST_END: "craft_lingyun_cast_end",
        CRAFT_AMPLIFY: "craft_amplify",
        CRAFT_SUMMON: "craft_summon"
    };
    // 机巧石事件派发的固定顺序表。顺序决定同一事件下模块的触发先后，从而固定 RNG 消耗顺序。
    const MACHINE_EVENT_ORDER = {
        [EVENTS.ELEMENT_AMPLIFY]: ["fireburst", "frost-surge", "wood-spirit", "thunder-shock", "nine-sky-thunder"],
        [EVENTS.FIRE_AMPLIFY_TICK]: ["scarlet-ring"],
        [EVENTS.ICE_AMPLIFY_FREEZE]: ["frost-rain"],
        [EVENTS.WOOD_BLOOM]: ["rotten-gale"],
        [EVENTS.CRAFT_STONE_CAST_START]: ["blazing-land", "flame-body", "frost-shatter"],
        [EVENTS.CRAFT_STONE_CAST_END]: ["blazing-land", "paper-forest", "rotten-gale", "cold-tide", "thunder-guard"],
        [EVENTS.CHAIN_LIGHTNING_HIT]: ["thunder-spear"]
    };
    const ICE_AMPLIFY_FINAL_DELAY = 2;
    const WOOD_AMPLIFY_INTERVAL = 1;
    const WOOD_AMPLIFY_DURATION = 6;
    const FLAME_BODY_MAX_STACKS = 12;
    const FLAME_BODY_DURATION = 12;
    const FLAME_BODY_TICK_INTERVAL = 1;
    const ELEMENT_TRIGGER_THRESHOLD = 10000;
    // 洞察默认每层增伤：烈焰突袭 5/5 授予的洞察在未装备灵蕴洞察匠心石时也生效。
    const DEFAULT_INSIGHT_BONUS_PER_STACK = 0.03;
    // 四系激化的伤害参数。激化是内置逻辑，不依赖具体丹青是否在编，
    // 因此伤害统一归到内置来源，不再计入任何丹青的贡献。
    const AMPLIFY_DAMAGE = {
        fire: { sourceId: "fire-amplify", tickDamage: 93628, interval: 2, duration: 10 },
        ice: { sourceId: "ice-amplify", initialDamage: 109754, finalDamage: 135327 },
        wood: { sourceId: "wood-amplify", tickDamage: 36608, bloomDamage: 51532, bloomEvery: 2 },
        // 神雷激化：立刻 128073 + 30 秒每秒 7274 持续伤害（8-灵蕴调整）。
        thunder: { sourceId: "thunder-amplify", damage: 128073, tickDamage: 7274, tickInterval: 1, duration: 30 }
    };

    // 内置激化来源的展示名。
    const AMPLIFY_SOURCE_LABELS = {
        "fire-amplify": "天火激化",
        "ice-amplify": "玄冰激化",
        "wood-amplify": "苍木激化",
        "thunder-amplify": "神雷激化"
    };

    // 机制名的中文展示。日志和拆解列表都用它，避免界面里混入内部 id。
    const MECHANIC_LABELS = {
        // 天火
        fire_amplify: "天火激化",
        // 玄冰
        ice_storm_frenzy: "玄冰风暴",
        ice_amplify: "玄冰激化",
        // 苍木
        wood_amplify: "苍木激化",
        wood_bloom: "苍木激化·绽放",
        // 神雷
        chain_lightning: "连锁闪电",
        chain_lightning_frenzy: "连锁闪电·雷暴",
        thunder_amplify: "神雷激化",
        // 匠心石
        craft_stone: "匠心石",
        craft_stone_attack: "匠心石·普攻",
        craft_fire_melt: "熔火",
        craft_resonance_dot: "灵蕴共鸣",
        // 机巧石·天火
        machine_periodic: "烈焰突袭·自爆",
        machine_fire_meteor_burn: "烈焰突袭·灼烧",
        machine_fire_tick: "赤焰天环",
        machine_blazing_land: "烈火燎原",
        machine_flame_body: "爆焰燃空",
        machine_flame_body_self: "爆焰燃空·自身",
        machine_link: "神火迸发",
        machine_link_extra: "神火迸发·追加",
        // 机巧石·玄冰
        machine_ice_amplify: "凛霜寒涌",
        machine_ice_amplify_second: "凛霜寒涌·二次",
        machine_frost_shatter: "霜寒破裂",
        machine_frost_rain: "霜刺寒雨",
        machine_frost_crystal_spike: "寒冰风暴",
        machine_frost_crystal_shatter: "寒冰风暴·碎裂",
        machine_cold_tide: "寒潮冰涌",
        // 机巧石·苍木
        machine_rotten_gale: "腐木瘴风",
        machine_paper_forest: "碧藤缚灵",
        machine_paper_forest_dot: "碧藤缚灵·持续",
        machine_wood_spirit: "木引青灵",
        machine_wood_dice_pulse: "神木骰·脉冲",
        machine_earth_rift: "裂地崩",
        machine_earth_rift_echo: "裂地崩·回响",
        // 机巧石·神雷
        machine_chain: "惊雷戟",
        machine_thunder_spear: "惊雷戟·周期",
        machine_thunder_shock: "雷霆震击",
        machine_thunder_shock_burst: "雷霆震击·爆炸",
        machine_nine_sky_thunder: "九霄雷动",
        machine_thunder_orb: "五雷珠",
        machine_thunder_orb_flight: "五雷珠·追击",
        machine_thunder_orb_dot: "五雷珠·持续",
        machine_thunder_guard_cloud: "雷暴云涌"
    };

    function getMechanicLabel(mechanic) {
        return MECHANIC_LABELS[mechanic] || mechanic;
    }
    // 烈焰突袭持续效果：最多 2 层，每层 10 秒，每 2 秒结算一次。
    const FIRE_METEOR_MAX_STACKS = 2;
    const FIRE_METEOR_TICK_INTERVAL = 2;
    const FIRE_METEOR_DURATION = 10;

    // 通用目标 buff 层数机制：每层独立计时，可叠层；达到上限后移除最早一层，再叠上新的一层。
    // maxStacks 传 0 表示没有层数上限；每层按 duration / tickInterval 结算固定次数，避免浮点边界漏跳或多跳。
    class StackBuff {
        constructor(maxStacks, duration, tickInterval = 0) {
            this.maxStacks = maxStacks > 0 ? maxStacks : Infinity;
            this.duration = duration;
            this.tickInterval = tickInterval;
            this.tickAt = 0;
            // layers 保存每层的 { expireAt, weight, ticksLeft }，始终按到期时间升序排列。
            this.layers = [];
        }

        // 清掉已到期的层，返回当前存活层数。
        prune(now) {
            if (this.layers.length > 0) {
                this.layers = this.layers.filter(layer => now <= layer.expireAt + 1e-9 && layer.ticksLeft !== 0);
            }
            if (this.layers.length === 0) this.tickAt = 0;
            return this.layers.length;
        }

        // 叠加一层；已达上限时先移除最早一层，再叠上新的一层。
        apply(now, duration, weight = 1, meta = null) {
            const life = Number.isFinite(duration) ? duration : this.duration;
            const hadLayers = this.prune(now) > 0;
            if (this.layers.length >= this.maxStacks) {
                this.layers.shift();
            }
            this.layers.push({
                expireAt: now + life,
                weight,
                meta,
                // tickInterval 为 0 表示纯状态层，不做周期结算，用 -1 表示不受次数约束。
                ticksLeft: this.tickInterval > 0 ? Math.max(1, Math.round(life / this.tickInterval)) : -1
            });
            this.layers.sort((a, b) => a.expireAt - b.expireAt);
            // 结算节奏在效果第一次出现时起表，之后只要还有层就一直走，不被新层打断。
            if (this.tickInterval > 0 && !hadLayers) {
                this.tickAt = now + this.tickInterval;
            }
            return this.layers.length;
        }

        // 所有存活层的效能之和，用于按层数倍乘伤害。
        get weight() {
            return this.layers.reduce((sum, layer) => sum + layer.weight, 0);
        }

        // 消费一次结算：返回参与本次结算的效能总和，并扣掉各层剩余次数。
        consumeTick(now) {
            const total = this.prune(now) > 0 ? this.weight : 0;
            this.layers.forEach(layer => {
                if (layer.ticksLeft > 0) layer.ticksLeft -= 1;
            });
            this.prune(now);
            return total;
        }

        // 消费一次结算并按 meta 分组返回效能，用于需要区分伤害归属的持续效果。
        consumeTickByMeta(now) {
            const grouped = new Map();
            if (this.prune(now) > 0) {
                this.layers.forEach(layer => {
                    const key = layer.meta;
                    grouped.set(key, (grouped.get(key) || 0) + layer.weight);
                });
            }
            this.layers.forEach(layer => {
                if (layer.ticksLeft > 0) layer.ticksLeft -= 1;
            });
            this.prune(now);
            return grouped;
        }

        // 最后一层的到期时间，用于判断持续伤害是否还该继续。
        get lastExpireAt() {
            return this.layers.length > 0 ? this.layers[this.layers.length - 1].expireAt : 0;
        }

        }

    // Shared helpers
    function createRng(seed) {
        let value = seed % 2147483647;
        if (value <= 0) value += 2147483646;
        return function next() {
            value = value * 16807 % 2147483647;
            return (value - 1) / 2147483646;
        };
    }

    function createBreakdown() {
        return {
            byCard: {},
            byMechanic: {},
            byMechanicCount: {}
        };
    }

    function createEffects() {
        return {
            fire: {
                burnTickRateBonus: 0,
                extraStackChance: 0,
                burnApplyProcDamage: 0,
                blazeOnBurn: 0,
                blazeOnCombust: 0,
                combustThreshold: null,
                combustDelay: 1.5,
                combustDamagePerExtraLayer: 0,
                amplifyDamageBonus: 0,
                // 烈火燎原 3/5：灼灼天炎本体基础伤害提高 20%。
                craftStoneDamageBonus: 0,
                triggerThreshold: null
            },
            ice: {
                arrowDamageMultiplier: 1,
                shatterChance: 0,
                shatterDamage: 0,
                amplifyDamageBonus: 0,
                freezeMeterBonus: 0,
                arrowMeterGain: 0,
                shatterMeterGain: 0,
                stormMeterGain: 0,
                craftStoneDamageBonus: 0,
                triggerThreshold: ELEMENT_TRIGGER_THRESHOLD
            },
            wood: {
                pulseDamageBonus: 0,
                pulseDamageReductionPerExtraEnemy: 0,
                pulseMeterGain: 0,
                pulseIntervalReduction: 0,
                extraPulseCount: 0,
                extraPulseEfficiency: 0,
                extraPulseSpacing: 1,
                pulseEchoDamage: 0,
                pulseEchoDuration: 10,
                openingPulseTimes: 0,
                openingPulseWindow: 6,
                luckStacks: 0,
                amplifyDamageBonus: 0,
                triggerThreshold: ELEMENT_TRIGGER_THRESHOLD
            },
            thunder: {
                chainDamageBonus: 0,
                chainExtraEnemyBonus: 0,
                thunderMeterGain: 0,
                extraTriggerChance: 0,
                frenzyEfficiency: 0,
                frenzyCount: 0,
                frenzyInterval: 30,
                triggerThreshold: null
            }
        };
    }

    // Target state
    class Target {
        constructor() {
            // 目标独立的元素激化值（用于正确计算每个目标的激化进度）
            this.meters = { fire: 0, ice: 0, wood: 0, thunder: 0 };

            // 烈焰突袭持续状态
            this.fireMeteor = new StackBuff(FIRE_METEOR_MAX_STACKS, FIRE_METEOR_DURATION, FIRE_METEOR_TICK_INTERVAL);

            // 爆焰燃空持续状态：可叠层，每层独立计时，每秒结算一次。
            this.flameBody = new StackBuff(FLAME_BODY_MAX_STACKS, FLAME_BODY_DURATION, FLAME_BODY_TICK_INTERVAL);
        }
    }

    // Combat engine
    class CombatEngine {
        constructor(deckConfig, options = {}) {
            const config = deckConfig || {};
            this.duration = Math.max(1, Number(options.duration) || 60);
            this.targetCount = Math.max(1, Number(options.targetCount) || 1);
            // 聚簇目标数：贴身机制（雷霆震击互相伤害、震击爆炸及其灵蕴值累计）只作用于聚簇目标；
            // 有射程机制（连锁闪电、五雷珠、激化）仍作用于全部目标。默认等于 targetCount（无聚簇区分）。
            this.clusterCount = Math.max(1, Math.min(this.targetCount, Number(options.clusterCount) || this.targetCount));
            this.seed = Number(options.seed) || Math.floor(Math.random() * 2147483647);
            this.rng = createRng(this.seed);
            this.time = 0;
            this.targets = Array.from({ length: this.targetCount }, () => new Target());
            this.queue = [];
            this.delayedEvents = [];
            this.warnings = [];
            this.breakdown = createBreakdown();
            // 自身的独立激化值（用于自身触发的激化，如木引青灵检查自身的苍木激化到10000）
            this.selfMeters = { fire: 0, ice: 0, wood: 0, thunder: 0 };
            this.selfAmplifyTriggers = { fire: 0, ice: 0, wood: 0, thunder: 0 };
            this.amplifyTriggers = { fire: 0, ice: 0, wood: 0, thunder: 0 };
            this.amplifyTimeline = { fire: [], ice: [], wood: [], thunder: [] };
            this.pendingAmplifyCounts = { fire: 0, ice: 0, wood: 0, thunder: 0 };
            this.timeline = [];
            this.cumulativeTimeline = []; // 累计伤害时间序列，供Top10曲线对比使用
            this.totalDamage = 0;
            this.lastSecondSample = 0;
            this.fireAmplifyState = null;
            this.woodAmplifyState = null;
            this.thunderAmplifyState = null;
            // 碧藤缚灵 5/5 的持续伤害是可刷新的单一状态：重复命中只延长到期时间。
            this.paperForestDotState = null;
            // 雷霆震击是可刷新的单一状态；generation 用于让刷新前已排入队列的 tick/结束事件失效。
            this.thunderShockState = null;
            this.thunderShockGeneration = 0;
            this.woodSummonExpiresAt = { giant: 0, paper: 0, spirit: 0 };
            // 洞察层数：由机巧石授予，下一次匠心石（灵蕴技）伤害时一次性消耗掉全部层数。
            this.insightStacks = 0;
            this.insightBonusPerStack = DEFAULT_INSIGHT_BONUS_PER_STACK;
            // 模拟日志：仅在显式开启时记录，避免高级推演的批量模拟产生额外开销。
            this.logEnabled = Boolean(options.collectLog);
            this.logLimit = Math.max(1, Number(options.logLimit) || 5000);
            this.log = [];
            this.logTruncated = false;
            this.effects = createEffects();
            this.machineStones = this.buildMachineStones(config.machineStones);
            this.machineStoneMap = new Map(this.machineStones.map(stone => [stone.id, stone]));
            this.craftStone = this.buildCraftStone(config.craftStone);
            // ===== S5：灵蕴技能与匠心石解耦 =====
            // 灵蕴技能决定当前激活的灵蕴元素（activeLingyunElement）与施法本体；
            // addMeter 只累计激活元素，实现“同一时间只累计 1 种灵蕴值”。
            // 匠心石只提供被动增益，不再承载施法。未指定时默认灼灼天炎（火）。
            const lingyunSkillId = config.lingyunSkill || "blazing-skyfire";
            this.lingyunSkill = getLingyunSkillModule(lingyunSkillId)
                || getLingyunSkillModule("blazing-skyfire");
            this.activeLingyunElement = (this.lingyunSkill && this.lingyunSkill.element) || "fire";
            // ===== S5 匠心石运行状态 =====
            this.lingyunState = { nextCastAt: 0, openingPrecastSeconds: 0 };
            this.catalystStacks = 0;              // 灵蕴催化层数（最多 2）
            this.lingyunDamageBuffs = [];         // 灵蕴伤害提高 buff：{ expiresAt, bonus, sourceId }
            // 独立灵蕴催化窗口（不依赖匠心石）：{ expiresAt, bonus, sourceId }
            // 由霜刺寒雨 5/5、九霄雷动 3/5 等机巧石授予，作用于 addMeter 累积效率。
            this.meterEfficiencyBuffs = [];
            this.fireMeltExpiresAt = 0;           // 天火·熔火 3 级触发窗口
            this.resonanceIcdExpiresAt = 0;       // 灵蕴共鸣 3 级内置冷却
            this.insightGrantNextAt = 0;          // 灵蕴洞察周期授予时间点
            this.initializeMachineStoneState();
        }

        buildMachineStones(stoneConfig) {
            return (stoneConfig || []).map(item => {
                const def = getMachineStoneModule(item.id);
                if (!def) throw new Error(`Unknown machine stone id: ${item.id}`);
                const rank = Math.max(1, Math.min(5, parseInt(item.rank ?? item.level, 10) || 1));
                const params = resolveMachineStoneParams(def, rank);
                return { ...def, rank, params };
            });
        }

        buildCraftStone(stoneConfig) {
            if (!stoneConfig) return null;
            const requestedId = stoneConfig.id || stoneConfig;
            const def = getCraftStoneModule(requestedId);
            if (!def) throw new Error(`Unknown craft stone id: ${requestedId}`);
            const parsedLevel = parseInt(stoneConfig.level, 10);
            const level = Number.isFinite(parsedLevel) ? Math.max(0, Math.min(3, parsedLevel)) : 0;
            return { ...def, level, params: { ...def.params } };
        }

        // 授予洞察层数。洞察最高叠加 50 层。
        grantInsight(stacks, sourceId) {
            if (stacks <= 0) return;
            const before = this.insightStacks;
            if (before >= 50) return;
            this.insightStacks = Math.min(50, this.insightStacks + stacks);
            this.addLog("buff", sourceId, `洞察 ${before} → ${this.insightStacks} 层`, {
                buff: "insight",
                beforeStacks: before,
                afterStacks: this.insightStacks
            });
        }

        consumeInsight() {
            const stacks = this.insightStacks;
            if (stacks <= 0) return { multiplier: 1, stacks: 0, bonus: 0 };
            const bonus = stacks * this.insightBonusPerStack;
            this.insightStacks = 0;
            const craftMod = this.getCraftModule();
            if (craftMod && typeof craftMod.onInsightConsume === "function") {
                craftMod.onInsightConsume(this, this.craftStone, stacks);
            }
            return { multiplier: 1 + bonus, stacks, bonus };
        }

        initializeMachineStoneState() {
            this.machineStones.forEach(stone => {
                stone.nextAt = 0;
                stone.nextTriggerAt = 0;
                stone.counter = 0;
                stone.pendingCharges = 0;
                stone.activated = false;
                const mod = getMachineStoneModule(stone.id);
                if (mod && typeof mod.init === "function") mod.init(this, stone);
                // 只有文字明确写「进入战斗时」的周期机巧石开局立即触发；
                // 「战斗中每经过 X 秒」的周期效果首次触发在 X 秒后。
                if (mod && typeof mod.interval === "function" && !mod.triggersOnBattleStart) {
                    stone.nextAt = this.getMachineStoneEffectiveInterval(stone, mod);
                }
            });
            if (this.craftStone) {
                this.warnings.push(...(this.craftStone.notes || []));
            }
            // ===== S5 灵蕴技与匠心石初始化 =====
            this.lingyunState.nextCastAt = 0;
            this.lingyunState.openingPrecastSeconds = this.getOpeningLingyunPrecastSeconds(this.lingyunSkill);
            // 匠心石初始化（灵蕴洞察等）
            const craftMod = this.getCraftModule();
            if (craftMod && typeof craftMod.init === "function") craftMod.init(this, this.craftStone);
        }

        // 战斗内统一随机源，确保同 seed 下结果可复现。
        random() {
            return this.rng();
        }

        // 把即时事件压入主队列，等待本拍统一处理。
        queueEvent(event) {
            this.queue.push(event);
        }

        // 注册未来时刻触发的延迟事件。
        scheduleEvent(triggerAt, handler) {
            this.delayedEvents.push({ triggerAt, handler });
        }

        // 取出当前拍已经到时的延迟事件。
        getReadyDelayedEvents() {
            if (this.delayedEvents.length === 0) return [];
            const readyEvents = [];
            const pendingEvents = [];
            this.delayedEvents.forEach(event => {
                if (this.time >= event.triggerAt) {
                    readyEvents.push(event);
                } else {
                    pendingEvents.push(event);
                }
            });
            this.delayedEvents = pendingEvents;
            return readyEvents;
        }

        // 记录一条模拟日志。kind 用于前端分类过滤，detail 保留结构化字段。
        addLog(kind, sourceId, message, detail = null) {
            if (!this.logEnabled) return;
            if (this.log.length >= this.logLimit) {
                this.logTruncated = true;
                return;
            }
            this.log.push({
                time: Number(this.time.toFixed(1)),
                kind,
                sourceId: sourceId || null,
                name: this.resolveSourceName(sourceId),
                message,
                detail
            });
        }

        // 把机巧石/匠心石 id 解析成展示名。
        resolveSourceName(sourceId) {
            if (!sourceId) return "";
            const def = getMachineStoneModule(sourceId)
                || getCraftStoneModule(sourceId)
                || getLingyunSkillModule(sourceId);
            if (def) return def.name;
            return AMPLIFY_SOURCE_LABELS[sourceId] || sourceId;
        }

        // 统一累计总伤、分卡伤害和机制伤害。
        // countAsTrigger 传 false 时只累加伤害不计次，用于一次触发拆成多笔归属的场景。
        addDamage(amount, cardId, mechanic, countAsTrigger = true, applyLinyinMultiplier = true, customMessage = null) {
            const linyinMultiplier = applyLinyinMultiplier ? this.getLinyinMultiplier() : 1;
            const craftElementMultiplier = this.getCraftElementMultiplier(cardId);
            const craftMachineBaseMultiplier = this.getCraftMachineBaseMultiplier(cardId);
            const multiplier = linyinMultiplier
                * craftElementMultiplier * craftMachineBaseMultiplier;
            const dmg = Math.max(0, amount || 0) * multiplier;
            if (dmg <= 0) return;
            const machineStone = this.machineStoneMap ? this.machineStoneMap.get(cardId) : null;
            if (machineStone) {
                machineStone.activated = true;
            }
            const displaySourceId = cardId;
            this.totalDamage += dmg;
            this.breakdown.byCard[displaySourceId] = (this.breakdown.byCard[displaySourceId] || 0) + dmg;
            this.breakdown.byMechanic[mechanic] = (this.breakdown.byMechanic[mechanic] || 0) + dmg;
            if (countAsTrigger) {
                this.breakdown.byMechanicCount[mechanic] = (this.breakdown.byMechanicCount[mechanic] || 0) + 1;
            }
            const mechanicLabel = getMechanicLabel(mechanic);
            const sourceName = this.resolveSourceName(displaySourceId);
            const message = typeof customMessage === "function"
                ? customMessage(Math.round(dmg), sourceName, mechanicLabel)
                : (customMessage || (sourceName === mechanicLabel
                    ? `造成 ${Math.round(dmg)} 伤害`
                    : `${mechanicLabel} 造成 ${Math.round(dmg)} 伤害`));
            this.addLog("damage", displaySourceId, message, {
                cardId,
                displaySourceId,
                mechanic,
                mechanicLabel,
                damage: Math.round(dmg)
            });
            // ===== 匠心石伤害后钩子（天火·熔火等）=====
            const craftMod = this.getCraftModule();
            if (craftMod && typeof craftMod.onDamage === "function") {
                craftMod.onDamage(this, this.craftStone, cardId, mechanic);
            }
        }

        // 仅记录触发次数，不计入伤害，用于展示层数/刷新等状态统计。
        countMechanic(mechanic, amount = 1) {
            this.breakdown.byMechanicCount[mechanic] = (this.breakdown.byMechanicCount[mechanic] || 0) + amount;
        }

        // 全局灵蕴增伤乘区。所有 addDamage 都会乘上它，因此「所有丹青伤害提高 X%」
        // 这类效果都应挂在这里，而不是给某一发伤害单独补一笔。
        // 所有「灵蕴伤害提高 X%」统一按乘法合并进同一个乘区：每个生效中的 buff 各自乘 (1 + bonus)。
        getLinyinMultiplier() {
            let multiplier = 1;
            const blazingLand = this.machineStoneMap ? this.machineStoneMap.get("blazing-land") : null;
            if (blazingLand && blazingLand.linyinExpiresAt && this.time <= blazingLand.linyinExpiresAt) {
                multiplier *= 1 + (blazingLand.params.linyinBonus || 0);
            }
            // ===== S5 匠心石「灵蕴伤害提高」统一 buff 区（唤灵/霜雪/雷诀等）=====
            if (this.lingyunDamageBuffs && this.lingyunDamageBuffs.length) {
                this.lingyunDamageBuffs.forEach(buff => {
                    if (buff && this.time <= buff.expiresAt + 1e-9) {
                        multiplier *= 1 + (buff.bonus || 0);
                    }
                });
            }
            return multiplier;
        }

        getDamageElement(sourceId) {
            const machineStone = this.machineStoneMap ? this.machineStoneMap.get(sourceId) : null;
            if (machineStone?.element) return machineStone.element;
            if (this.lingyunSkill && sourceId === this.lingyunSkill.id) {
                return this.lingyunSkill.element || null;
            }
            if (this.craftStone && sourceId === this.craftStone.id) {
                return this.craftStone.element || null;
            }
            const amplify = Object.entries(AMPLIFY_DAMAGE).find(([, config]) => config.sourceId === sourceId);
            return amplify ? amplify[0] : null;
        }

        // ===== S5 匠心石模块钩子调用 =====
        getCraftModule() {
            return this.craftStone ? getCraftStoneModule(this.craftStone.id) : null;
        }

        dispatchCraftStone(eventType, event = {}) {
            if (!this.craftStone) return;
            const mod = this.getCraftModule();
            if (mod && typeof mod.onEvent === "function") mod.onEvent(this, this.craftStone, eventType, event);
        }

        // 元素匠心石 2 级：同元素增强（模块共用）。
        getElementCraftElementBonus(stone, element) {
            if (!stone || stone.category !== "element" || stone.element !== element || stone.level < 2) return 0;
            return stone.params[`${element}ElementBonus`] || 0;
        }

        // 元素匠心石 1 级：指定同元素机巧石基础伤害提高（模块共用）。
        getElementCraftMachineBase(stone, sourceId, targets) {
            if (!stone || stone.category !== "element" || stone.level < 1) return 1;
            if (!targets || !targets.includes(sourceId)) return 1;
            const machineStone = this.machineStoneMap ? this.machineStoneMap.get(sourceId) : null;
            if (!machineStone || machineStone.element !== stone.element) return 1;
            return 1 + (stone.params.machineBaseDamageBonus || 0);
        }

        // ===== S5 元素匠心石：元素增强乘区（火/冰/木/雷增强）=====
        getCraftElementMultiplier(sourceId) {
            const element = this.getDamageElement(sourceId);
            if (!element) return 1;
            const mod = this.getCraftModule();
            if (!mod || typeof mod.elementDamage !== "function") return 1;
            return 1 + (mod.elementDamage(this, this.craftStone, element) || 0);
        }

        // ===== S5 元素匠心石 1 级：指定同元素机巧石基础伤害提高 =====
        getCraftMachineBaseMultiplier(sourceId) {
            const mod = this.getCraftModule();
            if (!mod || typeof mod.machineBase !== "function") return 1;
            return mod.machineBase(this, this.craftStone, sourceId);
        }

        // ===== S5 灵蕴激化基础伤害乘区（催化 2 级）=====
        getAmplifyBaseMultiplier() {
            const mod = this.getCraftModule();
            if (!mod || typeof mod.amplifyBase !== "function") return 1;
            return mod.amplifyBase(this, this.craftStone);
        }

        // 累加元素计量；达到阈值时把激化效果排到下一拍执行。
        // options 支持三种调用模式：
        //   addMeter(element, amount)                      → 全局计量（向后兼容）
        //   addMeter(element, amount, { targetIndex })     → 指定目标的独立计量
        //   addMeter(element, amount, { self: true })      → 自身独立计量
        //   addMeter(element, amount, sourceId_string)     → 全局计量+来源id（向后兼容）
        addMeter(element, amount, options = null) {
            if (!amount) return;
            // S5 单灵蕴池：灵蕴值类型完全取决于当前所选灵蕴技能，
            // 所有来源（含跨系机巧石）的灵蕴值统一累计到当前激活元素。
            element = this.activeLingyunElement;
            let sourceId = null;
            let targetIndex = null;
            let self = false;
            // 兼容旧调用方式：第三个参数是 sourceId 字符串
            if (typeof options === 'string') {
                sourceId = options;
            } else if (options && typeof options === 'object') {
                sourceId = options.sourceId || null;
                targetIndex = options.targetIndex;
                self = options.self || false;
            }

            let adjustedAmount = amount;
            // ===== S5 灵蕴累积效率乘区（催化）：每层提高累积效率 =====
            const craftMod = this.getCraftModule();
            if (craftMod && typeof craftMod.meterEfficiency === "function") {
                adjustedAmount *= craftMod.meterEfficiency(this, this.craftStone);
            }
            // ===== 机巧石授予的独立灵蕴催化窗口（霜刺寒雨 5/5、九霄雷动 3/5）=====
            if (this.meterEfficiencyBuffs.length) {
                this.meterEfficiencyBuffs = this.meterEfficiencyBuffs.filter(buff => buff.expiresAt > this.time);
                const bonus = this.meterEfficiencyBuffs.reduce((sum, buff) => sum + buff.bonus, 0);
                if (bonus > 0) adjustedAmount *= 1 + bonus;
            }

            // ===== 辅助函数：对单一激化池执行累加与阈值检查 =====
            const processStore = (store, storeLabel, amplifyTargetIndex = null) => {
                const before = store[element];
                store[element] += adjustedAmount;
                const after = store[element];
                const sourceName = this.resolveSourceName(sourceId);
                const prefix = sourceName ? `${sourceName} ` : "";
                this.addLog("meter", sourceId, `${prefix}灵蕴值 +${Math.round(adjustedAmount)}（${storeLabel}：${Math.round(before)} → ${Math.round(after)}）`, {
                    element,
                    amount: Math.round(adjustedAmount),
                    before: Math.round(before),
                    total: Math.round(after),
                    store: storeLabel,
                    sourceId: sourceId || null
                });
                const threshold = this.getElementThreshold(element);
                if (!threshold) return;
                while (store[element] >= threshold) {
                    store[element] -= threshold;
                    this.pendingAmplifyCounts[element] = (this.pendingAmplifyCounts[element] || 0) + 1;
                    const captureStoreLabel = storeLabel;
                    const captureTargetIndex = amplifyTargetIndex;
                    this.scheduleEvent(this.time + TICK_SECONDS, () => {
                        this.pendingAmplifyCounts[element] = Math.max(0, (this.pendingAmplifyCounts[element] || 0) - 1);
                        this.amplifyTriggers[element] += 1;
                        this.amplifyTimeline[element].push(Number(this.time.toFixed(1)));
                        this.addLog("amplify", null, `${ELEMENT_LABELS[element]}激化触发（${captureStoreLabel}，第 ${this.amplifyTriggers[element]} 次）`, {
                            element,
                            index: this.amplifyTriggers[element],
                            store: captureStoreLabel
                        });
                        this.triggerAmplify(element, "target", { targetIndex: captureTargetIndex });
                    });
                }
            };

            if (self) {
                // 自身激化值（selfMeters）
                processStore(this.selfMeters, "自身");
            } else if (targetIndex !== null && targetIndex !== undefined && targetIndex >= 0 && targetIndex < this.targets.length) {
                // 指定目标
                processStore(this.targets[targetIndex].meters, `目标${targetIndex}`, targetIndex);
                // wood-spirit 同步：指定单个目标时同步一次。
                // 单灵蕴池下只有当前激活元素为木时才存在苍木灵蕴值，跨系来源也应计入。
                if (this.activeLingyunElement === "wood" && this.machineStoneMap.has("wood-spirit")) {
                    this.syncWoodSpiritSelfMeter(adjustedAmount, sourceId);
                }
            } else {
                // 未指定目标 → 分配给所有目标（每个目标获得完整 adjustedAmount）
                for (let i = 0; i < this.targets.length; i++) {
                    processStore(this.targets[i].meters, `目标${i}`, i);
                }
                // wood-spirit 同步：分配给所有目标时只同步一次（避免重复累加）。
                if (this.activeLingyunElement === "wood" && this.machineStoneMap.has("wood-spirit")) {
                    this.syncWoodSpiritSelfMeter(adjustedAmount, sourceId);
                }
            }
        }

        // 木引青灵自身池同步：将苍木灵蕴值同步到 selfMeters.wood，达到阈值时触发自身池激化。
        syncWoodSpiritSelfMeter(amount, sourceId = null) {
            const selfBefore = this.selfMeters.wood;
            this.selfMeters.wood += amount;
            const selfAfter = this.selfMeters.wood;
            this.addLog("meter", null, `灵蕴值 +${Math.round(amount)}（自身：${Math.round(selfBefore)} → ${Math.round(selfAfter)}）`, {
                element: "wood",
                amount: Math.round(amount),
                before: Math.round(selfBefore),
                total: Math.round(selfAfter),
                store: "自身",
                sourceId: sourceId || null
            });
            const selfThreshold = this.getElementThreshold("wood");
            while (this.selfMeters.wood >= selfThreshold) {
                this.selfMeters.wood -= selfThreshold;
                this.pendingAmplifyCounts.wood = (this.pendingAmplifyCounts.wood || 0) + 1;
                this.scheduleEvent(this.time + TICK_SECONDS, () => {
                    this.pendingAmplifyCounts.wood = Math.max(0, (this.pendingAmplifyCounts.wood || 0) - 1);
                    this.selfAmplifyTriggers.wood += 1;
                    this.addLog("amplify", null, `苍木激化触发（自身，第 ${this.selfAmplifyTriggers.wood} 次）`, {
                        element: "wood",
                        index: this.selfAmplifyTriggers.wood,
                        store: "自身"
                    });
                    this.triggerAmplify("wood", "self");
                });
            }
        }

        // 读取当前元素对应的激化阈值。
        getElementThreshold() {
            return ELEMENT_TRIGGER_THRESHOLD;
        }

        // 主模拟循环：推进时间、执行时间事件、更新目标状态并结算队列。
        simulate() {
            this.runOpeningLingyunPrecast();
            while (this.time < this.duration) {
                this.time = Number((this.time + TICK_SECONDS).toFixed(4));
                this.tickLingyunSkill();
                this.tickCraftStonePassives();
                this.tickMachineStones();
                this.updateTargets();
                this.flushQueue();
                this.sampleTimeline();
            }
            return this.finalize();
        }

        // 开局预读：先推进一拍只执行首轮施法，保证预读的技能在机巧石开局触发之前完成（参考 S4）。
        runOpeningLingyunPrecast() {
            if (!this.lingyunSkill) return;
            if ((this.lingyunState.openingPrecastSeconds || 0) <= 0) return;
            this.time = Number((this.time + TICK_SECONDS).toFixed(4));
            this.tickLingyunSkill();
            this.flushImmediateEvents();
        }

        flushImmediateEvents() {
            while (true) {
                const readyEvents = this.getReadyDelayedEvents();
                const hasQueue = this.queue.length > 0;
                if (readyEvents.length === 0 && !hasQueue) break;
                readyEvents.forEach(event => event.handler());
                if (this.queue.length > 0) this.flushQueue();
            }
        }

        // ===== S5 匠心石周期被动 =====
        tickCraftStonePassives() {
            const mod = this.getCraftModule();
            if (mod && typeof mod.tick === "function") mod.tick(this, this.craftStone);
        }

        // 神雷·雷诀 3 级：战斗中触发的神雷效果生效间隔减少 0.2 秒。
        // 神雷·雷诀 3 级：周期触发的神雷效果间隔减少（返回比例，0.3 = 减少 30%）。
        getThunderEffectIntervalReduction() {
            const craft = this.craftStone;
            if (!craft || craft.id !== "thunder-verse" || craft.level < 3) return 0;
            return (craft.params && craft.params.intervalReductionPercentAtLevel3) || 0;
        }

        // 周期机巧石的实际生效间隔（雷诀 3 级只缩短神雷系机巧石）。
        getMachineStoneEffectiveInterval(stone, mod) {
            const interval = mod.interval(this, stone);
            if (!interval) return 0;
            return stone.element === "thunder"
                ? Math.max(0.5, interval * (1 - this.getThunderEffectIntervalReduction()))
                : interval;
        }

        tickMachineStones() {
            this.machineStones.forEach(stone => {
                const mod = getMachineStoneModule(stone.id);
                if (!mod || typeof mod.interval !== "function") return;
                if (this.time < stone.nextAt) return;
                const effectiveInterval = this.getMachineStoneEffectiveInterval(stone, mod);
                if (!effectiveInterval) return;
                if (typeof mod.tick === "function") mod.tick(this, stone);
                stone.nextAt = this.time + effectiveInterval;
            });
        }

        // 首轮预读时长：以技能自身首次命中/读条时间为上限。
        getOpeningLingyunPrecastSeconds(skill) {
            if (!skill) return 0;
            const requested = Math.max(0, Number(OPENING_PRECAST_SECONDS_BY_SKILL[skill.id]) || 0);
            if (requested <= 0) return 0;
            const firstImpactDelay = skill.id === "verdant-life"
                ? ((skill.params && skill.params.attackInterval) || 2.5)
                : (skill.castTime || 0);
            return Math.min(requested, Math.max(0, firstImpactDelay));
        }

        // ===== S5：灵蕴技能施法本体（与匠心石解耦）=====
        // 灵蕴技能负责读条、伤害、冷却与自循环灵蕴值；匠心石只提供被动增益。
        tickLingyunSkill() {
            const skill = this.lingyunSkill;
            if (!skill) return;
            const state = this.lingyunState;
            if (this.time < state.nextCastAt) return;
            const openingPrecast = Math.max(0, Number(state.openingPrecastSeconds) || 0);
            state.openingPrecastSeconds = 0;
            const insight = this.consumeInsight();
            // 洞察 2 级：灵蕴技能基础伤害提高（与灵蕴伤害 buff 相乘）
            const craftMod = this.getCraftModule();
            const skillDamageMultiplier = craftMod && typeof craftMod.castDamage === "function"
                ? craftMod.castDamage(this, this.craftStone)
                : 1;
            const totalMultiplier = insight.multiplier * skillDamageMultiplier;
            const castTime = Math.max(0, skill.castTime || 0);
            const openingPrecastText = openingPrecast > 0 ? `，首轮预读 ${openingPrecast.toFixed(1)}s` : "";
            this.addLog("craft", skill.id, insight.stacks > 0
                ? `${skill.name} 开始施法（${castTime}s）${openingPrecastText}，消耗 ${insight.stacks} 层洞察，本次伤害提高 ${Math.round(insight.bonus * 100)}%`
                : `${skill.name} 开始施法（${castTime}s）${openingPrecastText}`, {
                skillId: skill.id,
                castTime,
                openingPrecastSeconds: openingPrecast,
                insightStacks: insight.stacks,
                insightBonus: insight.bonus
            });
            this.dispatchMachineStones(EVENTS.CRAFT_STONE_CAST_START, { stoneId: skill.id });
            // 寒潮冰涌：下一次攻击（本次施法）引发寒潮。
            this.consumeColdTideCharge();
            // ===== S5 灵蕴技自循环：施法附加灵蕴值 =====
            const skillMeterPerCast = (skill.params && skill.params.meterPerCast) || 0;
            if (skillMeterPerCast > 0) {
                this.addMeter(this.activeLingyunElement, skillMeterPerCast, skill.id);
            }
            // ===== 灵蕴共鸣 1 级：灵蕴技命中目标后触发持续伤害 =====
            this.dispatchCraftStone(EVENTS.CRAFT_LINGYUN_CAST, { skillId: skill.id });
            const castEndAt = this.time + Math.max(0, castTime - openingPrecast);
            const mod = getLingyunSkillModule(skill.id);
            if (mod && typeof mod.cast === "function") {
                state.nextCastAt = mod.cast(this, skill, { castTime, castEndAt, totalMultiplier, openingPrecast });
                return;
            }
            // 未单独建模的灵蕴技：读条结束后造成一次伤害，维持固定节奏。
            if (castEndAt <= this.duration) {
                this.scheduleEvent(castEndAt, () => {
                    this.notifyCraftStoneCastEnd({ stoneId: skill.id });
                    this.addDamage((skill.params.damage || 0) * this.targetCount * totalMultiplier, skill.id, "craft_stone");
                });
            }
            state.nextCastAt = state.nextCastAt + (skill.cooldown || 0);
        }

        // ===== S5 匠心石：灵蕴伤害提高 buff（唤灵/霜雪/雷诀等共用）=====
        // refresh 为 true 时同源不叠加，仅刷新持续时间（如唤灵 1 级）。
        addLingyunDamageBuff(bonus, duration, sourceId, { refresh = false } = {}) {
            if (!(bonus > 0) || !(duration > 0)) return;
            const expiresAt = this.time + duration;
            const key = sourceId || null;
            if (refresh) {
                const existing = this.lingyunDamageBuffs.find(
                    buff => buff && buff.sourceId === key && this.time <= buff.expiresAt + 1e-9
                );
                if (existing) {
                    existing.expiresAt = Math.max(existing.expiresAt, expiresAt);
                    existing.bonus = Math.max(existing.bonus || 0, bonus);
                    this.addLog("buff", key, `灵蕴伤害提高 ${Math.round(existing.bonus * 100)}% 已刷新，持续至 ${Number(existing.expiresAt.toFixed(1))}s`, {
                        buff: "lingyun_damage_bonus",
                        bonus: existing.bonus,
                        expireAt: Number(existing.expiresAt.toFixed(1))
                    });
                    return;
                }
            }
            this.lingyunDamageBuffs.push({ expiresAt, bonus, sourceId: key });
            this.addLog("buff", key, `灵蕴伤害提高 ${Math.round(bonus * 100)}%，持续 ${duration}s`, {
                buff: "lingyun_damage_bonus",
                bonus,
                expireAt: Number(expiresAt.toFixed(1))
            });
        }

        // ===== S5 机巧石：独立灵蕴催化窗口（不依赖匠心石）=====
        // 催化层数上限：装备灵蕴催化匠心石 1 级及以上时最多 2 层，否则 1 层。
        getMeterEfficiencyMaxStacks() {
            const craft = this.craftStone;
            if (craft && craft.id === "catalyst" && craft.level >= 1) {
                return (craft.params && craft.params.maxStacks) || 2;
            }
            return 1;
        }

        addMeterEfficiencyBuff(bonus, duration, sourceId) {
            if (!(bonus > 0) || !(duration > 0)) return;
            const expiresAt = this.time + duration;
            const key = sourceId || null;
            // 同一来源只刷新/取较高值，避免周期触发无限叠加造成正反馈。
            const existing = this.meterEfficiencyBuffs.find(buff => buff.sourceId === key);
            if (existing) {
                existing.expiresAt = Math.max(existing.expiresAt, expiresAt);
                existing.bonus = Math.max(existing.bonus, bonus);
                return;
            }
            // 超出催化层数上限时，先移除当前增益最低的一层，再叠上新的一层。
            const maxStacks = this.getMeterEfficiencyMaxStacks();
            if (this.meterEfficiencyBuffs.length >= maxStacks) {
                let lowestIndex = 0;
                for (let i = 1; i < this.meterEfficiencyBuffs.length; i += 1) {
                    if (this.meterEfficiencyBuffs[i].bonus < this.meterEfficiencyBuffs[lowestIndex].bonus) {
                        lowestIndex = i;
                    }
                }
                this.meterEfficiencyBuffs.splice(lowestIndex, 1);
            }
            this.meterEfficiencyBuffs.push({ expiresAt, bonus, sourceId: key });
            this.addLog("buff", sourceId || null, `灵蕴催化 +${Math.round(bonus * 100)}%，持续 ${duration}s`, {
                buff: "meter_efficiency",
                bonus,
                expireAt: Number(expiresAt.toFixed(1))
            });
        }

        scheduleThunderAegisChains(stone, insightMultiplier = 1) {
            const duration = stone.params.chainDuration || 10;
            const interval = stone.params.chainInterval || 2;
            const sourceCard = {
                id: stone.id,
                element: stone.element || "thunder",
                params: {
                    chainDamage: stone.params.chainDamage || 64800,
                    chainMeterPerHit: stone.params.chainMeterPerHit || 0,
                    maxEnemyTargets: stone.params.maxChainTargets || 3
                }
            };
            for (let delay = interval; delay <= duration + 1e-9; delay += interval) {
                this.scheduleEvent(this.time + delay, () => {
                    this.triggerChainLightning(sourceCard, insightMultiplier);
                });
            }
        }

        triggerFireMeteor(stone, mechanic) {
            const params = stone.params;
            // 唤灵 1 级：召唤天火灵蕴时触发灵蕴增伤（先上 buff 再出伤，本次自爆也吃到增伤）。
            this.triggerSummonLingyunBuff(stone.id);
            // 天火灵蕴冲锋自爆：范围伤害。
            this.addDamage((params.damage || 0) * this.getSummonBaseMultiplier() * this.targetCount, stone.id, mechanic);
            const meter = stone.rank >= 5 ? (params.meterAtRank5 || params.meter || 0) : (params.meter || 0);
            this.addMeter("fire", meter, stone.id);
            // 5/5：命中时获得灵蕴洞察，强化下一次灵蕴技。
            if (stone.rank >= 5) this.grantInsight(params.insightStacksAtRank5 || 1, stone.id);
            // 3/5：自爆后每秒 13762 天火伤害，持续 10 秒（减速不影响 DPS，不建模）。
            if (stone.rank >= 3 && params.burnDamage) {
                const duration = params.burnDuration || 6;
                const tick = Math.max(0.5, params.burnInterval || 1);
                for (let t = tick; t <= duration + 1e-9; t += tick) {
                    this.scheduleEvent(this.time + t, () => {
                        this.addDamage((params.burnDamage || 0) * this.getSummonBaseMultiplier() * this.targetCount, stone.id, "machine_fire_meteor_burn");
                    });
                }
            }
        }

        // 爆焰燃空：灼灼天炎每段伤害按概率触发一次额外天火伤害。
        rollFlameBodyProc(stone) {
            const p = stone.params;
            const chance = stone.rank >= 3 ? (p.procChanceAtRank3 || p.procChance || 0) : (p.procChance || 0);
            if (this.random() >= chance) return;
            this.triggerFlameBody(stone, "machine_flame_body");
        }

        // 5/5：自身普攻（以施法近似）有概率触发，带内置冷却。
        triggerFlameBodySelfProc(stone) {
            const p = stone.params;
            if (this.time < (stone.selfProcNextAt || 0)) return;
            if (this.random() >= (p.selfProcChanceAtRank5 || 0)) return;
            stone.selfProcNextAt = this.time + (p.selfProcIcd || 4);
            this.triggerFlameBody(stone, "machine_flame_body_self");
        }

        triggerFlameBody(stone, mechanic) {
            const p = stone.params;
            this.addDamage((p.damage || 0) * this.targetCount, stone.id, mechanic);
            // 3/5：概率提升并累加灵蕴值。
            if (stone.rank >= 3) this.addMeter(stone.element, p.meterAtRank3 || 0, stone.id);
        }

        // 碧藤缚灵：青芜浮生释放时藤蔓自内向外一环一环扩散。
        // 每个目标只会被其中一环命中一次，不会吃满 4 波伤害。
        triggerPaperForest(stone) {
            const p = stone.params;
            const waves = p.vineWaves || 5;
            const waveInterval = p.waveInterval || 0.2;
            // 无位置信息时把目标均分到各环（余数补给前几环），总命中数恒等于目标数。
            const baseHits = Math.floor(this.targetCount / waves);
            const extraHits = this.targetCount % waves;
            for (let i = 0; i < waves; i += 1) {
                const hits = baseHits + (i < extraHits ? 1 : 0);
                this.scheduleEvent(this.time + i * waveInterval, () => {
                    if (hits <= 0) return;
                    // 3/5：命中使自身在 45 秒内灵蕴伤害提高 10%；先上 buff 再出伤，本次命中也能吃到增伤。
                    // 实际只保留 1 层（由 vineBuffMaxStacks 控制）。
                    if (stone.rank >= 3) this.addPaperForestVineBuff(stone);
                    this.addDamage((p.damage || 0) * hits, stone.id, "machine_paper_forest");
                    // 5/5：命中目标 15 秒内每秒受到 32256 苍木伤害并累加 400 灵蕴值（按每跳累计）。
                    if (stone.rank >= 5) this.applyPaperForestDot(stone);
                });
            }
        }

        addPaperForestVineBuff(stone) {
            const p = stone.params;
            const active = this.lingyunDamageBuffs.filter(
                buff => buff.sourceId === stone.id && this.time <= buff.expiresAt + 1e-9
            );
            if (active.length >= (p.vineBuffMaxStacks || 5)) return;
            this.addLingyunDamageBuff(p.vineBuffBonus || 0, p.vineBuffDuration || 6, stone.id);
        }

        // 5/5：命中目标 15 秒内每秒受到 32256 苍木伤害并累加 400 灵蕴值。
        // 多环命中只刷新持续时间，不叠加成多份 DOT。
        applyPaperForestDot(stone) {
            const p = stone.params;
            const duration = p.dotDuration || 5;
            const expiresAt = this.time + duration;
            const state = this.paperForestDotState;
            if (state && this.time <= state.expiresAt + 1e-9) {
                state.expiresAt = Math.max(state.expiresAt, expiresAt);
                return;
            }
            const newState = { expiresAt, nextTickAt: this.time + 1 };
            this.paperForestDotState = newState;
            const tick = () => {
                if (this.paperForestDotState !== newState) return;
                if (newState.nextTickAt > newState.expiresAt + 1e-9) {
                    this.paperForestDotState = null;
                    return;
                }
                this.addDamage((p.dotDamage || 0) * this.targetCount, stone.id, "machine_paper_forest_dot");
                this.addMeter(stone.element, p.dotMeterPerTick || 0, stone.id);
                newState.nextTickAt += 1;
                this.scheduleEvent(newState.nextTickAt, tick);
            };
            this.scheduleEvent(newState.nextTickAt, tick);
        }

        triggerColdTideCraftWaves(stone) {
            const waves = stone.rank >= 5 ? (stone.params.wavesAtRank5 || 4) : 0;
            stone.pendingCharges += waves;
        }

        // 寒潮冰涌：每 20 秒获得一层充能；“下一次攻击”以短延迟近似（无普攻系统）。
        grantColdTideCharge(stone) {
            stone.pendingCharges += 1;
            const delay = stone.params.chargeDelay || 2;
            this.scheduleEvent(this.time + delay, () => this.consumeColdTideCharge());
        }

        triggerFiveThunderOrb(stone) {
            const p = stone.params;
            // 抵达后引爆造成伤害（治疗部分跳过）。
            this.addDamage((p.damage || 0) * this.targetCount, stone.id, "machine_thunder_orb");
            // 3/5：命中后自身灵蕴伤害提高 3%，持续 20 秒。
            if (stone.rank >= 3) {
                this.addLingyunDamageBuff(
                    p.lingyunBonusAtRank3 || 0,
                    p.lingyunBuffDuration || 20,
                    stone.id
                );
            }
            if (stone.rank >= 5) {
                // 追击途中电击周围目标 1 次。
                this.scheduleEvent(this.time + 0.5, () => {
                    this.addDamage((p.flightShockDamage || 0) * this.targetCount, stone.id, "machine_thunder_orb_flight");
                });
                // 爆炸后 6 秒内每秒持续伤害并累加 200 灵蕴值（按每跳累计）。
                const duration = p.dotDuration || 5;
                for (let t = 1; t <= duration; t += 1) {
                    this.scheduleEvent(this.time + t, () => {
                        this.addDamage((p.dotDamage || 0) * this.targetCount, stone.id, "machine_thunder_orb_dot");
                        this.addMeter(stone.element, p.dotMeterPerTick || 0, stone.id);
                    });
                }
            }
        }

        triggerWoodSpirit(stone, count) {
            const params = stone.params;
            const attackInterval = params.attackInterval || 2;
            // 唤灵 1 级：召唤木引青灵时触发灵蕴增伤。
            this.triggerSummonLingyunBuff(stone.id);
            const baseDuration = params.duration || 10;
            const durationMultiplier = this.getWoodSummonDurationMultiplier();
            // 5/5：持续时间增加 10 秒。
            const duration = baseDuration * durationMultiplier
                + (stone.rank >= 5 ? (params.durationBonusAtRank5 || 0) : 0);
            const attackCount = Math.max(1, Math.floor(duration / attackInterval));
            this.woodSummonExpiresAt.spirit = Math.max(this.woodSummonExpiresAt.spirit, this.time + duration);
            this.addLog("event", stone.id, `召唤 ${count} 只木引青灵（每只攻击 ${attackCount} 次，持续 ${Number(duration.toFixed(1))} 秒）`, {
                summon: "wood_spirit",
                count,
                attacksPerSummon: attackCount,
                duration: Number(duration.toFixed(1))
            });
            for (let summon = 0; summon < count; summon += 1) {
                for (let i = 1; i <= attackCount; i += 1) {
                    this.scheduleEvent(this.time + i * attackInterval, () => {
                        this.addDamage(
                            (params.damage || 0) * this.getSummonBaseMultiplier() * this.targetCount,
                            stone.id,
                            "machine_wood_spirit",
                            true,
                            true,
                            damage => `攻击造成 ${damage} 伤害`
                        );
                        // 3/5：攻击时减少青芜浮生冷却。
                        if (stone.rank >= 3 && this.lingyunState) {
                            this.lingyunState.nextCastAt = Math.max(
                                this.time,
                                this.lingyunState.nextCastAt - (params.cooldownReductionAtRank3 || 0)
                            );
                        }
                    });
                }
            }
        }

        getWoodSummonDurationMultiplier() {
            return 1;
        }

        getEarthRiftEchoMultiplier() {
            return 1;
        }

        // 唤灵 2 级：召唤技能的基础伤害提高。作用于烈焰突袭、霜寒破裂、木引青灵、苍木树人。
        getSummonBaseMultiplier() {
            const mod = this.getCraftModule();
            if (!mod || typeof mod.summonBase !== "function") return 1;
            return mod.summonBase(this, this.craftStone);
        }

        // 唤灵 3 级：召唤技能的召唤间隔减少（返回比例，0.1 = 减少 10%）。
        getSummonIntervalReduction() {
            const mod = this.getCraftModule();
            if (!mod || typeof mod.summonInterval !== "function") return 0;
            return mod.summonInterval(this, this.craftStone);
        }

        // 唤灵 1 级：释放召唤技能时，自身所有灵蕴伤害提高 15%，持续 15 秒。
        triggerSummonLingyunBuff(sourceId) {
            this.dispatchCraftStone(EVENTS.CRAFT_SUMMON, { sourceId: sourceId || "summon" });
        }

        // 青芜浮生不算召唤技能：本体冲击波和它召唤的木引青灵都不吃唤灵 2 级加成。
        // 木引青灵机巧石是召唤技能，仍照常触发唤灵 1 级并吃 2/3 级加成。
        summonVerdantGiant(stone, insightMultiplier = 1) {
            const params = stone.params;
            const interval = Math.max(0.5, (params.attackInterval || 2.5));
            const spiritCount = Math.max(1, params.spiritCount || 1);
            const giantDuration = (params.duration || 10) * this.getWoodSummonDurationMultiplier();
            const attackCount = Math.max(0, Math.floor(giantDuration / interval + 1e-9));
            this.woodSummonExpiresAt.giant = Math.max(this.woodSummonExpiresAt.giant, this.time + giantDuration);
            this.notifyWoodGiantSummoned({ stoneId: stone.id });
            this.scheduleEvent(this.time + interval, () => {
                this.addDamage((params.damage || 0) * this.targetCount * insightMultiplier, stone.id, "craft_stone");
            });
            // 多只木引青灵同时存在，各自独立攻击。
            for (let spirit = 0; spirit < spiritCount; spirit += 1) {
                for (let i = 0; i < attackCount; i += 1) {
                    const delay = interval * (i + 1) + spirit * 0.1;
                    this.scheduleEvent(this.time + delay, () => {
                        this.addDamage((params.attackDamage || 0) * this.targetCount * insightMultiplier, stone.id, "craft_stone_attack");
                        this.addMeter(stone.element, params.attackMeter || 0, stone.id);
                    });
                }
            }
        }

        triggerEarthRift(stone) {
            const params = stone.params;
            // 唤灵 1 级：召唤苍木树人时触发灵蕴增伤（先上 buff 再出伤，本次裂地崩也吃到增伤）。
            this.triggerSummonLingyunBuff(stone.id);
            this.addDamage((params.damage || 0) * this.getSummonBaseMultiplier() * this.targetCount, stone.id, "machine_earth_rift");
            // 5/5：裂地崩对命中的队友和敌方累加灵蕴值。
            if (stone.rank >= 5) this.addMeter(stone.element, params.meterAtRank5 || 0, stone.id);
            if (stone.rank >= 3) {
                const duration = (params.echoDuration || 30);
                this.addLog("buff", stone.id, `目标附加裂地崩·回响，持续 ${duration}s`, {
                    buff: "earth_rift_echo",
                    expireAt: Number((this.time + duration).toFixed(1))
                });
                for (let delay = 1; delay <= duration; delay += 1) {
                    this.scheduleEvent(this.time + delay, () => {
                        this.addDamage((params.echoDamage || 0) * this.getEarthRiftEchoMultiplier() * this.targetCount, stone.id, "machine_earth_rift_echo");
                    });
                }
            }
        }

        triggerNineSkyThunder(stone) {
            const params = stone.params;
            const bolts = (params.bolts || 3) + (stone.rank >= 5 ? (params.boltsAtRank5 || 0) : 0);
            const duration = params.duration || 4;
            // 九霄雷动 1/5：神雷激化触发后 2 秒内额外召唤 2 道雷电打击目标。
            for (let i = 0; i < bolts; i += 1) {
                const delay = bolts <= 1 ? 0 : (duration * i / (bolts - 1));
                this.scheduleEvent(this.time + delay, () => {
                    this.addDamage((params.damage || 0) * this.targetCount, stone.id, "machine_nine_sky_thunder");
                });
            }
            // 3/5：累加 400 灵蕴值并获得 15 秒灵蕴催化（15 秒内灵蕴累积效率 +10%）。
            if (stone.rank >= 3) {
                this.addMeter("thunder", params.meterAtRank3 || 0, stone.id);
                this.addMeterEfficiencyBuff(params.catalystBonus || 0, params.catalystDuration || 15, stone.id);
            }
        }

        getThunderMeterEfficiency() {
            return 1;
        }

        settleThunderShock(stone, generation, reason = "expire", targetIndex = null) {
            const state = this.thunderShockState;
            if (!state || !state.active || state.generation !== generation) return;
            state.active = false;
            if (stone.rank < 5) return;
            const params = stone.params;
            // 震击爆炸是聚簇周围的范围伤害，由命中的所有敌人分摊，只结算聚簇目标；灵蕴值也只喂给聚簇目标池。
            this.addDamage((params.burstDamage || 0), stone.id, "machine_thunder_shock_burst");
            for (let i = 0; i < this.clusterCount; i++) {
                this.addMeter("thunder", params.burstMeterAtRank5 || 0, { sourceId: stone.id, targetIndex: i });
            }
            this.addLog("event", stone.id, reason === "refresh"
                ? "神雷激化再次触发：旧雷霆震击提前结束并立即爆炸"
                : "雷霆震击结束并发生爆炸", {
                event: "thunder_shock_end",
                reason,
                generation
            });
        }

        triggerThunderShock(stone, targetIndex = null) {
            const params = stone.params;
            // 再次触发神雷激化时，旧雷霆震击先结束；5/5 立即结算结束爆炸。
            if (this.thunderShockState?.active) {
                this.settleThunderShock(stone, this.thunderShockState.generation, "refresh", targetIndex);
            }
            // 雷霆震击寄生在神雷激化上；刷新后重新开始完整持续时间。
            const duration = params.duration || 30;
            const interval = stone.rank >= 3 ? 0.5 : (params.interval || 1);
            const generation = ++this.thunderShockGeneration;
            this.thunderShockState = {
                active: true,
                generation,
                startedAt: this.time,
                expiresAt: this.time + duration
            };
            // 1/5 就打「目标 + 周围 1 名」，3/5 再额外命中 1 名。
            // 震击是贴身互相伤害，只作用于聚簇目标（clusterCount），远处目标吃不到。
            const targets = Math.min(this.clusterCount, stone.rank >= 3 ? 3 : 2);
            for (let delay = interval; delay <= duration + 1e-9; delay += interval) {
                this.scheduleEvent(this.time + delay, () => {
                    if (!this.thunderShockState?.active
                        || this.thunderShockState.generation !== generation) return;
                    this.addDamage((params.damage || 0) * targets, stone.id, "machine_thunder_shock");
                });
            }
            this.scheduleEvent(this.time + duration, () => {
                this.settleThunderShock(stone, generation, "expire");
            });
        }

        // 寒冰风暴：在目标位置生成冰卷风，6 秒内（3/5 起 10 秒）每秒对周围造成伤害；5/5 每次伤害累加 300 灵蕴值。
        triggerFrostCrystalSpike(stone) {
            const params = stone.params;
            const craftMod = this.getCraftModule();
            // 玄冰·霜雪 3 级：任意寒冰风暴触发时提高自身灵蕴伤害。
            if (craftMod && typeof craftMod.onIceStorm === "function") craftMod.onIceStorm(this, this.craftStone);
            const duration = stone.rank >= 3
                ? (params.durationAtRank3 || params.duration || 6)
                : (params.duration || 6);
            for (let t = 1; t <= duration; t += 1) {
                this.scheduleEvent(this.time + t, () => {
                    this.addDamage((params.damage || 0) * this.targetCount, stone.id, "machine_frost_crystal_spike");
                    // 5/5：每次造成伤害时累加灵蕴值。
                    if (stone.rank >= 5) this.addMeter(stone.element, params.meterAtRank5 || 0, stone.id);
                    // 5/5：每跳有概率产生一次小范围碎裂伤害。
                    if (stone.rank >= 5 && this.random() < (params.shatterChanceAtRank5 || 0)) {
                        this.addDamage((params.shatterDamage || 0) * this.targetCount, stone.id, "machine_frost_crystal_shatter");
                    }
                });
            }
        }

        consumeColdTideCharge() {
            const stone = this.machineStoneMap.get("cold-tide");
            if (!stone || !stone.pendingCharges) return false;
            stone.pendingCharges -= 1;
            this.addDamage((stone.params.damage || 0) * this.targetCount, stone.id, "machine_cold_tide");
            // 3/5 起累加 1000 灵蕴值，5/5 提升至 2000；1-2 星不累加。
            const meter = stone.rank >= 5
                ? (stone.params.meterAtRank5 || 0)
                : (stone.rank >= 3 ? (stone.params.meter || 0) : 0);
            this.addMeter(stone.element, meter, stone.id);
            return true;
        }

        triggerScarletRing(stone) {
            const params = stone.params;
            const hits = stone.rank >= 3 ? 1 + (params.extraTicksAtRank3 || 1) : 1;
            for (let i = 0; i < hits; i += 1) {
                // 3/5：额外触发的那一次造成 2 倍伤害。
                const multiplier = i === 0 ? 1 : (params.extraTickMultiplier || 1);
                this.addDamage((params.damage || 0) * multiplier, stone.id, "machine_fire_tick");
                // 保留一次随机数消耗，维持与旧版一致的随机序列（丹青卡燃烧分支已移除）。
                this.random();
            }
        }

        scheduleFireAmplifyTicks() {
            const ring = this.machineStoneMap.get("scarlet-ring");
            const speedUp = Boolean(ring && ring.rank >= 5);
            const interval = speedUp ? 1.5 : 2;
            const duration = speedUp ? 12 : 10;
            const activeUntilAt = this.time + duration;
            const config = AMPLIFY_DAMAGE.fire;
            const bonus = 1 + this.effects.fire.amplifyDamageBonus;
            if (!this.fireAmplifyState) {
                this.fireAmplifyState = {
                    interval,
                    activeUntilAt,
                    nextTickAt: this.time + interval,
                    damagePerTick: config.tickDamage * bonus,
                    damageHostId: config.sourceId
                };
                return;
            }
            this.fireAmplifyState.interval = interval;
            this.fireAmplifyState.activeUntilAt = Math.max(this.fireAmplifyState.activeUntilAt, activeUntilAt);
            this.fireAmplifyState.damagePerTick = config.tickDamage * bonus;
            this.fireAmplifyState.damageHostId = config.sourceId;
        }

        scheduleWoodAmplifyTicks() {
            const config = AMPLIFY_DAMAGE.wood;
            const bonus = 1 + this.effects.wood.amplifyDamageBonus;
            const activeUntilAt = this.time + WOOD_AMPLIFY_DURATION;
            if (!this.woodAmplifyState) {
                this.woodAmplifyState = {
                    interval: WOOD_AMPLIFY_INTERVAL,
                    bloomEvery: config.bloomEvery,
                    activeUntilAt,
                    nextTickAt: this.time + WOOD_AMPLIFY_INTERVAL,
                    damagePerTick: config.tickDamage * bonus,
                    bloomDamage: config.bloomDamage * bonus,
                    damageHostId: config.sourceId,
                    ticksDone: 0
                };
                return;
            }
            this.woodAmplifyState.activeUntilAt = Math.max(this.woodAmplifyState.activeUntilAt, activeUntilAt);
            this.woodAmplifyState.damagePerTick = config.tickDamage * bonus;
            this.woodAmplifyState.bloomDamage = config.bloomDamage * bonus;
            this.woodAmplifyState.damageHostId = config.sourceId;
        }

        // 神雷激化的 30 秒持续伤害。可刷新：重复触发时把到期时间延后，不叠加 tick 队列。
        scheduleThunderAmplifyTicks() {
            const config = AMPLIFY_DAMAGE.thunder;
            const bonus = 1 + (this.effects.thunder.amplifyDamageBonus || 0);
            const activeUntilAt = this.time + config.duration;
            if (!this.thunderAmplifyState) {
                this.thunderAmplifyState = {
                    interval: config.tickInterval,
                    activeUntilAt,
                    nextTickAt: this.time + config.tickInterval,
                    damagePerTick: config.tickDamage * bonus,
                    damageHostId: config.sourceId
                };
                return;
            }
            this.thunderAmplifyState.activeUntilAt = Math.max(this.thunderAmplifyState.activeUntilAt, activeUntilAt);
            this.thunderAmplifyState.damagePerTick = config.tickDamage * bonus;
            this.thunderAmplifyState.damageHostId = config.sourceId;
        }

        dispatchMachineStones(eventType, event = {}) {
            const order = MACHINE_EVENT_ORDER[eventType];
            if (!order) return;
            for (const id of order) {
                const stone = this.machineStoneMap.get(id);
                if (!stone) continue;
                const mod = getMachineStoneModule(id);
                if (mod && typeof mod.onEvent === "function") mod.onEvent(this, stone, eventType, event);
            }
        }

        // 烈火燎原 5/5：灵蕴增伤窗口从灼灼天炎释放瞬间起算。
        startBlazingLandLinyin(stone) {
            const params = stone.params;
            stone.linyinExpiresAt = this.time + (params.linyinDuration || 15);
            this.addLog("buff", stone.id, `灵蕴伤害提高 ${Math.round((params.linyinBonus || 0) * 100)}%，持续 ${params.linyinDuration || 15}s`, {
                buff: "linyin_bonus",
                bonus: params.linyinBonus || 0,
                expireAt: Number(stone.linyinExpiresAt.toFixed(1))
            });
        }

        // 烈火燎原：灼灼天炎结束生成烈火燎原，每秒伤害（3/5 已通过常驻加成提高本体伤害）。
        triggerBlazingLand(stone) {
            const params = stone.params;
            const duration = params.duration || 8;
            const interval = params.interval || 1;
            for (let t = interval; t <= duration + 1e-9; t += interval) {
                this.scheduleEvent(this.time + t, () => {
                    this.addDamage((params.damage || 0) * this.targetCount, stone.id, "machine_blazing_land");
                });
            }
        }

        // 腐木瘴风：苍木激化·绽放 / 青芜浮生 5/5 施加。
        triggerRottenGale(stone) {
            const params = stone.params;
            const bonus = 1 + this.effects.wood.amplifyDamageBonus;
            this.addDamage((params.damage || 0) * this.targetCount * bonus, stone.id, "machine_rotten_gale");
            // 3/5：腐木瘴风累加灵蕴值。
            if (stone.rank >= 3) this.addMeter(stone.element, params.meterAtRank3 || 0, stone.id);
            // 苍木·绽放 3 级：触发腐木瘴风时额外造成苍木伤害并减少青芜浮生冷却。
            const craftMod = this.getCraftModule();
            if (craftMod && typeof craftMod.onRottenGale === "function") {
                craftMod.onRottenGale(this, this.craftStone);
            }
        }

        // 霜刺寒雨：冻结触发时对目标及周围造成伤害（分摊）并累加灵蕴值。
        triggerFrostRain(stone) {
            const params = stone.params;
            this.addDamage((params.damage || 0), stone.id, "machine_frost_rain");
            // 3/5：触发时获得 15 秒灵蕴催化。
            if (stone.rank >= 3) {
                this.addMeterEfficiencyBuff(params.catalystBonus || 0, params.catalystDuration || 15, stone.id);
            }
        }

        // 凛霜寒涌：玄冰激化激发，延迟后对触碰敌人造成伤害（分摊）。
        triggerFrostSurge(stone) {
            const params = stone.params;
            const firstDelay = params.firstDelay || 0.5;
            this.scheduleEvent(this.time + firstDelay, () => {
                this.addDamage((params.damage || 0), stone.id, "machine_ice_amplify");
                // 5/5：3 秒延迟后再次释放一次。
                if (stone.rank >= 5) {
                    this.scheduleEvent(this.time + (params.secondWaveDelay || 2), () => {
                        this.addDamage((params.damage || 0), stone.id, "machine_ice_amplify_second");
                    });
                }
            });
        }

        // 神火迸发：天火激化影响的目标喷发陨星造成伤害（分摊）。
        triggerFireburst(stone) {
            const params = stone.params;
            this.addDamage((params.damage || 0), stone.id, "machine_link");
            // 5/5：短暂延迟后再额外造成一次伤害。
            if (stone.rank >= 5) {
                this.scheduleEvent(this.time + (params.extraDelayAtRank5 || 1.5), () => {
                    this.addDamage((params.damage || 0), stone.id, "machine_link_extra");
                });
            }
        }

        // 霜寒破裂：周期召唤冰霜灵蕴向目标发射霜寒破裂。
        triggerFrostShatter(stone) {
            const params = stone.params;
            // 唤灵 1 级：召唤冰霜灵蕴时触发灵蕴增伤（先上 buff 再出伤，本次霜寒破裂也吃到增伤）。
            this.triggerSummonLingyunBuff(stone.id);
            this.addDamage((params.damage || 0) * this.getSummonBaseMultiplier() * this.targetCount, stone.id, "machine_frost_shatter");
        }

        // 霜寒破裂 3/5：凝冰霜华命中时缩短生效间隔。
        reduceFrostShatterInterval() {
            const stone = this.machineStoneMap.get("frost-shatter");
            if (!stone || stone.rank < 3) return;
            const reduction = stone.params.rank3IntervalReduction || 0;
            if (reduction <= 0) return;
            stone.nextAt = Math.max(this.time, stone.nextAt - reduction);
        }

        // 惊雷戟：周期向目标发射多发，每发造成伤害。
        triggerThunderSpear(stone) {
            const params = stone.params;
            const spears = (params.spears || 3) + (stone.rank >= 3 ? (params.extraSpearsAtRank3 || 0) : 0);
            for (let i = 0; i < spears; i += 1) {
                this.scheduleEvent(this.time + i * 0.1, () => {
                    this.addDamage((params.damage || 0) * this.targetCount, stone.id, "machine_thunder_spear");
                });
            }
            // 3/5：额外发射数次并累加灵蕴值（每次施放只累加一次）。
            if (stone.rank >= 3) this.addMeter(stone.element, params.meterAtRank3 || 0, stone.id);
        }

        // 雷暴云涌：在目标头顶生成雷暴云，10 秒内每秒电击造成伤害（治疗跳过）。
        triggerThunderGuardCloud(stone) {
            const params = stone.params;
            const duration = params.duration || 6;
            const interval = stone.rank >= 3 ? (params.cloudIntervalAtRank3 || 0.5) : (params.cloudInterval || 1);
            for (let t = interval; t <= duration + 1e-9; t += interval) {
                this.scheduleEvent(this.time + t, () => {
                    this.addDamage((params.damage || 0) * this.targetCount, stone.id, "machine_thunder_guard_cloud");
                    // 5/5：每次电击累计灵蕴值（每跳 200）。
                    if (stone.rank >= 5) this.addMeter(stone.element, params.meterPerTickAtRank5 || 0, stone.id);
                });
            }
        }

        // 神木骰：每 15 秒触发脉冲造成伤害；3/5 起累加 800 灵蕴值；5/5 消耗神木骰效果时伤害与灵蕴值 ×3（+200%），并获得灵蕴催化。
        triggerWoodDicePulse(stone) {
            const params = stone.params;
            let damage = params.damage || 0;
            let meter = stone.rank >= 3 ? (params.meterAtRank3 || 0) : 0;
            // 5/5：脉冲消耗 1 层神木骰，使伤害与累积灵蕴值 ×3（+200%），并获得灵蕴催化。
            if (stone.rank >= 5 && (stone.pulseStacks || 0) > 0) {
                stone.pulseStacks -= 1;
                const bonus = 1 + (params.damageBonus || 0);
                damage *= bonus;
                meter *= bonus;
                this.addMeterEfficiencyBuff(params.catalystBonus || 0.1, params.catalystDuration || 15, stone.id);
            }
            this.addDamage(damage * this.targetCount, stone.id, "machine_wood_dice_pulse");
            this.addMeter(stone.element, meter, stone.id);
            // 5/5：累积触发多次脉冲后获得 1 层神木骰效果。
            if (stone.rank >= 5) {
                stone.counter = (stone.counter || 0) + 1;
                if (stone.counter >= (params.diceThreshold || 3)) {
                    stone.counter = 0;
                    stone.pulseStacks = (stone.pulseStacks || 0) + 1;
                    this.addLog("buff", stone.id, `获得 1 层神木骰（当前 ${stone.pulseStacks} 层）`, {
                        buff: "wood_dice_luck",
                        afterStacks: stone.pulseStacks
                    });
                }
            }
        }

        // 处理目标身上的持续状态，如烈焰突袭与爆焰燃空。
        updateTargets() {
            this.targets.forEach((target, index) => {
                const meteorStacks = target.fireMeteor.prune(this.time);
                if (meteorStacks > 0
                    && this.time < this.duration
                    && target.fireMeteor.tickAt
                    && this.time >= target.fireMeteor.tickAt
                    && target.fireMeteor.tickAt <= target.fireMeteor.lastExpireAt + 1e-9) {
                    this.queueEvent({ type: "FIRE_METEOR_TICK", targetIndex: index });
                    target.fireMeteor.tickAt += target.fireMeteor.tickInterval;
                }
                const flameBodyStacks = target.flameBody.prune(this.time);
                if (flameBodyStacks > 0
                    && this.time < this.duration
                    && target.flameBody.tickAt
                    && this.time >= target.flameBody.tickAt
                    && target.flameBody.tickAt <= target.flameBody.lastExpireAt + 1e-9) {
                    this.queueEvent({ type: "FLAME_BODY_TICK", targetIndex: index });
                    target.flameBody.tickAt += target.flameBody.tickInterval;
                }
            });
            if (this.fireAmplifyState) {
                while (this.fireAmplifyState.nextTickAt <= this.time + 1e-9
                    && this.fireAmplifyState.nextTickAt <= this.fireAmplifyState.activeUntilAt + 1e-9) {
                    const damagePerTick = this.fireAmplifyState.damagePerTick * this.getAmplifyBaseMultiplier();
                    this.addDamage(damagePerTick, this.fireAmplifyState.damageHostId, "fire_amplify");
                    this.dispatchMachineStones(EVENTS.FIRE_AMPLIFY_TICK, { element: "fire" });
                    this.fireAmplifyState.nextTickAt += this.fireAmplifyState.interval;
                }
                if (this.time > this.fireAmplifyState.activeUntilAt + 1e-9
                    && this.fireAmplifyState.nextTickAt > this.fireAmplifyState.activeUntilAt + 1e-9) {
                    this.fireAmplifyState = null;
                }
            }
            if (this.woodAmplifyState) {
                while (this.woodAmplifyState.nextTickAt <= this.time + 1e-9
                    && this.woodAmplifyState.nextTickAt <= this.woodAmplifyState.activeUntilAt + 1e-9) {
                    this.addDamage(this.woodAmplifyState.damagePerTick * this.targetCount * this.getAmplifyBaseMultiplier(), this.woodAmplifyState.damageHostId, "wood_amplify");
                    this.woodAmplifyState.ticksDone += 1;
                    if (this.woodAmplifyState.ticksDone % this.woodAmplifyState.bloomEvery === 0) {
                        this.addDamage(this.woodAmplifyState.bloomDamage * this.targetCount * this.getAmplifyBaseMultiplier(), this.woodAmplifyState.damageHostId, "wood_bloom");
                        this.notifyWoodBloom({ element: "wood" });
                    }
                    this.woodAmplifyState.nextTickAt += this.woodAmplifyState.interval;
                }
                if (this.time > this.woodAmplifyState.activeUntilAt + 1e-9
                    && this.woodAmplifyState.nextTickAt > this.woodAmplifyState.activeUntilAt + 1e-9) {
                    this.woodAmplifyState = null;
                }
            }
            if (this.thunderAmplifyState) {
                while (this.thunderAmplifyState.nextTickAt <= this.time + 1e-9
                    && this.thunderAmplifyState.nextTickAt <= this.thunderAmplifyState.activeUntilAt + 1e-9) {
                    this.addDamage(this.thunderAmplifyState.damagePerTick * this.targetCount * this.getAmplifyBaseMultiplier(), this.thunderAmplifyState.damageHostId, "thunder_amplify");
                    this.thunderAmplifyState.nextTickAt += this.thunderAmplifyState.interval;
                }
                if (this.time > this.thunderAmplifyState.activeUntilAt + 1e-9
                    && this.thunderAmplifyState.nextTickAt > this.thunderAmplifyState.activeUntilAt + 1e-9) {
                    this.thunderAmplifyState = null;
                }
            }
            this.flushDelayedEvents();
        }

        // 执行当前拍到时的所有延迟事件。
        flushDelayedEvents() {
            this.getReadyDelayedEvents().forEach(event => event.handler());
        }

        // 处理主事件队列里的单个事件。
        processQueueEvent(event) {
            switch (event.type) {
                case "FIRE_METEOR_TICK":
                    this.handleFireMeteorTick(event.targetIndex);
                    break;
                case "FLAME_BODY_TICK":
                    this.handleFlameBodyTick(event.targetIndex);
                    break;
                default:
                    break;
            }
        }

        // 清空当前拍的主事件队列。
        flushQueue() {
            while (this.queue.length > 0) {
                this.processQueueEvent(this.queue.shift());
            }
        }

        // 每秒记录一次平均 DPS 轨迹，供 UI 展示。
        sampleTimeline() {
            const currentSecond = Math.floor(this.time + 1e-9);
            if (currentSecond > this.lastSecondSample && currentSecond <= this.duration) {
                this.timeline.push(Math.round(this.totalDamage / currentSecond));
                this.cumulativeTimeline.push(Math.round(this.totalDamage));
                this.lastSecondSample = currentSecond;
            }
        }

        // 计算雷链单目标伤害，统一处理额外目标加成。
        getChainDamage(baseDamage, targetsHit) {
            const extraEnemies = Math.max(0, targetsHit - 1);
            const bonus = this.effects.thunder.chainDamageBonus + this.effects.thunder.chainExtraEnemyBonus * extraEnemies;
            return baseDamage * (1 + bonus);
        }

        handleFireMeteorTick(targetIndex) {
            const target = this.targets[targetIndex];
            const stone = this.machineStoneMap.get("fire-meteor");
            if (!target || !stone) return;
            const stacks = target.fireMeteor.consumeTick(this.time);
            if (stacks <= 0) return;
            this.addDamage(stone.params.burnDamage * stacks, stone.id, "machine_fire_meteor_burn");
            this.addMeter("fire", 200 * stacks, { targetIndex });
        }

        handleFlameBodyTick(targetIndex) {
            const stone = this.machineStoneMap.get("flame-body");
            if (targetIndex !== 0 || !stone) return;
            const perTick = stone.params.damage || 0;
            if (perTick <= 0) return;
            const totals = new Map();
            const counts = new Map();
            this.targets.forEach(target => {
                target.flameBody.consumeTickByMeta(this.time).forEach((weight, mechanic) => {
                    if (weight <= 0) return;
                    totals.set(mechanic, (totals.get(mechanic) || 0) + weight);
                    counts.set(mechanic, Math.max(counts.get(mechanic) || 0, weight));
                });
            });
            totals.forEach((weight, mechanic) => {
                this.addDamage(perTick * weight, stone.id, mechanic, false);
                this.countMechanic(mechanic, counts.get(mechanic) || 0);
            });
        }

        // 触发一次雷链，并广播给神雷联动丹青。
        triggerChainLightning(card, efficiency) {
            const targetsHit = Math.min(this.targetCount, card.params.maxEnemyTargets || 3);
            let damagePerTarget = this.getChainDamage(card.params.chainDamage, targetsHit) * efficiency;
            const thunderGuard = this.machineStoneMap.get("thunder-guard");
            if (thunderGuard && thunderGuard.guardExpiresAt && this.time <= thunderGuard.guardExpiresAt) {
                damagePerTarget *= 1 + (thunderGuard.params.chainBonus || 0);
            }
            this.addDamage(damagePerTarget * targetsHit, card.id, efficiency < 1 ? "chain_lightning_frenzy" : "chain_lightning");
            // 雷佑灵光：连锁每次命中累加灵蕴值。
            if (card.params.chainMeterPerHit) {
                this.addMeter(card.element || "thunder", card.params.chainMeterPerHit * targetsHit, card.id);
            }
            this.dispatchMachineStones(EVENTS.CHAIN_LIGHTNING_HIT, {
                sourceCardId: card.id,
                targetsHit,
                damagePerTarget,
                efficiency
            });
            }

        // 触发对应元素的激化效果。激化伤害为内置逻辑，与丹青是否在编无关。
        // source: "target"（全局/目标计量触发）或 "self"（自身计量触发）。
        // self 来源仅分发给机巧石（如木引青灵），不造成激化伤害。
        triggerAmplify(element, source = "target", context = {}) {
            this.dispatchMachineStones(EVENTS.ELEMENT_AMPLIFY, { element, source });
            // ===== 匠心石激化联动（催化叠层 / 共鸣减冷却 / 雷诀增伤）=====
            this.dispatchCraftStone(EVENTS.CRAFT_AMPLIFY, { element, source, context });
            if (source === "self") return;
            if (element === "fire") {
                this.scheduleFireAmplifyTicks();
                return;
            }
            this.applyAmplifyDamage(element, context);
        }

        // 结算内置激化伤害。伤害统一归到内置激化来源，与丹青编成无关。
        applyAmplifyDamage(element, context = {}) {
            const config = AMPLIFY_DAMAGE[element];
            if (!config) return;
            const hostId = config.sourceId;

            if (element === "ice") {
                const damageMultiplier = (1 + (this.effects.ice.amplifyDamageBonus || 0)) * this.getAmplifyBaseMultiplier();
                this.addDamage(config.initialDamage * damageMultiplier, hostId, "ice_amplify");
                // ===== 玄冰·霜雪 1 级：玄冰激化触发一次寒冰风暴 =====
                const craftMod = this.getCraftModule();
                if (craftMod && typeof craftMod.onIceAmplify === "function") {
                    craftMod.onIceAmplify(this, this.craftStone);
                }
                this.scheduleEvent(this.time + ICE_AMPLIFY_FINAL_DELAY, () => {
                    this.addDamage(config.finalDamage * damageMultiplier, hostId, "ice_amplify");
                    this.notifyIceAmplifyFreeze({ element: "ice", targetIndex: context.targetIndex });
                });
                return;
            }

            if (element === "wood") {
                this.scheduleWoodAmplifyTicks();
                return;
            }

            if (element === "thunder") {
                const damageBonus = 1 + (this.effects.thunder.amplifyDamageBonus || 0);
                // 立刻伤害对所有目标各结算一次：单目标 1 次，多目标按目标数放大（与 s4 一致）。
                this.addDamage(config.damage * this.targetCount * this.getAmplifyBaseMultiplier() * damageBonus, hostId, "thunder_amplify");
                // 30 秒持续伤害（每秒 7274，可刷新）。
                this.scheduleThunderAmplifyTicks();
                return;
            }
        }

        // 以下 notifyXxx 方法都是语义化事件入口，便于阅读调用链。
        notifyIceAmplifyFreeze(event = {}) {
            // 凛霜寒涌 3/5：冻结效果对命中的敌人累加 3000 灵蕴值。
            const freezeMeter = this.effects.ice.freezeMeterBonus;
            if (freezeMeter > 0) {
                const opts = {};
                if (event.targetIndex !== undefined) opts.targetIndex = event.targetIndex;
                this.addMeter("ice", freezeMeter, opts);
            }
            this.dispatchMachineStones(EVENTS.ICE_AMPLIFY_FREEZE, event);
        }

        notifyWoodBloom(event = {}) {
            this.dispatchMachineStones(EVENTS.WOOD_BLOOM, event);
        }

        notifyWoodGiantSummoned(event = {}) {
            const source = this.resolveSourceName(event.stoneId);
            this.addLog("event", event.stoneId, `${source} 召唤苍木巨人`, {
                stoneId: event.stoneId || null
            });
        }

        notifyCraftStoneCastEnd(event = {}) {
            this.dispatchCraftStone(EVENTS.CRAFT_LINGYUN_CAST_END, event);
            const stone = this.craftStone;
            if (stone) {
                const isElementCraft = stone.category === "element";
                const matched = !isElementCraft || stone.element === this.activeLingyunElement;
                if (matched) {
                    this.addLog("craft", stone.id, `${stone.name} 施法结束，联动生效`, {
                        stoneId: event.stoneId
                    });
                }
            }
            this.dispatchMachineStones(EVENTS.CRAFT_STONE_CAST_END, event);
        }

        describeInactiveMachineStone(stone) {
            const mod = getMachineStoneModule(stone.id);
            if (mod && typeof mod.describeInactive === "function") {
                return mod.describeInactive(this, stone);
            }
            return `${stone.name} 未触发：当前组合缺少其前置触发条件或时长不足`;
        }

        // 把内部累计结果整理成最终返回结构。
        finalize() {
            const inactiveMachineStones = this.machineStones
                .filter(stone => !stone.activated)
                .map(stone => this.describeInactiveMachineStone(stone));
            this.warnings.push(...inactiveMachineStones);
            const duration = Math.max(1, this.duration);
            const byCard = Object.entries(this.breakdown.byCard)
                .map(([cardId, damage]) => ({
                    id: cardId,
                    name: this.resolveSourceName(cardId) || cardId,
                    damage: Math.round(damage),
                    dps: Number((damage / duration).toFixed(2))
                }))
                .sort((a, b) => b.damage - a.damage);

            const byMechanic = Object.entries(this.breakdown.byMechanic)
                .map(([mechanic, damage]) => ({
                    mechanic,
                    name: getMechanicLabel(mechanic),
                    damage: Math.round(damage),
                    dps: Number((damage / duration).toFixed(2)),
                    count: this.breakdown.byMechanicCount[mechanic] || 0
                }))
                .sort((a, b) => b.damage - a.damage);

            return {
                totalDamage: Math.round(this.totalDamage),
                totalDps: Number((this.totalDamage / duration).toFixed(2)),
                duration,
                targetCount: this.targetCount,
                dpsHistory: this.timeline,
                cumulativeDamageHistory: this.cumulativeTimeline,
                breakdown: {
                    byCard,
                    byMechanic
                },
                meters: {
                    fire: Math.round(this.targets.reduce((sum, t) => sum + t.meters.fire, 0)),
                    ice: Math.round(this.targets.reduce((sum, t) => sum + t.meters.ice, 0)),
                    wood: Math.round(this.targets.reduce((sum, t) => sum + t.meters.wood, 0)),
                    thunder: Math.round(this.targets.reduce((sum, t) => sum + t.meters.thunder, 0))
                },
                amplifyTriggers: { ...this.amplifyTriggers },
                selfAmplifyTriggers: { ...this.selfAmplifyTriggers },
                amplifyTimeline: {
                    fire: this.amplifyTimeline.fire.slice(),
                    ice: this.amplifyTimeline.ice.slice(),
                    wood: this.amplifyTimeline.wood.slice(),
                    thunder: this.amplifyTimeline.thunder.slice()
                },
                warnings: this.warnings.slice(),
                log: this.log.slice(),
                logTruncated: this.logTruncated,
                seed: this.seed
            };
        }
    }

    const api = {
        CombatEngine,
        EVENTS,
        ELEMENT_LABELS,
        MECHANIC_LABELS,
        getMechanicLabel,
        registerMachineStone,
        registerCraftStone,
        registerLingyunSkill,
        getMachineStoneDefs: () => Array.from(registry.machineStones.values()),
        getCraftStoneDefs: () => Array.from(registry.craftStones.values()),
        getLingyunSkillDefs: () => Array.from(registry.lingyunSkills.values())
    };

    global.Engine = api;
    if (typeof module !== "undefined" && module.exports) {
        module.exports = api;
        // 先暴露 global.Engine，再加载模块，模块 IIFE 才能完成自注册。
        UNIT_FILES.forEach(file => require(file));
    }
})(typeof window !== "undefined" ? window : globalThis);
