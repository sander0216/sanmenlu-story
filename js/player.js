'use strict';
/* 玩家：移动 / 打卡 / 互动 / 工位写代码 / 班车下班 */

class Player {
  constructor() {
    this.px = (32 + 0.5) * G.TILE;
    this.py = (21 + 0.5) * G.TILE;
    this.energy = 100;
    this.carry = null;          // 'coffee'
    this.sitting = false; this.satOnce = false;
    this.dir = 'left'; this.animT = 0; this.moving = false;
    this.clockedIn = false; this.hasLunch = false;
    this.name = '新同学';
    this.look = { hair: '#4a3020', skin: '#f2cfa5', shirt: '#3f8f6b', pants: '#31435e' };
    this.tipCd = 0;
  }

  get tileX() { return Math.floor(this.px / G.TILE); }
  get tileY() { return Math.floor(this.py / G.TILE); }

  blocked(px, py) {
    const pts = [[px - 7, py - 4], [px + 7, py - 4], [px - 7, py + 2], [px + 7, py + 2]];
    return pts.some(([x, y]) => mapIsSolid(Math.floor(x / G.TILE), Math.floor(y / G.TILE)));
  }

  update(dt) {
    this.tipCd -= dt;
    if (G.dialogueOpen) { this.moving = false; return; }

    if (this.sitting) {
      this.moving = false;
      if (G.keys['Space']) this.code(dt);
      return;
    }

    let dx = 0, dy = 0;
    if (G.keys['KeyW'] || G.keys['ArrowUp']) dy -= 1;
    if (G.keys['KeyS'] || G.keys['ArrowDown']) dy += 1;
    if (G.keys['KeyA'] || G.keys['ArrowLeft']) dx -= 1;
    if (G.keys['KeyD'] || G.keys['ArrowRight']) dx += 1;
    this.moving = dx !== 0 || dy !== 0;
    if (!this.moving) return;

    this.animT += dt;
    if (dx !== 0) this.dir = dx > 0 ? 'right' : 'left';
    else this.dir = dy > 0 ? 'down' : 'up';

    const speed = this.energy <= 0 ? 55 : 115;
    const len = Math.hypot(dx, dy);
    const nx = this.px + (dx / len) * speed * dt;
    const ny = this.py + (dy / len) * speed * dt;
    if (!this.blocked(nx, this.py)) this.px = nx;
    if (!this.blocked(this.px, ny)) this.py = ny;

    /* 过闸机打卡 */
    if (mapGet(this.tileX, this.tileY) === T.GATE && !this.clockedIn) {
      this.clockedIn = true;
      kpiAdd(2);
      toast('滴——打卡成功 ✅ 绩效 +2');
    }
  }

  interact() {
    if (G.dialogueOpen) return;
    if (this.sitting) { this.sitting = false; toast('起身活动一下 🧍'); return; }

    /* 1. 附近 NPC 优先 */
    let best = null, bd = (G.TILE * 1.7) ** 2;
    for (const n of G.npcs) {
      if (n.offwork) continue;
      const d = dist2(this.px, this.py, n.px, n.py);
      if (d < bd) { bd = d; best = n; }
    }
    if (best) { Chat.open(best); return; }

    /* 2. 周围设施 */
    const cx = this.tileX, cy = this.tileY;
    const spots = [[cx, cy], [cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]];
    for (const [x, y] of spots) {
      const t = mapGet(x, y);
      if (t === T.COFFEE) { this.useCoffee(); return; }
      if (t === T.WATER) {
        this.energy = clamp(this.energy + 10, 0, 100);
        toast('接了杯热水 🚰 能量 +10'); return;
      }
      if (t === T.COUNTER || t === T.FOOD) { this.useCanteen(); return; }
      if (t === T.SIGN) { this.useBusStop(); return; }
    }
    /* 3. 自己的工位 */
    const s = LOC.playerSeat;
    if (spots.some(([x, y]) => x === s.x && y === s.y)) {
      this.px = (s.x + 0.5) * G.TILE;
      this.py = (s.y + 0.5) * G.TILE;
      this.sitting = true; this.dir = 'up';
      if (!this.satOnce) { this.satOnce = true; toast('已就位 💺 按住空格开始搬砖，按 E 起身'); }
      return;
    }
  }

  useCoffee() {
    const cq = QUEST_DEFS.find(d => d.kind === 'coffee' && Quests.state[d.id].status === 'active');
    if (cq && !this.carry) {
      this.carry = 'coffee';
      toast('拿了一杯冰美式 ☕ 给李工送去吧');
    } else if (this.carry === 'coffee') {
      toast('手里已经有一杯了，快送过去吧');
    } else {
      this.energy = clamp(this.energy + 30, 0, 100);
      toast('一口冰美式下肚 ☕ 能量 +30');
    }
  }

  useCanteen() {
    if (G.min < 660 || G.min > 810) { toast('食堂还没开饭（11:00 - 13:30）'); return; }
    if (this.hasLunch) { toast('已经吃过啦，小心吃出班味'); return; }
    this.hasLunch = true;
    this.energy = clamp(this.energy + 40, 0, 100);
    toast('干饭成功 🍛 能量 +40');
  }

  useBusStop() {
    if (G.min < 21 * 60) { toast('班车 21:00 才发车，先回去卷会儿吧 🚌'); return; }
    toast('搭上班车回家 🚌 晚安～');
    showDayEnd();
  }

  code(dt) {
    if (this.energy <= 1) {
      if (this.tipCd <= 0) { toast('太累了敲不动了…去搞杯咖啡吧 ☕'); this.tipCd = 3; }
      return;
    }
    this.energy = clamp(this.energy - 2.2 * dt, 0, 100);
    Guide.flags.workedSec += dt;
    const q = Quests.activeCode();
    if (q) {
      const s = Quests.state[q.id];
      if (s.progress < 100) {
        s.progress = Math.min(100, s.progress + 10 * dt);
        if (s.progress >= 100) toast('「' + q.title + '」写完了！去交付吧 ✅');
        if (chance(dt * 2)) addFloat(this.px, this.py - 30, '⌨️');
      } else if (this.tipCd <= 0) {
        toast('活儿写完了，去交付！'); this.tipCd = 3;
      }
    } else {
      kpiAdd(0.5 * dt);
      if (chance(dt * 1.2)) addFloat(this.px, this.py - 30, '+绩效', '#8ee08e');
    }
  }

  resetDay() {
    this.px = (32 + 0.5) * G.TILE; this.py = (21 + 0.5) * G.TILE;
    this.energy = 100; this.carry = null;
    this.sitting = false; this.clockedIn = false; this.hasLunch = false;
  }
}
