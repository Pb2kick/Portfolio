// Contact Band — Authentic Overwatch 3D Shimada Spirit Dragons (Splash-Screen Engine)
// Uses the exact sculpted carved-jade / Dragonstrike-sapphire 3D dragon engine from dragon3d.js
// (zero legs, crisp sculpted Overwatch skull, jaws, swept crests, volumetric chi ribbons & embers).
//
// • ONLY ONE dragon appears at a time, exclusively for the active engagement tab:
//     - OJT / Internship tab -> Genji's Emerald Dragon on the LEFT half, sweeping from top-left
//       in a fluid Japanese Unryū-zu S-and-crown arch that curls smoothly overhead to gaze down-left
//       directly at the OJT contents.
//     - Freelance tab        -> Hanzo's Dragonstrike Sapphire Dragon on the RIGHT half, coiling
//       majestically over the roof, behind the right flank, and beneath .cta-console facing LEFT.
// • Pure, continuous cursor-following gaze (zero abrupt button-hover snapping), subtle ambient chi
//   pulses & border rim-kisses, plus a dramatic spirit-ember summon swap when switching OJT <-> Freelance.
window.createContactDragons = function createContactDragons(section, initialMode) {
  const backCanvas = section ? section.querySelector('[data-cta-dragon-back]') : null;
  const frontCanvas = section ? section.querySelector('[data-cta-dragon-front]') : null;
  const mainEl = section ? section.querySelector('.cta-main') : null;
  const boxEl = section ? section.querySelector('[data-cta-panel-box]') : null;
  if (!backCanvas || !frontCanvas || !mainEl || !boxEl) return null;

  const bctx = backCanvas.getContext('2d');
  const fctx = frontCanvas.getContext('2d');
  if (!bctx || !fctx) return null;

  const TAU = Math.PI * 2;
  const HALF_H_AT_Z0 = 9.2 * Math.tan((42 * Math.PI) / 360);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;

  const copyEl = section.querySelector('.cta-copy');
  const ojtPillEl = section.querySelector('[data-cta-switch="internship"]');
  const tagsListEl = section.querySelector('.cta-scopes--ojt .cta-scopes-list');
  const briefBtnEl = section.querySelector('[data-cta-brief-launch]');

  let W = 1440, H = 680, dpr = 1;
  let isStacked = false;
  let ui = {
    main: { l: 64, t: 150, r: 680, b: 540, w: 616, h: 390 },
    box: { l: 890, t: 150, r: 1376, b: 635, w: 486, h: 485 },
    copy: { l: 490, t: 295, r: 585, b: 335, w: 95, h: 40 },
    ojtPill: { l: 64, t: 54, r: 265, b: 92, w: 201, h: 38 },
    tags: { l: 64, t: 492, r: 640, b: 530, w: 576, h: 38 },
    brief: { l: 916, t: 510, r: 1350, b: 562, w: 434, h: 52 },
  };

  let targetTrack = initialMode === 'freelance' ? 'freelance' : 'internship';
  let activeTrack = targetTrack;
  let swapState = 'in'; // 'idle' | 'out' | 'in'
  let swapAlpha = reduceMotion ? 1.0 : 0.0;
  let pulseBoost = 0;
  let nodVel = 0, nodPos = 0;
  // Two-stage organic cursor tracking: head leads responsively, neck/upper coil follows through!
  let ptrPxX = 0, ptrPxY = 0, ptrInside = false, ptrInit = false;
  let gazeHeadX = 0, gazeHeadY = 0;
  let gazeNeckX = 0, gazeNeckY = 0;
  let cursorWeight = 0;
  let inView = false, raf = 0, lastMs = 0;
  let dragon3d = null;

  // Ambient foreground spirit sparks & soft painted mist particles
  const foreSparks = [];
  for (let i = 0; i < 28; i++) {
    foreSparks.push({
      u: Math.random() * 0.92,
      ox: (Math.random() - 0.5) * 58,
      oy: (Math.random() - 0.5) * 42,
      vy: 14 + Math.random() * 26,
      age: Math.random() * 2.2,
      life: 1.1 + Math.random() * 1.6,
      r: 1.0 + Math.random() * 2.2,
      phase: Math.random() * TAU,
    });
  }

  function relRect(el, sr, fallback) {
    if (!el) return fallback;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return fallback;
    return { l: r.left - sr.left, t: r.top - sr.top, r: r.right - sr.left, b: r.bottom - sr.top, w: r.width, h: r.height };
  }

  function measure() {
    const sr = section.getBoundingClientRect();
    if (sr.width < 32 || sr.height < 32) return;
    W = Math.round(sr.width);
    H = Math.round(sr.height);
    isStacked = window.innerWidth <= 1023;
    const isMob = !finePointer || window.innerWidth <= 760;
    dpr = Math.min(devicePixelRatio || 1, isMob ? 1.25 : 1.5);
    [backCanvas, frontCanvas].forEach((c) => {
      c.width = Math.max(1, Math.round(W * dpr));
      c.height = Math.max(1, Math.round(H * dpr));
    });
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ui.main = relRect(mainEl, sr, ui.main);
    ui.box = relRect(boxEl, sr, ui.box);
    ui.copy = relRect(copyEl, sr, ui.copy);
    ui.ojtPill = relRect(ojtPillEl, sr, ui.ojtPill);
    ui.tags = relRect(tagsListEl, sr, ui.tags);
    const br = briefBtnEl ? briefBtnEl.getBoundingClientRect() : null;
    if (br && br.width > 20 && br.height > 20) {
      ui.brief = { l: br.left - sr.left, t: br.top - sr.top, r: br.right - sr.left, b: br.bottom - sr.top, w: br.width, h: br.height };
    } else {
      ui.brief = { l: ui.box.l + 24, t: ui.box.b - 116, r: ui.box.r - 24, b: ui.box.b - 64, w: ui.box.w - 48, h: 52 };
    }
    if (dragon3d) dragon3d.resize(W, H, dpr);
  }

  function pxToWorld(px, py, z) {
    const aspect = W / Math.max(1, H);
    const k = (9.2 - z) / 9.2;
    return {
      x: ((px / W - 0.5) * 2 * HALF_H_AT_Z0 * aspect) * k,
      y: ((0.5 - py / H) * 2 * HALF_H_AT_Z0) * k,
      z,
    };
  }

  // Centripetal Catmull-Rom (alpha = 0.5) + arc-length uniform resampler:
  // Mathematically cusp-free, overshoot-free, and guarantees constant scale ring spacing across every bend!
  const ARC_SAMPLES = 160;
  function centripetalCR(p0, p1, p2, p3, s) {
    const d01 = Math.hypot(p1.x - p0.x, p1.y - p0.y, (p1.z - p0.z) * 60);
    const d12 = Math.hypot(p2.x - p1.x, p2.y - p1.y, (p2.z - p1.z) * 60);
    const d23 = Math.hypot(p3.x - p2.x, p3.y - p2.y, (p3.z - p2.z) * 60);
    const t0 = 0;
    const t1 = t0 + Math.sqrt(Math.max(1e-3, d01));
    const t2 = t1 + Math.sqrt(Math.max(1e-3, d12));
    const t3 = t2 + Math.sqrt(Math.max(1e-3, d23));
    const t = t1 + (t2 - t1) * s;
    const blend = (a, b, ta, tb) => {
      const k = (t - ta) / Math.max(1e-5, tb - ta);
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
    };
    const a1 = blend(p0, p1, t0, t1);
    const a2 = blend(p1, p2, t1, t2);
    const a3 = blend(p2, p3, t2, t3);
    const b1 = blend(a1, a2, t0, t2);
    const b2 = blend(a2, a3, t1, t3);
    return blend(b1, b2, t1, t2);
  }

  function buildArcSpline(ctrl) {
    const n = ctrl.length - 1;
    // Extrapolated phantom endpoints keep start/end tangents crisp with zero end-flattening
    const pStart = {
      x: 2 * ctrl[0].x - ctrl[1].x,
      y: 2 * ctrl[0].y - ctrl[1].y,
      z: 2 * ctrl[0].z - ctrl[1].z,
    };
    const pEnd = {
      x: 2 * ctrl[n].x - ctrl[n - 1].x,
      y: 2 * ctrl[n].y - ctrl[n - 1].y,
      z: 2 * ctrl[n].z - ctrl[n - 1].z,
    };
    const pts = new Array(ARC_SAMPLES + 1);
    const cum = new Float32Array(ARC_SAMPLES + 1);
    let total = 0;
    for (let k = 0; k <= ARC_SAMPLES; k++) {
      const u = k / ARC_SAMPLES;
      const f = u * n;
      const i1 = Math.min(n - 1, Math.floor(f));
      const s = f - i1;
      const p0 = i1 === 0 ? pStart : ctrl[i1 - 1];
      const p1 = ctrl[i1];
      const p2 = ctrl[i1 + 1];
      const p3 = i1 + 2 > n ? pEnd : ctrl[i1 + 2];
      const pt = centripetalCR(p0, p1, p2, p3, s);
      pts[k] = pt;
      if (k > 0) {
        const prev = pts[k - 1];
        total += Math.hypot(pt.x - prev.x, pt.y - prev.y, (pt.z - prev.z) * 60);
      }
      cum[k] = total;
    }
    const safeTotal = Math.max(1e-4, total);
    return function sample(u) {
      const target = clamp(u, 0, 1) * safeTotal;
      let lo = 0, hi = ARC_SAMPLES;
      while (lo < hi - 1) {
        const mid = (lo + hi) >> 1;
        if (cum[mid] < target) lo = mid; else hi = mid;
      }
      const span = Math.max(1e-5, cum[hi] - cum[lo]);
      const frac = clamp((target - cum[lo]) / span, 0, 1);
      const a = pts[lo], b = pts[hi];
      return {
        x: a.x + (b.x - a.x) * frac,
        y: a.y + (b.y - a.y) * frac,
        z: a.z + (b.z - a.z) * frac,
      };
    };
  }

  // =========================================================================
  // FULL-RANGE ARTICULATED HEAD + CERVICAL S-NECK IK RIG
  // Removes all hard neck limits: as your cursor sweeps anywhere across the
  // entire viewport (left, right, top, bottom), the head leads smoothly while
  // the upper neck (P1) and crest (P2) organically S-flex and advance in Z so
  // the dragon can turn all the way around without ever kinking or clipping!
  // =========================================================================
  function computeArticulatedRig(baseHeadX, baseHeadY, baseDir, scaleK, opts) {
    const neckSide = opts.neckSide || 1; // +1: neck arrives from right; -1: neck arrives from left
    const reachScale = opts.reachScale !== undefined ? opts.reachScale : 1.0;
    const zFocus = (opts.zFocus || 285) * scaleK;

    let gx = baseDir[0];
    let gy = baseDir[1] - nodPos * 0.08;
    let gz = baseDir[2];
    let p0dx = 0, p0dy = 0, p0dz = 0;
    let p1dx = 0, p1dy = 0, p1dz = 0;
    let p2dx = 0, p2dy = 0, p2dz = 0;
    let rollX = 0;

    if (cursorWeight > 0.002) {
      // 1) Head leads smoothly toward cursor (full 360° viewport reach, zero hard X wall!)
      const dxH = gazeHeadX - baseHeadX;
      const dyH = baseHeadY - gazeHeadY; // screen Y down -> world Y up
      const lenH = Math.hypot(dxH, dyH, zFocus) || 1;
      const tx = dxH / lenH;
      const ty = dyH / lenH;
      const tz = zFocus / lenH;

      gx = lerp(baseDir[0], tx, 0.95 * cursorWeight);
      gy = clamp(lerp(baseDir[1], ty, 0.92 * cursorWeight) - nodPos * 0.08, -0.78, 0.78);
      gz = lerp(baseDir[2], Math.max(0.24, tz), 0.74 * cursorWeight);

      // 2) Muscular neck & upper coil follow through slightly behind the head
      const dxN = gazeNeckX - baseHeadX;
      const dyN = baseHeadY - gazeNeckY;
      const lenN = Math.hypot(dxN, dyN, zFocus) || 1;
      const nx = (dxN / lenN) * cursorWeight;
      const ny = (dyN / lenN) * cursorWeight;

      // Smooth 0..1 curve when the dragon turns back toward the side its neck arrives from
      const lookBack = smoothstep(-0.22, 0.78, nx * neckSide);
      const lookFwd = smoothstep(0.12, 0.85, -nx * neckSide);
      const centerProx = (1 - Math.min(1, Math.abs(nx))) * cursorWeight;

      // Head (P0): leans curiously toward cursor & glides forward in Z during cross-body turns
      p0dx = (nx * 44 - lookFwd * neckSide * 10) * scaleK * reachScale;
      p0dy = -ny * 36 * scaleK * reachScale;
      p0dz = (lookBack * (opts.headZBoost || 0.54) + centerProx * 0.16) * reachScale;

      // Upper neck (P1): smoothly S-flexes behind & above P0 so cervical tangent rotates WITH the head!
      const p1BackShiftX = opts.p1BackX !== undefined ? opts.p1BackX : 114;
      const p1BackShiftY = opts.p1BackY !== undefined ? opts.p1BackY : 40;
      const p1BackShiftZ = opts.p1BackZ !== undefined ? opts.p1BackZ : 0.34;
      p1dx = (-neckSide * lookBack * p1BackShiftX + nx * 16) * scaleK * reachScale;
      p1dy = (-ny * 18 - lookBack * p1BackShiftY) * scaleK * reachScale;
      p1dz = -lookBack * p1BackShiftZ * reachScale;

      // Upper crest (P2): gentle serpentine torso weight-shift for living follow-through
      p2dx = (-neckSide * lookBack * (opts.p2BackX !== undefined ? opts.p2BackX : 32) + nx * 16) * scaleK * reachScale;
      p2dy = (-ny * 14 - lookBack * (opts.p2BackY !== undefined ? opts.p2BackY : 12)) * scaleK * reachScale;
      p2dz = -lookBack * (opts.p2BackZ !== undefined ? opts.p2BackZ : 0.12) * reachScale;

      // Subtle predatory head-tilt roll on diagonal tracking
      rollX = clamp(-nx * ny * 0.28 - lookBack * neckSide * 0.08, -0.24, 0.24);
    }

    return {
      headDir: [gx, gy, gz],
      up: [rollX, 1.0, 0.12],
      p0: { x: p0dx, y: p0dy, z: p0dz },
      p1: { x: p1dx, y: p1dy, z: p1dz },
      p2: { x: p2dx, y: p2dy, z: p2dz },
    };
  }

  function ensureDragon3D() {
    if (dragon3d || !window.createSpiritDragon3D) return dragon3d;
    dragon3d = window.createSpiritDragon3D();
    if (dragon3d) dragon3d.resize(W, H, dpr);
    return dragon3d;
  }

  // =========================================================================
  // GRACEFUL SERPENTINE POSES (JAPANESE UNRYŪ-ZU CALLIGRAPHY + KEN'S SKETCH)
  // • Genji (OJT, LEFT half): enters softly from top-left, glides down the
  //   left margin, scoops around the lower-left above the role tags, rises
  //   across the background into a sweeping top-center crown arch, and curls
  //   gracefully inward to gaze down-left directly at the OJT contents!
  // • Hanzo (Freelance, RIGHT half): coils gracefully over the roof, down the
  //   right flank, behind & beneath .cta-console, gazing left!
  // =========================================================================
  function getDragonConfig(track, tSec) {
    const isBlue = track === 'freelance';
    const breathe = Math.sin(tSec * 1.45);
    const sway = Math.sin(tSec * 0.88 + 0.5);
    const wave = Math.sin(tSec * 1.72);
    const nod = nodPos * 9;
    const reveal = smoothstep(0, 1, swapAlpha);
    const driftIn = (1 - reveal) * 28;

    // --- MOBILE / TABLET STACKED LAYOUT (<= 1023px) ---
    if (isStacked) {
      const scaleK = clamp(W / 400, 0.72, 1.04);
      if (!isBlue) {
        // Genji (OJT) — sleek left-to-right crown above .cta-console gazing down-right at the OJT card
        const headX = clamp(ui.box.l + ui.box.w * 0.34, 108, W * 0.44);
        const headY = ui.box.t - 34 + breathe * 2.8 + nod + driftIn;
        const rig = computeArticulatedRig(headX, headY, [0.84, -0.18, 0.51], scaleK, {
          neckSide: -1, reachScale: 0.48, zFocus: 220, p1BackX: 64, p1BackY: 22, p1BackZ: 0.24, p2BackX: 14, p2BackY: 8, p2BackZ: 0.08,
        });
        return {
          isBlue: false,
          splitZ: false,
          scaleK,
          headScale: 0.36 * scaleK,
          bodyRadiusScale: 1.24,
          bodyLen: 7.8,
          headDir: rig.headDir,
          up: rig.up,
          spine: [
            { x: headX + rig.p0.x, y: headY + rig.p0.y, z: 0.90 + rig.p0.z },
            { x: Math.max(16, ui.box.l - 4) + rig.p1.x, y: headY - 18 + breathe * 3.2 + rig.p1.y, z: 0.38 + rig.p1.z },
            { x: Math.max(10, ui.box.l - 10) + rig.p2.x, y: ui.box.t + ui.box.h * 0.34 + sway * 4.5 + rig.p2.y, z: -0.95 + rig.p2.z },
            { x: ui.box.l + ui.box.w * 0.22, y: ui.box.t + ui.box.h * 0.74 + breathe * 4, z: -1.35 },
            { x: ui.box.l + ui.box.w * 0.38, y: ui.box.b + 15 + sway * 4, z: -0.75 },
            { x: ui.box.l + ui.box.w * 0.82, y: ui.box.b + 19 + wave * 4.5, z: -0.95 },
          ],
          mists: [
            { x: headX - 20, y: headY - 6, rx: 135, ry: 52 },
            { x: ui.box.l + 20, y: ui.box.t + ui.box.h * 0.52, rx: 115, ry: 105 },
          ],
          rimKisses: [
            { x1: ui.box.l + 10, y1: ui.box.t + 1, x2: ui.box.l + 150, y2: ui.box.t + 1 },
          ],
        };
      }
      // Hanzo (Freelance) — sleek right-to-left regal crown above .cta-console gazing down-left
      const headX = clamp(ui.box.l + ui.box.w * 0.66, W * 0.56, W - 104);
      const headY = ui.box.t - 34 + breathe * 2.8 + nod + driftIn;
      const rig = computeArticulatedRig(headX, headY, [-0.84, -0.18, 0.51], scaleK, {
        neckSide: 1, reachScale: 0.48, zFocus: 220, p1BackX: 64, p1BackY: 22, p1BackZ: 0.24, p2BackX: 14, p2BackY: 8, p2BackZ: 0.08,
      });
      return {
        isBlue: true,
        splitZ: false,
        scaleK,
        headScale: 0.36 * scaleK,
        bodyRadiusScale: 1.24,
        bodyLen: 7.8,
        headDir: rig.headDir,
        up: rig.up,
        spine: [
          { x: headX + rig.p0.x, y: headY + rig.p0.y, z: 0.90 + rig.p0.z },
          { x: Math.min(W - 16, ui.box.r + 4) + rig.p1.x, y: headY - 18 + breathe * 3.2 + rig.p1.y, z: 0.38 + rig.p1.z },
          { x: Math.min(W - 10, ui.box.r + 10) + rig.p2.x, y: ui.box.t + ui.box.h * 0.34 + sway * 4.5 + rig.p2.y, z: -0.95 + rig.p2.z },
          { x: ui.box.l + ui.box.w * 0.78, y: ui.box.t + ui.box.h * 0.74 + breathe * 4, z: -1.35 },
          { x: ui.box.l + ui.box.w * 0.62, y: ui.box.b + 15 + sway * 4, z: -0.75 },
          { x: ui.box.l + ui.box.w * 0.18, y: ui.box.b + 19 + wave * 4.5, z: -0.95 },
        ],
        mists: [
          { x: headX + 20, y: headY - 6, rx: 135, ry: 52 },
          { x: ui.box.r - 20, y: ui.box.t + ui.box.h * 0.52, rx: 115, ry: 105 },
        ],
        rimKisses: [
          { x1: ui.box.r - 150, y1: ui.box.t + 1, x2: ui.box.r - 10, y2: ui.box.t + 1 },
        ],
      };
    }

    // --- DESKTOP GRACEFUL POSES ---
    const scaleK = clamp(Math.min(W / 1400, H / 660), 0.78, 1.12);

    if (!isBlue) {
      // =========================================================================
      // GENJI'S EMERALD DRAGON (OJT TAB — LEFT/CENTER SKY CROWN LOOKING AT OJT!)
      // Liquid-smooth Unryū-zu scroll curve following Ken's sketch with ZERO forced bends:
      //   Top-left whip tail -> sweeps gently down the left edge -> wide silky U-scoop
      //   above the role tags -> glides diagonally up-right behind the headline -> soars into
      //   a grand overhead crown arch across the open center sky -> curls smoothly down-inward
      //   with his carved-jade head centered in the open gap + full-range articulated S-neck!
      // =========================================================================
      const gap = Math.max(180, ui.box.l - ui.copy.r);
      const loopRightX = Math.min(ui.box.l - 50 * scaleK, ui.copy.r + Math.max(255 * scaleK, gap * 0.78));
      const headX = clamp(ui.copy.r + Math.max(132 * scaleK, gap * 0.48), ui.copy.r + 112 * scaleK, loopRightX - 92 * scaleK) - driftIn;
      const headY = ui.copy.t + 14 * scaleK + breathe * 4.2 + nod;
      const archTopY = Math.max(40, ui.ojtPill.t - 12 * scaleK);
      const scoopY = lerp(ui.copy.b, ui.tags.t, 0.66);

      const rig = computeArticulatedRig(headX, headY, [-0.86, -0.18, 0.48], scaleK, {
        neckSide: 1,
        zFocus: 285,
        headZBoost: 0.56,
        p1BackX: 118,
        p1BackY: 42,
        p1BackZ: 0.36,
        p2BackX: 34,
        p2BackY: 14,
        p2BackZ: 0.12,
      });

      return {
        isBlue: false,
        // Single-pass unbroken 3D on backCanvas: zero z=0 clip seam anywhere on the sweeping crown,
        // while 100% of left-side typography, [COPY], and role tags stay razor-crisp on top!
        splitZ: false,
        scaleK,
        headScale: 0.66 * scaleK,
        bodyRadiusScale: 1.32,
        bodyLen: 13.6 + clamp((gap - 300) / 140, 0, 2.4),
        headDir: rig.headDir,
        up: rig.up,
        spine: [
          // 0: Carved-jade head centered in the open dark gap right of [COPY], with full-range cursor reach!
          { x: headX + rig.p0.x, y: headY + rig.p0.y, z: 1.08 + rig.p0.z },
          // 1: Articulated swan-neck S-flexing smoothly behind the skull to align cervical tangent!
          { x: lerp(headX, loopRightX, 0.72) + sway * 5 + rig.p1.x, y: headY - 22 * scaleK + breathe * 4.4 + rig.p1.y, z: 0.56 + rig.p1.z },
          // 2: Wide silky right crest of the aerial loop with gentle torso follow-through
          { x: loopRightX + sway * 6 + rig.p2.x, y: lerp(archTopY, headY, 0.44) + breathe * 4.4 + rig.p2.y, z: 0.08 + rig.p2.z },
          // 3: Grand top-center crown arch soaring cleanly across the upper sky
          { x: lerp(ui.main.l + ui.main.w * 0.80, loopRightX, 0.52) + sway * 7 + rig.p2.x * 0.35, y: archTopY + breathe * 3.8 + rig.p2.y * 0.25, z: -0.45 },
          // 4: Graceful upper-mid curve descending smoothly behind "INTERN?"
          { x: lerp(ui.main.l + ui.main.w * 0.56, loopRightX, 0.22) + sway * 6, y: ui.main.t + 26 * scaleK + breathe * 4.0, z: -0.88 },
          // 5: Liquid diagonal sweep gliding behind email & description
          { x: ui.main.l + ui.main.w * 0.32 + sway * 6, y: lerp(ui.copy.t, scoopY, 0.52) + breathe * 4.0, z: -1.04 },
          // 6: Wide silky bottom-left U-belly curving cleanly beneath the description above the role tags
          { x: ui.main.l + ui.main.w * 0.08 + sway * 7, y: scoopY + breathe * 3.6, z: -0.72 },
          // 7: Soft outer-left turn rising past the left margin of email & headline
          { x: Math.max(22, ui.main.l - 22 * scaleK) + sway * 6, y: lerp(ui.copy.t, scoopY, 0.24) + breathe * 4.0, z: -0.96 },
          // 8: Flowing smoothly up behind "LOOKING" & "INTERNSHIPS · 500H OJT" pill
          { x: Math.max(18, ui.main.l - 6 * scaleK) + wave * 6, y: lerp(ui.ojtPill.t, ui.main.t, 0.46) + sway * 4.2, z: -1.30 },
          // 9: Tapered emerald whip tail gliding off the top-left corner!
          { x: -32 + wave * 8, y: -24 + sway * 6, z: -1.66 },
        ],
        mists: [
          { x: lerp(headX, loopRightX, 0.36), y: lerp(archTopY, headY, 0.48), rx: 245 * scaleK, ry: 118 * scaleK },
          { x: ui.main.l + ui.main.w * 0.14, y: scoopY - 12, rx: 220 * scaleK, ry: 92 * scaleK },
          { x: lerp(ui.main.l + ui.main.w * 0.62, loopRightX, 0.42), y: archTopY + 34, rx: 235 * scaleK, ry: 88 * scaleK },
        ],
        rimKisses: [
          { x1: ui.copy.l, y1: ui.copy.b, x2: ui.copy.r, y2: ui.copy.b },
          { x1: ui.tags.l, y1: ui.tags.t - 1, x2: ui.tags.l + 240, y2: ui.tags.t - 1 },
        ],
      };
    }

    // =========================================================================
    // HANZO'S IMPERIAL SAPPHIRE DRAGON (FREELANCE TAB — RIGHT HALF ONLY)
    // Silky, sweeping regal coil wrapping around `.cta-console`:
    //   • Perched nobly left of upper `.cta-console` with full-range articulated S-neck!
    //   • Arches grandly OVER the roof of `.cta-console` (frontCanvas, clear of tab labels!),
    //     dives cleanly BEHIND the upper-right console wall (seam 100% hidden inside box!),
    //     sweeps smoothly around the right margin, weaves behind the console, emerges beside
    //     [DRAFT PROJECT BRIEF ↗], and cradles beneath the bottom rail with a sweeping whip tail!
    // =========================================================================
    const headX = ui.box.l - 84 * scaleK + driftIn;
    const headY = ui.box.t + 84 * scaleK + breathe * 4.5 + nod;

    const rig = computeArticulatedRig(headX, headY, [-0.87, -0.08, 0.48], scaleK, {
      neckSide: 1,
      zFocus: 285,
      headZBoost: 0.48,
      p1BackX: 84,
      p1BackY: 16,
      // Keep P1.z >= +0.34 and P2.z >= +0.22 so Hanzo's z=0 split stays 100% hidden inside .cta-console!
      p1BackZ: 0.28,
      p2BackX: 24,
      p2BackY: 8,
      p2BackZ: 0.10,
    });

    return {
      isBlue: true,
      // True front/back wrapping around `.cta-console` — with the ONLY z=0 crossing tucked
      // strictly behind the console's solid dark top-right corner (0 visible seam in open air!)
      splitZ: true,
      scaleK,
      headScale: 0.70 * scaleK,
      bodyRadiusScale: 1.42,
      bodyLen: 11.8,
      headDir: rig.headDir,
      up: rig.up,
      spine: [
        // 0: Carved-sapphire head poised left of upper .cta-console, full-range cursor tracking!
        { x: headX + rig.p0.x, y: headY + rig.p0.y, z: 1.05 + rig.p0.z },
        // 1: Articulated swan-neck sweeping UP-RIGHT cleanly above top-left corner of .cta-console
        { x: ui.box.l - 12 * scaleK + sway * 5 + rig.p1.x, y: Math.min(ui.box.t - 34 * scaleK, ui.box.t - 54 * scaleK + breathe * 4.8 + rig.p1.y), z: 0.62 + rig.p1.z },
        // 2: Sweeping regal arch soaring cleanly ABOVE .cta-console's roof (zero overlap on tabs!)
        { x: ui.box.l + ui.box.w * 0.50 + sway * 7 + rig.p2.x, y: Math.min(ui.box.t - 36 * scaleK, Math.max(20, ui.box.t - 64 * scaleK) + breathe * 4.5 + rig.p2.y), z: 0.32 + rig.p2.z },
        // 3: Dives cleanly BEHIND the upper-right console wall (z crosses 0 right inside the solid box!)
        { x: ui.box.r - 12, y: ui.box.t + 44 * scaleK + sway * 5, z: -0.68 },
        // 4: Sweeps majestically down outside the far-right outer edge of .cta-console!
        { x: Math.min(W - 18, ui.box.r + 38 * scaleK) + sway * 7, y: ui.box.t + ui.box.h * 0.36 + breathe * 4.5, z: -1.15 },
        // 5: Glides smoothly behind the middle-lower section of .cta-console
        { x: ui.box.l + ui.box.w * 0.42 + sway * 8, y: ui.box.t + ui.box.h * 0.62 + breathe * 4.0, z: -1.48 },
        // 6: Emerges smoothly from behind the lower-left edge right beside [DRAFT PROJECT BRIEF ↗]!
        { x: ui.box.l - 66 * scaleK + sway * 6, y: ui.brief.t + 26 + breathe * 3.5, z: -0.52 },
        // 7: Sweeps gracefully along the floor directly beneath .cta-console!
        { x: ui.box.l + ui.box.w * 0.56 + wave * 7, y: Math.min(H - 18, ui.box.b + 30) + sway * 4.5, z: -0.45 },
        // 8: Luminous Dragonstrike whip tail curling up outside the bottom-right corner!
        { x: Math.min(W - 18, ui.box.r + 34 * scaleK) + wave * 10, y: ui.box.b - 78 + sway * 6.5, z: -0.35 },
      ],
      mists: [
        { x: ui.box.l + ui.box.w * 0.30, y: ui.box.t - 34, rx: 245 * scaleK, ry: 92 * scaleK },
        { x: headX - 24, y: headY + 6, rx: 195 * scaleK, ry: 92 * scaleK },
        { x: ui.box.l - 42, y: ui.brief.t + 24, rx: 185 * scaleK, ry: 88 * scaleK },
        { x: ui.box.l + ui.box.w * 0.65, y: ui.box.b + 16, rx: 235 * scaleK, ry: 82 * scaleK },
      ],
      rimKisses: [
        { x1: ui.box.l + 8, y1: ui.box.t + 1, x2: ui.box.l + 185, y2: ui.box.t + 1 },
        { x1: ui.box.l + 1, y1: ui.brief.t - 10, x2: ui.box.l + 1, y2: ui.brief.b + 10 },
        { x1: ui.box.l + 16, y1: ui.box.b - 1, x2: ui.box.r - 40, y2: ui.box.b - 1 },
      ],
    };
  }

  // Subtle painted Unryū-zu atmospheric spirit-mist clouds behind the active dragon's coils
  function drawSpiritMist(c, cfg, tSec, alpha) {
    if (alpha < 0.04 || !cfg.mists) return;
    const rgb = cfg.isBlue ? '38, 152, 255' : '52, 210, 40';
    const hiRgb = cfg.isBlue ? '115, 218, 255' : '128, 255, 108';
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < cfg.mists.length; i++) {
      const m = cfg.mists[i];
      const dx = Math.sin(tSec * 0.42 + i * 1.9) * 14;
      const dy = Math.cos(tSec * 0.34 + i * 2.3) * 8;
      c.save();
      c.translate(m.x + dx, m.y + dy);
      c.scale(1, m.ry / Math.max(1, m.rx));
      const g = c.createRadialGradient(0, 0, m.rx * 0.06, 0, 0, m.rx);
      g.addColorStop(0, `rgba(${hiRgb}, ${(0.095 * alpha).toFixed(3)})`);
      g.addColorStop(0.48, `rgba(${rgb}, ${(0.055 * alpha).toFixed(3)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(0, 0, m.rx, 0, TAU); c.fill();
      c.restore();
    }
    c.restore();
  }

  // Soft protective readability veil on backCanvas behind `.cta-main` during OJT so typography pops cleanly
  function drawReadabilityVeil(alpha) {
    if (alpha < 0.04 || isStacked) return;
    const cx = ui.main.l + ui.main.w * 0.44;
    const cy = ui.main.t + ui.main.h * 0.45;
    const rx = Math.max(190, ui.main.w * 0.58);
    const ry = Math.max(130, ui.main.h * 0.54);
    bctx.save();
    bctx.globalCompositeOperation = 'source-over';
    bctx.translate(cx, cy);
    bctx.scale(1, ry / rx);
    const g = bctx.createRadialGradient(0, 0, rx * 0.14, 0, 0, rx);
    g.addColorStop(0, `rgba(6, 9, 6, ${(0.44 * alpha).toFixed(3)})`);
    g.addColorStop(0.68, `rgba(6, 9, 6, ${(0.20 * alpha).toFixed(3)})`);
    g.addColorStop(1, 'rgba(6, 9, 6, 0)');
    bctx.fillStyle = g;
    bctx.beginPath(); bctx.arc(0, 0, rx, 0, TAU); bctx.fill();
    bctx.restore();
  }

  // Shimmering interactive rim-kisses on UI borders + delicate rising foreground chi sparks
  function drawForegroundEffects(c, cfg, sampleArc, tSec, alpha) {
    if (alpha < 0.04) return;
    const bright = cfg.isBlue ? '168, 236, 255' : '174, 255, 146';
    const boost = pulseBoost * 0.40;

    c.save();
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    if (cfg.rimKisses) {
      for (const k of cfg.rimKisses) {
        const lg = c.createLinearGradient(k.x1, k.y1, k.x2, k.y2);
        lg.addColorStop(0, 'rgba(0,0,0,0)');
        lg.addColorStop(0.5, `rgba(${bright}, ${((0.36 + boost * 0.50) * alpha).toFixed(3)})`);
        lg.addColorStop(1, 'rgba(0,0,0,0)');
        c.strokeStyle = lg;
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(k.x1, k.y1);
        c.lineTo(k.x2, k.y2);
        c.stroke();
      }
    }

    for (const sp of foreSparks) {
      const p = sp.age / sp.life;
      if (p < 0 || p > 1) continue;
      const anchor = sampleArc(sp.u);
      const sx = anchor.x + sp.ox + Math.sin(tSec * 2.2 + sp.phase) * 10;
      const sy = anchor.y + sp.oy - sp.vy * sp.age;
      const a = Math.sin(p * Math.PI) * (0.52 + boost * 0.35) * alpha;
      if (a < 0.02) continue;
      const rad = sp.r * (1 - p * 0.38);
      c.fillStyle = `rgba(${bright}, ${a.toFixed(3)})`;
      c.beginPath(); c.arc(sx, sy, rad, 0, TAU); c.fill();
      if (rad > 1.45) {
        c.fillStyle = `rgba(255, 255, 255, ${(a * 0.7).toFixed(3)})`;
        c.beginPath(); c.arc(sx, sy, rad * 0.42, 0, TAU); c.fill();
      }
    }
    c.restore();
  }

  function renderFrame(nowMs) {
    const d3 = ensureDragon3D();
    if (!d3) return;
    bctx.clearRect(0, 0, W, H);
    fctx.clearRect(0, 0, W, H);

    const tSec = nowMs * 0.001;
    const cfg = getDragonConfig(activeTrack, tSec);
    const alphaVis = smoothstep(0.0, 0.38, swapAlpha);
    const dissolveAmt = Math.pow(1.0 - clamp(swapAlpha, 0, 1), 1.35);
    if (alphaVis < 0.01) return;

    const sampleArc = buildArcSpline(cfg.spine);

    // 1) Soft Unryū spirit mist behind the dragon's path (billows cleanly as spirit fire materializes!)
    drawSpiritMist(bctx, cfg, tSec, alphaVis * (1.0 - dissolveAmt * 0.55));

    const hd = cfg.headDir;
    const hdl = Math.hypot(hd[0], hd[1], hd[2]) || 1;
    const jawRad = 0.22 + Math.sin(tSec * 1.45) * 0.038 + pulseBoost * 0.20;

    // 2) Render the authentic splash-screen 3D Overwatch spirit dragon with blazing FBM spirit-fire summon!
    d3.setDebugPose({
      slot: cfg.isBlue ? 1 : 0,
      eye: [0, 0, 9.2],
      target: [0, 0, 0],
      headScale: cfg.headScale,
      bodyRadiusScale: cfg.bodyRadiusScale,
      bodyLen: cfg.bodyLen || (isStacked ? 7.8 : 11.8),
      jawRad,
      alpha: alphaVis,
      dissolve: dissolveAmt,
      power: 0.24 + pulseBoost * 0.48,
      blue: cfg.isBlue ? 1.0 : 0.0,
      depthCue: 0.64,
      bloomScale: 0.62,
      splitZ: cfg.splitZ,
      headDir: [hd[0] / hdl, hd[1] / hdl, hd[2] / hdl],
      up: cfg.up || [0, 1, 0],
      spine: (count) => {
        const pts = new Array(count);
        for (let i = 0; i < count; i++) {
          const u = i / (count - 1);
          const p = sampleArc(u);
          // Liquid traveling serpentine wave gliding gracefully from neck to tail tip!
          const env = smoothstep(0.06, 0.26, u);
          const rippleX = Math.sin(u * 4.6 - tSec * 1.55) * 4.8 * env * cfg.scaleK;
          const rippleY = Math.cos(u * 4.2 - tSec * 1.35) * 4.0 * env * cfg.scaleK;
          pts[i] = pxToWorld(p.x + rippleX, p.y + rippleY, p.z);
        }
        return pts;
      },
    });

    if (cfg.splitZ) {
      d3.render(fctx, bctx, nowMs);
    } else {
      d3.render(bctx, null, nowMs);
    }

    // 3) Subtle readability veil behind left typography during OJT + glowing interactive rim kisses & embers
    if (!cfg.isBlue) drawReadabilityVeil(alphaVis);
    drawForegroundEffects(fctx, cfg, sampleArc, tSec, alphaVis);
  }

  function update(dt) {
    // Two-stage follow-through: head leads responsively, neck & upper crest glide smoothly behind!
    const headK = 1 - Math.exp(-dt * 6.8);
    const neckK = 1 - Math.exp(-dt * 3.1);
    const weightK = 1 - Math.exp(-dt * (ptrInside ? 4.8 : 2.0));
    cursorWeight += ((ptrInside ? 1 : 0) - cursorWeight) * weightK;
    if (ptrInit) {
      gazeHeadX += (ptrPxX - gazeHeadX) * headK;
      gazeHeadY += (ptrPxY - gazeHeadY) * headK;
      gazeNeckX += (ptrPxX - gazeNeckX) * neckK;
      gazeNeckY += (ptrPxY - gazeNeckY) * neckK;
    }
    pulseBoost = Math.max(0, pulseBoost - dt * 1.35);
    nodVel += (-nodPos * 42 - nodVel * 7.4) * dt;
    nodPos += nodVel * dt;

    // Smooth spirit-fire dissolve -> summon swap when switching OJT <-> Freelance!
    if (swapState === 'out') {
      swapAlpha -= dt * 3.1;
      if (swapAlpha <= 0) {
        swapAlpha = 0;
        activeTrack = targetTrack;
        measure();
        swapState = 'in';
        pulseBoost = 0.72;
      }
    } else if (swapState === 'in') {
      swapAlpha += dt * 2.2;
      if (swapAlpha >= 1) {
        swapAlpha = 1;
        swapState = 'idle';
      }
    }

    for (const sp of foreSparks) {
      sp.age += dt;
      if (sp.age >= sp.life) {
        sp.age = 0;
        sp.u = Math.random() * 0.90;
        sp.ox = (Math.random() - 0.5) * 54;
        sp.oy = (Math.random() - 0.5) * 38;
      }
    }
  }

  function tick(nowMs) {
    if (!inView) { raf = 0; return; }
    const dt = lastMs ? Math.min(0.05, (nowMs - lastMs) / 1000) : 0.016;
    lastMs = nowMs;
    update(dt);
    renderFrame(nowMs);
    if (!reduceMotion) raf = requestAnimationFrame(tick);
    else raf = 0;
  }

  function start() {
    if (raf) return;
    measure();
    lastMs = performance.now();
    if (reduceMotion) {
      swapAlpha = 1.0;
      renderFrame(lastMs);
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  function stop() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) start();
      else stop();
    }, { rootMargin: '220px 0px' }).observe(section);
  } else {
    inView = true;
    start();
  }

  if ('ResizeObserver' in window) {
    let roT = 0;
    new ResizeObserver(() => {
      clearTimeout(roT);
      roT = setTimeout(() => {
        measure();
        if (inView && reduceMotion) renderFrame(performance.now());
      }, 60);
    }).observe(section);
  }
  window.addEventListener('resize', () => measure(), { passive: true });

  // Pure smooth full-viewport cursor tracking while #contact is in view (zero button-hover reactions!)
  if (finePointer) {
    window.addEventListener('pointermove', (e) => {
      if (!inView) return;
      const r = section.getBoundingClientRect();
      const rx = e.clientX - r.left;
      const ry = e.clientY - r.top;
      if (ry >= -180 && ry <= r.height + 160 && rx >= -60 && rx <= r.width + 60) {
        ptrPxX = clamp(rx, -40, Math.max(1, r.width) + 40);
        ptrPxY = clamp(ry, -140, Math.max(1, r.height) + 120);
        if (!ptrInit) {
          gazeHeadX = gazeNeckX = ptrPxX;
          gazeHeadY = gazeNeckY = ptrPxY;
          ptrInit = true;
        }
        ptrInside = true;
      } else {
        ptrInside = false;
      }
    }, { passive: true });
    document.addEventListener('mouseleave', () => {
      ptrInside = false;
    }, { passive: true });
  }

  return {
    setTrack(track) {
      const next = track === 'freelance' ? 'freelance' : 'internship';
      if (next === targetTrack) return;
      targetTrack = next;
      if (reduceMotion) {
        activeTrack = next;
        swapAlpha = 1.0;
        measure();
        if (inView) renderFrame(performance.now());
      } else {
        swapState = 'out';
      }
    },
    pulse() {
      pulseBoost = 1.0;
      nodVel += 6.4;
    },
  };
};
