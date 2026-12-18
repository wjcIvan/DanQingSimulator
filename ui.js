(function () {
    const Engine = window.Engine;
    const { CombatEngine } = Engine;
    const MACHINE_STONE_DEFS = Engine.getMachineStoneDefs();
    const CRAFT_STONE_DEFS = Engine.getCraftStoneDefs();
    const LINGYUN_SKILL_DEFS = Engine.getLingyunSkillDefs();
    let selectedLingyunSkill = "blazing-skyfire";

    const ELEMENT_META = {
        fire: { title: "火", chip: "天火", border: "race-fire", tag: "tag-fire", text: "text-red-500" },
        ice: { title: "冰", chip: "玄冰", border: "race-ice", tag: "tag-ice", text: "text-cyan-600" },
        wood: { title: "木", chip: "苍木", border: "race-wood", tag: "tag-wood", text: "text-emerald-600" },
        thunder: { title: "雷", chip: "神雷", border: "race-thunder", tag: "tag-thunder", text: "text-violet-600" }
    };

    const selectedMachineStones = new Map();
    const selectedCraftStones = new Set();
    const selectedCraftStoneLevels = new Map();
    let chart = null;
    let chartSourceData = [];
    let dpsChartMode = "rolling";
    let bfCurveChartLarge = null; // 放大图表
    let bfCurveData = null; // 存储曲线数据供放大使用
    let bfCurveYMode = "cumulative"; // Y轴模式: cumulative 或 dps
    let lastResult = null;
    let currentTab = "basic";
    let bfWorkers = [];
    let bfStopped = false;
    const inventoryCounts = new Map();
    const INVENTORY_LETTERS = ["A", "B", "C", "D", "E"];
    let lastStoneMode = "free";
    let freeMachineLimit = 18;
    let inventorySlotLimit = 9;
    // 库存组装分析建议：保存最近一次高级推演的结果与参数，供“分析建议”复用。
    let bfLastResults = null;
    let bfLastParams = null;
    let bfAnalysisRunning = false;
    // 模拟日志只保留第 1 轮，避免多轮迭代把内存和 DOM 撑爆。
    let simulationLog = [];
    let simulationLogTruncated = false;
    let logFilter = "all";
    let logExpanded = false;

    const LOG_KIND_LABELS = {
        damage: "伤害",
        buff: "状态",
        meter: "计量",
        amplify: "激化",
        craft: "匠心",
        event: "事件"
    };

    function initDefaults() {
        selectedMachineStones.clear();
        selectedCraftStones.clear();
        selectedCraftStoneLevels.clear();
    }

    function getSelectedMachineStones() {
        return Array.from(selectedMachineStones.values());
    }

    function getMachineFee() {
        return getSelectedMachineStones().reduce((sum, item) => {
            const stone = MACHINE_STONE_DEFS.find(entry => entry.id === item.id);
            return sum + (stone ? item.rank : 0);
        }, 0);
    }

    function suppressCardHover(node) {
        if (!node) return;
        node.classList.add("hover-suppressed");
        node.addEventListener("mouseleave", () => node.classList.remove("hover-suppressed"), { once: true });
    }

    function renderLingyunSkills() {
        const grid = document.getElementById("lingyunSkillGrid");
        if (!grid) return;
        grid.innerHTML = LINGYUN_SKILL_DEFS.map(skill => {
            const active = skill.id === selectedLingyunSkill;
            const meta = ELEMENT_META[skill.element];
            return `<div class="card-box rounded-2xl ${meta.border} relative ${active ? "selected" : ""}" data-lingyun-skill="${skill.id}">
                ${active ? `<div class="selected-badge">✓</div>` : ""}
                <div class="w-full">
                    <div class="flex justify-between items-center mb-1">
                        <div class="flex items-center gap-2 overflow-hidden">
                            <span class="text-[16px] font-black text-slate-800 tracking-tight leading-none truncate">${skill.name}</span>
                            <span class="text-[11px] font-black px-2 py-0.5 rounded-md ${meta.tag} shrink-0">${meta.title}</span>
                        </div>
                    </div>
                    <div class="card-hover-panel">
                        <div class="card-copy">
                            <p>${skill.baseEffectText}</p>
                            <p class="upgrade-line">施法 ${skill.castTime}s · 冷却 ${skill.cooldown}s</p>
                        </div>
                    </div>
                </div>
            </div>`;
        }).join("");
        grid.querySelectorAll("[data-lingyun-skill]").forEach(node => {
            node.addEventListener("click", () => {
                selectedLingyunSkill = node.dataset.lingyunSkill;
                renderLingyunSkills();
            });
        });
    }

    function renderMachineStones() {
        const grid = document.getElementById("machineStoneGrid");
        if (!grid) return;
        const elementOrder = ["fire", "ice", "wood", "thunder"];
        const sections = elementOrder.map(element => {
            const meta = ELEMENT_META[element];
            const stones = MACHINE_STONE_DEFS.filter(stone => stone.element === element);
            return `<div class="machine-race-section">
                ${stones.map(stone => renderMachineStone(stone, meta)).join("")}
            </div>`;
        }).join("");
        grid.innerHTML = sections;
        grid.querySelectorAll("[data-machine-stone]").forEach(node => {
            const id = node.dataset.machineStone;
            node.addEventListener("click", event => {
                if (event.target.closest("input")) return;
                if (selectedMachineStones.has(id)) {
                    selectedMachineStones.delete(id);
                } else {
                    selectedMachineStones.set(id, { id, rank: 5 });
                }
                renderMachineStones();
                suppressCardHover(grid.querySelector(`[data-machine-stone="${id}"]`));
                updateMachineSummary();
            });
        });
        grid.querySelectorAll(".machine-rank-slider").forEach(slider => {
            const id = slider.dataset.id;
            const item = selectedMachineStones.get(id);
            if (item) {
                const pct = ((item.rank - 1) / 4) * 100;
                slider.style.backgroundSize = `${pct}% 100%`;
            }
            slider.addEventListener("input", event => {
                const next = selectedMachineStones.get(id);
                if (!next) return;
                next.rank = parseInt(event.target.value, 10);
                const level = document.getElementById(`machine-rank-${id}`);
                if (level) level.innerText = next.rank;
                event.target.style.backgroundSize = `${((next.rank - 1) / 4) * 100}% 100%`;
                updateMachineSummary();
            });
            slider.addEventListener("click", event => event.stopPropagation());
            slider.addEventListener("mousedown", event => {
                event.stopPropagation();
                suppressCardHover(event.target.closest(".card-box"));
            });
        });
    }

    function renderMachineStone(stone, meta) {
        const picked = selectedMachineStones.get(stone.id);
        const rank = picked ? picked.rank : 1;
        const pct = ((rank - 1) / 4) * 100;
        return `<div class="card-box rounded-2xl ${meta.border} relative ${picked ? "selected" : ""}" data-machine-stone="${stone.id}">
            ${picked ? `<div class="selected-badge">✓</div>` : ""}
            <div class="w-full">
                <div class="flex justify-between items-center mb-1">
                    <div class="flex items-center gap-2 overflow-hidden">
                        <span class="text-[16px] font-black text-slate-800 tracking-tight leading-none truncate">${stone.name}</span>
                        <span class="text-[11px] font-black px-2 py-0.5 rounded-md ${meta.tag} shrink-0">${meta.title}</span>
                    </div>
                </div>
                <div class="card-hover-panel">
                    <div class="card-copy">
                        <p>${stone.baseEffectText}</p>
                        <p class="upgrade-line whitespace-pre-line">${stone.upgradeText}</p>
                    </div>
                </div>
                <div class="star-ui ${picked ? "" : "hidden"}" onclick="event.stopPropagation()">
                    <div class="flex items-center gap-3 mt-4 mb-1">
                        <div class="flex-1 relative">
                            <input class="machine-rank-slider star-slider" type="range" min="1" max="5" value="${rank}" data-id="${stone.id}" style="background-size:${pct}% 100%">
                        </div>
                        <div class="flex flex-col items-center min-w-[30px]">
                            <span class="text-[11px] font-black text-indigo-600 leading-none"><span id="machine-rank-${stone.id}">${rank}</span>/5</span>
                            <span class="text-[10px] font-black text-indigo-400">★</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
    }

    function renderCraftStones() {
        const generalGrid = document.getElementById("craftStoneGrid");
        const elementGrid = document.getElementById("elementCraftGrid");
        const generalStones = CRAFT_STONE_DEFS.filter(stone => stone.category === "general");
        const elementStones = CRAFT_STONE_DEFS.filter(stone => stone.category === "element");
        // 元素匠心石排在灵蕴技能之后，通用匠心石排在最后。
        renderCraftStoneGrid(elementGrid, elementStones);
        renderCraftStoneGrid(generalGrid, generalStones);
    }

    function renderCraftStoneGrid(grid, stones) {
        if (!grid) return;
        grid.innerHTML = stones.map(stone => renderCraftStone(stone)).join("");

        grid.querySelectorAll("[data-craft-stone]").forEach(node => {
            node.addEventListener("click", event => {
                if (event.target.closest("input")) return;
                const id = node.dataset.craftStone;
                if (selectedCraftStones.has(id)) {
                    selectedCraftStones.delete(id);
                } else {
                    // 同一时间只能装备 1 块匠心石。
                    selectedCraftStones.clear();
                    selectedCraftStones.add(id);
                    if (!selectedCraftStoneLevels.has(id)) selectedCraftStoneLevels.set(id, 3);
                }
                renderCraftStones();
                suppressCardHover(document.querySelector(`[data-craft-stone="${id}"]`));
            });
        });
        grid.querySelectorAll(".craft-rank-slider").forEach(slider => {
            const id = slider.dataset.id;
            slider.addEventListener("input", event => {
                updateCraftStoneLevel(id, event.target.value);
            });
            slider.addEventListener("click", event => event.stopPropagation());
            slider.addEventListener("mousedown", event => {
                event.stopPropagation();
                suppressCardHover(event.target.closest(".card-box"));
            });
        });
    }

    function renderCraftStone(stone) {
        const meta = stone.element
            ? ELEMENT_META[stone.element]
            : { border: "race-general", tag: "tag-general", title: "通用" };
        const active = selectedCraftStones.has(stone.id);
        const storedLevel = selectedCraftStoneLevels.get(stone.id);
        const level = active
            ? (storedLevel ?? 3)
            : Math.max(0, storedLevel ?? 0);
        const pct = (level / 3) * 100;
        return `<div class="card-box rounded-2xl ${meta.border} relative ${active ? "selected" : ""}" data-craft-stone="${stone.id}">
            ${active ? `<div class="selected-badge">✓</div>` : ""}
            <div class="w-full">
                <div class="flex justify-between items-center mb-1">
                    <div class="flex items-center gap-2 overflow-hidden">
                        <span class="text-[16px] font-black text-slate-800 tracking-tight leading-none truncate">${stone.name}</span>
                        <span class="text-[11px] font-black px-2 py-0.5 rounded-md ${meta.tag} shrink-0">${meta.title}</span>
                    </div>
                </div>
                <div class="card-hover-panel">
                    <div class="card-copy">
                        <p class="upgrade-line whitespace-pre-line">${(stone.upgrades || []).map((text, index) => `【${index + 1}】${text}`).join("\n")}</p>
                    </div>
                </div>
                <div class="star-ui ${active ? "" : "hidden"}" onclick="event.stopPropagation()">
                    <div class="flex items-center gap-3 mt-4 mb-1">
                        <div class="flex-1 relative">
                            <input class="craft-rank-slider star-slider" type="range" min="0" max="3" value="${level}" data-id="${stone.id}" style="background-size:${pct}% 100%">
                        </div>
                        <div class="flex flex-col items-center min-w-[30px]">
                            <span class="text-[11px] font-black text-indigo-600 leading-none"><span id="craft-rank-${stone.id}">${level}</span>/3</span>
                            <span class="text-[10px] font-black text-indigo-400">★</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
    }

    function updateCraftStoneLevel(id, value) {
        const level = Math.max(0, Math.min(3, parseInt(value, 10) || 0));
        selectedCraftStones.clear();
        selectedCraftStones.add(id);
        selectedCraftStoneLevels.set(id, level);
        const slider = document.querySelector(`.craft-rank-slider[data-id="${id}"]`);
        if (slider) slider.style.backgroundSize = `${(level / 3) * 100}% 100%`;
        const label = document.getElementById(`craft-rank-${id}`);
        if (label) label.innerText = level;
    }

    function updateMachineSummary() {
        const limit = 18;
        const label = document.getElementById("machineFeeLabel");
        if (!label) return;
        label.innerText = `${getMachineFee()} / ${limit} 费`;
        label.className = getMachineFee() > limit
            ? "rounded-full bg-red-500 px-2 py-1 text-white"
            : "rounded-full bg-white px-2 py-1 text-cyan-700";
    }

    function selectMachineElement(element) {
        MACHINE_STONE_DEFS.filter(stone => stone.element === element).forEach(stone => {
            if (!selectedMachineStones.has(stone.id)) {
                selectedMachineStones.set(stone.id, { id: stone.id, rank: 5 });
            }
        });
        renderMachineStones();
        updateMachineSummary();
    }

    function switchTab(tab) {
        currentTab = tab;
        document.getElementById("tab-basic").classList.toggle("hidden", tab !== "basic");
        document.getElementById("tab-advanced").classList.toggle("hidden", tab !== "advanced");
        document.getElementById("btn-tab-basic").classList.toggle("active", tab === "basic");
        document.getElementById("btn-tab-advanced").classList.toggle("active", tab === "advanced");
    }

    function renderSeason2BruteForceResults(results) {
        const resultBox = document.getElementById("bfResultBox");
        const resultList = document.getElementById("bfResultList");
        const top = results.slice(0, 10);
        resultList.innerHTML = top.map((item, index) => {
            const rankClass = index === 0 ? "top-1" : index === 1 ? "top-2" : index === 2 ? "top-3" : "";
            const colorize = (element, label) => {
                const cls = ELEMENT_META[element]?.text || "text-slate-600";
                return `<span class="${cls}">${label}</span>`;
            };
            const stones = (item.machineStones || []).map(entry => {
                const stone = MACHINE_STONE_DEFS.find(s => s.id === entry.id);
                if (!stone) return entry.id;
                return colorize(stone.element, `${stone.name}(${entry.rank})`);
            }).join('<span class="text-slate-300"> / </span>');
            const craftDef = item.craftStone
                ? CRAFT_STONE_DEFS.find(s => s.id === item.craftStone.id)
                : null;
            const craft = craftDef
                ? colorize(craftDef.element, `${craftDef.name}(${item.craftStone?.level ?? 3})`)
                : (item.craftStone ? item.craftStone.id : null);
            const lingyunDef = item.lingyunSkill
                ? LINGYUN_SKILL_DEFS.find(s => s.id === item.lingyunSkill)
                : null;
            const lingyun = lingyunDef
                ? colorize(lingyunDef.element, lingyunDef.name)
                : (item.lingyunSkill || null);
            const machineCost = (item.machineStones || []).reduce((sum, entry) => sum + entry.rank, 0);
            const loadout = item.stoneLoadout;
            const formatStoneId = id => {
                const stone = MACHINE_STONE_DEFS.find(entry => entry.id === id);
                return stone ? stone.name : id;
            };
            const groupLabels = (items, labelFor) => {
                const counts = new Map();
                items.forEach(item => {
                    const label = labelFor(item);
                    counts.set(label, (counts.get(label) || 0) + 1);
                });
                return Array.from(counts.entries()).map(([label, count]) => (
                    `<span class="inline-block mr-2">${label}${count > 1 ? ` <strong>×${count}</strong>` : ""}</span>`
                )).join("");
            };
            const doubleStones = loadout
                ? groupLabels(loadout.doubleStonePairs, pair => `${formatStoneId(pair[0])} / ${formatStoneId(pair[1])}`)
                : "";
            const singleStones = loadout
                ? groupLabels(loadout.singleStoneIds, id => formatStoneId(id))
                : "";
            return `
                <div class="bf-result-item" data-lineup='${JSON.stringify({ machineStones: item.machineStones || [], craftStone: item.craftStone || null, lingyunSkill: item.lingyunSkill || null })}'>
                    <div class="flex items-center justify-between gap-3 mb-2">
                        <div class="flex items-center gap-2">
                            <span class="bf-rank ${rankClass}">${index + 1}</span>
                            ${index === 0 ? '<span class="text-[10px] font-black text-amber-600">最优方案</span>' : ''}
                            <span class="text-sm font-black text-slate-700">${item.avgDps.toFixed(2)} DPS</span>
                        </div>
                        <span class="text-[11px] font-black text-slate-400 uppercase">${loadout ? `机巧${loadout.slotsUsed}槽 · ${loadout.attributeCount}属性` : `机巧${machineCost}费`}</span>
                    </div>
                    ${stones ? `<div class="text-[11px] leading-5 font-bold mt-1"><span class="text-slate-400">属性等级：</span>${stones}</div>` : ''}
                    ${doubleStones ? `<div class="text-[11px] leading-5 font-bold mt-1"><span class="text-slate-400">使用双属性石：</span>${doubleStones}</div>` : ''}
                    ${loadout ? `<div class="text-[11px] leading-5 font-bold"><span class="text-slate-400">单属性补位：</span>${singleStones || "无"}</div>` : ''}
                    ${craft ? `<div class="text-[11px] leading-5 font-bold"><span class="text-slate-400">匠心石：</span>${craft}</div>` : ''}
                    ${lingyun ? `<div class="text-[11px] leading-5 font-bold"><span class="text-slate-400">灵蕴技能：</span>${lingyun}</div>` : ''}
                </div>
            `;
        }).join("");
        resultBox.classList.remove("hidden");
        resultList.querySelectorAll(".bf-result-item").forEach(node => {
            node.addEventListener("click", () => {
                const payload = JSON.parse(node.dataset.lineup);
                selectedMachineStones.clear();
                (payload.machineStones || []).forEach(item => selectedMachineStones.set(item.id, { id: item.id, rank: item.rank }));
                selectedCraftStones.clear();
                selectedCraftStoneLevels.clear();
                if (payload.craftStone?.id) {
                    selectedCraftStones.add(payload.craftStone.id);
                    selectedCraftStoneLevels.set(payload.craftStone.id, payload.craftStone.level ?? 3);
                }
                if (payload.lingyunSkill) selectedLingyunSkill = payload.lingyunSkill;
                renderMachineStones();
                renderCraftStones();
                renderLingyunSkills();
                updateMachineSummary();
                switchTab("basic");
            });
        });
    }

    // 生成Top10累计伤害曲线数据
    function renderBfCurveChart(topResults, duration, targetCount) {
        // 对每个配置进行单次模拟，收集累计伤害时间序列
        const curves = topResults.map((item, index) => {
            const config = {
                machineStones: item.machineStones || [],
                craftStone: item.craftStone || null,
                lingyunSkill: item.lingyunSkill || selectedLingyunSkill
            };
            
            const clusterCount = parseInt(document.getElementById("clusterCount")?.value, 10) || targetCount;
            const engine = new CombatEngine(config, {
                duration,
                targetCount,
                clusterCount,
                seed: 12345 // 固定种子保证可重复性
            });
            
            const result = engine.simulate();
            
            return {
                label: `#${index + 1}`,
                data: result.cumulativeDamageHistory || [],
                color: getCurveColor(index)
            };
        });
        
        // 存储曲线数据供放大使用
        bfCurveData = { curves, duration };
        
        // 绑定查看曲线图按钮
        const curveBtn = document.getElementById("bfCurveBtn");
        if (curveBtn) {
            curveBtn.onclick = () => showBfCurveModal();
        }
    }
    
    // 显示放大的图表模态框
    function showBfCurveModal() {
        const modal = document.getElementById("bfCurveModal");
        const canvas = document.getElementById("bfCurveChartLarge");
        const closeBtn = document.getElementById("bfCurveModalClose");
        const cumulativeBtn = document.getElementById("bfCurveModeCumulative");
        const dpsBtn = document.getElementById("bfCurveModeDps");
        const titleEl = document.getElementById("bfCurveTitle");
        
        if (!modal || !canvas || !bfCurveData) return;
        
        // 重置为默认模式（优先展示累计DPS）
        bfCurveYMode = "dps";
        updateModeButtons();
        
        // 显示模态框
        modal.style.display = "flex";
        modal.classList.remove("hidden");
        
        // 创建图表
        createBfCurveChart(canvas);
        
        // 绑定模式切换按钮
        if (cumulativeBtn) {
            cumulativeBtn.onclick = () => {
                bfCurveYMode = "cumulative";
                updateModeButtons();
                createBfCurveChart(canvas);
            };
        }
        if (dpsBtn) {
            dpsBtn.onclick = () => {
                bfCurveYMode = "dps";
                updateModeButtons();
                createBfCurveChart(canvas);
            };
        }
        
        // 更新模式按钮样式
        function updateModeButtons() {
            if (cumulativeBtn && dpsBtn) {
                const isCumulative = bfCurveYMode === "cumulative";
                cumulativeBtn.className = `px-2 py-1 text-[10px] font-bold ${isCumulative ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`;
                dpsBtn.className = `px-2 py-1 text-[10px] font-bold ${!isCumulative ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`;
            }
            if (titleEl) {
                titleEl.textContent = bfCurveYMode === "cumulative" ? "Top 10 总伤曲线对比" : "Top 10 DPS曲线对比";
            }
        }
        
        // 绑定关闭按钮
        closeBtn.onclick = () => {
            modal.style.display = "none";
            modal.classList.add("hidden");
        };
        
        // 点击背景关闭
        modal.onclick = (e) => {
            if (e.target === modal) {
                modal.style.display = "none";
                modal.classList.add("hidden");
            }
        };
    }
    
    // 更新日志
    const CHANGELOG_TYPE_LABELS = {
        feat: "新增",
        fix: "修复",
        perf: "性能",
        refactor: "重构",
        test: "测试",
        docs: "文档",
        revert: "回退",
        chore: "其他",
        style: "其他",
        build: "其他",
        ci: "其他"
    };

    function showChangelogModal() {
        const modal = document.getElementById("changelogModal");
        const list = document.getElementById("changelogList");
        if (!modal || !list) return;
        const entries = window.CHANGELOG_ENTRIES || [];
        list.innerHTML = entries.length
            ? entries.map(entry => {
                const scope = entry.scope ? `(${entry.scope})` : "";
                const label = CHANGELOG_TYPE_LABELS[entry.type] || entry.type;
                return `<div class="flex gap-3 py-2 border-b border-slate-100 last:border-0">
                    <span class="text-xs font-bold text-slate-400 shrink-0">${entry.date}</span>
                    <span class="text-xs font-black text-indigo-600 shrink-0">${label}${escapeHtml(scope)}</span>
                    <span class="text-sm text-slate-700">${escapeHtml(entry.subject)}</span>
                </div>`;
            }).join("")
            : `<div class="text-sm text-slate-400 py-6 text-center">暂无更新记录</div>`;
        modal.style.display = "flex";
        modal.classList.remove("hidden");
    }

    function hideChangelogModal() {
        const modal = document.getElementById("changelogModal");
        if (!modal) return;
        modal.style.display = "none";
        modal.classList.add("hidden");
    }

    // 创建曲线图表
    function createBfCurveChart(canvas) {
        if (!canvas || !bfCurveData) return;
        
        // 销毁旧图表
        if (bfCurveChartLarge) {
            bfCurveChartLarge.destroy();
            bfCurveChartLarge = null;
        }
        
        const { curves, duration } = bfCurveData;
        const isDpsMode = bfCurveYMode === "dps";
        const dpsStartSecond = 60; // DPS模式从60秒开始显示
        
        // 转换数据：DPS模式计算累计平均
        const datasets = curves.map(curve => {
            let data;
            if (isDpsMode) {
                // 计算累计DPS = 累计伤害 / 时间，从60秒开始
                data = curve.data
                    .map((value, idx) => {
                        const dps = value / (idx + 1);
                        return { x: idx + 1, y: dps };
                    })
                    .filter(point => point.x >= dpsStartSecond);
            } else {
                data = curve.data.map((value, idx) => ({ x: idx + 1, y: value }));
            }
            return {
                label: curve.label,
                data,
                borderColor: curve.color,
                backgroundColor: curve.color + "10",
                borderWidth: 2.5,
                pointRadius: 0,
                pointHoverRadius: 6,
                fill: false,
                tension: 0.1
            };
        });
        
        const ctx = canvas.getContext("2d");
        bfCurveChartLarge = new Chart(ctx, {
            type: "line",
            data: { datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: "index",
                    intersect: false
                },
                plugins: {
                    legend: {
                        position: "bottom",
                        labels: {
                            boxWidth: 16,
                            padding: 12,
                            font: { size: 12 }
                        }
                    },
                    tooltip: {
                        callbacks: {
                            title: (items) => {
                                const x = items[0].parsed.x;
                                return `时间: ${x}秒`;
                            },
                            label: (item) => {
                                const value = item.parsed.y;
                                if (isDpsMode) {
                                    return `${item.dataset.label}: ${value.toLocaleString()}`;
                                }
                                return `${item.dataset.label}: ${(value / 1000000).toFixed(2)}M`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        type: "linear",
                        title: {
                            display: true,
                            text: "时间 (秒)",
                            font: { size: 12 }
                        },
                        min: isDpsMode ? dpsStartSecond : 0,
                        max: duration,
                        grid: {
                            color: "rgba(148, 163, 184, 0.15)"
                        },
                        ticks: {
                            stepSize: duration <= 60 ? 10 : duration <= 120 ? 20 : 30
                        }
                    },
                    y: {
                        title: {
                            display: true,
                            text: isDpsMode ? "DPS" : "总伤",
                            font: { size: 12 }
                        },
                        beginAtZero: !isDpsMode, // DPS模式自动适应范围
                        grid: {
                            color: "rgba(148, 163, 184, 0.15)"
                        },
                        ticks: {
                            callback: (value) => {
                                if (isDpsMode) {
                                    if (value >= 1000000) {
                                        return (value / 1000000).toFixed(1) + "M";
                                    } else if (value >= 1000) {
                                        return (value / 1000).toFixed(0) + "K";
                                    }
                                    return value;
                                }
                                if (value >= 1000000) {
                                    return (value / 1000000).toFixed(1) + "M";
                                } else if (value >= 1000) {
                                    return (value / 1000).toFixed(0) + "K";
                                }
                                return value;
                            }
                        }
                    }
                }
            }
        });
    }
    
    // 为曲线生成不同颜色
    function getCurveColor(index) {
        const colors = [
            "#ef4444", // 红 - #1
            "#f97316", // 橙 - #2
            "#eab308", // 黄 - #3
            "#22c55e", // 绿 - #4
            "#14b8a6", // 青 - #5
            "#06b6d4", // 蓝 - #6
            "#3b82f6", // 靛 - #7
            "#8b5cf6", // 紫 - #8
            "#ec4899", // 粉 - #9
            "#6b7280"  // 灰 - #10
        ];
        return colors[index % colors.length];
    }

    function stopSeason2BruteForce() {
        bfStopped = true;
        if (bfWorkers.length > 0) {
            bfWorkers.forEach(worker => worker.terminate());
            bfWorkers = [];
        }
        document.getElementById("btnStopBF").classList.add("hidden");
        document.getElementById("bfStatusText").innerText = "已停止";
    }

    function runParallelSeason2(combos, iterations, duration, targetCount, onProgress) {
        const clusterCount = parseInt(document.getElementById("clusterCount")?.value, 10) || targetCount;
        return new Promise((resolve) => {
            // 主线程在等待期间基本空闲，用满所有核心。
            const threadCount = Math.max(1, navigator.hardwareConcurrency || 4);
            bfWorkers.forEach(worker => worker.terminate());
            bfWorkers = [];
            for (let i = 0; i < threadCount; i++) {
                bfWorkers.push(new Worker("worker.js"));
            }

            let finishedWorkers = 0;
            let processedCombos = 0;
            let allResults = [];
            const chunkSize = Math.ceil(combos.length / threadCount);

            bfWorkers.forEach((worker, index) => {
                const start = index * chunkSize;
                const end = Math.min(combos.length, (index + 1) * chunkSize);
                const chunk = combos.slice(start, end);
                if (chunk.length === 0) {
                    finishedWorkers += 1;
                    if (finishedWorkers === threadCount) resolve(allResults);
                    return;
                }

                worker.onmessage = (event) => {
                    if (bfStopped) return;
                    const { type, results, count } = event.data;
                    if (type === "PROGRESS_TICK") {
                        processedCombos += count || 1;
                        onProgress(processedCombos, combos.length);
                    } else if (type === "BATCH_DONE") {
                        allResults = allResults.concat(results);
                        finishedWorkers += 1;
                        if (finishedWorkers === threadCount) resolve(allResults);
                    }
                };

                worker.postMessage({
                    type: "BATCH",
                    data: { combos: chunk, duration, iterations, targetCount, clusterCount }
                });
            });
        });
    }

    // 高级推演默认同系：机巧石按灵蕴技能元素匹配；勾选“允许跨系”后机巧石全量参与。
    // 左侧有勾选时只在勾选范围内搜索，全部未选才走全量。
    function buildStonePlan() {
        const hasPicked = selectedMachineStones.size > 0 || selectedCraftStones.size > 0;
        const stonePool = (hasPicked && selectedMachineStones.size > 0
            ? MACHINE_STONE_DEFS.filter(stone => selectedMachineStones.has(stone.id))
            : MACHINE_STONE_DEFS
        ).map(stone => ({
            ...stone,
            // 高级推演把左侧所选等级视为该石头可用等级上限；未选择任何石头时仍按满级搜索。
            maxRank: selectedMachineStones.has(stone.id)
                ? Math.max(1, Math.min(5, selectedMachineStones.get(stone.id).rank || 1))
                : 5
        }));
        const craftPool = hasPicked && selectedCraftStones.size > 0
            ? CRAFT_STONE_DEFS.filter(stone => selectedCraftStones.has(stone.id))
            : CRAFT_STONE_DEFS;
        return { element: null, stones: stonePool, crafts: craftPool };
    }

    // 质变优先白名单：余费 R 允许的拆分方式（每项是一组星级，分配给不同机巧石）。
    // 5 星拉满后余费只按质变节点拆：3 是关键节点，4 允许，2+2 不在默认范围。
    const BREAKPOINT_SPLITS = {
        0: [[]],
        1: [[1]],
        2: [[2], [1, 1]],
        3: [[3]],
        4: [[3, 1], [4]]
    };

    // 从数组中取 k 个元素的所有组合。
    function pickCombinations(items, k) {
        if (k === 0) return [[]];
        const results = [];
        const current = [];
        function backtrack(start) {
            if (current.length === k) {
                results.push(current.slice());
                return;
            }
            for (let i = start; i < items.length; i += 1) {
                current.push(items[i]);
                backtrack(i + 1);
                current.pop();
            }
        }
        backtrack(0);
        return results;
    }

    // 把一组余费星级分配给不同石头；相同星级按索引递增，避免重复枚举。
    function assignRemainder(rest, split, onAssign) {
        const used = new Array(rest.length).fill(false);
        const current = [];
        function backtrack(pos, start) {
            if (pos === split.length) {
                onAssign(current.slice());
                return;
            }
            const rank = split[pos];
            for (let i = start; i < rest.length; i += 1) {
                if (used[i] || rest[i].maxRank < rank) continue;
                used[i] = true;
                current.push({ id: rest[i].id, rank });
                const nextSame = pos + 1 < split.length && split[pos + 1] === rank;
                backtrack(pos + 1, nextSame ? i + 1 : 0);
                current.pop();
                used[i] = false;
            }
        }
        backtrack(0, 0);
    }

    // 全量枚举：每条机巧石取 0~所选等级上限，只保留恰好用满费用上限的配置（低星池回退用）。
    function generateMachineStoneCombosFull(stones, machineLimit) {
        const results = [];
        const current = [];
        function backtrack(index, cost) {
            if (index === stones.length) {
                if (cost === machineLimit) {
                    results.push(current.filter(item => item.rank > 0).map(item => ({ id: item.id, rank: item.rank })));
                }
                return;
            }
            const stone = stones[index];
            const maxRank = Math.max(0, Math.min(5, parseInt(stone.maxRank, 10) || 0));
            for (let rank = 0; rank <= maxRank; rank += 1) {
                if (cost + rank > machineLimit) break;
                current.push({ id: stone.id, rank });
                backtrack(index + 1, cost + rank);
                current.pop();
            }
        }
        backtrack(0, 0);
        return results;
    }

    // 质变优先：先把 5 星拉满，余费按白名单拆分。
    // 若可选池里 5 星石不足（左侧选了低星石头），回退到全量枚举，保证不漏解。
    function generateMachineStoneCombos(stones, machineLimit) {
        const pool = stones.map(stone => ({
            id: stone.id,
            maxRank: Math.max(0, Math.min(5, parseInt(stone.maxRank, 10) || 0))
        }));
        const fiveCapable = pool.filter(stone => stone.maxRank >= 5);
        const fiveCount = Math.floor(machineLimit / 5);
        if (fiveCount > fiveCapable.length) {
            return generateMachineStoneCombosFull(pool, machineLimit);
        }
        const splits = BREAKPOINT_SPLITS[machineLimit - fiveCount * 5] || [];
        const results = [];
        pickCombinations(fiveCapable, fiveCount).forEach(fiveSet => {
            const fiveIds = new Set(fiveSet.map(stone => stone.id));
            const rest = pool.filter(stone => !fiveIds.has(stone.id));
            splits.forEach(split => {
                assignRemainder(rest, split, assignment => {
                    const combo = fiveSet.map(stone => ({ id: stone.id, rank: 5 }));
                    assignment.forEach(item => combo.push(item));
                    results.push(combo);
                });
            });
        });
        return results;
    }

    async function startSeason2BruteForce() {
        const iterations = parseInt(document.getElementById("bfIter").value, 10) || 20;
        const craftLevelRaw = parseInt(document.getElementById("bfCraftLevel")?.value, 10);
        const craftLevel = Number.isFinite(craftLevelRaw) ? Math.max(0, Math.min(3, craftLevelRaw)) : 3;
        const machineCostRaw = parseInt(document.getElementById("bfMachineCost")?.value, 10);
        const inventoryMode = getInventoryMode() === "inventory";
        const crossElement = Boolean(document.getElementById("bfCrossElement")?.checked);
        const machineLimit = Number.isFinite(machineCostRaw)
            ? Math.max(0, inventoryMode ? Math.min(9, machineCostRaw) : machineCostRaw)
            : (inventoryMode ? 9 : 18);
        const inventoryElement = document.getElementById("bfInventoryElement")?.value || "fire";
        const duration = parseInt(document.getElementById("simTime").value, 10) || 240;
        const targetCount = parseInt(document.getElementById("targetCount").value, 10) || 1;

        const statusText = document.getElementById("bfStatusText");
        const percentText = document.getElementById("bfPercent");
        const progressBar = document.getElementById("bfProgressBar");

        bfStopped = false;
        document.getElementById("bfPlaceholder").classList.add("hidden");
        document.getElementById("bfResultBox").classList.add("hidden");
        const analysisModal = document.getElementById("bfAnalysisModal");
        if (analysisModal) { analysisModal.style.display = "none"; analysisModal.classList.add("hidden"); }
        if (document.getElementById("bfAnalysisModalContent")) document.getElementById("bfAnalysisModalContent").innerHTML = "";
        if (document.getElementById("bfAnalysisModalStatus")) document.getElementById("bfAnalysisModalStatus").innerText = "";
        document.getElementById("bfProgressBox").classList.remove("hidden");
        document.getElementById("btnStopBF").classList.remove("hidden");
        statusText.innerText = "正在生成组合...";
        percentText.innerText = "0%";
        progressBar.style.width = "0%";

        let plans;
        // 左侧已选匠心石视为锁定：推演结果必须携带该匠心石，不再加入“不带匠心石”的候选。
        const craftLocked = selectedCraftStones.size > 0;
        if (inventoryMode) {
            const hasPicked = selectedCraftStones.size > 0;
            const craftPool = hasPicked
                ? CRAFT_STONE_DEFS.filter(stone => selectedCraftStones.has(stone.id))
                : CRAFT_STONE_DEFS;
            plans = [{
                element: inventoryElement,
                stones: getInventoryStones(inventoryElement).map(stone => ({ ...stone, maxRank: 5 })),
                crafts: craftLocked
                    ? craftPool
                    : craftPool.filter(stone => stone.category === "general" || stone.element === inventoryElement)
            }];
        } else {
            plans = [buildStonePlan()];
        }
        const toCraftOption = stone => ({
            id: stone.id,
            level: craftLevel
        });
        const combos = [];
        plans.forEach(plan => {
            const appendCombos = (stoneCombos, skill) => {
                // 通用模式：每个灵蕴只搭配本系元素匠心 + 通用匠心，压缩组合规模。
                // 库存模式的匠心池已按库存元素收敛，保持全灵蕴组合。
                // 左侧锁定匠心石时不再按灵蕴元素过滤，也不提供“不带匠心石”的候选。
                const crafts = inventoryMode || craftLocked
                    ? plan.crafts
                    : plan.crafts.filter(stone => stone.category === "general" || stone.element === skill.element);
                // 匠心石等级 0 表示不参与推演，只保留不带匠心石的候选。
                const craftOptions = craftLevel === 0 ? [] : crafts.map(toCraftOption);
                const options = craftLocked && craftLevel > 0 ? craftOptions : [null, ...craftOptions];
                stoneCombos.forEach(stoneCombo => {
                    options.forEach(craftStone => {
                        combos.push({
                            id: `${combos.length}`,
                            machineStones: stoneCombo.machineStones,
                            craftStone,
                            lingyunSkill: skill.id,
                            stoneLoadout: stoneCombo.loadout
                        });
                    });
                });
            };
            if (inventoryMode) {
                const stoneCombos = window.StoneInventory.generateInventoryMachineStoneCombos(
                    plan.stones,
                    getInventoryPairs(plan.element),
                    { slotLimit: machineLimit, minSlotLimit: machineLimit, attributeDrop: 3 }
                );
                LINGYUN_SKILL_DEFS.forEach(skill => appendCombos(stoneCombos, skill));
                return;
            }
            if (crossElement) {
                const stoneCombos = generateMachineStoneCombos(plan.stones, machineLimit)
                    .map(machineStones => ({ machineStones, loadout: null }));
                LINGYUN_SKILL_DEFS.forEach(skill => appendCombos(stoneCombos, skill));
                return;
            }
            // 自由配点默认同系：每个灵蕴技能只生成同元素机巧石的组合，避免跨系搭配。
            LINGYUN_SKILL_DEFS.forEach(skill => {
                const stones = plan.stones.filter(stone => stone.element === skill.element);
                if (stones.length === 0) return;
                const stoneCombos = generateMachineStoneCombos(stones, machineLimit)
                    .map(machineStones => ({ machineStones, loadout: null }));
                if (stoneCombos.length === 0) return;
                appendCombos(stoneCombos, skill);
            });
        });

        if (combos.length === 0) {
            alert("没有找到符合费用条件的组合");
            document.getElementById("btnStopBF").classList.add("hidden");
            return;
        }

        // 粗筛用短时长换速度，只负责淘汰明显垫底的方案；长冷却技能的偏差由第二阶段纠正。
        const coarseDuration = Math.min(60, duration);
        const coarseTopN = Math.min(500, combos.length);
        const midTopN = Math.min(20, coarseTopN);
        const needCoarse = combos.length > coarseTopN;

        // 进度按“模拟工作量”分配：组合数 × 单组时长 × 迭代次数。
        // 精算阶段组数少但要跑 iterations 次完整时长，必须占足权重，否则进度会长期卡在 99%。
        const survivorCount = needCoarse ? coarseTopN : combos.length;
        const coarseWork = needCoarse ? combos.length * coarseDuration : 0;
        const refineWork = survivorCount * duration;
        const finalWork = midTopN * iterations * duration;
        const totalWork = Math.max(1, coarseWork + refineWork + finalWork);
        const showProgress = workDone => {
            const percent = Math.min(99, Math.floor((workDone / totalWork) * 100));
            percentText.innerText = `${percent}%`;
            progressBar.style.width = `${percent}%`;
        };

        const comboMap = new Map(combos.map(combo => [combo.id, combo]));
        const pickTop = (results, count) => results
            .sort((a, b) => b.avgDps - a.avgDps)
            .slice(0, count)
            .map(item => comboMap.get(item.id))
            .filter(Boolean);

        const totalStages = needCoarse ? 3 : 2;
        let stage = 0;
        let survivors = combos;

        if (needCoarse) {
            stage += 1;
            statusText.innerText = `[${stage}/${totalStages}] 粗筛 (${combos.length} 组 · ${coarseDuration}s)...`;
            const coarse = await runParallelSeason2(combos, 1, coarseDuration, targetCount, (finished, total) => {
                showProgress(coarseWork * (finished / Math.max(1, total)));
                statusText.innerText = `[${stage}/${totalStages}] 粗筛进度: ${finished} / ${total}`;
            });
            if (bfStopped) return;
            survivors = pickTop(coarse, coarseTopN);
        }

        stage += 1;
        statusText.innerText = `[${stage}/${totalStages}] 完整时长复筛 (${survivors.length} 组)...`;
        const refined = await runParallelSeason2(survivors, 1, duration, targetCount, (finished, total) => {
            showProgress(coarseWork + refineWork * (finished / Math.max(1, total)));
            statusText.innerText = `[${stage}/${totalStages}] 复筛进度: ${finished} / ${total}`;
        });
        if (bfStopped) return;

        const finalists = pickTop(refined, midTopN);

        stage += 1;
        statusText.innerText = `[${stage}/${totalStages}] 精算 Top ${finalists.length}...`;
        const finalResults = await runParallelSeason2(finalists, iterations, duration, targetCount, (finished, total) => {
            showProgress(coarseWork + refineWork + finalWork * (finished / Math.max(1, total)));
            statusText.innerText = `[${stage}/${totalStages}] 精算进度: ${finished} / ${total}`;
        });
        if (bfStopped) return;

        renderSeason2BruteForceResults(finalResults.sort((a, b) => b.avgDps - a.avgDps));
        
        // 保存本次推演结果与参数，供“分析建议”复用（仅库存组装模式需要）。
        bfLastResults = finalResults.slice().sort((a, b) => b.avgDps - a.avgDps);
        bfLastParams = {
            duration,
            targetCount,
            inventoryMode,
            inventoryElement
        };
        updateAnalysisButtonVisibility();
        
        // 生成Top10累计伤害曲线对比图
        const top10 = finalResults.sort((a, b) => b.avgDps - a.avgDps).slice(0, 10);
        renderBfCurveChart(top10, duration, targetCount);
        
        statusText.innerText = `完成，共遍历 ${combos.length} 个方案${inventoryMode ? "（已满足库存约束）" : ""}`;
        percentText.innerText = "100%";
        progressBar.style.width = "100%";
        document.getElementById("btnStopBF").classList.add("hidden");
        if (bfWorkers.length > 0) {
            bfWorkers.forEach(worker => worker.terminate());
            bfWorkers = [];
        }
    }

    function runSimulation() {
        const duration = parseInt(document.getElementById("simTime").value, 10) || 60;
        const iterations = parseInt(document.getElementById("simIter").value, 10) || 50;
        const targetCount = parseInt(document.getElementById("targetCount").value, 10) || 1;
        const clusterCount = parseInt(document.getElementById("clusterCount").value, 10) || targetCount;
        const machineStones = getSelectedMachineStones();
        const craftIds = Array.from(selectedCraftStones);
        if (craftIds.length > 1) {
            alert("基础模拟至多选择一个匠心石");
            return;
        }
        const craftStoneId = craftIds[0] || null;
        if (machineStones.length === 0 && !craftStoneId) {
            alert("请至少选择机巧石或匠心石");
            return;
        }

        const totals = [];
        const histories = [];
        const cardMap = new Map();
        const warningSet = new Set();

        for (let i = 0; i < iterations; i++) {
            const engine = new CombatEngine({
                machineStones,
                craftStone: craftStoneId ? {
                    id: craftStoneId,
                    level: selectedCraftStoneLevels.has(craftStoneId) ? selectedCraftStoneLevels.get(craftStoneId) : 3
                } : null,
                lingyunSkill: selectedLingyunSkill
            }, {
                duration,
                targetCount,
                clusterCount,
                seed: 1000 + i,
                // 只让第 1 轮记录日志，其余轮次保持原有性能。
                collectLog: i === 0
            });
            const result = engine.simulate();
            if (i === 0) {
                simulationLog = result.log || [];
                simulationLogTruncated = Boolean(result.logTruncated);
            }
            totals.push(result.totalDps);
            histories.push(result.dpsHistory);
            result.breakdown.byCard.forEach(item => {
                const current = cardMap.get(item.name) || 0;
                cardMap.set(item.name, current + item.damage);
            });
            result.warnings.forEach(text => warningSet.add(text));
            lastResult = result;
        }

        const avgDps = totals.reduce((sum, value) => sum + value, 0) / totals.length;
        const minDps = Math.min(...totals);
        const maxDps = Math.max(...totals);
        const stdDev = Math.sqrt(totals.reduce((sum, value) => sum + Math.pow(value - avgDps, 2), 0) / totals.length);
        const ci95 = 1.96 * (stdDev / Math.sqrt(totals.length));

        const averageCurve = [];
        const maxLength = Math.max(...histories.map(item => item.length));
        for (let i = 0; i < maxLength; i++) {
            let sum = 0;
            let count = 0;
            histories.forEach(history => {
                if (Number.isFinite(history[i])) {
                    sum += history[i];
                    count += 1;
                }
            });
            averageCurve.push(count ? Math.round(sum / count) : 0);
        }

        renderOverview({ avgDps, minDps, maxDps, ci95, iterations, targetCount, clusterCount, duration });
        renderBreakdown(cardMap, iterations, duration);
        renderWarnings(warningSet);
        renderChart(averageCurve);
        renderLog();
    }

    function matchesLogFilter(entry) {
        if (logFilter === "all") return true;
        return entry.kind === logFilter;
    }

    function renderLog() {
        const body = document.getElementById("logBody");
        const meta = document.getElementById("logMeta");
        if (!body) return;

        const rows = logFilter === "all"
            ? simulationLog
            : simulationLog.filter(matchesLogFilter);

        if (meta) {
            const total = simulationLog.length;
            const shown = rows.length;
            const parts = [];
            if (total > 0) {
                parts.push(logFilter === "all" ? `${total} 条` : `${shown} / ${total} 条`);
                if (simulationLogTruncated) parts.push("已截断");
            }
            meta.innerText = parts.join(" · ");
        }

        if (rows.length === 0) {
            const hint = simulationLog.length === 0
                ? "运行基础模拟后显示第 1 轮日志"
                : "当前筛选下没有日志";
            body.innerHTML = `<p class="text-[11px] text-slate-400 py-6 text-center font-bold">${hint}</p>`;
            return;
        }

        body.innerHTML = rows.map(entry => {
            const kindLabel = LOG_KIND_LABELS[entry.kind] || entry.kind;
            const name = entry.name
                ? `<span class="log-name">${escapeHtml(entry.name)}</span> `
                : "";
            return `<div class="log-row">
                <span class="log-time">${entry.time.toFixed(1)}s</span>
                <span class="log-kind log-kind-${entry.kind}">${kindLabel}</span>
                <span class="log-text">${name}${escapeHtml(entry.message)}</span>
            </div>`;
        }).join("");
        body.scrollTop = 0;
    }

    function escapeHtml(text) {
        return String(text).replace(/[&<>"']/g, ch => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[ch]);
    }

    function setLogExpanded(expanded) {
        const card = document.getElementById("logCard");
        if (!card) return;
        logExpanded = expanded;
        card.classList.toggle("log-expanded", expanded);

        let backdrop = document.getElementById("logBackdrop");
        if (expanded && !backdrop) {
            backdrop = document.createElement("div");
            backdrop.id = "logBackdrop";
            backdrop.className = "log-backdrop";
            // 点击遮罩收起，和 Esc 行为一致。
            backdrop.addEventListener("click", () => setLogExpanded(false));
            document.body.appendChild(backdrop);
        } else if (!expanded && backdrop) {
            backdrop.remove();
        }

        const button = document.getElementById("btnExpandLog");
        if (button) {
            button.innerText = expanded ? "收起" : "放大";
            button.title = expanded ? "收起（Esc）" : "放大查看（Esc 退出）";
        }
    }

    function toggleLogExpanded() {
        setLogExpanded(!logExpanded);
    }

    function copyLog() {
        const rows = logFilter === "all"
            ? simulationLog
            : simulationLog.filter(matchesLogFilter);
        if (rows.length === 0) return;
        const text = rows
            .map(entry => `${entry.time.toFixed(1)}s\t[${LOG_KIND_LABELS[entry.kind] || entry.kind}]\t${entry.name ? entry.name + " — " : ""}${entry.message}`)
            .join("\n");
        const button = document.getElementById("btnCopyLog");
        const restore = () => {
            if (button) setTimeout(() => { button.innerText = "复制"; }, 1200);
        };
        navigator.clipboard?.writeText(text).then(() => {
            if (button) button.innerText = "已复制";
            restore();
        }).catch(() => {
            if (button) button.innerText = "复制失败";
            restore();
        });
    }

    function renderOverview(summary) {
        document.getElementById("avgDps").innerText = summary.avgDps.toFixed(2);
        document.getElementById("dpsMin").innerText = summary.minDps.toFixed(2);
        document.getElementById("dpsMax").innerText = summary.maxDps.toFixed(2);
        document.getElementById("dpsCi").innerText = summary.ci95.toFixed(2);
        document.getElementById("rangeMin").innerText = summary.minDps.toFixed(2);
        document.getElementById("rangeMax").innerText = summary.maxDps.toFixed(2);
        const clusterText = summary.clusterCount && summary.clusterCount < summary.targetCount ? ` · ${summary.clusterCount}聚簇` : "";
        document.getElementById("simMeta").innerText = `${summary.duration}s · ${summary.targetCount} 目标${clusterText} · ${summary.iterations} 次`;

        const chartBox = document.getElementById("dpsChart").closest('.bg-white');
        if (chartBox) chartBox.classList.remove('hidden');

        const denom = Math.max(1, summary.maxDps - summary.minDps + 1);
        const rangePercent = ((2 * summary.ci95) / denom) * 100;
        const leftPercent = ((summary.avgDps - summary.ci95 - summary.minDps) / denom) * 100;
        const rangeBar = document.getElementById("rangeBar");
        rangeBar.style.left = `${Math.max(0, leftPercent)}%`;
        rangeBar.style.width = `${Math.min(100, rangePercent)}%`;
    }

    function renderBreakdown(cardMap, iterations, duration) {
        const cardRows = Array.from(cardMap.entries())
            .map(([name, damage]) => ({ name, dps: damage / iterations / duration }))
            .sort((a, b) => b.dps - a.dps)
            .map(item => `<li><span>${item.name}</span><strong>${item.dps.toFixed(2)}</strong></li>`)
            .join("");

        document.getElementById("cardBreakdown").innerHTML = cardRows || "<li><span>暂无</span><strong>0</strong></li>";
    }

    function renderWarnings(warningSet) {
        const existing = document.getElementById("machineWarnings");
        if (existing) existing.remove();
        if (!warningSet || warningSet.size === 0) return;
        const statsGrid = document.querySelector('#tab-basic .grid.grid-cols-2.gap-3');
        if (!statsGrid) return;
        statsGrid.insertAdjacentHTML('afterend', `
            <div id="machineWarnings" class="warning-card">
                <h3>机巧石提示</h3>
                <ul>${Array.from(warningSet).map(text => `<li>${text}</li>`).join('')}</ul>
            </div>
        `);
    }

    function buildRollingDps(data, windowSeconds = 5) {
        const cumulativeDamage = data.map((dps, index) => {
            if (dps === null) return null;
            const value = Number(dps);
            return Number.isFinite(value) ? value * (index + 1) : null;
        });
        // 开局预读和瞬发伤害不参与滚动窗口，避免极端值压平后续走势。
        const warmupSeconds = data.length >= windowSeconds * 4 ? windowSeconds : 0;
        return cumulativeDamage.map((total, index) => {
            const currentSecond = index + 1;
            if (total === null || currentSecond < warmupSeconds + windowSeconds) return null;
            const startSecond = currentSecond - windowSeconds;
            const previousTotal = startSecond > 0 ? cumulativeDamage[startSecond - 1] : 0;
            if (!Number.isFinite(previousTotal)) return null;
            return Math.max(0, Math.round((total - previousTotal) / windowSeconds));
        });
    }

    function getInventoryStones(element) {
        return MACHINE_STONE_DEFS.filter(stone => stone.element === element);
    }

    function getInventoryPairKeys() {
        const keys = [];
        for (let left = 0; left < INVENTORY_LETTERS.length; left += 1) {
            for (let right = left; right < INVENTORY_LETTERS.length; right += 1) {
                keys.push(`${INVENTORY_LETTERS[left]}${INVENTORY_LETTERS[right]}`);
            }
        }
        return keys;
    }

    function getInventoryMode() {
        return document.querySelector('input[name="bfStoneMode"]:checked')?.value || "free";
    }

    function renderInventoryEditor() {
        const panel = document.getElementById("bfInventoryPanel");
        if (!panel) return;
        const inventoryMode = getInventoryMode() === "inventory";
        const currentMode = inventoryMode ? "inventory" : "free";
        const element = document.getElementById("bfInventoryElement")?.value || "fire";
        const stones = getInventoryStones(element);
        const limitInput = document.getElementById("bfMachineCost");
        if (currentMode !== lastStoneMode) {
            if (lastStoneMode === "inventory") inventorySlotLimit = Math.max(0, Math.min(9, parseInt(limitInput.value, 10) || 9));
            else freeMachineLimit = Math.max(0, parseInt(limitInput.value, 10) || 18);
            limitInput.value = inventoryMode ? inventorySlotLimit : freeMachineLimit;
            lastStoneMode = currentMode;
        }
        limitInput.max = inventoryMode ? "9" : "25";
        panel.classList.toggle("hidden", !inventoryMode);
        document.getElementById("bfInventorySummary")?.classList.toggle("hidden", !inventoryMode);
        document.getElementById("bfCrossElementWrap")?.classList.toggle("hidden", inventoryMode);
        document.getElementById("bfMachineCostLabel").innerText = inventoryMode ? "机巧石槽位" : "机巧石费用";

        document.getElementById("bfInventoryLegend").innerHTML = stones.map((stone, index) => (
            `<span><strong>${INVENTORY_LETTERS[index]}</strong> · ${stone.name}</span>`
        )).join("");
        const headings = stones.map((stone, index) => {
            const letter = INVENTORY_LETTERS[index].toLowerCase();
            return `<th scope="col"><span class="inventory-matrix-heading inventory-attribute-${letter}">${stone.name}</span></th>`;
        }).join("");
        const rows = stones.map((rowStone, rowIndex) => {
            const rowLetter = INVENTORY_LETTERS[rowIndex];
            const rowClass = rowLetter.toLowerCase();
            const cells = stones.map((columnStone, columnIndex) => {
                if (columnIndex > rowIndex) return '<td class="inventory-matrix-empty" aria-hidden="true"></td>';
                const columnLetter = INVENTORY_LETTERS[columnIndex];
                const columnClass = columnLetter.toLowerCase();
                const key = `${columnLetter}${rowLetter}`;
                const count = inventoryCounts.get(`${element}:${key}`) || 0;
                const label = `${rowStone.name}、${columnStone.name}`;
                return `<td class="inventory-matrix-cell inventory-row-${rowClass} inventory-column-${columnClass} ${count > 0 ? "has-stock" : ""}" title="${label}">
                    <div class="inventory-stepper">
                        <button type="button" data-pair-step="${key}" data-delta="-1" aria-label="减少${label}" ${count === 0 ? "disabled" : ""}>−</button>
                        <input id="inventory-${key}" type="number" min="0" max="99" value="${count}" data-pair="${key}" aria-label="${label}数量">
                        <button type="button" data-pair-step="${key}" data-delta="1" aria-label="增加${label}">+</button>
                    </div>
                </td>`;
            }).join("");
            return `<tr><th scope="row"><span class="inventory-matrix-heading inventory-attribute-${rowClass}">${rowStone.name}</span></th>${cells}</tr>`;
        }).join("");
        document.getElementById("bfInventoryGrid").innerHTML = `<table class="inventory-matrix inventory-theme-${element}"><thead><tr><th>属性组合</th>${headings}</tr></thead><tbody>${rows}</tbody></table>`;
        document.querySelectorAll("#bfInventoryGrid [data-pair]").forEach(input => {
            input.addEventListener("input", () => {
                const count = Math.max(0, Math.min(99, parseInt(input.value, 10) || 0));
                input.value = count;
                inventoryCounts.set(`${element}:${input.dataset.pair}`, count);
                updateInventorySummary();
                input.closest(".inventory-matrix-cell")?.classList.toggle("has-stock", count > 0);
                const minus = input.parentElement?.querySelector('[data-delta="-1"]');
                if (minus) minus.disabled = count === 0;
            });
        });
        document.querySelectorAll("#bfInventoryGrid [data-pair-step]").forEach(button => {
            button.addEventListener("click", () => {
                const key = button.dataset.pairStep;
                const delta = parseInt(button.dataset.delta, 10) || 0;
                const current = inventoryCounts.get(`${element}:${key}`) || 0;
                inventoryCounts.set(`${element}:${key}`, Math.max(0, Math.min(99, current + delta)));
                renderInventoryEditor();
            });
        });
        updateInventorySummary();
    }

    function updateInventorySummary() {
        const element = document.getElementById("bfInventoryElement")?.value || "fire";
        const stones = getInventoryStones(element);
        const total = getInventoryPairKeys().reduce((sum, key) => sum + (inventoryCounts.get(`${element}:${key}`) || 0), 0);
        const summary = document.getElementById("bfInventorySummary");
        if (summary) summary.innerHTML = `已录入 <strong class="text-teal-700">${total}</strong> 颗<br><span class="text-slate-400">单属性石不限量</span>`;
        const owned = document.getElementById("bfInventoryOwned");
        const copyButton = document.getElementById("bfCopyInventory");
        if (copyButton) copyButton.disabled = total === 0;
        if (!owned) return;
        const items = getInventoryPairKeys().flatMap(key => {
            const count = inventoryCounts.get(`${element}:${key}`) || 0;
            if (count === 0) return [];
            const leftIndex = INVENTORY_LETTERS.indexOf(key[0]);
            const rightIndex = INVENTORY_LETTERS.indexOf(key[1]);
            const left = stones[leftIndex]?.name || key[0];
            const right = stones[rightIndex]?.name || key[1];
            return [`<span class="inventory-owned-item inventory-theme-${element}"><i></i>${left}<span class="text-slate-300">/</span><i></i>${right}<strong class="text-slate-700">×${count}</strong></span>`];
        });
        owned.innerHTML = items.length > 0
            ? items.join("")
            : '<span class="text-[11px] font-bold text-slate-400 py-1">尚未录入双属性石</span>';
    }

    function serializeInventory(element) {
        return getInventoryPairKeys().flatMap(key => {
            const count = inventoryCounts.get(`${element}:${key}`) || 0;
            return Array.from({ length: count }, () => key);
        }).join(" ");
    }

    async function copyInventory() {
        const element = document.getElementById("bfInventoryElement")?.value || "fire";
        const text = serializeInventory(element);
        if (!text) return;
        const button = document.getElementById("bfCopyInventory");
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(text);
            } else {
                const textarea = document.createElement("textarea");
                textarea.value = text;
                textarea.style.position = "fixed";
                textarea.style.opacity = "0";
                document.body.appendChild(textarea);
                textarea.select();
                const copied = document.execCommand("copy");
                textarea.remove();
                if (!copied) throw new Error("copy failed");
            }
            button.innerText = "已复制";
            window.setTimeout(() => { button.innerText = "复制库存"; }, 1500);
        } catch (error) {
            const input = document.getElementById("bfInventoryText");
            input.value = text;
            input.closest("details").open = true;
            input.focus();
            input.select();
            button.innerText = "请手动复制";
            window.setTimeout(() => { button.innerText = "复制库存"; }, 2000);
        }
    }

    function parseInventoryText() {
        const input = document.getElementById("bfInventoryText");
        const error = document.getElementById("bfInventoryError");
        const element = document.getElementById("bfInventoryElement")?.value || "fire";
        const validKeys = new Set(getInventoryPairKeys());
        const tokens = (input.value.toUpperCase().match(/[A-E]{2}/g) || []).map(token => token.split("").sort().join(""));
        const rawParts = input.value.toUpperCase().split(/[\s,，;；/]+/).filter(Boolean);
        const invalid = rawParts.filter(part => !/^[A-E]{2}$/.test(part));
        if (invalid.length > 0 || tokens.some(token => !validKeys.has(token))) {
            error.innerText = "仅支持 AA 到 EE，两颗属性可重复；请用空格或逗号分隔。";
            return;
        }
        getInventoryPairKeys().forEach(key => inventoryCounts.set(`${element}:${key}`, 0));
        tokens.forEach(key => inventoryCounts.set(`${element}:${key}`, (inventoryCounts.get(`${element}:${key}`) || 0) + 1));
        error.innerText = "";
        renderInventoryEditor();
    }

    function getInventoryPairs(element) {
        const stones = getInventoryStones(element);
        const byLetter = new Map(INVENTORY_LETTERS.map((letter, index) => [letter, stones[index]?.id]));
        const pairs = [];
        getInventoryPairKeys().forEach(key => {
            const count = inventoryCounts.get(`${element}:${key}`) || 0;
            for (let index = 0; index < count; index += 1) pairs.push([byLetter.get(key[0]), byLetter.get(key[1])]);
        });
        return pairs;
    }

    // 分析建议按钮仅在“库存组装 + 已有推演结果”时可用。
    function updateAnalysisButtonVisibility() {
        const button = document.getElementById("bfAnalysisBtn");
        if (!button) return;
        const available = getInventoryMode() === "inventory"
            && Array.isArray(bfLastResults)
            && bfLastResults.length > 0
            && !bfAnalysisRunning;
        button.classList.toggle("hidden", !available);
        button.disabled = bfAnalysisRunning;
        button.innerText = bfAnalysisRunning ? "分析中..." : "分析建议";
    }

    // 共享漏斗：对去重后的组合并集执行 粗筛→复筛→精算。
    // 每个阶段对每个候选各自取 Top-N（近似质量与原逐候选推演一致），
    // 但每个唯一组合每阶段只模拟一次，消除跨候选的重复计算。
    async function runSharedFunnel(allCombos, candidateConfigs, sigOwners, { duration, targetCount, iterations, onStage, onProgress }) {
        const coarseDuration = Math.min(60, duration);
        const coarseTopN = 500;
        const midTopN = 20;

        // 每个候选各自取 Top-N，返回并集（保留各候选的近似质量）。
        const pickPerCandidateTop = (combos, dpsById, topN) => {
            const perCandidate = candidateConfigs.map(() => []);
            combos.forEach(combo => {
                const owners = sigOwners.get(combo.configSig) || [];
                const dps = dpsById.get(combo.id) ?? -Infinity;
                owners.forEach(p => perCandidate[p].push({ combo, dps }));
            });
            const keep = new Set();
            perCandidate.forEach(list => {
                list.sort((a, b) => b.dps - a.dps);
                list.slice(0, topN).forEach(item => keep.add(item.combo.id));
            });
            return combos.filter(combo => keep.has(combo.id));
        };

        let stageCombos = allCombos;
        if (allCombos.length > coarseTopN) {
            if (onStage) onStage("coarse");
            const coarse = await runParallelSeason2(allCombos, 1, coarseDuration, targetCount, onProgress);
            if (bfStopped) return null;
            const dpsById = new Map(coarse.map(r => [r.id, r.avgDps]));
            stageCombos = pickPerCandidateTop(allCombos, dpsById, coarseTopN);
        }
        if (onStage) onStage("mid");
        const mid = await runParallelSeason2(stageCombos, 1, duration, targetCount, onProgress);
        if (bfStopped) return null;
        const midDps = new Map(mid.map(r => [r.id, r.avgDps]));
        const finalists = pickPerCandidateTop(stageCombos, midDps, midTopN);
        if (onStage) onStage("final");
        const finalResults = await runParallelSeason2(finalists, iterations, duration, targetCount, onProgress);
        if (bfStopped) return null;
        return { finalists, finalResults };
    }

    // 库存组装分析建议：
    // 1) 在已有库存上逐一 +1 每颗候选双属性石并重新推演，找出整体最优 DPS 提升最大的一颗；
    // 2) 升级策略：确定一个属性、随机获得另一个属性，按 5 种随机结果的平均收益推荐应确定的属性。
    async function runInventoryAnalysis() {
        if (bfAnalysisRunning) return;
        if (getInventoryMode() !== "inventory") {
            alert("仅库存组装模式支持分析建议");
            return;
        }
        if (!Array.isArray(bfLastResults) || bfLastResults.length === 0 || !bfLastParams) {
            alert("请先完成一次高级推演");
            return;
        }

        const top1 = bfLastResults[0];
        const element = bfLastParams.inventoryElement;
        const inventoryStones = getInventoryStones(element);
        const stoneCount = inventoryStones.length;
        if (stoneCount === 0) {
            alert("当前系别没有可用机巧石");
            return;
        }

        // 枚举所有不重复的属性组合（含同属性双石）。
        const pairs = [];
        for (let i = 0; i < stoneCount; i += 1) {
            for (let j = i; j < stoneCount; j += 1) pairs.push([i, j]);
        }

        // 复用推演参数（库存模式下机巧石槽位上限固定 ≤9）。
        const iterations = parseInt(document.getElementById("bfIter").value, 10) || 20;
        const machineCostRaw = parseInt(document.getElementById("bfMachineCost")?.value, 10);
        const machineLimit = Number.isFinite(machineCostRaw) ? Math.max(0, Math.min(9, machineCostRaw)) : 9;
        const duration = bfLastParams.duration;
        const targetCount = bfLastParams.targetCount;

        // 匠心石组合与库存无关，只生成一次。
        const craftLevelRaw = parseInt(document.getElementById("bfCraftLevel")?.value, 10);
        const craftLevel = Number.isFinite(craftLevelRaw) ? Math.max(0, Math.min(3, craftLevelRaw)) : 3;
        const hasPicked = selectedCraftStones.size > 0;
        const craftPool = hasPicked
            ? CRAFT_STONE_DEFS.filter(stone => selectedCraftStones.has(stone.id))
            : CRAFT_STONE_DEFS;
        const plan = {
            element,
            stones: inventoryStones.map(stone => ({ ...stone, maxRank: 5 })),
            crafts: hasPicked
                ? craftPool
                : craftPool.filter(stone => stone.category === "general" || stone.element === element)
        };
        const mappedCraftOptions = craftLevel === 0 ? [] : plan.crafts.map(stone => ({
            id: stone.id,
            level: craftLevel
        }));
        // 锁定匠心石时强制携带，不再生成“不带匠心石”的候选；等级 0 表示匠心石不参与。
        const craftOptions = hasPicked && craftLevel > 0 ? mappedCraftOptions : [null, ...mappedCraftOptions];
        const lingyunOptions = LINGYUN_SKILL_DEFS.map(skill => skill.id);

        bfStopped = false;
        bfAnalysisRunning = true;
        updateAnalysisButtonVisibility();
        const analysisModal = document.getElementById("bfAnalysisModal");
        const analysisStatus = document.getElementById("bfAnalysisModalStatus");
        const analysisContent = document.getElementById("bfAnalysisModalContent");
        if (analysisModal) {
            analysisModal.style.display = "flex";
            analysisModal.classList.remove("hidden");
            const closeBtn = document.getElementById("bfAnalysisModalClose");
            if (closeBtn) closeBtn.onclick = () => { analysisModal.style.display = "none"; analysisModal.classList.add("hidden"); };
            analysisModal.onclick = (e) => { if (e.target === analysisModal) { analysisModal.style.display = "none"; analysisModal.classList.add("hidden"); } };
        }
        if (analysisContent) analysisContent.innerHTML = '<div class="flex flex-col items-center py-8 gap-3"><div class="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div><p class="text-[11px] font-bold text-slate-400">正在对全部属性组合进行模拟对比...</p></div>';

        // 让出主线程，让浏览器先渲染弹窗和加载动画，避免卡顿。
        await new Promise(r => setTimeout(r, 50));

        const improvementMatrix = Array.from({ length: stoneCount }, () => Array(stoneCount).fill(0));

        try {
            // 为每个候选（基础库存 +1 某双属性石）生成机巧石配置，并按配置签名去重。
            // 组合生成器结果只依赖库存对的多重集合，故"基础对 + 候选对"等价于库存 +1，
            // 无需反复修改 inventoryCounts。
            if (analysisStatus) analysisStatus.innerText = "正在生成机巧石配置...";
            const basePairs = getInventoryPairs(element);
            const candidateConfigs = [];   // 每个候选的 configSig 集合
            const uniqueConfigs = new Map(); // configSig -> { machineStones, loadout }
            for (let p = 0; p < pairs.length; p += 1) {
                const [i, j] = pairs[p];
                const candidatePairs = basePairs.concat([[inventoryStones[i].id, inventoryStones[j].id]]);
                const stoneCombos = window.StoneInventory.generateInventoryMachineStoneCombos(
                    plan.stones,
                    candidatePairs,
                    { slotLimit: machineLimit, minSlotLimit: machineLimit, attributeDrop: 3, expandLoadouts: false }
                );
                const sigs = new Set();
                stoneCombos.forEach(sc => {
                    const baseSig = sc.machineStones.map(item => `${item.id}:${item.rank}`).join("|");
                    const ldFingerprint = sc.loadout
                        ? "|ld:" + sc.loadout.doubleStonePairs.map(p => p.slice().sort().join("")).sort().join(",")
                          + ":" + sc.loadout.singleStoneIds.slice().sort().join(",")
                        : "";
                    const extSig = baseSig + ldFingerprint;
                    sigs.add(extSig);
                    if (!uniqueConfigs.has(extSig)) uniqueConfigs.set(extSig, { machineStones: sc.machineStones, loadout: sc.loadout });
                });
                candidateConfigs.push(sigs);
            }

            // 记录每个配置签名归属哪些候选，供漏斗各阶段按候选取 Top-N 及最终归属收益。
            const sigOwners = new Map();
            candidateConfigs.forEach((sigs, p) => {
                sigs.forEach(sig => {
                    if (!sigOwners.has(sig)) sigOwners.set(sig, []);
                    sigOwners.get(sig).push(p);
                });
            });

            // 构建去重后的组合并集：唯一配置 × 匠心石。
            const combos = [];
            uniqueConfigs.forEach((config, sig) => {
                craftOptions.forEach(craftStone => {
                    lingyunOptions.forEach(lingyunSkill => {
                        combos.push({
                            id: combos.length,
                            machineStones: config.machineStones,
                            craftStone,
                            lingyunSkill,
                            stoneLoadout: config.loadout,
                            configSig: sig
                        });
                    });
                });
            });

            // 共享漏斗推演，并把每个唯一配置的最优 DPS 归属到所有能用到它的候选。
            const bestByCandidate = candidateConfigs.map(() => null);
            if (combos.length > 0) {
                let stageLabel = "";
                const onStage = stage => {
                    stageLabel = stage === "coarse" ? "粗筛" : stage === "mid" ? "复筛" : "精算";
                    if (analysisStatus) analysisStatus.innerText = `${stageLabel}中...`;
                };
                const onProgress = (done, total) => {
                    if (analysisStatus) analysisStatus.innerText = `${stageLabel} ${done} / ${total}`;
                };
                const funnel = await runSharedFunnel(combos, candidateConfigs, sigOwners, {
                    duration, targetCount, iterations, onStage, onProgress
                });
                if (funnel) {
                    const finalDpsById = new Map(funnel.finalResults.map(r => [r.id, r.avgDps]));
                    funnel.finalists.forEach(combo => {
                        const dps = finalDpsById.get(combo.id);
                        if (!Number.isFinite(dps)) return;
                        (sigOwners.get(combo.configSig) || []).forEach(p => {
                            if (bestByCandidate[p] === null || dps > bestByCandidate[p]) bestByCandidate[p] = dps;
                        });
                    });
                }
            }

            // 写入提升矩阵（无有效结果时视为无提升）。
            for (let p = 0; p < pairs.length; p += 1) {
                const [i, j] = pairs[p];
                const bestDps = bestByCandidate[p] === null ? top1.avgDps : bestByCandidate[p];
                const improvement = bestDps - top1.avgDps;
                improvementMatrix[i][j] = improvement;
                improvementMatrix[j][i] = improvement;
            }

            // 1) 提升最大的双属性石。
            let bestPair = pairs[0];
            let bestImprovement = improvementMatrix[bestPair[0]][bestPair[1]];
            pairs.forEach(([i, j]) => {
                if (improvementMatrix[i][j] > bestImprovement) {
                    bestImprovement = improvementMatrix[i][j];
                    bestPair = [i, j];
                }
            });

            // 2) 升级策略：确定属性 X 时，另一属性在 stoneCount 种结果中均匀随机，取平均收益。
            const expectedImprovements = [];
            for (let x = 0; x < stoneCount; x += 1) {
                const sum = improvementMatrix[x].reduce((acc, value) => acc + value, 0);
                expectedImprovements.push(sum / stoneCount);
            }
            let bestUpgradeIndex = 0;
            for (let x = 1; x < stoneCount; x += 1) {
                if (expectedImprovements[x] > expectedImprovements[bestUpgradeIndex]) bestUpgradeIndex = x;
            }

            renderInventoryAnalysis({
                top1,
                inventoryStones,
                improvementMatrix,
                bestPair,
                bestImprovement,
                expectedImprovements,
                bestUpgradeIndex
            });
            if (analysisStatus) analysisStatus.innerText = "分析完成";
        } catch (error) {
            if (analysisStatus) analysisStatus.innerText = "分析失败";
            if (analysisContent) analysisContent.innerHTML = '<p class="text-[11px] font-bold text-red-500 py-4 text-center">分析失败，请重试</p>';
        } finally {
            bfAnalysisRunning = false;
            if (bfWorkers.length > 0) {
                bfWorkers.forEach(worker => worker.terminate());
                bfWorkers = [];
            }
            updateAnalysisButtonVisibility();
        }
    }

    function renderInventoryAnalysis(analysis) {
        const modal = document.getElementById("bfAnalysisModal");
        const content = document.getElementById("bfAnalysisModalContent");
        if (!content) return;

        const { top1, inventoryStones, improvementMatrix, bestPair, bestImprovement, expectedImprovements, bestUpgradeIndex } = analysis;
        const stoneCount = inventoryStones.length;
        const stoneName = index => inventoryStones[index].name;
        const pairLabel = (i, j) => (i === j ? `${stoneName(i)} ×2` : `${stoneName(i)} / ${stoneName(j)}`);
        const formatDelta = value => `${value >= 0 ? "+" : ""}${value.toFixed(2)}`;
        const deltaClass = value => (value >= 0 ? "text-emerald-600" : "text-red-500");

        // 全部组合按提升排序。
        const allPairs = [];
        for (let i = 0; i < stoneCount; i += 1) {
            for (let j = i; j < stoneCount; j += 1) allPairs.push({ i, j, improvement: improvementMatrix[i][j] });
        }
        allPairs.sort((a, b) => b.improvement - a.improvement);
        const pairRows = allPairs.map((pair, index) => (
            `<tr class="${index === 0 ? "bg-amber-50" : ""}">
                <td class="px-2 py-1 text-[11px] font-bold text-slate-400">${index + 1}</td>
                <td class="px-2 py-1 text-[11px] font-bold text-slate-700">${pairLabel(pair.i, pair.j)}</td>
                <td class="px-2 py-1 text-[11px] font-black ${deltaClass(pair.improvement)}">${formatDelta(pair.improvement)} DPS</td>
            </tr>`
        )).join("");

        // 升级策略按期望收益排序。
        const upgradeOrder = expectedImprovements
            .map((value, index) => ({ index, value }))
            .sort((a, b) => b.value - a.value);
        const upgradeRows = upgradeOrder.map((item, rank) => (
            `<tr class="${item.index === bestUpgradeIndex ? "bg-amber-50" : ""}">
                <td class="px-2 py-1 text-[11px] font-bold text-slate-400">${rank + 1}</td>
                <td class="px-2 py-1 text-[11px] font-bold text-slate-700">${item.index === bestUpgradeIndex ? "⭐ " : ""}${stoneName(item.index)}</td>
                <td class="px-2 py-1 text-[11px] font-black ${deltaClass(item.value)}">${formatDelta(item.value)} DPS</td>
            </tr>`
        )).join("");

        content.innerHTML = `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div class="bg-slate-50 rounded-xl p-3 border border-slate-100">
                    <div class="text-[11px] font-black text-slate-500 uppercase mb-2">最佳双属性石（提升最大）</div>
                    <div class="text-sm font-black text-amber-600 mb-1">${pairLabel(bestPair[0], bestPair[1])}</div>
                    <div class="text-[11px] font-bold text-slate-500 mb-2">预计提升 <span class="${deltaClass(bestImprovement)}">${formatDelta(bestImprovement)} DPS</span>（当前最优 ${top1.avgDps.toFixed(2)} DPS）</div>
                    <table class="w-full">
                        <thead><tr class="text-[10px] text-slate-400 uppercase"><th class="px-2 py-1 text-left">#</th><th class="px-2 py-1 text-left">属性组合</th><th class="px-2 py-1 text-left">提升</th></tr></thead>
                        <tbody>${pairRows}</tbody>
                    </table>
                </div>
                <div class="bg-slate-50 rounded-xl p-3 border border-slate-100">
                    <div class="text-[11px] font-black text-slate-500 uppercase mb-2">升级策略（确定一属性 · 随机另一属性）</div>
                    <div class="text-sm font-black text-amber-600 mb-1">建议确定 <span>${stoneName(bestUpgradeIndex)}</span></div>
                    <div class="text-[11px] font-bold text-slate-500 mb-2">综合期望收益 <span class="${deltaClass(expectedImprovements[bestUpgradeIndex])}">${formatDelta(expectedImprovements[bestUpgradeIndex])} DPS</span>（${stoneCount} 种随机结果平均）</div>
                    <table class="w-full">
                        <thead><tr class="text-[10px] text-slate-400 uppercase"><th class="px-2 py-1 text-left">#</th><th class="px-2 py-1 text-left">确定属性</th><th class="px-2 py-1 text-left">期望收益</th></tr></thead>
                        <tbody>${upgradeRows}</tbody>
                    </table>
                </div>
            </div>
        `;
        if (modal) { modal.style.display = "flex"; modal.classList.remove("hidden"); }
    }

    function updateChartModeButtons() {
        document.querySelectorAll(".dps-chart-mode").forEach(button => {
            const active = button.dataset.mode === dpsChartMode;
            button.setAttribute("aria-pressed", String(active));
            button.classList.toggle("bg-white", active);
            button.classList.toggle("text-indigo-600", active);
            button.classList.toggle("shadow-sm", active);
            button.classList.toggle("text-slate-500", !active);
        });
    }

    function renderChart(data) {
        chartSourceData = data.map(value => value !== null && Number.isFinite(Number(value)) ? Number(value) : null);
        const displayData = dpsChartMode === "rolling"
            ? buildRollingDps(chartSourceData)
            : chartSourceData;
        const datasetLabel = dpsChartMode === "rolling" ? "5 秒滚动 DPS" : "累计平均 DPS";
        const ctx = document.getElementById("dpsChart").getContext("2d");
        if (chart) chart.destroy();
        const gradient = ctx.createLinearGradient(0, 0, 0, 260);
        gradient.addColorStop(0, "rgba(99, 102, 241, 0.28)");
        gradient.addColorStop(1, "rgba(99, 102, 241, 0.02)");
        chart = new Chart(ctx, {
            type: "line",
            data: {
                labels: displayData.map((_, idx) => `${idx + 1}s`),
                datasets: [{
                    label: datasetLabel,
                    data: displayData,
                    borderColor: "#6366f1",
                    backgroundColor: gradient,
                    borderWidth: 2,
                    pointRadius: 0,
                    pointHoverRadius: 5,
                    fill: true,
                    tension: 0.24
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: "index",
                    intersect: false
                },
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        enabled: true,
                        backgroundColor: "rgba(15, 23, 42, 0.92)",
                        padding: 12,
                        displayColors: false,
                        callbacks: {
                            label(context) {
                                return `${datasetLabel}：${context.parsed.y.toLocaleString()}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: {
                            color: "rgba(148, 163, 184, 0.14)"
                        },
                        ticks: {
                            color: "#64748b",
                            maxTicksLimit: 8
                        }
                    },
                    y: {
                        beginAtZero: dpsChartMode === "cumulative",
                        grace: "8%",
                        grid: {
                            color: "rgba(148, 163, 184, 0.16)"
                        },
                        ticks: {
                            color: "#64748b"
                        }
                    }
                }
            }
        });
    }

    function bind() {
        document.getElementById("runButton").addEventListener("click", runSimulation);
        document.querySelectorAll(".dps-chart-mode").forEach(button => {
            button.addEventListener("click", () => {
                dpsChartMode = button.dataset.mode === "cumulative" ? "cumulative" : "rolling";
                updateChartModeButtons();
                if (chartSourceData.length > 0) renderChart(chartSourceData);
            });
        });
        updateChartModeButtons();
        document.getElementById("btn-tab-basic").addEventListener("click", () => switchTab("basic"));
        document.getElementById("btn-tab-advanced").addEventListener("click", () => switchTab("advanced"));
        document.getElementById("btnStartBF").addEventListener("click", startSeason2BruteForce);
        document.getElementById("btnStopBF").addEventListener("click", stopSeason2BruteForce);
        document.getElementById("bfAnalysisBtn")?.addEventListener("click", runInventoryAnalysis);
        document.querySelectorAll('input[name="bfStoneMode"]').forEach(input => {
            input.addEventListener("change", () => {
                renderInventoryEditor();
                updateAnalysisButtonVisibility();
            });
        });
        document.getElementById("bfInventoryElement")?.addEventListener("change", () => {
            document.getElementById("bfInventoryError").innerText = "";
            renderInventoryEditor();
        });
        document.getElementById("bfParseInventory")?.addEventListener("click", parseInventoryText);
        document.getElementById("bfCopyInventory")?.addEventListener("click", copyInventory);
        document.getElementById("bfInventoryText")?.addEventListener("keydown", event => {
            if (event.key === "Enter") parseInventoryText();
        });
        document.getElementById("bfMachineCost")?.addEventListener("input", () => {
            if (getInventoryMode() === "inventory") updateInventorySummary();
        });
        document.getElementById("bfClearInventory")?.addEventListener("click", () => {
            const element = document.getElementById("bfInventoryElement")?.value || "fire";
            getInventoryPairKeys().forEach(key => inventoryCounts.set(`${element}:${key}`, 0));
            document.getElementById("bfInventoryText").value = "";
            document.getElementById("bfInventoryError").innerText = "";
            renderInventoryEditor();
        });
        document.getElementById("btnCopyLog")?.addEventListener("click", copyLog);
        document.getElementById("btnExpandLog")?.addEventListener("click", toggleLogExpanded);
        document.getElementById("btnChangelog")?.addEventListener("click", showChangelogModal);
        document.getElementById("changelogModalClose")?.addEventListener("click", hideChangelogModal);
        document.getElementById("changelogModal")?.addEventListener("click", event => {
            if (event.target === event.currentTarget) hideChangelogModal();
        });
        document.addEventListener("keydown", event => {
            if (event.key !== "Escape") return;
            if (logExpanded) setLogExpanded(false);
            hideChangelogModal();
        });
        document.querySelectorAll("#logFilters .log-filter").forEach(btn => {
            btn.addEventListener("click", () => {
                logFilter = btn.dataset.kind;
                document.querySelectorAll("#logFilters .log-filter").forEach(other => {
                    other.classList.toggle("active", other === btn);
                });
                renderLog();
            });
        });

        const simTimeInput = document.getElementById("simTimeInput");
        const simIterInput = document.getElementById("simIterInput");

        const targetCount = document.getElementById("targetCount");
        const targetBtns = [1, 2, 3].map(i => document.getElementById("targetBtn" + i));
        const clusterRow = document.getElementById("clusterRow");
        const clusterBtnsBox = document.getElementById("clusterBtns");
        const clusterVal = document.getElementById("clusterVal");
        const clusterCountInput = document.getElementById("clusterCount");
        let clusterBtns = [];

        const setClusterCount = (val) => {
            clusterCountInput.value = val;
            clusterVal.innerText = val;
            clusterBtns.forEach((btn) => {
                const active = parseInt(btn.dataset.value, 10) === val;
                btn.className = "cluster-btn" + (active ? " active" : "");
                btn.style.cssText = active
                    ? "flex:1;padding:6px 0;border-radius:10px;border:2px solid #0d9488;background:#f0fdfa;color:#0d9488;font-weight:900;font-size:13px;cursor:pointer;transition:all 0.15s;"
                    : "flex:1;padding:6px 0;border-radius:10px;border:2px solid #e2e8f0;background:white;color:#94a3b8;font-weight:900;font-size:13px;cursor:pointer;transition:all 0.15s;";
            });
        };

        // 聚簇按钮随目标数动态生成 1..targetCount，最大值显示「全贴」；单目标时整行隐藏。
        const renderClusterButtons = (targetTotal) => {
            clusterBtnsBox.innerHTML = "";
            clusterBtns = [];
            if (targetTotal < 2) {
                clusterRow.classList.add("hidden");
                clusterCountInput.value = 1;
                clusterVal.innerText = "1";
                return;
            }
            clusterRow.classList.remove("hidden");
            for (let v = 1; v <= targetTotal; v++) {
                const btn = document.createElement("button");
                btn.className = "cluster-btn";
                btn.dataset.value = v;
                btn.innerText = v === targetTotal ? "全贴" : String(v);
                btn.addEventListener("click", () => setClusterCount(v));
                clusterBtnsBox.appendChild(btn);
                clusterBtns.push(btn);
            }
            // 默认全贴（clusterCount = targetCount），与引擎默认行为一致。
            setClusterCount(targetTotal);
        };

        const setTargetCount = (val) => {
            targetCount.value = val;
            targetVal.innerText = val;
            targetBtns.forEach((btn, idx) => {
                const v = idx + 1;
                const active = v === val;
                btn.className = "target-btn" + (active ? " active" : "");
                btn.style.cssText = active
                    ? "flex:1;padding:8px 0;border-radius:10px;border:2px solid #8b5cf6;background:#f5f3ff;color:#7c3aed;font-weight:900;font-size:14px;cursor:pointer;transition:all 0.15s;"
                    : "flex:1;padding:8px 0;border-radius:10px;border:2px solid #e2e8f0;background:white;color:#94a3b8;font-weight:900;font-size:14px;cursor:pointer;transition:all 0.15s;";
            });
            renderClusterButtons(val);
        };
        targetBtns.forEach((btn) => {
            btn.addEventListener("click", () => setTargetCount(parseInt(btn.dataset.value, 10)));
        });

        const syncRangeLabels = () => {
            timeVal.innerText = simTime.value;
            iterVal.innerText = simIter.value;

            const timePct = (simTime.value - 10) / (600 - 10) * 100;
            simTime.style.backgroundSize = `${timePct}% 100%`;

            const iterPct = (simIter.value - 1) / (200 - 1) * 100;
            simIter.style.backgroundSize = `${iterPct}% 100%`;
        };
        syncRangeLabels();
        setTargetCount(1);
        simTime.addEventListener("input", syncRangeLabels);
        simIter.addEventListener("input", syncRangeLabels);
        if (simTimeInput) simTimeInput.addEventListener("input", () => { simTime.value = simTimeInput.value; syncRangeLabels(); });
        if (simIterInput) simIterInput.addEventListener("input", () => { simIter.value = simIterInput.value; syncRangeLabels(); });

        document.querySelectorAll(".machine-star-batch-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                const rank = Math.max(1, Math.min(5, parseInt(btn.dataset.star, 10) || 1));
                selectedMachineStones.forEach(item => { item.rank = rank; });
                renderMachineStones();
                updateMachineSummary();
            });
        });

        document.getElementById("clearMachineStones").addEventListener("click", () => {
            selectedMachineStones.clear();
            renderMachineStones();
            updateMachineSummary();
        });
        document.getElementById("fullMachineStones").addEventListener("click", () => {
            MACHINE_STONE_DEFS.forEach(stone => {
                if (!selectedMachineStones.has(stone.id)) {
                    selectedMachineStones.set(stone.id, { id: stone.id, rank: 5 });
                }
            });
            renderMachineStones();
            updateMachineSummary();
        });
        document.querySelectorAll(".machine-element-select-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                selectMachineElement(btn.dataset.element);
            });
        });
        }

    function boot() {
        initDefaults();
        renderLingyunSkills();
        renderMachineStones();
        renderCraftStones();
        updateMachineSummary();
        renderInventoryEditor();
        bind();
    }

    window.UI = {
        runSimulation,
        getLastResult: () => lastResult,
        getSimulationLog: () => simulationLog
    };

    window.addEventListener("DOMContentLoaded", boot);
})();
