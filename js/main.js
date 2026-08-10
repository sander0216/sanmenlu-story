'use strict';
/* 主循环：时间推进、事件调度、渲染（含灯光 / 目标指引 / 粒子） */

const eventEnded = {};
let LIGHTS = [];
let lightCv = null;

function init() {
  G.canvas = document.getElementById('game');
  G.ctx = G.canvas.getContext('2d');
  G.ctx.imageSmoothingEnabled = false;
  G.godOpen = false;

  buildMap();
  buildLights();
  Quests.init();
  spawnNPCs();
  G.player = new Player();
  Chat.init();

  window.addEventListener('keydown', e => {
    if (G.dialogueOpen) {
      if (e.code === 'Escape') Chat.close();
      return;   // 聊天时键盘输入交给输入框
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    G.keys[e.code] = true;
    if (e.repeat) return;
    if (e.code === 'KeyE') G.player.interact();
    if (e.code === 'KeyF') G.fast = !G.fast;
    if (e.code === 'KeyQ') toggleBrain();
    if (e.code === 'KeyG') G.godOpen = !G.godOpen;
  });
  window.addEventListener('keyup', e => { G.keys[e.code] = false; });

  G.canvas.addEventListener('click', e => {
    if (G.dialogueOpen) return;
    const r = G.canvas.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = null, bd = (G.TILE * 1.2) ** 2;
    for (const n of G.npcs) {
      const d = dist2(mx, my, n.px, n.py - 10);
      if (d < bd) { bd = d; best = n; }
    }
    G.brainTarget = (best && best !== G.brainTarget) ? best : null;
  });

  document.getElementById('btn-start').onclick = () => {
    document.getElementById('overlay').classList.add('hidden');
    G.paused = false;
    toast('跟着左上角的 🎯 目标走，不会迷路');
  };
  document.getElementById('btn-nextday').onclick = () => {
    document.getElementById('dayend').classList.add('hidden');
    resetDay();
    G.paused = false;
  };

  requestAnimationFrame(loop);
}

function buildLights() {
  LIGHTS = [];
  for (let y = 0; y < G.MH; y++) for (let x = 0; x < G.MW; x++) {
    const t = mapGet(x, y);
    const cx = (x + 0.5) * G.TILE, cy = (y + 0.5) * G.TILE;
    if (t === T.DESK) LIGHTS.push({ x: cx, y: cy, r: 58 });
    else if (t === T.COFFEE || t === T.WATER) LIGHTS.push({ x: cx, y: cy, r: 52 });
    else if (t === T.FOOD) LIGHTS.push({ x: cx, y: cy, r: 48 });
    else if (t === T.GATE) LIGHTS.push({ x: cx, y: cy, r: 44 });
    else if (t === T.SIGN) LIGHTS.push({ x: cx, y: cy, r: 50 });
  }
  LIGHTS.push({ x: 20 * G.TILE, y: 3 * G.TILE, r: 90 });   // 会议室顶灯
  LIGHTS.push({ x: 4.5 * G.TILE, y: 3 * G.TILE, r: 70 });  // 老板间
  LIGHTS.push({ x: 31.5 * G.TILE, y: 2.5 * G.TILE, r: 80 }); // 休息区
}

function toggleBrain() {
  if (G.brainTarget) { G.brainTarget = null; return; }
  let best = null, bd = (G.TILE * 4) ** 2;
  for (const n of G.npcs) {
    const d = dist2(G.player.px, G.player.py, n.px, n.py);
    if (d < bd) { bd = d; best = n; }
  }
  if (best) G.brainTarget = best;
  else toast('附近没有同事，走近一点再按 Q');
}

let lastT = 0;
function loop(t) {
  const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
  lastT = t;
  if (!G.paused) update(dt);
  render(t / 1000);
  requestAnimationFrame(loop);
}

function update(dt) {
  const gmin = dt * (G.fast ? 8 : 2.4);
  const prevMin = G.min;
  G.min += gmin;

  Quests.update();
  Guide.update();

  /* 站会考勤采样 + 会议结算 */
  const su = EVENTS[0];
  if (G.min >= su.start && G.min < su.end) {
    const px = G.player.tileX, py = G.player.tileY;
    const r = LOC.meetingRoom;
    if (px >= r.x1 && px <= r.x2 && py >= r.y1 && py <= r.y2) G.attendedStandup = true;
  }
  EVENTS.forEach(ev => {
    if (prevMin < ev.end && G.min >= ev.end && eventEnded[ev.id] !== G.day) {
      eventEnded[ev.id] = G.day;
      onEventEnd(ev);
    }
  });

  G.npcs.forEach(n => n.update(dt, gmin));
  G.player.update(dt);

  G.floats = G.floats.filter(f => (f.life -= dt) > 0);
  G.floats.forEach(f => { f.y -= 18 * dt; });

  hudUpdate();
  objectiveUpdate();
  brainPanelUpdate();
  godPanelUpdate();
  if (G.dialogueOpen) Chat.updateStatus();

  if (G.min >= 22 * 60) showDayEnd();
}

function onEventEnd(ev) {
  ev.att.forEach(id => {
    const npc = G.npcs.find(n => n.p.id === id);
    if (!npc) return;
    [rnd(ev.pool), rnd(ev.pool)].forEach(text => npc.brain.addMemory(text, 3, 'meeting'));
  });
  if (ev.id === 'standup') {
    if (G.attendedStandup) {
      kpiAdd(5);
      toast('站会露脸成功 ✨ 绩效 +5');
    } else {
      const peter = G.npcs.find(n => n.p.id === 'peter');
      const wm = G.npcs.find(n => n.p.id === 'wangmeng');
      if (peter) { peter.brain.addMemory('新同学今天站会没来，要记一笔', 3); peter.brain.rel -= 3; }
      if (wm) wm.brain.addMemory('新同学没来站会，帮 TA 圆了一下', 2);
      toast('你错过了 10:00 的站会… Peter 好像注意到了 😰');
    }
  }
}

function resetDay() {
  G.day++;
  G.min = 8 * 60 + 50;
  G.kpiToday = 0;
  G.attendedStandup = false;
  G.npcs.forEach(n => n.resetDay());
  G.player.resetDay();
  Chat.histories = {};
}

/* ---------------- 渲染 ---------------- */
function render(tsec) {
  const ctx = G.ctx, S = G.TILE;
  ctx.clearRect(0, 0, G.canvas.width, G.canvas.height);

  for (let y = 0; y < G.MH; y++)
    for (let x = 0; x < G.MW; x++)
      drawTile(ctx, x, y, tsec);

  drawBanners(ctx);
  drawSeatMarker(ctx, tsec);

  /* 实体按 y 排序 */
  const ents = [...G.npcs.filter(n => !n.offwork), G.player];
  ents.sort((a, b) => a.py - b.py);
  for (const e of ents) {
    if (e === G.player) {
      drawPerson(ctx, e.px, e.py + 8, e.look, { dir: e.dir, moving: e.moving, t: e.animT, sitting: e.sitting, isPlayer: true });
      drawName(ctx, e.px, e.py + 8, e.name, '#1e6e46');
      if (e.carry === 'coffee') { ctx.font = '10px sans-serif'; ctx.fillText('☕', e.px + 8, e.py - 16); }
    } else {
      drawPerson(ctx, e.px, e.py + 8, e.p.look, { dir: e.dir, moving: e.state === 'moving', t: e.animT, sitting: e.sitting });
      drawName(ctx, e.px, e.py + 8, e.p.name);
    }
  }

  drawSteam(ctx, tsec);

  for (const n of G.npcs) {
    if (n.offwork || !n.bubble) continue;
    const label = n.state === 'moving' ? '🚶 ' + n.bubble : n.bubble;
    drawBubble(ctx, n.px, n.py - 24, label);
  }

  ctx.font = 'bold 11px "PingFang SC", sans-serif';
  for (const f of G.floats) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
  }

  drawGuideMarker(ctx, tsec);
  renderDaylight(ctx);
}

function drawBanners(ctx) {
  const S = G.TILE;
  /* 红横幅（带垂穗） */
  ctx.fillStyle = '#a8352a'; ctx.fillRect(14 * S, 2, 12 * S, 15);
  ctx.fillStyle = '#8d2b21'; ctx.fillRect(14 * S, 13, 12 * S, 4);
  ctx.fillStyle = '#c9a25a';
  ctx.fillRect(14 * S, 2, 3, 20); ctx.fillRect(26 * S - 3, 2, 3, 20);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 11px "PingFang SC", sans-serif';
  ctx.fillText('拥抱变化 · 降本增效 · 日事日毕', 14 * S + 26, 13);
  /* 食堂蓝横幅 */
  ctx.fillStyle = '#2e6bb0'; ctx.fillRect(2 * S, 17 * S + 2, 9 * S, 13);
  ctx.fillStyle = '#eaf4ff';
  ctx.fillText('光盘行动 · 干饭人干饭魂', 2 * S + 12, 17 * S + 12);
}

function drawSeatMarker(ctx, tsec) {
  const S = G.TILE, ps = LOC.playerSeat;
  const mx = (ps.x + 0.5) * S, my = ps.y * S - 4 + Math.sin(tsec * 3.5) * 2;
  ctx.fillStyle = '#2b6e46';
  ctx.beginPath(); ctx.moveTo(mx - 6, my - 8); ctx.lineTo(mx + 6, my - 8); ctx.lineTo(mx, my); ctx.fill();
  ctx.fillStyle = '#58e08a';
  ctx.beginPath(); ctx.moveTo(mx - 5, my - 8); ctx.lineTo(mx + 5, my - 8); ctx.lineTo(mx, my - 1); ctx.fill();
}

/* 目标标记 + 方向箭头 */
function drawGuideMarker(ctx, tsec) {
  const tp = Guide.targetPos();
  if (!tp) return;
  const S = G.TILE;
  const tx = (tp.x + 0.5) * S, ty = tp.y * S;
  const bounce = Math.sin(tsec * 5) * 3;

  /* 地面光圈 */
  ctx.strokeStyle = 'rgba(255,213,79,' + (0.5 + 0.3 * Math.sin(tsec * 5)) + ')';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(tx, ty + S + 8, 10, 4, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1;

  /* 弹跳箭头 */
  const ay = ty - 14 + bounce;
  ctx.fillStyle = '#8d6a12';
  ctx.beginPath(); ctx.moveTo(tx - 7, ay - 10); ctx.lineTo(tx + 7, ay - 10); ctx.lineTo(tx, ay); ctx.fill();
  ctx.fillStyle = '#ffd54f';
  ctx.beginPath(); ctx.moveTo(tx - 6, ay - 10); ctx.lineTo(tx + 6, ay - 10); ctx.lineTo(tx, ay - 1); ctx.fill();

  /* 目标较远时，玩家身边显示方向箭头 */
  const p = G.player;
  const dx = tx - p.px, dy = (ty + S / 2) - p.py;
  if (Math.hypot(dx, dy) > S * 5) {
    const ang = Math.atan2(dy, dx);
    const ox = p.px + Math.cos(ang) * 30, oy = p.py - 10 + Math.sin(ang) * 30;
    ctx.save();
    ctx.translate(ox, oy); ctx.rotate(ang);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#8d6a12';
    ctx.beginPath(); ctx.moveTo(-6, -5); ctx.lineTo(6, 0); ctx.lineTo(-6, 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath(); ctx.moveTo(-5, -3.5); ctx.lineTo(4, 0); ctx.lineTo(-5, 3.5); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

/* 咖啡机 / 食堂蒸汽 */
function drawSteam(ctx, tsec) {
  const S = G.TILE;
  const spots = [{ x: 37, y: 1 }, { x: 4, y: 18 }, { x: 6, y: 18 }];
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (const s of spots) {
    for (let i = 0; i < 3; i++) {
      const ph = (tsec * 14 + i * 9 + s.x * 3) % 22;
      const sx = (s.x + 0.5) * S + Math.sin((tsec + i) * 3 + s.x) * 3;
      const sy = s.y * S + 4 - ph;
      ctx.globalAlpha = clamp(0.45 - ph / 50, 0, 0.45);
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
  ctx.globalAlpha = 1;
}

/* 日光系统：黄昏暖色 → 夜幕 + 灯光 */
function renderDaylight(ctx) {
  /* 黄昏 16:00-19:30 */
  if (G.min > 16 * 60 && G.min < 19.5 * 60) {
    const a = 0.10 * Math.sin(Math.PI * (G.min - 960) / 210);
    ctx.fillStyle = 'rgba(255,140,50,' + Math.max(0, a).toFixed(3) + ')';
    ctx.fillRect(0, 0, G.canvas.width, G.canvas.height);
  }
  /* 夜幕 17:30 起 */
  const alpha = clamp((G.min - 17.5 * 60) / 210, 0, 1) * 0.52;
  if (alpha <= 0.01) return;
  if (!lightCv) {
    lightCv = document.createElement('canvas');
    lightCv.width = G.canvas.width; lightCv.height = G.canvas.height;
  }
  const lc = lightCv.getContext('2d');
  lc.globalCompositeOperation = 'source-over';
  lc.clearRect(0, 0, lightCv.width, lightCv.height);
  lc.fillStyle = 'rgba(14,18,52,' + alpha.toFixed(3) + ')';
  lc.fillRect(0, 0, lightCv.width, lightCv.height);
  lc.globalCompositeOperation = 'destination-out';
  for (const l of LIGHTS) {
    const g = lc.createRadialGradient(l.x, l.y, 4, l.x, l.y, l.r);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath(); lc.arc(l.x, l.y, l.r, 0, Math.PI * 2); lc.fill();
  }
  ctx.drawImage(lightCv, 0, 0);
  /* 暖色光晕 */
  for (const l of LIGHTS) {
    const g = ctx.createRadialGradient(l.x, l.y, 2, l.x, l.y, l.r * 0.8);
    g.addColorStop(0, 'rgba(255,190,110,' + (0.10 * alpha / 0.52).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(l.x, l.y, l.r * 0.8, 0, Math.PI * 2); ctx.fill();
  }
}

init();
