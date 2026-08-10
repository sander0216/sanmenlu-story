'use strict';
/*
 * 新手引导：Day 1 目标链（打卡→报到→试工位→站会→接需求→干饭→交付→自由→下班）
 * Day 2 起目标卡切换为「进行中任务 + 下一个日程」模式。
 * 目标在世界内有弹跳标记 + 玩家旁的方向箭头。
 */

function npcPos(id) {
  const n = G.npcs.find(x => x.p.id === id);
  if (!n || n.offwork) return null;
  return { x: n.gx, y: n.gy };
}

const Guide = {
  idx: 0,
  flags: { metHr: false, workedSec: 0 },

  steps: [
    {
      id: 'clockin', text: '走到闸机（发光的绿色通道）打卡上班',
      target: () => ({ x: 28, y: 20 }),
      done: () => G.player.clockedIn,
    },
    {
      id: 'meethr', text: '找 HR Vivian 报到（走近她按 E 聊天）',
      target: () => npcPos('vivian'),
      done: () => Guide.flags.metHr,
    },
    {
      id: 'sit', text: '去你的工位（绿色▼标记）按 E 坐下，按住空格搬砖 3 秒',
      target: () => LOC.playerSeat,
      done: () => Guide.flags.workedSec >= 3,
    },
    {
      id: 'standup', text: '10:00 站会：到点去会议室露个脸（现在可以先四处逛逛）',
      target: () => ({ x: 19, y: 4 }),
      done: () => G.attendedStandup || G.min >= 10 * 60 + 15,
    },
    {
      id: 'quest', text: '找产品经理王梦，接你的第一个需求',
      target: () => npcPos('wangmeng'),
      done: () => ['active', 'done'].includes(Quests.state.pm1.status) || G.min >= 19 * 60,
    },
    {
      id: 'lunch', text: '11:30 食堂开饭，去打饭回能量（顺便围观同事抢麻辣香锅）',
      target: () => LOC.canteenPickup,
      done: () => G.player.hasLunch || G.min > 13 * 60,
    },
    {
      id: 'deliver',
      text: () => (Quests.state.pm1.status !== 'active') ? '和同事们聊聊天，按 Q 看看他们的大脑'
        : (Quests.state.pm1.progress >= 100 ? '需求写完了！回去找王梦交付' : '回工位把需求写完（坐下按住空格到 100%）'),
      target: () => (Quests.state.pm1.status !== 'active') ? null
        : (Quests.state.pm1.progress >= 100 ? npcPos('wangmeng') : LOC.playerSeat),
      done: () => Quests.state.pm1.status === 'done' || G.min >= 19 * 60,
    },
    {
      id: 'free', text: '自由发挥：接更多需求 / 打听八卦 / 按 Q 看同事大脑 / 按 G 看全员动向',
      target: () => null,
      done: () => G.min >= 21 * 60,
    },
    {
      id: 'home', text: '班车到了！去园区门口的班车站按 E 回家 🚌',
      target: () => ({ x: 33, y: 20 }),
      done: () => false,   // 由班车交互结束这一天
    },
  ],

  current() {
    if (G.day > 1) return null;
    return this.steps[this.idx] || null;
  },

  stepText(s) { return typeof s.text === 'function' ? s.text() : s.text; },

  update() {
    const s = this.current();
    if (!s) return;
    if (s.done()) {
      toast('✅ 目标完成！');
      this.idx++;
      const n = this.current();
      if (n) setTimeout(() => toast('🎯 新目标：' + this.stepText(n).split('（')[0]), 600);
    }
  },

  targetPos() {
    const s = this.current();
    if (!s || !s.target) return null;
    return s.target();
  },

  resetDay() { /* Day2 起走自由模式，无需重置 idx */ },
};
