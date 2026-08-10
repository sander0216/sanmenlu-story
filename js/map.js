'use strict';
/* 程序化生成的大厂园区地图（一层楼 + 门口班车区） */

const T = {
  FLOOR: 0, WALL: 1, DESK: 2, CHAIR: 3, TABLE: 4, PLANT: 5, COFFEE: 6, WATER: 7,
  SOFA: 8, COUNTER: 9, GATE: 10, BOARD: 11, FOOD: 13, WINDOW: 14, SIGN: 15,
};
const SOLID = new Set([T.WALL, T.DESK, T.TABLE, T.PLANT, T.COFFEE, T.WATER, T.COUNTER, T.BOARD, T.FOOD, T.WINDOW, T.SIGN]);

let MAP = [];

function mapGet(x, y) {
  if (x < 0 || y < 0 || x >= G.MW || y >= G.MH) return T.WALL;
  return MAP[y][x];
}
function mapIsSolid(x, y) { return SOLID.has(mapGet(x, y)); }

/* 关键地点（POI）。坐标都保证是可行走格。 */
const LOC = {
  spawn: { x: 31, y: 21 },          // 园区门口（闸机外）
  gateOut: { x: 33, y: 21 },        // 下班跑路目标点
  coffee: { x: 37, y: 2 },          // 咖啡机前
  waterLounge: { x: 35, y: 2 },     // 休息区饮水机前
  waterOffice: { x: 31, y: 11 },    // 工位区饮水机前
  canteenPickup: { x: 4, y: 20 },   // 食堂打饭口
  meetingSeats: [ {x:18,y:4},{x:19,y:4},{x:20,y:4},{x:21,y:4},{x:18,y:1},{x:19,y:1},{x:20,y:1},{x:21,y:1} ],
  loungeSeats: [ {x:29,y:2},{x:30,y:2},{x:33,y:2},{x:34,y:2} ],
  canteenSeats: [ {x:10,y:20},{x:12,y:20},{x:14,y:20},{x:16,y:20},{x:10,y:22},{x:12,y:22},{x:14,y:22},{x:16,y:22} ],
  playerSeat: { x: 7, y: 14 },
  meetingRoom: { x1: 15, y1: 1, x2: 24, y2: 5 },   // 站会考勤判定区
};

function buildMap() {
  MAP = Array.from({ length: G.MH }, () => Array(G.MW).fill(T.FLOOR));
  const put = (x, y, t) => { MAP[y][x] = t; };
  const hline = (y, x1, x2, t) => { for (let x = x1; x <= x2; x++) MAP[y][x] = t; };
  const vline = (x, y1, y2, t) => { for (let y = y1; y <= y2; y++) MAP[y][x] = t; };

  /* 外墙 */
  hline(0, 0, 39, T.WALL); hline(24, 0, 39, T.WALL);
  vline(0, 0, 24, T.WALL); vline(39, 0, 24, T.WALL);
  for (let x = 27; x <= 37; x += 2) put(x, 0, T.WINDOW);   // 顶部落地窗

  /* 老板办公室 x0..9, y0..6 */
  vline(9, 1, 6, T.WALL); put(9, 3, T.FLOOR);              // 右墙 + 门
  hline(6, 1, 8, T.WALL);
  put(3, 2, T.DESK); put(4, 2, T.DESK); put(3, 3, T.CHAIR);
  put(1, 1, T.PLANT); put(8, 1, T.PLANT); put(6, 1, T.BOARD);

  /* 会议室 x14..25, y0..6 */
  vline(14, 1, 6, T.WALL); vline(25, 1, 6, T.WALL);
  hline(6, 15, 24, T.WALL); put(19, 6, T.FLOOR); put(20, 6, T.FLOOR);  // 双开门
  put(16, 1, T.BOARD); put(17, 1, T.BOARD);
  for (let x = 18; x <= 22; x++) { put(x, 2, T.TABLE); put(x, 3, T.TABLE); }
  [[18,1],[19,1],[20,1],[21,1],[22,1],[18,4],[19,4],[20,4],[21,4],[22,4]].forEach(([x,y]) => put(x, y, T.CHAIR));

  /* 休息区 x26..38, y1..5 */
  put(37, 1, T.COFFEE); put(35, 1, T.WATER); put(26, 1, T.PLANT); put(38, 4, T.PLANT);
  put(29, 2, T.SOFA); put(30, 2, T.SOFA); put(33, 2, T.SOFA); put(34, 2, T.SOFA);
  put(31, 2, T.TABLE); put(32, 2, T.TABLE);

  /* 开放工位区 y8..16 —— 两排工位 */
  const deskCol = [4, 7, 10, 13, 18, 21, 24];
  deskCol.forEach(x => { put(x, 10, T.DESK); put(x, 11, T.CHAIR); });
  [4, 7, 10, 13, 18, 21].forEach(x => { put(x, 13, T.DESK); put(x, 14, T.CHAIR); });
  put(31, 10, T.WATER);                                     // 工位区茶水点
  put(1, 8, T.PLANT); put(38, 8, T.PLANT); put(1, 15, T.PLANT); put(38, 15, T.PLANT);

  /* 中部隔断墙 y17：左通食堂，右通闸机大厅 */
  hline(17, 1, 38, T.WALL);
  put(10, 17, T.FLOOR); put(11, 17, T.FLOOR);
  put(24, 17, T.FLOOR); put(25, 17, T.FLOOR);

  /* 食堂 x1..18, y18..23 */
  vline(19, 18, 23, T.WALL);
  for (let x = 2; x <= 7; x++) { put(x, 18, T.FOOD); put(x, 19, T.COUNTER); }
  [[11,20],[15,20],[11,22],[15,22]].forEach(([x,y]) => put(x, y, T.TABLE));
  LOC.canteenSeats.forEach(s => put(s.x, s.y, T.CHAIR));

  /* 闸机大厅 + 园区门口 x20..38, y18..23 */
  vline(28, 18, 23, T.WALL);
  put(28, 20, T.GATE); put(28, 21, T.GATE);                 // 两条闸机通道
  put(33, 19, T.SIGN);                                      // 班车站牌
}

/* 分区（用于地板配色与判定） */
function zoneAt(x, y) {
  if (y >= 1 && y <= 5 && x >= 1 && x <= 8) return 'boss';
  if (y >= 1 && y <= 5 && x >= 15 && x <= 24) return 'meeting';
  if (y >= 1 && y <= 5 && x >= 26 && x <= 38) return 'lounge';
  if (y >= 18 && y <= 23 && x >= 1 && x <= 18) return 'canteen';
  if (y >= 18 && y <= 23 && x >= 20 && x <= 27) return 'gatehall';
  if (y >= 18 && y <= 23 && x >= 29 && x <= 38) return 'road';
  return 'office';
}
const ZONE_COLOR = {
  office: '#cfc9bd', boss: '#c9b8a3', meeting: '#b7c3c9', lounge: '#c3cdb9',
  canteen: '#d6c9b4', gatehall: '#c2c2c6', road: '#66686d',
};
