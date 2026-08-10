'use strict';
/*
 * Chatbot 式对话：自由输入 + 快捷回复，回复由本地 mock 引擎生成。
 * mock 引擎 = 意图识别（正则）→ 结合人设 / 当前状态 / 记忆流组装回复。
 * 回复若引用了记忆，会在气泡下方显示「🧠 检索记忆」标签（agent 可解释性展示）。
 * 未来接 LLM：把 reply() 换成 API 调用，person/needs/memories 就是现成上下文。
 */

const Chat = {
  npc: null,
  histories: {},      // npcId -> [{who,text,mem}]
  typing: false,
  _timer: null,

  init() {
    this.el = document.getElementById('chat');
    this.logEl = document.getElementById('chat-log');
    this.chipsEl = document.getElementById('chat-chips');
    this.inputEl = document.getElementById('chat-input');
    document.getElementById('chat-send').onclick = () => this.send();
    document.getElementById('chat-close').onclick = () => this.close();
    this.inputEl.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') this.send();
      if (e.key === 'Escape') this.close();
    });
  },

  open(npc) {
    this.npc = npc;
    G.dialogueOpen = true;
    G.brainTarget = null;
    this.el.classList.remove('hidden');
    document.getElementById('chat-name').textContent = npc.p.name + ' · ' + npc.p.title;
    drawAvatar(document.getElementById('chat-avatar'), npc.p.look);
    this.updateStatus();

    const meeting = npc.actionType === 'meeting';
    if (!meeting) {
      npc.prevState = npc.state;
      npc.state = 'talking';
      npc.dir = G.player.px < npc.px ? 'left' : 'right';
    }

    if (!this.histories[npc.p.id]) this.histories[npc.p.id] = [];
    this.renderLog();

    if (meeting) {
      this.npcSay('（压低声音）开会呢…散会再聊 🤫');
    } else {
      this.npcSay(this.greeting(npc));
    }
    this.renderChips();
    if (typeof Guide !== 'undefined' && npc.p.id === 'vivian') Guide.flags.metHr = true;
    setTimeout(() => this.inputEl.focus(), 50);
  },

  close() {
    const npc = this.npc;
    if (npc && npc.state === 'talking') {
      npc.state = npc.prevState === 'talking' ? 'idle' : (npc.prevState || 'idle');
      if (npc.state === 'idle') npc.idle();
    }
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
    this.typing = false;
    this.npc = null;
    G.dialogueOpen = false;
    this.el.classList.add('hidden');
    this.inputEl.blur();
  },

  updateStatus() {
    if (!this.npc) return;
    const npc = this.npc;
    const st = npc.offwork ? '已下班 🏠'
      : (npc.bubble || '在工位附近') + ' · 能量 ' + Math.floor(npc.brain.needs.energy) + ' · 好感 ' + npc.brain.rel;
    document.getElementById('chat-status').textContent = st;
  },

  /* ---------- 渲染 ---------- */
  renderLog() {
    this.logEl.innerHTML = '';
    (this.histories[this.npc.p.id] || []).forEach(m => this.appendMsg(m, false));
    this.scroll();
  },

  appendMsg(m, animate) {
    const div = document.createElement('div');
    div.className = 'msg ' + m.who;
    const bubble = document.createElement('div');
    bubble.className = 'bub';
    div.appendChild(bubble);
    if (m.mem) {
      const tag = document.createElement('div');
      tag.className = 'memtag';
      tag.textContent = '🧠 检索记忆 D' + m.mem.day + ' ' + fmtTime(m.mem.min) + '：' + m.mem.text;
      div.appendChild(tag);
    }
    this.logEl.appendChild(div);
    if (animate && m.who === 'npc') {
      /* 打字机 */
      let i = 0;
      this.typing = true;
      if (this._timer) clearInterval(this._timer);
      this._timer = setInterval(() => {
        i += 1;
        bubble.textContent = m.text.slice(0, i);
        this.scroll();
        if (i >= m.text.length) {
          clearInterval(this._timer); this._timer = null; this.typing = false;
          this.renderChips();
        }
      }, 22);
    } else {
      bubble.textContent = m.text;
    }
    this.scroll();
  },

  scroll() { this.logEl.scrollTop = this.logEl.scrollHeight; },

  pushMe(text) {
    const m = { who: 'me', text };
    this.histories[this.npc.p.id].push(m);
    this.appendMsg(m, false);
  },

  npcSay(text, mem) {
    const m = { who: 'npc', text, mem: mem || null };
    this.histories[this.npc.p.id].push(m);
    /* 模拟思考延迟 */
    const ind = document.createElement('div');
    ind.className = 'msg npc'; ind.innerHTML = '<div class="bub dots">…</div>';
    this.logEl.appendChild(ind); this.scroll();
    setTimeout(() => {
      ind.remove();
      this.appendMsg(m, true);
      this.updateStatus();
    }, 300 + Math.random() * 300);
  },

  send() {
    if (!this.npc || this.typing) return;
    const text = this.inputEl.value.trim();
    if (!text) return;
    this.inputEl.value = '';
    this.pushMe(text);
    this.handle(text);
  },

  /* ---------- 快捷回复 ---------- */
  renderChips() {
    if (!this.npc) return;
    const npc = this.npc, p = npc.p;
    const chips = [];
    if (npc.actionType !== 'meeting' && !npc.offwork) {
      const tq = Quests.turninFor(p.id);
      if (tq && Quests.met(tq)) chips.push({ label: '✅ 交付「' + tq.title + '」', act: () => this.doDeliver(tq) });
      else if (tq) chips.push({ label: '📎 汇报「' + tq.title + '」进度', act: () => this.npcSay(tq.remind) });
      const oq = Quests.offerFor(p.id);
      if (oq) chips.push({ label: '📥 接需求：' + oq.title, act: () => this.doAccept(oq) });
      const hrq = QUEST_DEFS.find(d => d.id === 'hr1');
      const hrs = Quests.state.hr1;
      if (hrs && hrs.status === 'active' && p.id !== 'vivian' && !hrs.notified.includes(p.id)) {
        chips.push({ label: '📢 转达团建接龙', act: () => this.doNotify(hrq) });
      }
      if (G.player.carry === 'coffee' && !(tq && tq.kind === 'coffee')) {
        chips.push({ label: '☕ 请 TA 喝咖啡', act: () => this.doGiftCoffee() });
      }
      chips.push({ label: '🍉 有瓜吗', act: () => this.doGossip() });
      chips.push({ label: '🌟 夸夸 TA', act: () => this.doPraise() });
    }
    chips.push({ label: '👋 结束对话', act: () => this.close() });
    this.chipsEl.innerHTML = '';
    chips.forEach(c => {
      const b = document.createElement('button');
      b.textContent = c.label;
      b.onclick = () => { if (!this.typing) c.act(); };
      this.chipsEl.appendChild(b);
    });
  },

  /* ---------- 玩法动作 ---------- */
  doAccept(q) {
    this.pushMe('这个需求我接了！');
    Quests.accept(q);
    this.npc.brain.rel += 2;
    this.npc.brain.addMemory('新同学接了我的「' + q.title + '」', 2);
    this.npcSay(q.accept);
  },
  doDeliver(q) {
    this.pushMe('搞定了，交付！');
    Quests.complete(q, this.npc);
    this.npcSay(q.done);
  },
  doNotify(q) {
    this.pushMe('Vivian 让我提醒你：周五团建，记得去群里接龙～');
    const s = Quests.state.hr1;
    s.notified.push(this.npc.p.id);
    this.npc.brain.addMemory('新同学提醒我团建接龙', 2);
    this.npc.brain.rel += 1;
    if (s.notified.length >= q.need) toast('接龙凑齐了！回去找 Vivian 交差吧 🎉');
    this.npcSay(this.npc.p.notifyReact || '收到收到，我去接龙。');
  },
  doGiftCoffee() {
    this.pushMe('给，请你喝杯咖啡 ☕');
    G.player.carry = null;
    const b = this.npc.brain;
    b.rel += 3;
    b.needs.energy = clamp(b.needs.energy + 20, 0, 100);
    b.addMemory('新同学请我喝了杯咖啡', 2);
    this.npcSay('哇，谢啦！你是懂职场的。');
  },
  doGossip() {
    this.pushMe('最近有什么瓜吗？');
    this.replyGossip();
  },
  doPraise() {
    this.pushMe('我觉得你真的很靠谱！');
    this.replyPraise();
  },

  /* ---------- Mock 回复引擎 ---------- */
  greeting(npc) {
    const p = npc.p;
    if (typeof Guide !== 'undefined' && p.id === 'vivian' && !Guide.flags.metHr && G.day === 1) {
      return '来报到啦新同学！工牌给你～食堂在楼下左手边，咖啡机在右上角休息区。有任何问题随时找我！';
    }
    let g = rnd(p.greet);
    const oq = Quests.offerFor(p.id);
    if (oq) g += ' 正好有个事想找你——点下面「接需求」看看？';
    return g;
  },

  replyGossip() {
    const b = this.npc.brain;
    const pool = b.memories.filter(m => m.type === 'gossip' || m.imp >= 2);
    if (pool.length) {
      const m = rnd(pool.slice(-6));
      b.rel += 1;
      this.npcSay('跟你说个事，别外传——' + m.text + '。', m);
    } else {
      this.npcSay('最近风平浪静，一个瓜都没有。你要听到什么记得分我一口。');
    }
  },

  replyPraise() {
    const b = this.npc.brain, p = this.npc.p;
    if (b.flatteredDay === G.day) {
      this.npcSay('夸一次就够啦，再夸要请我喝奶茶了～');
    } else {
      b.flatteredDay = G.day; b.rel += 4;
      b.addMemory('新同学夸了我，心情 +1', 2);
      this.npcSay(rnd(p.praised));
    }
  },

  handle(text) {
    const npc = this.npc, p = npc.p, b = npc.brain;
    if (npc.actionType === 'meeting') { this.npcSay('（继续压低声音）真在开会…散会聊！'); return; }
    if (npc.offwork) { this.npcSay('（消息未送达：对方已下班 🌙）'); return; }

    const tq = Quests.turninFor(p.id);
    const oq = Quests.offerFor(p.id);
    const hrs = Quests.state.hr1;

    const INTENTS = [
      /* 交付 */
      { re: /(交付|写完|做完|完成|搞定)/, fn: () => {
        if (tq && Quests.met(tq)) { Quests.complete(tq, npc); this.npcSay(tq.done); }
        else if (tq) this.npcSay(tq.remind);
        else this.npcSay('你要交付啥？我这边没有你的活呀。');
      }},
      /* 接需求 */
      { re: /(我接|接了|接需求|有什么(需求|活|任务)|需要我做)/, fn: () => {
        if (oq) this.doAcceptByText(oq);
        else if (tq) this.npcSay('你手上不是还有「' + tq.title + '」嘛，先把这个闭环了～');
        else this.npcSay('暂时没有新需求，等我想到了第一个找你！');
      }},
      /* 拒绝 */
      { re: /(不接|没空|拒绝|不想做)/, fn: () => {
        if (oq) { b.rel -= 2; b.addMemory('新同学拒绝了我的需求', 2); this.npcSay(p.rejectLine); }
        else this.npcSay('行行行，不勉强～');
      }},
      /* 团建 */
      { re: /(团建|接龙|KTV)/i, fn: () => {
        if (p.id === 'vivian') {
          if (hrs.status === 'active') this.npcSay(Quests.met(QUEST_DEFS.find(d => d.id === 'hr1')) ? '人齐啦？快点「交付」！' : '还差几个人接龙呢，帮我催催～');
          else if (hrs.status === 'available') this.npcSay('对！周五 KTV 团建！你要帮我通知大家吗？点下面「接需求」！');
          else this.npcSay('周五 KTV 团建！唱《孤勇者》的位置已经被王梦预定了。');
        } else if (hrs.status === 'active' && !hrs.notified.includes(p.id)) {
          this.doNotify(QUEST_DEFS.find(d => d.id === 'hr1'));
        } else {
          this.npcSay(p.notifyReact || '团建啊…去是会去的。');
        }
      }},
      /* 咖啡 */
      { re: /咖啡|美式|拿铁/, fn: () => {
        if (G.player.carry === 'coffee' && tq && tq.kind === 'coffee') { Quests.complete(tq, npc); this.npcSay(tq.done); }
        else if (p.id === 'ligong' && oq && oq.kind === 'coffee') this.doAcceptByText(oq);
        else this.npcSay('咖啡机在右上角休息区，新同学要对园区地形有 owner 意识（笑）。');
      }},
      /* 八卦 */
      { re: /(八卦|瓜|听说|爆料|秘密)/, fn: () => this.replyGossip() },
      /* 夸 */
      { re: /(真|好|太|很)?(牛|棒|厉害|优秀|强|靠谱)|666|nb|辛苦了/i, fn: () => this.replyPraise() },
      /* 骂 */
      { re: /(垃圾|傻|烦人|滚|讨厌|菜)/, fn: () => {
        b.rel -= 3; b.addMemory('新同学说话有点冲，我记住了', 2);
        this.npcSay('……行吧，祝你绩效常青。（好感下降）');
      }},
      /* 自我介绍 */
      { re: /(你是谁|叫什么|自我介绍|你的?工作)/, fn: () => {
        this.npcSay('我是' + p.name + '，' + p.title + '。' + rnd(p.catch));
      }},
      /* 在干嘛 */
      { re: /(在干嘛|在做什么|忙什么|干什么呢)/, fn: () => {
        const st = npc.bubble || '刚忙完一轮，正想想下一步干嘛';
        const n = b.needs;
        let plan = '';
        if (n.energy < 35) plan = '等下必须去搞杯咖啡续命。';
        else if (n.hunger > 60) plan = '满脑子都是食堂的麻辣香锅。';
        else if (n.boredom > 60) plan = '准备摸会儿鱼恢复一下精神。';
        this.npcSay('我现在：' + st + '。' + plan);
      }},
      /* 记忆 */
      { re: /(记得|上次|之前|今天发生|有什么新鲜事)/, fn: () => {
        const m = b.recentMemory(1);
        if (m) this.npcSay('我想想…' + m.text + '，这事我印象挺深的。', m);
        else this.npcSay('今天还没什么值得记住的事，班味太浓了。');
      }},
      /* 问路 */
      { re: /(在哪|怎么走|哪里)/, fn: () => {
        if (/会议室/.test(text)) this.npcSay('会议室在楼层正上方中间，玻璃门那间。10:00 站会别迟到。');
        else if (/食堂|吃饭/.test(text)) this.npcSay('食堂在左下角，11:30 开饭，去晚了麻辣香锅就没了。');
        else if (/咖啡/.test(text)) this.npcSay('咖啡机在右上角休息区，Peter 也常在那出没，注意演技。');
        else if (/工位/.test(text)) this.npcSay('你的工位在第二排中间，有个绿色小箭头标记的就是。');
        else if (/班车/.test(text)) this.npcSay('班车站在园区门口右边，21:00 发车，错过就只能等 22:00 自动"下班"了。');
        else this.npcSay('你要找哪儿？会议室、食堂、咖啡机、工位还是班车站？');
      }},
      /* 加班下班 */
      { re: /(加班|下班|跑路|几点走)/, fn: () => {
        const lines = {
          peter: '下班？把今天的事闭环了，几点走都行。',
          wangmeng: '我今天争取 19:30 撤，需求排期排完就走！',
          ligong: '我 18:30 准时消失，多一分钟都是对生活的背叛。',
          xiaochen: '我一般 21:30 走…早走心里不踏实。',
          vivian: 'HR 带头准点下班，18:00 见！这是我给大家打的样。',
        };
        this.npcSay(lines[p.id] || '到点就走，健康第一。');
      }},
      /* 工资绩效 */
      { re: /(工资|薪|钱|绩效|年终奖|涨薪)/, fn: () => {
        const lines = {
          peter: '绩效不是聊出来的，是干出来的。把手上的事做漂亮。',
          wangmeng: '嘘…听说今年包不大，咱们能做的就是把需求做出彩。',
          ligong: '钱嘛，够花就行，命比 KPI 重要。',
          xiaochen: '我不看工资条，我看成长。（认真脸）',
          vivian: '薪酬问题欢迎一对一来聊，但我只能说「符合市场水平」哈哈。',
        };
        this.npcSay(lines[p.id] || '这个话题有点敏感哦～');
      }},
      /* 累/困 */
      { re: /(累|困|顶不住|好难)/, fn: () => {
        this.npcSay(p.tired + ' 你也别硬扛，去咖啡机搞一杯，或者食堂吃点好的。');
      }},
      /* 吃饭 */
      { re: /(吃|饭|食堂|饿)/, fn: () => {
        const m = b.memories.filter(mm => /食堂|麻辣|吃/.test(mm.text)).pop();
        if (m) this.npcSay('说到吃——' + m.text + '。11:30 开饭，拼手速。', m);
        else this.npcSay('食堂 11:30 开饭，麻辣香锅窗口排队最狠，要去趁早。');
      }},
      /* 打招呼 */
      { re: /^(hi|hello|你好|在吗|哈喽|嗨|早|午安|晚上好)/i, fn: () => {
        this.npcSay(rnd(p.greet));
      }},
    ];

    for (const it of INTENTS) {
      if (it.re.test(text)) { it.fn(); this.afterReply(); return; }
    }

    /* 兜底：人设口头禅 + 概率引用记忆 + 反问 */
    b.rel += chance(0.5) ? 1 : 0;
    const m = b.recentMemory(2);
    if (m && chance(0.45)) {
      this.npcSay(rnd(p.catch) + ' 对了，' + m.text + '，你听说了吗？', m);
    } else {
      this.npcSay(rnd(p.catch) + ' ' + rnd(['你呢，最近怎么样？', '你适应得还行吧？', '有事随时喊我。', '别太卷，身体要紧。']));
    }
    this.afterReply();
  },

  doAcceptByText(q) {
    Quests.accept(q);
    this.npc.brain.rel += 2;
    this.npc.brain.addMemory('新同学接了我的「' + q.title + '」', 2);
    this.npcSay(q.accept);
  },

  afterReply() {
    if (chance(0.3)) this.npc.brain.addMemory('和新同学聊了几句', 1);
  },
};
