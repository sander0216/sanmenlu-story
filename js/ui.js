'use strict';
/* DOM UI：HUD、目标卡、toast、大脑面板、全员动向、日结 */

function toast(msg) {
  const box = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.classList.add('fade'), 2600);
  setTimeout(() => el.remove(), 3200);
  while (box.children.length > 4) box.firstChild.remove();
}

function hudUpdate() {
  document.getElementById('tb-day').textContent = 'Day ' + G.day;
  document.getElementById('tb-clock').textContent = '🕐 ' + fmtTime(G.min);
  document.getElementById('tb-kpi').textContent = '绩效 ' + Math.floor(G.kpi);
  document.getElementById('tb-energy').style.width = Math.floor(G.player.energy) + '%';
  document.getElementById('tb-speed').textContent = G.fast ? '⏩ x4（F 恢复）' : '▶ x1（F 加速）';
  document.getElementById('tb-quests').textContent = Quests.hudText();
}

/* 目标卡片 */
const SCHEDULE_HINTS = [
  { min: 10 * 60, label: '10:00 站会（会议室）' },
  { min: 11 * 60 + 30, label: '11:30 食堂开饭' },
  { min: 16 * 60, label: '16:00 需求评审（NPC 自动参加）' },
  { min: 21 * 60, label: '21:00 班车发车（去班车站按 E 下班）' },
];

function objectiveUpdate() {
  const txtEl = document.getElementById('ob-text');
  const nextEl = document.getElementById('ob-next');
  const s = Guide.current();
  if (s) {
    txtEl.textContent = Guide.stepText(s);
  } else {
    const act = Quests.activeList();
    txtEl.textContent = act.length
      ? '推进任务：' + act.map(d => d.title).join('、')
      : '自由安排：找同事接需求 / 工位搬砖攒绩效 / 打听八卦';
  }
  const next = SCHEDULE_HINTS.find(h => G.min < h.min);
  nextEl.textContent = next ? '⏰ 接下来：' + next.label : '⏰ 22:00 强制熄灯，快去班车站';
}

/* 大脑面板 */
const NEED_META = [
  ['energy', '能量', '#8ee08e'],
  ['hunger', '饥饿', '#e0a08e'],
  ['social', '想聊', '#9fb4e8'],
  ['boredom', '摸鱼欲', '#e8d08f'],
];

function brainPanelUpdate() {
  const el = document.getElementById('brainpanel');
  const npc = G.brainTarget;
  if (!npc || G.dialogueOpen) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');

  if (npc.offwork) {
    el.innerHTML = '<h3>🧠 ' + npc.p.name + ' · ' + npc.p.title + '</h3><div class="goal">已下班回家 🏠（agent 离线）</div>';
    return;
  }
  const b = npc.brain;
  let html = '<h3>🧠 ' + npc.p.name + ' · ' + npc.p.title + '</h3>';
  const goal = npc.bubble || '🤔 发呆规划中';
  html += '<div class="goal">当前目标：' + goal + (npc.state === 'moving' ? '（赶路中）' : '') + '</div>';
  NEED_META.forEach(([key, label, color]) => {
    const v = Math.floor(b.needs[key]);
    html += '<div class="need"><label>' + label + '</label><div class="nbar"><i style="width:' + v + '%;background:' + color + '"></i></div><span>' + v + '</span></div>';
  });
  html += '<div class="rel">💛 对你的好感：' + b.rel + '</div>';
  html += '<div class="mems"><b>📓 记忆流（最近）</b>';
  const mems = b.memories.slice(-8).reverse();
  if (!mems.length) html += '<div class="m">（还没什么记忆）</div>';
  mems.forEach(m => {
    html += '<div class="m' + (m.type === 'gossip' ? ' gossip' : '') + '"><span class="t">D' + m.day + ' ' + fmtTime(m.min) + '</span>' + m.text + '</div>';
  });
  html += '</div><div class="tip">按 Q 关闭 · 金色条目 = 从别人那听来的八卦</div>';
  el.innerHTML = html;
}

/* 全员动向（G 键，multi-agent 上帝视角） */
function godPanelUpdate() {
  const el = document.getElementById('godpanel');
  if (!G.godOpen) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  let html = '<h3>🛰 全员动向（G 关闭）</h3>';
  G.npcs.forEach(n => {
    const act = n.offwork ? '🏠 已下班' : (n.bubble || '🤔 规划中') + (n.state === 'moving' ? '（赶路）' : '');
    html += '<div class="row"><span class="nm">' + n.p.name + '</span><span class="tt">' + n.p.title + '</span><span class="act">' + act + '</span></div>';
  });
  html += '<div class="row" style="margin-top:4px;color:#7d7159;font-size:11px">每个 agent 独立决策，互不写死剧本</div>';
  el.innerHTML = html;
}

function showDayEnd() {
  if (G.paused) return;
  G.paused = true;
  const el = document.getElementById('de-stats');
  const gossipCount = G.npcs.reduce((s, n) => s + n.brain.memories.filter(m => m.type === 'gossip').length, 0);
  const bestFriend = [...G.npcs].sort((a, b) => b.brain.rel - a.brain.rel)[0];
  el.innerHTML =
    '<div class="row">今日绩效：<span class="hl">+' + Math.floor(G.kpiToday) + '</span>（累计 ' + Math.floor(G.kpi) + '）</div>' +
    '<div class="row">完成需求：<span class="hl">' + G.questsDone + '</span> 个</div>' +
    '<div class="row">园区八卦网络已沉淀 <span class="hl">' + gossipCount + '</span> 条传闻</div>' +
    '<div class="row">和你关系最好的同事：<span class="hl">' + bestFriend.p.name + '</span>（好感 ' + bestFriend.brain.rel + '）</div>' +
    '<div class="row" style="color:#a89a82;font-size:12px;margin-top:8px">NPC 的重要记忆会带到明天，普通琐事睡一觉就忘了。</div>';
  document.getElementById('dayend').classList.remove('hidden');
}
