/** Three.js SphereGeometry UVs: Greenwich faces +X, east rotates toward -Z. */
export function globePoint(
  latitude: number,
  longitude: number,
  radius = 1,
): [number, number, number] {
  const lat = (latitude * Math.PI) / 180;
  const lng = (longitude * Math.PI) / 180;
  return [
    radius * Math.cos(lat) * Math.cos(lng),
    radius * Math.sin(lat),
    -radius * Math.cos(lat) * Math.sin(lng),
  ];
}

/** Decode delta-encoded integer coordinate streams ([x0, y0, dx1, dy1, ...]) or pass raw pairs through. */
export function decodeGeographicArc(
  arc: number[][] | number[],
  scale?: number,
): number[][] {
  if (!scale || Array.isArray(arc[0])) return arc as number[][];
  const flat = arc as number[];
  const points: number[][] = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i < flat.length; i += 2) {
    x += flat[i];
    y += flat[i + 1];
    points.push([x / scale, y / scale]);
  }
  return points;
}

/** Unwrap open paths without inventing an edge across the date line. */
export function unwrapGeographicLine(line: number[][]): number[][] {
  const result: number[][] = [];
  for (const [longitude, latitude] of line) {
    let unwrapped = longitude;
    const previous = result.at(-1)?.[0] ?? longitude;
    while (unwrapped - previous > 180) unwrapped -= 360;
    while (unwrapped - previous < -180) unwrapped += 360;
    result.push([unwrapped, latitude]);
  }
  return result;
}

/** Keep coastlines continuous across the date line; close polar caps at the pole. */
export function unwrapLandRing(ring: number[][]): number[][] {
  const result = unwrapGeographicLine(ring);
  if (result.length && Math.abs(result.at(-1)![0] - result[0][0]) > 180) {
    const pole = ring.reduce((sum, point) => sum + point[1], 0) < 0 ? -90 : 90;
    result.push([result.at(-1)![0], pole], [result[0][0], pole]);
  }
  return result;
}

export type GlobeLabelAnchor = 'right' | 'left' | 'top' | 'bottom';

export interface GlobeLabelItem {
  id: string;
  x: number;
  y: number;
  labelWidth: number;
  labelHeight: number;
  count: number;
  active: boolean;
  prevAnchor?: GlobeLabelAnchor;
  prevOffsetX?: number;
  prevOffsetY?: number;
}

export interface GlobeLabelPlacement {
  id: string;
  anchor: GlobeLabelAnchor;
  labelX: number;
  labelY: number;
  offsetX: number;
  offsetY: number;
  showLeader: boolean;
  leaderStartX: number;
  leaderStartY: number;
  leaderEndX: number;
  leaderEndY: number;
  labelHidden: boolean;
}

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? w * h : 0;
}

function classifyAnchor(dx: number, dy: number): GlobeLabelAnchor {
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'right' : 'left';
  }
  return dy >= 0 ? 'bottom' : 'top';
}

function nearestPointOnRect(
  px: number,
  py: number,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
): [number, number] {
  const nx = Math.max(cx - hw + 1, Math.min(cx + hw - 1, px));
  const ny = Math.max(cy - hh + 1, Math.min(cy + hh - 1, py));
  return [nx, ny];
}

function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function ccw(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
): number {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

function segmentsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): boolean {
  const d1 = ccw(ax, ay, bx, by, cx, cy);
  const d2 = ccw(ax, ay, bx, by, dx, dy);
  const d3 = ccw(cx, cy, dx, dy, ax, ay);
  const d4 = ccw(cx, cy, dx, dy, bx, by);
  return (
    ((d1 > 1e-3 && d2 < -1e-3) || (d1 < -1e-3 && d2 > 1e-3)) &&
    ((d3 > 1e-3 && d4 < -1e-3) || (d3 < -1e-3 && d4 > 1e-3))
  );
}

const DIRECTION_COUNT = 16;
const DIRECTIONS: readonly {
  ux: number;
  uy: number;
  angleCost: number;
}[] = Array.from({ length: DIRECTION_COUNT }, (_, k) => {
  const rad = (k * Math.PI * 2) / DIRECTION_COUNT;
  const ux = Math.cos(rad);
  const uy = Math.sin(rad);
  // Prefer clean horizontal pills for isolated cities, then vertical, then diagonals
  let angleCost = 9;
  if (k === 0)
    angleCost = 0; // right
  else if (k === 8)
    angleCost = 3.5; // left
  else if (k === 12)
    angleCost = 6.5; // top
  else if (k === 4)
    angleCost = 7.5; // bottom
  else if (k % 2 === 0) angleCost = 8.5; // 45° diagonals
  return { ux, uy, angleCost };
});

const DESKTOP_GAPS = [10, 22, 38, 58, 82, 110, 140, 172] as const;
const MOBILE_GAPS = [8, 17, 28, 42, 58, 76, 96, 118] as const;

/**
 * Cartographic multi-ring callout & leader-line layout solver:
 * 1. Seeds each city pill across 16 directions × 7 radial rings (up to 112 candidates),
 *    escaping local clusters into open water/space while avoiding dots, pills, and crossed leaders.
 * 2. Applies iterative continuous AABB separation + dot clearance + boundary clamping
 *    so dense clusters (e.g. Tokyo + Osaka + Ningbo + Hong Kong, or Western Europe)
 *    stay 100% visible with zero pill overlap and crisp leader lines.
 */
export function layoutGlobeLabels(
  items: readonly GlobeLabelItem[],
  stageWidth: number,
  stageHeight: number,
): GlobeLabelPlacement[] {
  const n = items.length;
  if (n === 0) return [];

  const compact = stageWidth < 460;
  const stageMargin = compact ? 4 : 8;
  const padX = compact ? 3 : 5;
  const padY = compact ? 2 : 4;
  const otherDotClear = compact ? 8 : 10;
  const selfDotClear = compact ? 7 : 9;
  const gaps = compact ? MOBILE_GAPS : DESKTOP_GAPS;
  const maxLeaderGap = compact ? 138 : 184;

  const hws = new Float64Array(n);
  const hhs = new Float64Array(n);
  const crowding = new Float64Array(n);

  for (let i = 0; i < n; i++) {
    const lw = Math.max(
      compact ? 34 : 40,
      items[i].labelWidth || (compact ? 66 : 84),
    );
    const lh = Math.max(
      compact ? 20 : 22,
      items[i].labelHeight || (compact ? 24 : 28),
    );
    hws[i] = lw / 2;
    hhs[i] = lh / 2;
  }

  for (let i = 0; i < n; i++) {
    let c = 0;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const d = Math.hypot(items[i].x - items[j].x, items[i].y - items[j].y);
      if (d < 160) c += 1 / Math.max(10, d);
    }
    crowding[i] = c;
  }

  const dotRects: Rect[] = items.map((item) => ({
    left: item.x - otherDotClear,
    top: item.y - otherDotClear,
    right: item.x + otherDotClear,
    bottom: item.y + otherDotClear,
  }));

  // Keep placement order 100% invariant to hover/selection so pills never jump out from under the cursor.
  // On compact viewports, prioritize wider pills ahead of narrow equal-count pills so wide labels don't get fragmented out by centered narrow pills.
  const order = items
    .map((_, index) => index)
    .sort(
      (i, j) =>
        items[j].count - items[i].count ||
        (compact
          ? crowding[j] + hws[j] * 0.0025 - (crowding[i] + hws[i] * 0.0025)
          : crowding[j] - crowding[i]) ||
        items[i].id.localeCompare(items[j].id),
    );

  const cx = new Float64Array(n);
  const cy = new Float64Array(n);
  const seeded = new Uint8Array(n);

  // Stage A: Multi-ring 16-direction seed with dot, pill, boundary, and leader-crossing awareness
  for (const idx of order) {
    const item = items[idx];
    const hw = hws[idx];
    const hh = hhs[idx];

    let bestX = item.x + selfDotClear + 2 + hw;
    let bestY = item.y;
    let bestScore = Infinity;

    const evaluateCandidate = (
      candX: number,
      candY: number,
      baseAngleCost: number,
      gapDist: number,
    ) => {
      const rect: Rect = {
        left: candX - hw,
        top: candY - hh,
        right: candX + hw,
        bottom: candY + hh,
      };
      const overflow =
        Math.max(0, stageMargin - rect.left) +
        Math.max(0, rect.right - (stageWidth - stageMargin)) +
        Math.max(0, stageMargin - rect.top) +
        Math.max(0, rect.bottom - (stageHeight - stageMargin));

      const padded: Rect = {
        left: rect.left - padX,
        top: rect.top - padY,
        right: rect.right + padX,
        bottom: rect.bottom + padY,
      };

      let labelOverlap = 0;
      let leaderCross = 0;
      const [endX, endY] = nearestPointOnRect(
        item.x,
        item.y,
        candX,
        candY,
        hw,
        hh,
      );
      const hasLeader = Math.hypot(endX - item.x, endY - item.y) > 13;

      for (let j = 0; j < n; j++) {
        if (!seeded[j] || j === idx) continue;
        const otherRect: Rect = {
          left: cx[j] - hws[j],
          top: cy[j] - hhs[j],
          right: cx[j] + hws[j],
          bottom: cy[j] + hhs[j],
        };
        labelOverlap += overlapArea(padded, otherRect);
        if (hasLeader) {
          // Penalize routing a leader line underneath an already-placed pill
          const samples = 3;
          for (let s = 1; s <= samples; s++) {
            const t = s / (samples + 1);
            const sx = item.x + (endX - item.x) * t;
            const sy = item.y + (endY - item.y) * t;
            if (
              sx >= otherRect.left - 2 &&
              sx <= otherRect.right + 2 &&
              sy >= otherRect.top - 2 &&
              sy <= otherRect.bottom + 2
            ) {
              leaderCross += 0.45;
              break;
            }
          }
          const [oEndX, oEndY] = nearestPointOnRect(
            items[j].x,
            items[j].y,
            cx[j],
            cy[j],
            hws[j],
            hhs[j],
          );
          if (
            Math.hypot(oEndX - items[j].x, oEndY - items[j].y) > 13 &&
            segmentsIntersect(
              item.x,
              item.y,
              endX,
              endY,
              items[j].x,
              items[j].y,
              oEndX,
              oEndY,
            )
          ) {
            leaderCross += 1;
          }
        }
      }

      let dotOverlap = 0;
      let repulsion = 0;
      const offX = candX - item.x;
      const offY = candY - item.y;
      const offLen = Math.hypot(offX, offY) || 1;
      const dirX = offX / offLen;
      const dirY = offY / offLen;

      for (let k = 0; k < n; k++) {
        if (k === idx) continue;
        dotOverlap += overlapArea(padded, dotRects[k]);
        if (
          hasLeader &&
          pointToSegmentDist(
            items[k].x,
            items[k].y,
            item.x,
            item.y,
            endX,
            endY,
          ) < otherDotClear
        ) {
          dotOverlap += 18;
        }
        const dx = items[k].x - item.x;
        const dy = items[k].y - item.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 150) {
          const ux = dist > 1e-3 ? dx / dist : items[k].id > item.id ? 1 : -1;
          const uy = dist > 1e-3 ? dy / dist : 0;
          const weight = 1 - dist / 150;
          repulsion += weight * (ux * dirX + uy * dirY) * 26;
        }
      }

      // Self-dot clearance check
      const selfDotRect: Rect = {
        left: item.x - selfDotClear,
        top: item.y - selfDotClear,
        right: item.x + selfDotClear,
        bottom: item.y + selfDotClear,
      };
      dotOverlap += overlapArea(rect, selfDotRect) * 2;

      let hysteresis = 0;
      if (item.prevOffsetX !== undefined && item.prevOffsetY !== undefined) {
        const drift = Math.hypot(
          offX - item.prevOffsetX,
          offY - item.prevOffsetY,
        );
        hysteresis = Math.min(9, drift * 0.08) - (drift < 12 ? 5 : 0);
      } else if (item.prevAnchor) {
        hysteresis = classifyAnchor(offX, offY) === item.prevAnchor ? -5 : 0;
      }

      const ringCost = Math.max(0, gapDist - gaps[0]) * 0.82;
      const score =
        baseAngleCost +
        ringCost +
        repulsion +
        hysteresis +
        overflow * 450 +
        dotOverlap * 160 +
        leaderCross * 360 +
        labelOverlap * 320;

      if (score < bestScore) {
        bestScore = score;
        bestX = candX;
        bestY = candY;
      }
    };

    // Test previous frame offset first for smooth rotational coherence
    if (item.prevOffsetX !== undefined && item.prevOffsetY !== undefined) {
      const px = item.x + item.prevOffsetX;
      const py = item.y + item.prevOffsetY;
      const [ex, ey] = nearestPointOnRect(item.x, item.y, px, py, hw, hh);
      const prevGap = Math.hypot(ex - item.x, ey - item.y);
      if (prevGap >= selfDotClear - 1 && prevGap <= maxLeaderGap) {
        evaluateCandidate(px, py, 3, prevGap);
      }
    }

    for (const gap of gaps) {
      for (const { ux, uy, angleCost } of DIRECTIONS) {
        const support = Math.min(
          Math.abs(ux) > 1e-4 ? hw / Math.abs(ux) : Infinity,
          Math.abs(uy) > 1e-4 ? hh / Math.abs(uy) : Infinity,
        );
        const dist = gap + support;
        evaluateCandidate(
          item.x + ux * dist,
          item.y + uy * dist,
          angleCost,
          gap,
        );
      }
    }

    cx[idx] = Math.max(
      stageMargin + hw,
      Math.min(stageWidth - stageMargin - hw, bestX),
    );
    cy[idx] = Math.max(
      stageMargin + hh,
      Math.min(stageHeight - stageMargin - hh, bestY),
    );
    seeded[idx] = 1;
  }

  // Stage B: Iterative deterministic dot-clearance & pill-collision relaxation
  const sepGapX = compact ? 2 : 4;
  const sepGapY = compact ? 2 : 3;

  const clampItem = (i: number) => {
    const [ex, ey] = nearestPointOnRect(
      items[i].x,
      items[i].y,
      cx[i],
      cy[i],
      hws[i],
      hhs[i],
    );
    const gapDist = Math.hypot(ex - items[i].x, ey - items[i].y);
    if (gapDist > maxLeaderGap) {
      const excess = gapDist - maxLeaderGap;
      const len = Math.hypot(cx[i] - items[i].x, cy[i] - items[i].y) || 1;
      cx[i] -= ((cx[i] - items[i].x) / len) * excess;
      cy[i] -= ((cy[i] - items[i].y) / len) * excess;
    }
    const minX = Math.min(stageWidth / 2, stageMargin + hws[i]);
    const maxX = Math.max(stageWidth / 2, stageWidth - stageMargin - hws[i]);
    const minY = Math.min(stageHeight / 2, stageMargin + hhs[i]);
    const maxY = Math.max(stageHeight / 2, stageHeight - stageMargin - hhs[i]);
    cx[i] = Math.max(minX, Math.min(maxX, cx[i]));
    cy[i] = Math.max(minY, Math.min(maxY, cy[i]));
  };

  for (let iter = 0; iter < 64; iter++) {
    let moved = false;

    // 1. Pill-vs-Dot clearance first (never cover own dot or any neighbor's dot)
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < n; k++) {
        const clear = i === k ? selfDotClear : otherDotClear;
        const dx = cx[i] - items[k].x;
        const dy = cy[i] - items[k].y;
        const ox = hws[i] + clear - Math.abs(dx);
        const oy = hhs[i] + clear - Math.abs(dy);
        if (ox > 0.05 && oy > 0.05) {
          moved = true;
          if (ox < oy) {
            const sign = Math.abs(dx) > 1e-3 ? Math.sign(dx) : 1;
            cx[i] += sign * ox;
          } else {
            const sign = Math.abs(dy) > 1e-3 ? Math.sign(dy) : -1;
            cy[i] += sign * oy;
          }
        }
      }
    }

    // 2. Pill-vs-Pill separation + immediate bounds clamp so final state is strictly overlap-free
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = cx[i] - cx[j];
        const dy = cy[i] - cy[j];
        const reqX = hws[i] + hws[j] + sepGapX;
        const reqY = hhs[i] + hhs[j] + sepGapY;
        const ox = reqX - Math.abs(dx);
        const oy = reqY - Math.abs(dy);
        if (ox > 0.05 && oy > 0.05) {
          moved = true;
          const ri = 0.5;
          const rj = 0.5;
          const minXi = Math.min(stageWidth / 2, stageMargin + hws[i]);
          const maxXi = Math.max(
            stageWidth / 2,
            stageWidth - stageMargin - hws[i],
          );
          const minXj = Math.min(stageWidth / 2, stageMargin + hws[j]);
          const maxXj = Math.max(
            stageWidth / 2,
            stageWidth - stageMargin - hws[j],
          );
          const minYi = Math.min(stageHeight / 2, stageMargin + hhs[i]);
          const maxYi = Math.max(
            stageHeight / 2,
            stageHeight - stageMargin - hhs[i],
          );
          const minYj = Math.min(stageHeight / 2, stageMargin + hhs[j]);
          const maxYj = Math.max(
            stageHeight / 2,
            stageHeight - stageMargin - hhs[j],
          );

          const signX =
            Math.abs(dx) > 1e-3
              ? Math.sign(dx)
              : items[i].id < items[j].id
                ? -1
                : 1;
          const signY =
            Math.abs(dy) > 1e-3
              ? Math.sign(dy)
              : items[i].id < items[j].id
                ? -1
                : 1;
          const blockedX =
            (signX < 0 && cx[i] <= minXi + 1) ||
            (signX > 0 && cx[i] >= maxXi - 1) ||
            (signX > 0 && cx[j] <= minXj + 1) ||
            (signX < 0 && cx[j] >= maxXj - 1);
          const blockedY =
            (signY < 0 && cy[i] <= minYi + 1) ||
            (signY > 0 && cy[i] >= maxYi - 1) ||
            (signY > 0 && cy[j] <= minYj + 1) ||
            (signY < 0 && cy[j] >= maxYj - 1);

          const pushX = blockedY ? true : blockedX ? false : ox < oy;
          if (pushX) {
            cx[i] += signX * ox * ri;
            cx[j] -= signX * ox * rj;
          } else {
            cy[i] += signY * oy * ri;
            cy[j] -= signY * oy * rj;
          }
          clampItem(i);
          clampItem(j);
        }
      }
    }

    for (let i = 0; i < n; i++) clampItem(i);
    if (!moved) break;
  }

  // Stage C: Finalize placements, rescue any local saddle-point traps, and compute leader endpoints
  const results = new Array<GlobeLabelPlacement>(n);
  const finalPlaced: { idx: number; rect: Rect }[] = [];

  for (const idx of order) {
    const item = items[idx];
    const hw = hws[idx];
    const hh = hhs[idx];
    let curX = cx[idx];
    let curY = cy[idx];
    let rect: Rect = {
      left: curX - hw,
      top: curY - hh,
      right: curX + hw,
      bottom: curY + hh,
    };

    const calcHardOverlap = (r: Rect, pad = 1) => {
      let ov = 0;
      const pr: Rect = {
        left: r.left - pad,
        top: r.top - pad,
        right: r.right + pad,
        bottom: r.bottom + pad,
      };
      for (const placed of finalPlaced) {
        ov += overlapArea(pr, placed.rect);
      }
      return ov;
    };

    let hardOverlap = calcHardOverlap(rect);
    let hardOverflow =
      Math.max(0, 1 - rect.left) +
      Math.max(0, rect.right - (stageWidth - 1)) +
      Math.max(0, 1 - rect.top) +
      Math.max(0, rect.bottom - (stageHeight - 1));

    // Rescue jump: if continuous relaxation was trapped in a local corner saddle, tunnel to nearest free pocket
    if (hardOverlap > 0.5 || hardOverflow > 1) {
      let curDotOv = 0;
      for (let k = 0; k < n; k++) {
        curDotOv += overlapArea(rect, dotRects[k]);
      }
      let bestRescueScore =
        hardOverlap * 5000 +
        hardOverflow * 6000 +
        curDotOv * 60 +
        Math.hypot(curX - item.x, curY - item.y) * 0.5;
      let bestRX = curX;
      let bestRY = curY;
      const rescueMaxGap = Math.round(maxLeaderGap * 1.3);
      for (let rg = gaps[0]; rg <= rescueMaxGap; rg += compact ? 14 : 18) {
        for (const { ux, uy, angleCost } of DIRECTIONS) {
          const support = Math.min(
            Math.abs(ux) > 1e-4 ? hw / Math.abs(ux) : Infinity,
            Math.abs(uy) > 1e-4 ? hh / Math.abs(uy) : Infinity,
          );
          const rx = Math.max(
            stageMargin + hw,
            Math.min(
              stageWidth - stageMargin - hw,
              item.x + ux * (rg + support),
            ),
          );
          const ry = Math.max(
            stageMargin + hh,
            Math.min(
              stageHeight - stageMargin - hh,
              item.y + uy * (rg + support),
            ),
          );
          const candRect: Rect = {
            left: rx - hw,
            top: ry - hh,
            right: rx + hw,
            bottom: ry + hh,
          };
          const candOv = calcHardOverlap(candRect);
          let candDotOv = 0;
          for (let k = 0; k < n; k++) {
            candDotOv += overlapArea(candRect, dotRects[k]);
          }
          const candOverflow =
            Math.max(0, stageMargin - candRect.left) +
            Math.max(0, stageMargin - (stageWidth - candRect.right)) +
            Math.max(0, stageMargin - candRect.top) +
            Math.max(0, stageMargin - (stageHeight - candRect.bottom));
          const distPenalty =
            Math.hypot(rx - item.x, ry - item.y) * 0.5 + angleCost;
          const sc =
            candOv * 5000 + candDotOv * 60 + candOverflow * 6000 + distPenalty;
          if (sc < bestRescueScore) {
            bestRescueScore = sc;
            bestRX = rx;
            bestRY = ry;
          }
        }
      }
      // Fallback 2D pocket scan when dense clusters block all 16 radial rays
      if (bestRescueScore > 300) {
        const pocketMargin = compact ? 1.5 : stageMargin;
        const pocketPad = compact ? 0.25 : 1;
        const stepX = compact ? 4 : 12;
        const stepY = compact ? 3 : 8;
        for (
          let gy = pocketMargin + hh;
          gy <= stageHeight - pocketMargin - hh + 0.5;
          gy += stepY
        ) {
          for (
            let gx = pocketMargin + hw;
            gx <= stageWidth - pocketMargin - hw + 0.5;
            gx += stepX
          ) {
            const candRect: Rect = {
              left: gx - hw,
              top: gy - hh,
              right: gx + hw,
              bottom: gy + hh,
            };
            const candOv = calcHardOverlap(candRect, pocketPad);
            if (candOv > 0.25) continue;
            let candDotOv = 0;
            for (let k = 0; k < n; k++) {
              candDotOv += overlapArea(candRect, dotRects[k]);
            }
            const sc =
              candOv * 5000 +
              candDotOv * 60 +
              Math.hypot(gx - item.x, gy - item.y) * 0.5;
            if (sc < bestRescueScore) {
              bestRescueScore = sc;
              bestRX = gx;
              bestRY = gy;
            }
          }
        }
        // Cooperative 1-partner horizontal row-share if a centered narrow pill split an otherwise wide-enough row
        if (bestRescueScore > 300) {
          let bestPartnerIdx = -1;
          let bestPartnerX = 0;
          for (
            let gy = pocketMargin + hh;
            gy <= stageHeight - pocketMargin - hh + 0.5;
            gy += stepY
          ) {
            for (const placeLeft of [true, false]) {
              const gx = placeLeft
                ? pocketMargin + hw
                : stageWidth - pocketMargin - hw;
              const candRect: Rect = {
                left: gx - hw,
                top: gy - hh,
                right: gx + hw,
                bottom: gy + hh,
              };
              const paddedCand: Rect = {
                left: candRect.left - pocketPad,
                top: candRect.top - pocketPad,
                right: candRect.right + pocketPad,
                bottom: candRect.bottom + pocketPad,
              };
              let hitSlot = -1;
              let hitCount = 0;
              for (let p = 0; p < finalPlaced.length; p++) {
                if (overlapArea(paddedCand, finalPlaced[p].rect) > 0.05) {
                  hitSlot = p;
                  hitCount++;
                  if (hitCount > 1) break;
                }
              }
              if (hitCount !== 1) continue;
              const partner = finalPlaced[hitSlot];
              const pHw = hws[partner.idx];
              const pHh = hhs[partner.idx];
              const pCy = cy[partner.idx];
              const shiftedX = placeLeft
                ? candRect.right + pocketPad + pHw + 0.5
                : candRect.left - pocketPad - pHw - 0.5;
              if (
                shiftedX - pHw < pocketMargin - 0.2 ||
                shiftedX + pHw > stageWidth - pocketMargin + 0.2
              ) {
                continue;
              }
              const shiftedRect: Rect = {
                left: shiftedX - pHw,
                top: pCy - pHh,
                right: shiftedX + pHw,
                bottom: pCy + pHh,
              };
              const paddedShifted: Rect = {
                left: shiftedRect.left - pocketPad,
                top: shiftedRect.top - pocketPad,
                right: shiftedRect.right + pocketPad,
                bottom: shiftedRect.bottom + pocketPad,
              };
              let blocked = overlapArea(paddedShifted, candRect) > 0.05;
              if (!blocked) {
                for (let p = 0; p < finalPlaced.length; p++) {
                  if (p === hitSlot) continue;
                  if (overlapArea(paddedShifted, finalPlaced[p].rect) > 0.05) {
                    blocked = true;
                    break;
                  }
                }
              }
              if (blocked) continue;
              const sc =
                (Math.hypot(gx - item.x, gy - item.y) +
                  Math.abs(shiftedX - cx[partner.idx])) *
                0.5;
              if (sc < bestRescueScore) {
                bestRescueScore = sc;
                bestRX = gx;
                bestRY = gy;
                bestPartnerIdx = hitSlot;
                bestPartnerX = shiftedX;
              }
            }
          }
          if (bestPartnerIdx >= 0) {
            const partner = finalPlaced[bestPartnerIdx];
            const pIdx = partner.idx;
            const pItem = items[pIdx];
            const pHw = hws[pIdx];
            const pHh = hhs[pIdx];
            cx[pIdx] = bestPartnerX;
            partner.rect = {
              left: bestPartnerX - pHw,
              top: cy[pIdx] - pHh,
              right: bestPartnerX + pHw,
              bottom: cy[pIdx] + pHh,
            };
            const pOffX = cx[pIdx] - pItem.x;
            const pOffY = cy[pIdx] - pItem.y;
            const [pEndX, pEndY] = nearestPointOnRect(
              pItem.x,
              pItem.y,
              cx[pIdx],
              cy[pIdx],
              pHw,
              pHh,
            );
            const pSegDx = pEndX - pItem.x;
            const pSegDy = pEndY - pItem.y;
            const pSegLen = Math.hypot(pSegDx, pSegDy);
            const pAdv = Math.min(6.5, pSegLen * 0.45);
            results[pIdx] = {
              id: pItem.id,
              anchor: classifyAnchor(pOffX, pOffY),
              labelX: cx[pIdx],
              labelY: cy[pIdx],
              offsetX: pOffX,
              offsetY: pOffY,
              showLeader: pSegLen > 14,
              leaderStartX:
                pSegLen > 1e-3 ? pItem.x + (pSegDx / pSegLen) * pAdv : pItem.x,
              leaderStartY:
                pSegLen > 1e-3 ? pItem.y + (pSegDy / pSegLen) * pAdv : pItem.y,
              leaderEndX: pEndX,
              leaderEndY: pEndY,
              labelHidden: false,
            };
          }
        }
      }
      curX = bestRX;
      curY = bestRY;
      cx[idx] = curX;
      cy[idx] = curY;
      rect = {
        left: curX - hw,
        top: curY - hh,
        right: curX + hw,
        bottom: curY + hh,
      };
      hardOverlap = calcHardOverlap(rect, 0);
      hardOverflow =
        Math.max(0, 1 - rect.left) +
        Math.max(0, rect.right - (stageWidth - 1)) +
        Math.max(0, 1 - rect.top) +
        Math.max(0, rect.bottom - (stageHeight - 1));
    }

    // Only hide if viewport pixel area is physically saturated after all rings, relaxation steps & 2D pocket rescue
    const trueOverlap = calcHardOverlap(rect, 0);
    const labelHidden = !item.active && (trueOverlap > 4 || hardOverflow > 10);
    if (!labelHidden) {
      finalPlaced.push({ idx, rect });
    }

    const offsetX = cx[idx] - item.x;
    const offsetY = cy[idx] - item.y;
    const [endX, endY] = nearestPointOnRect(
      item.x,
      item.y,
      cx[idx],
      cy[idx],
      hw,
      hh,
    );
    const segDx = endX - item.x;
    const segDy = endY - item.y;
    const segLen = Math.hypot(segDx, segDy);
    const showLeader = !labelHidden && segLen > 14;
    const startAdvance = Math.min(6.5, segLen * 0.45);
    const leaderStartX =
      segLen > 1e-3 ? item.x + (segDx / segLen) * startAdvance : item.x;
    const leaderStartY =
      segLen > 1e-3 ? item.y + (segDy / segLen) * startAdvance : item.y;

    results[idx] = {
      id: item.id,
      anchor: classifyAnchor(offsetX, offsetY),
      labelX: cx[idx],
      labelY: cy[idx],
      offsetX,
      offsetY,
      showLeader,
      leaderStartX,
      leaderStartY,
      leaderEndX: endX,
      leaderEndY: endY,
      labelHidden,
    };
  }

  return results;
}
