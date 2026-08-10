'use strict';
/*
 * 渲染层（全程序化像素画，无外部素材）
 * 星露谷式暖色调：木地板 / 地毯纹理 / 带描边的四向小人 / 家具细节
 */

/* 确定性伪随机：让每格纹理固定但各不相同 */
function h2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/* 颜色加深/提亮 */
const _shadeCache = {};
function shade(hex, f) {
  const key = hex + '|' + f;
  if (_shadeCache[key]) return _shadeCache[key];
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  const c = '#' + [r, g, b].map(v => clamp(Math.round(v * f), 0, 255).toString(16).padStart(2, '0')).join('');
  _shadeCache[key] = c;
  return c;
}

const OUTLINE = '#3a2a1e';

/* ---------------- 地板 ---------------- */
function drawFloor(ctx, x, y, zone) {
  const S = G.TILE, px = x * S, py = y * S;
  const r = h2(x, y);

  if (zone === 'office' || zone === 'lounge') {
    /* 木地板：横向板条 + 错缝 + 色差 */
    const base = r < 0.5 ? '#c9995c' : '#c39254';
    ctx.fillStyle = base; ctx.fillRect(px, py, S, S);
    for (let i = 0; i < 3; i++) {
      const ry = py + i * 8;
      ctx.fillStyle = (y * 3 + i) % 2 ? '#cfa066' : '#c08e51';
      ctx.fillRect(px, ry, S, 7);
      ctx.fillStyle = '#a3733e'; ctx.fillRect(px, ry + 7, S, 1);
      const seam = px + 3 + Math.floor(h2(x * 3 + i, y) * 18);
      ctx.fillRect(seam, ry, 1, 7);
    }
    if (r > 0.93) { ctx.fillStyle = '#9a6c3a'; ctx.fillRect(px + 8, py + 10, 2, 2); } // 木结
    /* 休息区地毯 */
    if (zone === 'lounge' && x >= 28 && x <= 35 && y >= 1 && y <= 4) {
      ctx.fillStyle = '#7fae86'; ctx.fillRect(px, py, S, S);
      ctx.fillStyle = '#74a17b';
      if ((x + y) % 2) ctx.fillRect(px + 4, py + 4, S - 8, S - 8);
      if (x === 28 || x === 35) { ctx.fillStyle = '#5d8a64'; ctx.fillRect(x === 28 ? px : px + S - 3, py, 3, S); }
      if (y === 1 || y === 4) { ctx.fillStyle = '#5d8a64'; ctx.fillRect(px, y === 1 ? py : py + S - 3, S, 3); }
    }
  } else if (zone === 'boss') {
    ctx.fillStyle = '#9c4f3f'; ctx.fillRect(px, py, S, S);
    ctx.fillStyle = '#8d4536';
    if ((x + y) % 2) ctx.fillRect(px + 3, py + 3, S - 6, S - 6);
    ctx.fillStyle = '#7d3b2d'; ctx.fillRect(px + 10, py + 10, 4, 4);
    /* 金边 */
    ctx.fillStyle = '#c9a25a';
    if (zoneAt(x - 1, y) !== 'boss') ctx.fillRect(px, py, 2, S);
    if (zoneAt(x + 1, y) !== 'boss') ctx.fillRect(px + S - 2, py, 2, S);
    if (zoneAt(x, y - 1) !== 'boss') ctx.fillRect(px, py, S, 2);
    if (zoneAt(x, y + 1) !== 'boss') ctx.fillRect(px, py + S - 2, S, 2);
  } else if (zone === 'meeting') {
    ctx.fillStyle = '#5f7d8c'; ctx.fillRect(px, py, S, S);
    ctx.fillStyle = '#57727f';
    if ((x + y) % 2) ctx.fillRect(px, py, S, S);
    ctx.fillStyle = '#6d8d9c'; ctx.fillRect(px + 11, py + 11, 2, 2);
  } else if (zone === 'canteen') {
    ctx.fillStyle = (x + y) % 2 ? '#e6dac2' : '#ded1b6'; ctx.fillRect(px, py, S, S);
    ctx.strokeStyle = '#c6b898'; ctx.strokeRect(px + 0.5, py + 0.5, S - 1, S - 1);
    if (r > 0.9) { ctx.fillStyle = '#cdbf9f'; ctx.fillRect(px + 6, py + 14, 3, 2); }
  } else if (zone === 'gatehall') {
    ctx.fillStyle = (x + y) % 2 ? '#b8b5ac' : '#b0ada4'; ctx.fillRect(px, py, S, S);
    ctx.fillStyle = '#9c998f'; ctx.fillRect(px, py + S - 1, S, 1); ctx.fillRect(px + S - 1, py, 1, S);
  } else if (zone === 'road') {
    ctx.fillStyle = '#55575c'; ctx.fillRect(px, py, S, S);
    if (r > 0.7) { ctx.fillStyle = '#5d5f64'; ctx.fillRect(px + Math.floor(r * 18), py + Math.floor(h2(y, x) * 18), 3, 2); }
    if (y === 18 || y === 23) { ctx.fillStyle = '#8f8c83'; ctx.fillRect(px, py + (y === 18 ? 0 : S - 6), S, 6); } // 人行道
    if ((y === 20 || y === 21) && x >= 30 && x <= 37 && x % 2 === 0) {
      ctx.fillStyle = '#c9c6bd'; ctx.fillRect(px + 4, py + 10, 14, 3); // 车道标线
    }
  } else {
    ctx.fillStyle = '#cfc9bd'; ctx.fillRect(px, py, S, S);
  }

  /* 墙根阴影 */
  const above = mapGet(x, y - 1);
  if (above === T.WALL || above === T.WINDOW) {
    ctx.fillStyle = 'rgba(40,30,20,0.22)'; ctx.fillRect(px, py, S, 5);
  }
}

/* ---------------- 瓦片 ---------------- */
function drawTile(ctx, x, y, tsec) {
  const S = G.TILE, px = x * S, py = y * S;
  const t = mapGet(x, y);
  const zone = zoneAt(x, y);
  drawFloor(ctx, x, y, zone);

  switch (t) {
    case T.WALL: {
      ctx.fillStyle = '#e8d9bd'; ctx.fillRect(px, py, S, S);          // 墙面
      ctx.fillStyle = '#dccdb0';
      for (let i = 6; i < S; i += 12) ctx.fillRect(px + i, py + 7, 1, S - 11); // 板缝
      ctx.fillStyle = '#6b5d4e'; ctx.fillRect(px, py, S, 7);          // 墙顶
      ctx.fillStyle = '#7d6f5e'; ctx.fillRect(px, py + 6, S, 1);
      ctx.fillStyle = '#8a6f52'; ctx.fillRect(px, py + S - 4, S, 4);  // 踢脚线
      break;
    }
    case T.WINDOW: {
      ctx.fillStyle = '#e8d9bd'; ctx.fillRect(px, py, S, S);
      ctx.fillStyle = '#6b5d4e'; ctx.fillRect(px, py, S, 4);
      ctx.fillStyle = '#7a5c3d'; ctx.fillRect(px + 2, py + 5, S - 4, S - 9);
      const grad = ctx.createLinearGradient(px, py + 6, px, py + S - 6);
      grad.addColorStop(0, '#8fd0ea'); grad.addColorStop(1, '#d8f4fd');
      ctx.fillStyle = grad; ctx.fillRect(px + 4, py + 7, S - 8, S - 13);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(px + 5 + Math.floor(h2(x, 7) * 8), py + 9, 6, 2);  // 云
      ctx.fillStyle = '#c9b691'; ctx.fillRect(px + 2, py + S - 5, S - 4, 3); // 窗台
      break;
    }
    case T.DESK: {
      ctx.fillStyle = 'rgba(40,30,20,0.2)'; ctx.fillRect(px + 1, py + S - 3, S - 2, 3);
      ctx.fillStyle = '#c58a49'; ctx.fillRect(px + 1, py + 3, S - 2, 2);      // 桌沿高光
      ctx.fillStyle = '#a8703a'; ctx.fillRect(px + 1, py + 5, S - 2, 12);     // 桌面
      ctx.fillStyle = '#7e5227'; ctx.fillRect(px + 1, py + 17, S - 2, 5);     // 前脸
      /* 显示器 */
      ctx.fillStyle = OUTLINE; ctx.fillRect(px + 5, py + 1, 14, 11);
      ctx.fillStyle = '#23262e'; ctx.fillRect(px + 6, py + 2, 12, 9);
      const flick = 0.85 + 0.15 * Math.sin((tsec || 0) * 2.2 + x * 7 + y * 3);
      ctx.fillStyle = flick > 0.95 ? '#b7e0ff' : '#8ec7f7';
      ctx.fillRect(px + 7, py + 3, 10, 7);
      ctx.fillStyle = '#4a7cb0';                                              // 代码行
      ctx.fillRect(px + 8, py + 4, 6, 1); ctx.fillRect(px + 8, py + 6, 8, 1); ctx.fillRect(px + 8, py + 8, 5, 1);
      ctx.fillStyle = '#23262e'; ctx.fillRect(px + 10, py + 12, 4, 2);        // 支架
      /* 键盘 + 杂物 */
      ctx.fillStyle = '#5a6272'; ctx.fillRect(px + 7, py + 15, 10, 3);
      ctx.fillStyle = '#788196'; ctx.fillRect(px + 8, py + 15, 8, 1);
      const rr = h2(x, y);
      if (rr < 0.4) { ctx.fillStyle = '#c0392b'; ctx.fillRect(px + 19, py + 7, 4, 5); ctx.fillStyle = '#e8e6df'; ctx.fillRect(px + 20, py + 8, 2, 2); } // 马克杯
      else if (rr < 0.7) { ctx.fillStyle = '#f0ead6'; ctx.fillRect(px + 2, py + 7, 4, 6); ctx.fillStyle = '#c9c0a5'; ctx.fillRect(px + 2, py + 9, 4, 1); } // 文件
      break;
    }
    case T.CHAIR: {
      ctx.fillStyle = 'rgba(40,30,20,0.18)';
      ctx.beginPath(); ctx.ellipse(px + 12, py + 19, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2e333d'; ctx.fillRect(px + 10, py + 16, 4, 4);        // 脚柱
      ctx.fillStyle = '#3a3f4a'; ctx.fillRect(px + 6, py + 18, 12, 2);
      ctx.fillStyle = OUTLINE; ctx.fillRect(px + 5, py + 5, 14, 12);
      ctx.fillStyle = '#46536b'; ctx.fillRect(px + 6, py + 6, 12, 10);        // 坐垫
      ctx.fillStyle = '#566482'; ctx.fillRect(px + 7, py + 7, 10, 3);
      ctx.fillStyle = '#39445a'; ctx.fillRect(px + 6, py + 14, 12, 3);        // 靠背
      break;
    }
    case T.TABLE: {
      ctx.fillStyle = 'rgba(40,30,20,0.2)'; ctx.fillRect(px + 1, py + S - 3, S - 2, 3);
      ctx.fillStyle = '#c58a49'; ctx.fillRect(px, py + 3, S, 2);
      ctx.fillStyle = '#b07a3f'; ctx.fillRect(px, py + 5, S, 12);
      ctx.fillStyle = '#8a5a2c'; ctx.fillRect(px, py + 17, S, 4);
      if (h2(x, y) > 0.6 && zoneAt(x, y) === 'meeting') {                     // 会议桌上的笔电
        ctx.fillStyle = '#3c424e'; ctx.fillRect(px + 7, py + 7, 10, 7);
        ctx.fillStyle = '#9fc4e8'; ctx.fillRect(px + 8, py + 8, 8, 4);
      }
      break;
    }
    case T.PLANT: {
      ctx.fillStyle = 'rgba(40,30,20,0.2)';
      ctx.beginPath(); ctx.ellipse(px + 12, py + 21, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = OUTLINE; ctx.fillRect(px + 7, py + 14, 10, 8);
      ctx.fillStyle = '#a5613c'; ctx.fillRect(px + 8, py + 15, 8, 6);          // 花盆
      ctx.fillStyle = '#c07648'; ctx.fillRect(px + 8, py + 15, 8, 2);
      const v = h2(x, y);
      if (v < 0.5) {                                                           // 龟背竹
        ctx.fillStyle = '#2f6d3c'; ctx.fillRect(px + 5, py + 4, 14, 11);
        ctx.fillStyle = '#3f8a4d'; ctx.fillRect(px + 7, py + 2, 10, 10);
        ctx.fillStyle = '#5cab6a'; ctx.fillRect(px + 9, py + 1, 6, 6);
        ctx.fillStyle = '#2f6d3c'; ctx.fillRect(px + 11, py + 4, 2, 8);        // 叶裂
      } else {                                                                 // 发财树
        ctx.fillStyle = '#6b4a2f'; ctx.fillRect(px + 11, py + 8, 2, 8);
        ctx.fillStyle = '#3f8a4d'; ctx.fillRect(px + 6, py + 3, 12, 7);
        ctx.fillStyle = '#5cab6a'; ctx.fillRect(px + 8, py + 1, 8, 5);
        ctx.fillStyle = '#7fc985'; ctx.fillRect(px + 10, py + 2, 3, 2);
      }
      break;
    }
    case T.COFFEE: {
      ctx.fillStyle = OUTLINE; ctx.fillRect(px + 2, py + 1, S - 4, S - 2);
      ctx.fillStyle = '#2e2b33'; ctx.fillRect(px + 3, py + 2, S - 6, S - 4);   // 机身
      ctx.fillStyle = '#8f959d'; ctx.fillRect(px + 3, py + 2, S - 6, 4);       // 钢顶
      const blink = ((tsec || 0) % 1.6) < 0.8;
      ctx.fillStyle = blink ? '#ff5544' : '#7d2a22'; ctx.fillRect(px + 6, py + 8, 3, 3);
      ctx.fillStyle = '#58e08a'; ctx.fillRect(px + 11, py + 8, 3, 3);
      ctx.fillStyle = '#c9d2d8'; ctx.fillRect(px + 15, py + 7, 4, 5);          // 出水口
      ctx.fillStyle = '#f5f5f0'; ctx.fillRect(px + 14, py + 15, 6, 5);         // 杯子
      ctx.fillStyle = '#6b4a2f'; ctx.fillRect(px + 15, py + 16, 4, 2);
      ctx.fillStyle = '#3f3c45'; ctx.fillRect(px + 4, py + 19, S - 8, 2);      // 滴水盘
      break;
    }
    case T.WATER: {
      ctx.fillStyle = OUTLINE; ctx.fillRect(px + 5, py + 1, 14, 21);
      ctx.fillStyle = '#eef4f6'; ctx.fillRect(px + 6, py + 9, 12, 12);         // 机身
      ctx.fillStyle = '#6fb3da'; ctx.fillRect(px + 7, py + 2, 10, 8);          // 水桶
      ctx.fillStyle = '#b8e2f5'; ctx.fillRect(px + 8, py + 3, 3, 5);
      ctx.fillStyle = '#c0392b'; ctx.fillRect(px + 8, py + 12, 2, 2);          // 热
      ctx.fillStyle = '#2e6bb0'; ctx.fillRect(px + 14, py + 12, 2, 2);         // 冷
      ctx.fillStyle = '#d8dee2'; ctx.fillRect(px + 10, py + 15, 4, 3);
      break;
    }
    case T.SOFA: {
      ctx.fillStyle = OUTLINE; ctx.fillRect(px + 1, py + 4, S - 2, 17);
      ctx.fillStyle = '#5b8560'; ctx.fillRect(px + 2, py + 5, S - 4, 5);       // 靠背
      ctx.fillStyle = '#6f9a74'; ctx.fillRect(px + 2, py + 10, S - 4, 9);      // 坐垫
      ctx.fillStyle = '#7fae86'; ctx.fillRect(px + 3, py + 11, S - 6, 3);
      ctx.fillStyle = '#527a57'; ctx.fillRect(px + 11, py + 10, 2, 9);         // 垫缝
      ctx.fillStyle = '#3a2c20'; ctx.fillRect(px + 3, py + 20, 3, 2); ctx.fillRect(px + S - 6, py + 20, 3, 2);
      break;
    }
    case T.COUNTER: {
      ctx.fillStyle = '#8b949b'; ctx.fillRect(px, py + 8, S, 14);              // 前脸
      ctx.fillStyle = '#aab3ba'; ctx.fillRect(px, py + 4, S, 5);               // 台面
      ctx.fillStyle = '#cdd4d9'; ctx.fillRect(px, py + 4, S, 2);
      ctx.fillStyle = 'rgba(207,232,242,0.5)'; ctx.fillRect(px, py, S, 4);     // 防护玻璃
      break;
    }
    case T.FOOD: {
      ctx.fillStyle = '#8a8f96'; ctx.fillRect(px, py + 4, S, 18);
      ctx.fillStyle = '#a5abb1'; ctx.fillRect(px, py + 4, S, 2);
      const menu = x % 4;
      ctx.fillStyle = OUTLINE; ctx.fillRect(px + 3, py + 8, 18, 12);
      if (menu === 0) { ctx.fillStyle = '#c0392b'; ctx.fillRect(px + 4, py + 9, 16, 10); ctx.fillStyle = '#e67e22'; ctx.fillRect(px + 6, py + 11, 3, 3); ctx.fillRect(px + 12, py + 13, 4, 3); ctx.fillStyle = '#7dbb6a'; ctx.fillRect(px + 15, py + 10, 3, 2); }
      else if (menu === 1) { ctx.fillStyle = '#5aa15f'; ctx.fillRect(px + 4, py + 9, 16, 10); ctx.fillStyle = '#78c47d'; ctx.fillRect(px + 6, py + 10, 5, 4); ctx.fillRect(px + 13, py + 13, 5, 4); }
      else if (menu === 2) { ctx.fillStyle = '#f2ead8'; ctx.fillRect(px + 4, py + 9, 16, 10); ctx.fillStyle = '#e0d3b6'; ctx.fillRect(px + 7, py + 12, 4, 3); }
      else { ctx.fillStyle = '#d9a441'; ctx.fillRect(px + 4, py + 9, 16, 10); ctx.fillStyle = '#eec27a'; ctx.fillRect(px + 8, py + 11, 8, 3); }
      break;
    }
    case T.GATE: {
      ctx.fillStyle = OUTLINE; ctx.fillRect(px, py, 6, S); ctx.fillRect(px + S - 6, py, 6, S);
      ctx.fillStyle = '#7f8792'; ctx.fillRect(px + 1, py + 1, 4, S - 2); ctx.fillRect(px + S - 5, py + 1, 4, S - 2);
      ctx.fillStyle = '#a9b1bb'; ctx.fillRect(px + 1, py + 1, 4, 3); ctx.fillRect(px + S - 5, py + 1, 4, 3);
      const on = ((tsec || 0) % 1.2) < 0.6;
      ctx.fillStyle = on ? '#58e08a' : '#2e7a4d';
      ctx.fillRect(px + 2, py + 6, 2, 2); ctx.fillRect(px + S - 4, py + 6, 2, 2);
      ctx.fillStyle = 'rgba(188,217,230,0.55)'; ctx.fillRect(px + 6, py + 9, S - 12, 6);  // 玻璃翼闸
      break;
    }
    case T.BOARD: {
      ctx.fillStyle = '#8a6f52'; ctx.fillRect(px + 1, py + 2, S - 2, S - 6);
      ctx.fillStyle = '#f7f6ef'; ctx.fillRect(px + 3, py + 4, S - 6, S - 10);
      ctx.fillStyle = '#c0392b'; ctx.fillRect(px + 5, py + 6, 9, 2);
      ctx.fillStyle = '#3a6ea5'; ctx.fillRect(px + 5, py + 10, 13, 1); ctx.fillRect(px + 5, py + 13, 10, 1);
      ctx.fillStyle = '#e07b39';                                               // 柱状图
      ctx.fillRect(px + 15, py + 8, 2, 6); ctx.fillRect(px + 18, py + 6, 2, 8);
      break;
    }
    case T.SIGN: {
      ctx.fillStyle = 'rgba(40,30,20,0.25)';
      ctx.beginPath(); ctx.ellipse(px + 12, py + 22, 6, 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6b7076'; ctx.fillRect(px + 11, py + 8, 3, 14);
      ctx.fillStyle = OUTLINE; ctx.fillRect(px + 2, py + 1, 20, 12);
      ctx.fillStyle = '#2e6bb0'; ctx.fillRect(px + 3, py + 2, 18, 10);
      ctx.fillStyle = '#fff';
      ctx.fillRect(px + 5, py + 4, 6, 4); ctx.fillRect(px + 5, py + 8, 1, 1); ctx.fillRect(px + 9, py + 8, 1, 1); // 小巴士
      ctx.font = 'bold 7px sans-serif'; ctx.fillText('班车', px + 12, py + 9);
      break;
    }
  }
}

/* ---------------- 小人（四向 + 行走两帧 + 描边） ---------------- */
function outlined(ctx, x, y, w, h, color) {
  ctx.fillStyle = OUTLINE; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = color; ctx.fillRect(x, y, w, h);
}

function drawPerson(ctx, cx, footY, look, o) {
  o = o || {};
  cx = Math.round(cx); footY = Math.round(footY);
  const t = o.t || 0;
  const walk = o.moving ? Math.sin(t * 11) : 0;
  const bob = o.moving ? Math.round(Math.abs(Math.cos(t * 11)) * 1.4) : 0;
  const sit = o.sitting;
  const dir = o.dir || 'down';

  /* 影子 */
  ctx.fillStyle = 'rgba(30,20,10,0.28)';
  ctx.beginPath(); ctx.ellipse(cx, footY + 1, 8, 3, 0, 0, Math.PI * 2); ctx.fill();

  const headTop = footY - (sit ? 18 : 23) - bob;

  /* 腿 */
  if (!sit) {
    const lw = Math.round(walk * 2);
    outlined(ctx, cx - 5, footY - 8, 4, 7 + lw, look.pants);
    outlined(ctx, cx + 1, footY - 8, 4, 7 - lw, look.pants);
    ctx.fillStyle = '#3a2c20';
    ctx.fillRect(cx - 5, footY - 2 + lw, 4, 2); ctx.fillRect(cx + 1, footY - 2 - lw, 4, 2);
  }

  /* 身体 */
  const bodyY = headTop + 9;
  outlined(ctx, cx - 6, bodyY, 12, sit ? 9 : 8, look.shirt);
  ctx.fillStyle = shade(look.shirt, 0.8);
  ctx.fillRect(cx - 6, bodyY + (sit ? 7 : 6), 12, 2);

  /* 手臂 */
  if (!sit) {
    const aw = Math.round(walk * 2);
    outlined(ctx, cx - 8, bodyY + 1 + aw, 3, 6, shade(look.shirt, 0.88));
    outlined(ctx, cx + 5, bodyY + 1 - aw, 3, 6, shade(look.shirt, 0.88));
    ctx.fillStyle = look.skin;
    ctx.fillRect(cx - 8, bodyY + 6 + aw, 3, 2); ctx.fillRect(cx + 5, bodyY + 6 - aw, 3, 2);
  }

  /* 头 */
  outlined(ctx, cx - 6, headTop, 12, 10, look.skin);

  /* 头发（按朝向） */
  ctx.fillStyle = look.hair;
  if (dir === 'up') {
    ctx.fillRect(cx - 6, headTop - 1, 12, 9);
    ctx.fillStyle = shade(look.hair, 1.3); ctx.fillRect(cx - 4, headTop, 3, 3);
  } else {
    ctx.fillRect(cx - 6, headTop - 1, 12, 4);
    ctx.fillRect(cx - 7, headTop + 1, 2, 5); ctx.fillRect(cx + 5, headTop + 1, 2, 5);
    if (dir === 'left') ctx.fillRect(cx + 2, headTop + 3, 4, 3);
    if (dir === 'right') ctx.fillRect(cx - 6, headTop + 3, 4, 3);
    ctx.fillStyle = shade(look.hair, 1.35); ctx.fillRect(cx - 3, headTop, 4, 2);
  }

  /* 脸 */
  ctx.fillStyle = '#2b2530';
  if (dir === 'down') {
    ctx.fillRect(cx - 3, headTop + 5, 2, 2); ctx.fillRect(cx + 1, headTop + 5, 2, 2);
    ctx.fillStyle = '#c98a6a'; ctx.fillRect(cx - 1, headTop + 8, 2, 1);
  } else if (dir === 'left') {
    ctx.fillRect(cx - 4, headTop + 5, 2, 2);
    ctx.fillStyle = shade(look.skin, 0.85); ctx.fillRect(cx - 6, headTop + 7, 2, 2);
  } else if (dir === 'right') {
    ctx.fillRect(cx + 2, headTop + 5, 2, 2);
    ctx.fillStyle = shade(look.skin, 0.85); ctx.fillRect(cx + 4, headTop + 7, 2, 2);
  }

  /* 玩家工牌 */
  if (o.isPlayer) {
    ctx.fillStyle = '#d8d5cc'; ctx.fillRect(cx - 1, bodyY + 2, 4, 5);
    ctx.fillStyle = '#c0392b'; ctx.fillRect(cx - 1, bodyY + 2, 4, 1);
    ctx.fillStyle = '#5a7fb0'; ctx.fillRect(cx, bodyY + 4, 2, 2);
  }
}

/* 聊天窗头像（放大版脸） */
function drawAvatar(cv, look) {
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  const W = cv.width, H = cv.height;
  c.clearRect(0, 0, W, H);
  c.fillStyle = shade(look.shirt, 1.1); c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(0, 0, W, H / 3);
  c.fillStyle = look.shirt; c.fillRect(W * 0.15, H * 0.75, W * 0.7, H * 0.25);   // 肩膀
  c.fillStyle = OUTLINE; c.fillRect(W * 0.2 - 1, H * 0.18 - 1, W * 0.6 + 2, H * 0.62 + 2);
  c.fillStyle = look.skin; c.fillRect(W * 0.2, H * 0.18, W * 0.6, H * 0.62);      // 脸
  c.fillStyle = look.hair;
  c.fillRect(W * 0.2, H * 0.12, W * 0.6, H * 0.2);                                // 头发
  c.fillRect(W * 0.14, H * 0.2, W * 0.12, H * 0.3);
  c.fillRect(W * 0.74, H * 0.2, W * 0.12, H * 0.3);
  c.fillStyle = '#2b2530';                                                        // 眼睛
  c.fillRect(W * 0.34, H * 0.48, W * 0.09, H * 0.1);
  c.fillRect(W * 0.57, H * 0.48, W * 0.09, H * 0.1);
  c.fillStyle = '#c98a6a'; c.fillRect(W * 0.44, H * 0.66, W * 0.12, H * 0.05);    // 嘴
}

/* 头顶气泡 */
function drawBubble(ctx, cx, topY, text) {
  ctx.font = '11px "PingFang SC", sans-serif';
  const w = ctx.measureText(text).width + 12;
  const x = Math.round(clamp(cx - w / 2, 2, G.canvas.width - w - 2));
  const y = Math.round(topY - 18);
  ctx.fillStyle = 'rgba(30,22,14,0.35)';
  ctx.beginPath(); ctx.roundRect(x + 1, y + 1, w, 16, 5); ctx.fill();
  ctx.fillStyle = 'rgba(255,252,242,0.95)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 16, 5); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 3, y + 16); ctx.lineTo(cx + 3, y + 16); ctx.lineTo(cx, y + 20);
  ctx.fill();
  ctx.fillStyle = '#33291d';
  ctx.fillText(text, x + 6, y + 12);
}

function drawName(ctx, cx, footY, name, color) {
  ctx.font = '9px "PingFang SC", sans-serif';
  const w = ctx.measureText(name).width;
  ctx.fillStyle = 'rgba(255,250,235,0.55)';
  ctx.fillRect(cx - w / 2 - 2, footY + 3, w + 4, 10);
  ctx.fillStyle = color || '#4a3a28';
  ctx.fillText(name, cx - w / 2, footY + 11);
}
