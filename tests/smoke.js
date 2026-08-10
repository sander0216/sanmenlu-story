'use strict';
/* 无头冒烟测试：node tests/smoke.js
 * 用 Proxy 桩掉 DOM/Canvas，跑完三个工作日 + 验证寻路 / 引导链 / chat mock 引擎。 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const anyProxy = () => new Proxy(function () {}, {
  get: (t, k) => {
    if (k === Symbol.toPrimitive) return () => 0;
    if (k === 'width') return 10;
    return anyProxy();
  },
  set: () => true,
  apply: () => anyProxy(),
  construct: () => anyProxy(),
});

const sandbox = {
  console,
  Math, JSON, Array, Object, Number, String, Symbol, Infinity, NaN, parseInt, parseFloat,
  Int32Array, Uint8Array,
  document: anyProxy(),
  window: { addEventListener: () => {} },
  requestAnimationFrame: () => {},
  setTimeout: () => {},
  clearInterval: () => {},
  setInterval: () => 1,
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

const dir = path.join(__dirname, '..', 'js');
const order = ['core.js', 'map.js', 'path.js', 'sprites.js', 'brain.js', 'quests.js', 'guide.js', 'chat.js', 'npcs.js', 'player.js', 'ui.js', 'main.js'];
for (const f of order) {
  vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), sandbox, { filename: f });
}

vm.runInContext(`
  let fails = [];
  const assert = (cond, msg) => { if (!cond) fails.push(msg); };

  /* 1. 关键 POI 从大门出发全部可达 */
  const from = LOC.spawn;
  const targets = { gateOut: LOC.gateOut, coffee: LOC.coffee, waterLounge: LOC.waterLounge,
    waterOffice: LOC.waterOffice, canteenPickup: LOC.canteenPickup, playerSeat: LOC.playerSeat };
  PERSONAS.forEach(p => targets['seat_' + p.id] = p.seat);
  LOC.meetingSeats.forEach((s, i) => targets['meet' + i] = s);
  LOC.canteenSeats.forEach((s, i) => targets['eat' + i] = s);
  LOC.loungeSeats.forEach((s, i) => targets['lounge' + i] = s);
  for (const [name, t] of Object.entries(targets)) {
    assert(!mapIsSolid(t.x, t.y), 'POI 落在实体格上: ' + name);
    assert(findPath(from.x, from.y, t.x, t.y) !== null, 'POI 不可达: ' + name);
  }

  /* 2. 引导链逐步推进 */
  G.paused = false;
  assert(Guide.current().id === 'clockin', '引导应从打卡开始');
  G.player.clockedIn = true; Guide.update();
  assert(Guide.current().id === 'meethr', '打卡后应引导找 HR');
  Guide.flags.metHr = true; Guide.update();
  assert(Guide.current().id === 'sit', '报到后应引导去工位');
  Guide.flags.workedSec = 5; Guide.update();
  assert(Guide.current().id === 'standup', '搬砖后应引导站会');
  assert(Guide.targetPos() && Guide.targetPos().x === 19, '站会目标应指向会议室');

  /* 3. chat mock 引擎：意图识别 + 任务动作 */
  const wm = G.npcs.find(n => n.p.id === 'wangmeng');
  G.min = 9 * 60 + 50; Quests.update();
  assert(Quests.state.pm1.status === 'available', 'pm1 到点应解锁');
  Chat.open(wm);
  const h = Chat.histories['wangmeng'];
  assert(h.length >= 1, '打开聊天应有开场白');
  Chat.handle('我接了这个需求');
  assert(Quests.state.pm1.status === 'active', '文本意图应能接需求');
  Quests.state.pm1.progress = 100;
  Chat.handle('搞定了，交付！');
  assert(Quests.state.pm1.status === 'done', '文本意图应能交付需求');
  const relBefore = wm.brain.rel;
  Chat.handle('你真的太厉害了');
  assert(wm.brain.rel > relBefore, '夸奖应加好感');
  Chat.handle('有什么瓜吗');
  Chat.handle('食堂在哪');
  assert(h.filter(m => m.who === 'npc').length >= 5, 'NPC 应持续回复');
  Chat.close();
  assert(!G.dialogueOpen, '关闭聊天应复位');

  /* 4. 跑三个完整工作日 */
  G.day = 1; G.min = 8 * 60 + 50;
  let frames = 0;
  for (let day = 1; day <= 3; day++) {
    while (G.min < 22 * 60 && frames < 400000) { update(1 / 30); frames++; }
    assert(G.min >= 22 * 60, 'Day ' + day + ' 没跑到下班时间');
    const off = G.npcs.filter(n => n.offwork).length;
    assert(off >= 4, 'Day ' + day + ' 只有 ' + off + ' 人下班了');
    const memTotal = G.npcs.reduce((s, n) => s + n.brain.memories.length, 0);
    assert(memTotal > 10, 'Day ' + day + ' 记忆太少: ' + memTotal);
    console.log('Day ' + day + ' ✓ 下班=' + off + ' 记忆=' + memTotal
      + ' 八卦=' + G.npcs.reduce((s, n) => s + n.brain.memories.filter(m => m.type === 'gossip').length, 0));
    G.paused = false;
    resetDay();
  }

  if (fails.length) { console.error('FAILURES:'); fails.forEach(f => console.error(' ✗ ' + f)); }
  else console.log('ALL SMOKE TESTS PASSED ✓');
  globalThis.__fails = fails.length;
`, sandbox, { filename: 'smoke-body' });

process.exit(sandbox.__fails ? 1 : 0);
