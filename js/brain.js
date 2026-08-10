'use strict';
/*
 * Agent 大脑（Generative Agents 的本地简化版）：
 *  - 需求值：能量 / 饥饿 / 社交 / 摸鱼欲，随时间漂移
 *  - 决策：效用打分 + 噪声，选出下一个自主行为
 *  - 记忆流：带时间戳和重要度的事件列表，供对话与八卦取材
 *
 * 未来接入 LLM 时，只需要把 decide() 和对话生成替换为 API 调用，
 * memories / needs 就是现成的 prompt 上下文。
 */
class Brain {
  constructor(p) {
    this.p = p;
    this.needs = {
      energy: 70 + Math.random() * 20,
      hunger: 15 + Math.random() * 15,
      social: 20 + Math.random() * 20,
      boredom: 10 + Math.random() * 15,
    };
    this.memories = [];
    this.rel = 0;            // 对玩家好感
    this.flatteredDay = 0;   // 今天被夸过没
  }

  addMemory(text, imp, type) {
    imp = imp || 1;
    if (this.memories.some(m => m.text === text && m.day === G.day)) return; // 同日去重
    this.memories.push({ day: G.day, min: G.min, text, imp, type: type || 'event' });
    if (this.memories.length > 40) {
      /* 挤掉最旧且最不重要的 */
      let idx = 0, worst = 99;
      this.memories.forEach((m, i) => { if (i < 20 && m.imp < worst) { worst = m.imp; idx = i; } });
      this.memories.splice(idx, 1);
    }
  }

  recentMemory(minImp) {
    const pool = this.memories.slice(-12).filter(m => m.imp >= (minImp || 2));
    return pool.length ? rnd(pool) : null;
  }

  /* gmin：本帧流逝的游戏分钟；working：是否正在工位输出 */
  tickNeeds(gmin, working) {
    const n = this.needs, p = this.p;
    n.hunger = clamp(n.hunger + 0.22 * gmin, 0, 100);
    n.social = clamp(n.social + 0.07 * gmin * (0.5 + p.social), 0, 100);
    if (working) {
      n.energy = clamp(n.energy - 0.12 * gmin, 0, 100);
      n.boredom = clamp(n.boredom + 0.3 * gmin * (1 - p.juan * 0.5), 0, 100);
    } else {
      n.energy = clamp(n.energy - 0.03 * gmin, 0, 100);
    }
  }

  /* 效用决策：返回 'work' | 'coffee' | 'slack' | 'chat' | 'water' */
  decide() {
    const n = this.needs, p = this.p;
    const cand = [
      ['work',   0.40 + p.juan * 0.45 - (n.boredom / 100) * 0.35],
      ['coffee', ((100 - n.energy) / 100) * 0.95],
      ['slack',  (n.boredom / 100) * (0.35 + p.moyu * 0.6)],
      ['chat',   (n.social / 100) * (0.25 + p.social * 0.65)],
      ['water',  0.12 + n.hunger / 400],
    ];
    cand.forEach(c => { c[1] += Math.random() * 0.15; });
    cand.sort((a, b) => b[1] - a[1]);
    return cand[0][0];
  }
}

/* 两个 NPC 聊天后的八卦交换：记忆在社交网络里传播 */
function exchangeGossip(a, b) {
  const shareOne = (from, to) => {
    const pool = from.brain.memories.filter(m => m.imp >= 2);
    if (!pool.length || !chance(0.85)) return;
    const m = rnd(pool);
    const text = m.text.startsWith('听') ? m.text : `听${from.p.name}说：${m.text}`;
    to.brain.addMemory(text, 2, 'gossip');
  };
  shareOne(a, b); shareOne(b, a);
  a.brain.needs.social = 5; b.brain.needs.social = 5;
  a.brain.addMemory(`和${b.p.name}唠了会儿嗑`, 1);
  b.brain.addMemory(`和${a.p.name}唠了会儿嗑`, 1);
}
