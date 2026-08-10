'use strict';
/* 全局状态与小工具 */
const G = {
  TILE: 24, MW: 40, MH: 25,
  canvas: null, ctx: null,
  day: 1,
  min: 8 * 60 + 50,     // 游戏内分钟（从 0:00 起算）
  fast: false,          // F 键时间加速
  kpi: 0, kpiToday: 0, questsDone: 0,
  npcs: [], player: null,
  keys: {},
  dialogueOpen: false,
  brainTarget: null,    // 当前打开大脑面板的 NPC
  floats: [],           // 飘字 {x,y,text,color,life}
  attendedStandup: false,
  paused: true,         // 开场遮罩时暂停
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = a => a[Math.floor(Math.random() * a.length)];
const chance = p => Math.random() < p;
const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };

function fmtTime(min) {
  const h = Math.floor(min / 60) % 24, m = Math.floor(min % 60);
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

function addFloat(x, y, text, color) {
  G.floats.push({ x, y, text, color: color || '#ffd54f', life: 1.4 });
}

function kpiAdd(n) { G.kpi += n; G.kpiToday += n; }

/* 旧版 Safari 没有 roundRect */
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    this.moveTo(x + r, y);
    this.arcTo(x + w, y, x + w, y + h, r);
    this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r);
    this.arcTo(x, y, x + w, y, r);
    this.closePath();
    return this;
  };
}
