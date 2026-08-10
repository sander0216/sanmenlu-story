'use strict';
/* 任务（需求）系统：kind = code（工位写代码）| coffee（带咖啡）| notify（转达消息） */

const QUEST_DEFS = [
  {
    id: 'pm1', giver: 'wangmeng', title: '按钮改色 v10', kind: 'code',
    unlockMin: 9 * 60 + 40, kpi: 20, rel: 8,
    offer: '这个需求真的很~简单：把首页按钮颜色改一下，就改十版，今天能上线吗？🥺',
    accept: '太好了！去你的工位写代码吧（坐下后按住空格），写完回来找我~',
    remind: '需求写完了吗？运营那边催着要哦。',
    done: '哇效率好高！我就说很简单吧？下次还找你~（绩效 +20）',
  },
  {
    id: 'coffee1', giver: 'ligong', title: '续命美式', kind: 'coffee',
    unlockMin: 10 * 60 + 30, kpi: 8, rel: 12,
    offer: '兄弟…我快熬不住了，帮我去休息区带杯冰美式呗？',
    accept: '去右上角休息区的咖啡机（按 E）拿一杯，帮我带回来。',
    remind: '咖啡呢咖啡呢？我 P0 故障都快看不清屏幕了。',
    done: '你就是我的救命恩人！（李工好感大涨，绩效 +8）',
  },
  {
    id: 'hr1', giver: 'vivian', title: '团建接龙', kind: 'notify', need: 2,
    unlockMin: 13 * 60 + 30, kpi: 10, rel: 8,
    offer: '周五要去 KTV 团建！帮我提醒两位同事去群里接龙好不好？',
    accept: '随便找两位同事聊天，选「转达团建接龙」就行啦~',
    remind: '接龙人数还不够呢，再帮我催催~',
    done: '你也太靠谱了吧！团建给你留 C 位！（绩效 +10）',
  },
  {
    id: 'boss1', giver: 'peter', title: '周报', kind: 'code',
    unlockMin: 15 * 60, kpi: 25, rel: 6,
    offer: '新同学，写个周报同步下你的产出。要有数据思维，体现闭环。',
    accept: '回工位写吧（坐下按住空格），写完拿来给我。记住：亮点前置。',
    remind: '周报呢？我马上要向上同步了。',
    done: '嗯，有 owner 意识。继续保持。（绩效 +25）',
  },
];

const Quests = {
  state: {},
  init() {
    QUEST_DEFS.forEach(d => { this.state[d.id] = { status: 'locked', progress: 0, notified: [] }; });
  },
  update() {
    QUEST_DEFS.forEach(d => {
      const s = this.state[d.id];
      if (s.status === 'locked' && G.min >= d.unlockMin) s.status = 'available';
    });
  },
  activeCode() {
    return QUEST_DEFS.find(d => d.kind === 'code' && this.state[d.id].status === 'active') || null;
  },
  activeList() {
    return QUEST_DEFS.filter(d => this.state[d.id].status === 'active');
  },
  offerFor(npcId) {
    return QUEST_DEFS.find(d =>
      d.giver === npcId && this.state[d.id].status === 'available'
      && !(d.kind === 'code' && this.activeCode())
    ) || null;
  },
  turninFor(npcId) {
    return QUEST_DEFS.find(d => d.giver === npcId && this.state[d.id].status === 'active') || null;
  },
  met(d) {
    const s = this.state[d.id];
    if (d.kind === 'code') return s.progress >= 100;
    if (d.kind === 'coffee') return G.player.carry === 'coffee';
    if (d.kind === 'notify') return s.notified.length >= d.need;
    return false;
  },
  accept(d) {
    this.state[d.id].status = 'active';
    toast('接到任务：「' + d.title + '」📌');
  },
  complete(d, npc) {
    this.state[d.id].status = 'done';
    kpiAdd(d.kpi); G.questsDone++;
    npc.brain.rel += d.rel;
    if (d.kind === 'coffee') G.player.carry = null;
    npc.brain.addMemory('新同学帮我搞定了「' + d.title + '」，靠谱！', 3);
    toast('任务完成 ✅ 绩效 +' + d.kpi);
  },
  hudText() {
    const list = this.activeList().map(d => {
      const s = this.state[d.id];
      let suf = '';
      if (d.kind === 'code') suf = '（' + Math.floor(s.progress) + '%）';
      if (d.kind === 'notify') suf = '（' + s.notified.length + '/' + d.need + '）';
      if (d.kind === 'coffee') suf = G.player.carry === 'coffee' ? '（送去给李工）' : '（去拿咖啡）';
      return '📌 ' + d.title + suf;
    });
    return list.length ? list.join('　') : '📌 暂无任务（去找同事聊聊，会有惊喜）';
  },
};
