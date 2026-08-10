'use strict';
/* NPC 人设、日程事件、行为状态机 */

const PERSONAS = [
  {
    id: 'peter', name: 'Peter', title: '技术总监',
    look: { hair: '#3b3b3b', skin: '#f0c8a0', shirt: '#2f3350', pants: '#22242c' },
    juan: 0.9, moyu: 0.05, social: 0.5, foodie: 0.1, leaveMin: 20 * 60,
    seat: { x: 3, y: 3 }, workBubble: '📈 看 OKR 中',
    greet: ['来了？坐。', '新同学，最近状态不错嘛。', '正好，我在看 Q3 的 OKR。'],
    catch: ['我们要拥抱变化。', '这件事要形成闭环。', '你要有 owner 意识。', '格局打开，站在更高的视角看问题。', '年轻人要沉淀方法论。'],
    praised: ['嗯，眼光不错。', '会说话就多说点。', '继续保持这个精气神。'],
    rejectLine: '……好，我记住了。',
    tired: '最近盘子有点大，我也是连轴转。',
    notifyReact: '团建也要有产出意识。我会去的。',
  },
  {
    id: 'wangmeng', name: '王梦', title: '产品经理',
    look: { hair: '#4a2c1e', skin: '#f4d3ac', shirt: '#c05d7c', pants: '#3a3f52' },
    juan: 0.65, moyu: 0.25, social: 0.85, foodie: 0.3, leaveMin: 19 * 60 + 30,
    seat: { x: 4, y: 11 }, workBubble: '📝 写 PRD 中',
    greet: ['诶新同学！来得正好~', 'Hello~ 我正想找你对齐一下。', '嘿嘿，忙不忙？'],
    catch: ['这个需求真的很简单。', '我们拉个会对齐一下吧。', '用户价值才是核心痛点。', '这版就先这样，下版再迭代。'],
    praised: ['讨厌啦~ 不过我爱听。', '你这同学情商很高嘛！'],
    rejectLine: '啊？行叭……那我找别人排期了。',
    tired: '排期排到怀疑人生…',
    notifyReact: 'KTV！我要唱《孤勇者》！算我一个！',
  },
  {
    id: 'ligong', name: '李工', title: '后端开发',
    look: { hair: '#23242c', skin: '#e8bd92', shirt: '#5b7a99', pants: '#2e3440' },
    juan: 0.3, moyu: 0.8, social: 0.5, foodie: 1, leaveMin: 18 * 60 + 30,
    seat: { x: 7, y: 11 }, workBubble: '🔧 修 Bug 中',
    greet: ['哟，新同学。', '别卷了别卷了，坐。', '嘘…我在摸鱼。'],
    catch: ['又崩了，又他喵崩了。', '我这把年纪只想稳稳下班。', '需求可以少提点吗？', '听说隔壁组又「毕业」了俩人…'],
    praised: ['少来，无事献殷勤~ 说吧什么需求。', '哈哈，你小子会来事。'],
    rejectLine: '懂了懂了，年轻人有自己的节奏。',
    tired: '别说话，我快熬干了。',
    notifyReact: '团建？能不去吗…算了算了，我接龙。',
  },
  {
    id: 'xiaochen', name: '小陈', title: '前端开发',
    look: { hair: '#1e1e26', skin: '#f2cfa5', shirt: '#d08a3e', pants: '#31435e' },
    juan: 0.95, moyu: 0.05, social: 0.3, foodie: 0.2, leaveMin: 21 * 60 + 30,
    seat: { x: 10, y: 11 }, workBubble: '⌨️ 疯狂输出中',
    greet: ['（头也不抬）嗯，你说。', '稍等，我改完这版就好。', '新同学好，我是小陈。'],
    catch: ['我今晚再改一版就睡。', '这个组件我重构了三遍了。', '卷不是目的，是手段。', '你用暗色模式吗？我写了个新主题。'],
    praised: ['（罕见地笑了）谢谢。', '其实我只是睡得少。'],
    rejectLine: '哦，那我自己来吧。',
    tired: '没事，我还能肝。',
    notifyReact: '团建时间我可能要改需求…好吧，接。',
  },
  {
    id: 'vivian', name: 'Vivian', title: 'HR',
    look: { hair: '#5a3a28', skin: '#f4d3ac', shirt: '#8e6bb0', pants: '#44384f' },
    juan: 0.35, moyu: 0.45, social: 0.95, foodie: 0.4, leaveMin: 18 * 60,
    seat: { x: 13, y: 11 }, workBubble: '📋 整理花名册中',
    greet: ['宝子你来啦！', '新同学～融入得怎么样呀？', '来来来，姐跟你说个事。'],
    catch: ['周五团建走起！', '工牌照要不要重拍？我帮你约。', '有任何问题都可以找 HR 哦～', '咱们的企业文化是「务实、拼搏、开心」！'],
    praised: ['嘴这么甜，团建给你留 C 位！', '哎呀会说话～'],
    rejectLine: '呜，那姐找别人帮忙啦。',
    tired: '组织活动比上班还累…',
    notifyReact: null,
  },
];

/* 固定日程事件（会议） */
const EVENTS = [
  {
    id: 'standup', name: '晨会站会', start: 10 * 60, end: 10 * 60 + 15,
    att: ['peter', 'wangmeng', 'ligong', 'xiaochen'],
    pool: [
      'Peter 在站会上说 Q3 要「拥抱变化」，OKR 又加码了',
      '小陈站会汇报进度 300%，全组瞬间被卷到',
      '李工的服务凌晨又挂了，站会上被追问了五分钟',
      '王梦在站会上现场新增了三个需求',
      'Peter 点名要求周报「亮点前置，体现闭环」',
      '站会拖堂了，占了大家十五分钟摸鱼时间',
    ],
  },
  {
    id: 'review', name: '需求评审', start: 16 * 60, end: 16 * 60 + 15,
    att: ['wangmeng', 'ligong', 'xiaochen'],
    pool: [
      '需求评审吵起来了，按钮用蓝色还是绿色没有结论',
      '王梦说「这个需求很简单」，李工当场沉默了',
      '评审会上砍掉了两个需求，王梦有点难过',
      '小陈主动认领了三个需求，李工看傻了',
    ],
  },
];

/* 提前 8 分钟动身去开会（走路需要时间，agent 得像真人一样留出通勤余量） */
function eventFor(npcId) {
  return EVENTS.find(ev => G.min >= ev.start - 8 && G.min < ev.end && ev.att.includes(npcId)) || null;
}

const FOOD_LINES = [
  '中午在食堂抢到了麻辣香锅，血赚',
  '食堂排队排了二十分钟，人麻了',
  '午饭吃了轻食沙拉，下午准备继续卷',
  '在食堂听说隔壁组好像要有「组织优化」',
];
const SLACK_LINES = ['在休息区刷了会儿短视频，罪恶又快乐', '摸鱼的时候差点被 Peter 撞见'];
const COFFEE_LINES = ['今天靠冰美式续了一条命', '咖啡机前排队的都是熟面孔'];
const WORK_LINES = ['改了一下午的活儿，头都大了', '文档看了三遍，越看越糊涂', '今天产出拉满，感觉自己是卷王'];

class NPC {
  constructor(p, i) {
    this.p = p;
    this.brain = new Brain(p);
    this.gx = LOC.spawn.x - 1 + (i % 3);
    this.gy = LOC.spawn.y - 1 + Math.floor(i / 3);
    if (mapIsSolid(this.gx, this.gy)) { this.gx = LOC.spawn.x; this.gy = LOC.spawn.y; }
    this.px = (this.gx + 0.5) * G.TILE;
    this.py = (this.gy + 0.5) * G.TILE;
    this.state = 'idle';       // idle | moving | doing | talking
    this.actionType = null;    // work/coffee/slack/water/chat/chatgo/meeting/eat/eatq/leave
    this.path = null; this.timer = 0; this.bubble = ''; this.onDone = null;
    this.dir = 'left'; this.animT = 0; this.sitting = false;
    this.offwork = false; this.leaving = false; this.hasEaten = false;
    this.chatPartner = null; this.prevState = 'idle';
    this.decideCd = 1 + Math.random() * 2;
  }

  idle() {
    this.state = 'idle'; this.actionType = null; this.bubble = '';
    this.sitting = false; this.path = null; this.onDone = null; this.chatPartner = null;
  }

  setGoal(type, loc, durMin, bubble, onDone) {
    const path = findPath(this.gx, this.gy, loc.x, loc.y);
    if (!path) { this.idle(); return false; }
    this.actionType = type; this.path = path; this.timer = durMin;
    this.bubble = bubble || ''; this.onDone = onDone || null; this.sitting = false;
    if (path.length === 0) { this.arrive(); } else { this.state = 'moving'; }
    return true;
  }

  arrive() {
    if (this.actionType === 'chatgo') {
      const t = this.chatPartner;
      const near = t && !t.offwork && t.interruptible()
        && dist2(this.px, this.py, t.px, t.py) < (G.TILE * 2.4) ** 2;
      if (near) {
        this.actionType = 'chat'; this.state = 'doing'; this.timer = 8; this.bubble = '💬 吹水中';
        t.enterChat(this);
      } else { this.idle(); }
      return;
    }
    this.state = 'doing';
    this.sitting = ['work', 'meeting', 'eat', 'slack'].includes(this.actionType);
  }

  enterChat(other) {
    this.path = null; this.onDone = null; this.sitting = false;
    this.state = 'doing'; this.actionType = 'chat'; this.timer = 8;
    this.bubble = '💬 吹水中'; this.chatPartner = other;
    this.dir = other.px < this.px ? 'left' : 'right';
  }

  breakChat() {
    const t = this.chatPartner; this.chatPartner = null;
    if (t && t.chatPartner === this) { t.chatPartner = null; t.idle(); }
  }

  interruptible() {
    return this.state !== 'talking' && !this.leaving
      && !['meeting', 'eat', 'eatq', 'chat', 'chatgo', 'leave'].includes(this.actionType);
  }

  findChatPartner() {
    let best = null, bd = Infinity;
    for (const n of G.npcs) {
      if (n === this || n.offwork || !n.interruptible()) continue;
      const d = dist2(this.px, this.py, n.px, n.py);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  startEat() {
    this.breakChat();
    this.setGoal('eatq', LOC.canteenPickup, 5, '🍛 排队打饭', () => {
      const seat = rnd(LOC.canteenSeats);
      this.setGoal('eat', seat, 30, '🍜 干饭中', () => {
        this.brain.needs.hunger = 8;
        this.brain.needs.energy = clamp(this.brain.needs.energy + 25, 0, 100);
        this.hasEaten = true;
        this.brain.addMemory(rnd(FOOD_LINES), 2);
      });
    });
  }

  act(choice) {
    const p = this.p;
    switch (choice) {
      case 'work':
        this.setGoal('work', p.seat, 40 + Math.random() * 50, p.workBubble, () => {
          if (chance(0.3)) this.brain.addMemory(rnd(WORK_LINES), 1);
        });
        break;
      case 'coffee':
        this.setGoal('coffee', LOC.coffee, 8, '☕ 续命中', () => {
          this.brain.needs.energy = clamp(this.brain.needs.energy + 35, 0, 100);
          if (chance(0.4)) this.brain.addMemory(rnd(COFFEE_LINES), 1);
        });
        break;
      case 'slack':
        this.setGoal('slack', rnd(LOC.loungeSeats), 15, '📱 摸鱼中', () => {
          this.brain.needs.boredom = Math.max(0, this.brain.needs.boredom - 45);
          if (chance(0.4)) this.brain.addMemory(rnd(SLACK_LINES), 1);
        });
        break;
      case 'water': {
        const w = dist2(this.px, this.py, (LOC.waterOffice.x + 0.5) * G.TILE, (LOC.waterOffice.y + 0.5) * G.TILE)
          < dist2(this.px, this.py, (LOC.waterLounge.x + 0.5) * G.TILE, (LOC.waterLounge.y + 0.5) * G.TILE)
          ? LOC.waterOffice : LOC.waterLounge;
        this.setGoal('water', w, 4, '🚰 接水中', () => {
          this.brain.needs.energy = clamp(this.brain.needs.energy + 6, 0, 100);
        });
        break;
      }
      case 'chat': {
        const t = this.findChatPartner();
        if (t) {
          const adj = adjacentWalkable(t.gx, t.gy);
          if (adj) { this.chatPartner = t; this.setGoal('chatgo', adj, 1, '💬 找人唠嗑'); break; }
        }
        this.act('slack');
        break;
      }
    }
  }

  finish() {
    const f = this.onDone;
    const type = this.actionType;
    const partner = this.chatPartner;
    this.state = 'idle'; this.actionType = null; this.bubble = '';
    this.sitting = false; this.path = null; this.onDone = null; this.chatPartner = null;
    if (type === 'chat' && partner) {
      exchangeGossip(this, partner);
      if (partner.chatPartner === this) { partner.chatPartner = null; partner.idle(); }
    }
    if (f) f();
  }

  move(dtReal) {
    if (!this.path || !this.path.length) { this.arrive(); return; }
    const wp = this.path[0];
    const tx = (wp.x + 0.5) * G.TILE, ty = (wp.y + 0.5) * G.TILE;
    const dx = tx - this.px, dy = ty - this.py;
    const d = Math.hypot(dx, dy);
    const step = 68 * dtReal;
    if (Math.abs(dx) > Math.abs(dy)) this.dir = dx > 0 ? 'right' : 'left';
    else if (Math.abs(dy) > 0.5) this.dir = dy > 0 ? 'down' : 'up';
    if (d <= step) {
      this.px = tx; this.py = ty; this.gx = wp.x; this.gy = wp.y;
      this.path.shift();
      if (!this.path.length) this.arrive();
    } else {
      this.px += (dx / d) * step; this.py += (dy / d) * step;
    }
  }

  update(dtReal, gmin) {
    if (this.offwork) return;
    this.animT += dtReal;
    this.brain.tickNeeds(gmin, this.state === 'doing' && this.actionType === 'work');
    if (this.state === 'talking') return;

    /* 1. 会议是硬约束 */
    const ev = eventFor(this.p.id);
    if (ev) {
      if (this.actionType !== 'meeting') {
        this.breakChat();
        const seat = LOC.meetingSeats[ev.att.indexOf(this.p.id)] || rnd(LOC.meetingSeats);
        this.setGoal('meeting', seat, 999, '📋 ' + ev.name + '中');
      }
    } else if (this.actionType === 'meeting') {
      this.idle();
    }

    /* 2. 到点下班 */
    if (!ev && !this.leaving && G.min >= this.p.leaveMin) {
      this.breakChat(); this.leaving = true;
      this.setGoal('leave', LOC.gateOut, 1, '🏃 跑路咯~', () => {
        this.offwork = true;
        toast(this.p.name + '（' + this.p.title + '）下班了');
      });
    }

    /* 3. 午饭窗口 11:30-13:00 */
    if (!ev && !this.leaving && !this.hasEaten
      && G.min >= 690 && G.min <= 780
      && this.brain.needs.hunger > 50 - this.p.foodie * 20
      && !['eatq', 'eat'].includes(this.actionType)) {
      this.startEat();
    }

    /* 4. 状态机推进 */
    if (this.state === 'idle') {
      this.decideCd -= dtReal;
      if (this.decideCd <= 0) { this.decideCd = 0.8; this.act(this.brain.decide()); }
    } else if (this.state === 'moving') {
      this.move(dtReal);
    } else if (this.state === 'doing') {
      if (this.actionType !== 'meeting') {
        this.timer -= gmin;
        if (this.timer <= 0) this.finish();
      }
    }
  }

  resetDay() {
    this.offwork = false; this.leaving = false; this.hasEaten = false;
    this.idle();
    this.gx = LOC.spawn.x; this.gy = LOC.spawn.y;
    this.px = (this.gx + 0.5) * G.TILE; this.py = (this.gy + 0.5) * G.TILE;
    const n = this.brain.needs;
    n.energy = 70 + Math.random() * 20; n.hunger = 15 + Math.random() * 15;
    n.social = 20 + Math.random() * 20; n.boredom = 10 + Math.random() * 15;
    /* 只有重要记忆能过夜 */
    this.brain.memories = this.brain.memories.filter(m => m.imp >= 3).slice(-6);
    this.decideCd = Math.random() * 2;
  }
}

function spawnNPCs() {
  G.npcs = PERSONAS.map((p, i) => new NPC(p, i));
}
