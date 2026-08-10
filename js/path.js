'use strict';
/* 网格 BFS 寻路：返回不含起点的路径 [{x,y},...]，不可达返回 null */
function findPath(sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  if (mapIsSolid(tx, ty)) return null;
  const W = G.MW, H = G.MH;
  const prev = new Int32Array(W * H).fill(-1);
  const seen = new Uint8Array(W * H);
  const q = [sy * W + sx];
  seen[sy * W + sx] = 1;
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let head = 0, found = false;
  while (head < q.length) {
    const cur = q[head++];
    const cx = cur % W, cy = (cur / W) | 0;
    if (cx === tx && cy === ty) { found = true; break; }
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx;
      if (seen[ni] || mapIsSolid(nx, ny)) continue;
      seen[ni] = 1; prev[ni] = cur; q.push(ni);
    }
  }
  if (!found) return null;
  const path = [];
  let cur = ty * W + tx;
  while (cur !== sy * W + sx) {
    path.push({ x: cur % W, y: (cur / W) | 0 });
    cur = prev[cur];
    if (cur < 0) return null;
  }
  path.reverse();
  return path;
}

/* 找目标格四周的可走格（用于走到某人身边） */
function adjacentWalkable(x, y) {
  const cand = [[x, y + 1], [x - 1, y], [x + 1, y], [x, y - 1]];
  for (const [nx, ny] of cand) if (!mapIsSolid(nx, ny)) return { x: nx, y: ny };
  return null;
}
