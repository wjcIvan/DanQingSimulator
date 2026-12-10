self.window = self;
importScripts(
  'engine.js',
  'engine/machine-stones/frost-surge.js',
  'engine/machine-stones/frost-shatter.js',
  'engine/machine-stones/frost-rain.js',
  'engine/machine-stones/frost-crystal-spike.js',
  'engine/machine-stones/cold-tide.js',
  'engine/machine-stones/fire-meteor.js',
  'engine/machine-stones/scarlet-ring.js',
  'engine/machine-stones/blazing-land.js',
  'engine/machine-stones/flame-body.js',
  'engine/machine-stones/fireburst.js',
  'engine/machine-stones/rotten-gale.js',
  'engine/machine-stones/paper-forest.js',
  'engine/machine-stones/wood-dice.js',
  'engine/machine-stones/wood-spirit.js',
  'engine/machine-stones/earth-rift.js',
  'engine/machine-stones/thunder-spear.js',
  'engine/machine-stones/thunder-shock.js',
  'engine/machine-stones/five-thunder-orb.js',
  'engine/machine-stones/thunder-guard.js',
  'engine/machine-stones/nine-sky-thunder.js',
  'engine/craft-stones/catalyst.js',
  'engine/craft-stones/insight.js',
  'engine/craft-stones/summon.js',
  'engine/craft-stones/resonance.js',
  'engine/craft-stones/fire-melt.js',
  'engine/craft-stones/ice-snow.js',
  'engine/craft-stones/wood-bloom.js',
  'engine/craft-stones/thunder-verse.js',
  'engine/lingyun-skills/blazing-skyfire.js',
  'engine/lingyun-skills/frost-glory.js',
  'engine/lingyun-skills/verdant-life.js',
  'engine/lingyun-skills/thunder-aegis.js'
);

const PROGRESS_BATCH = 50;

function runBatch(data) {
  const { combos, duration, iterations, targetCount, clusterCount } = data;
  // 组数少时缩小上报间隔，避免精算阶段进度条长时间不动。
  const progressBatch = Math.max(1, Math.min(PROGRESS_BATCH, Math.ceil(combos.length / 50)));
  const results = [];
  let pending = 0;

  for (let i = 0; i < combos.length; i++) {
    const combo = combos[i];
    let totalDps = 0;
    let totalDamage = 0;
    let firstDps = null;
    let firstDamage = null;
    const config = {
      lingyunSkill: combo.lingyunSkill || null,
      machineStones: combo.machineStones || [],
      craftStone: combo.craftStone || null
    };

    for (let iter = 0; iter < iterations; iter++) {
      const engine = new self.Engine.CombatEngine(config, {
        duration,
        targetCount,
        clusterCount: clusterCount || targetCount,
        seed: 1000 + iter
      });
      const result = engine.simulate();

      if (iter === 0) {
        firstDps = result.totalDps;
        firstDamage = result.totalDamage;
        totalDps += result.totalDps;
        totalDamage += result.totalDamage;
      } else if (iter === 1) {
        if (result.totalDps === firstDps && result.totalDamage === firstDamage) {
          totalDps = firstDps * iterations;
          totalDamage = firstDamage * iterations;
          break;
        } else {
          totalDps += result.totalDps;
          totalDamage += result.totalDamage;
        }
      } else {
        totalDps += result.totalDps;
        totalDamage += result.totalDamage;
      }
    }

    results.push({
      id: combo.id,
      avgDps: totalDps / iterations,
      avgDamage: totalDamage / iterations,
      lingyunSkill: combo.lingyunSkill || null,
      machineStones: combo.machineStones || [],
      craftStone: combo.craftStone || null,
      stoneLoadout: combo.stoneLoadout || null
    });

    // 批量上报进度，避免每组都跨线程发消息。
    pending += 1;
    if (pending >= progressBatch) {
      postMessage({ type: 'PROGRESS_TICK', count: pending });
      pending = 0;
    }
  }

  if (pending > 0) {
    postMessage({ type: 'PROGRESS_TICK', count: pending });
  }
  postMessage({ type: 'BATCH_DONE', results });
}

self.onmessage = function (e) {
  const { type, data } = e.data;
  if (type === 'BATCH') runBatch(data);
};
