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
// • Coupled angular-space critically-damped springs + 3D Hermite cervical neck pivot for liquid-smooth,
//   jerk-free full-range head & neck cursor tracking (zero button-hover reactions), subtle ambient chi
//   pulses & border rim-kisses, plus a dramatic spirit-fire summon swap when switching OJT <-> Freelance.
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
  // Coupled angular-space critically-damped gaze + cervical neck springs (100% C-infinity smooth, zero jerks!)
  let ptrPxX = 0, ptrPxY = 0, ptrInside = false, ptrInit = false;
  let cursorWeight = 0;
  let gazeInit = false;
  let headYaw = -1.06, headYawVel = 0;
  let headPitch = -0.18, headPitchVel = 0;
  let neckYaw = -1.06, neckYawVel = 0;
  let neckPitch = -0.18, neckPitchVel = 0;
  let lastDebugSnapshot = null;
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
  // COUPLED ANGULAR-SPACE SPRING + 3D HERMITE CERVICAL S-NECK RIG
  // Guarantees 100% C-infinity smooth head turning & neck articulation across
  // the entire cursor sweep (zero crossover kinks, zero threshold jerks!).
  // =========================================================================
  function getBaseHeadAnchor(track) {
    const isBlue = track === 'freelance';
    if (isStacked) {
      const scaleK = clamp(W / 400, 0.72, 1.04);
      if (!isBlue) {
        return {
          headX: clamp(ui.box.l + ui.box.w * 0.34, 108, W * 0.44),
          headY: ui.box.t - 34,
          restYaw: 1.02,
          restPitch: -0.18,
          scaleK,
          zFocus: 300 * scaleK,
        };
      }
      return {
        headX: clamp(ui.box.l + ui.box.w * 0.66, W * 0.56, W - 104),
        headY: ui.box.t - 34,
        restYaw: -1.02,
        restPitch: -0.18,
        scaleK,
        zFocus: 300 * scaleK,
      };
    }

    const scaleK = clamp(Math.min(W / 1400, H / 660), 0.78, 1.12);
    if (!isBlue) {
      const gap = Math.max(180, ui.box.l - ui.copy.r);
      const loopRightX = Math.min(ui.box.l - 50 * scaleK, ui.copy.r + Math.max(255 * scaleK, gap * 0.78));
      const headX = clamp(ui.copy.r + Math.max(132 * scaleK, gap * 0.48), ui.copy.r + 112 * scaleK, loopRightX - 92 * scaleK);
      const headY = ui.copy.t + 14 * scaleK;
      return {
        headX,
        headY,
        restYaw: -1.06,
        restPitch: -0.18,
        scaleK,
        zFocus: 500 * scaleK,
        gap,
        loopRightX,
      };
    }

    return {
      headX: ui.box.l - 84 * scaleK,
      headY: ui.box.t + 84 * scaleK,
      restYaw: -1.07,
      restPitch: -0.08,
      scaleK,
      zFocus: 500 * scaleK,
    };
  }

  // Exact analytical critically-damped spring (zeta = 1.0) with C-infinity soft slew cap:
  // unconditionally stable at any framerate, zero overshoot, zero sudden whip across center!
  function stepSpring(pos, vel, target, omega, dt, maxSpeed) {
    const delta = pos - target;
    const exp = Math.exp(-omega * dt);
    const nextPos = target + (delta + (vel + omega * delta) * dt) * exp;
    let nextVel = (vel - (vel + omega * delta) * omega * dt) * exp;
    if (maxSpeed > 0) {
      nextVel = maxSpeed * Math.tanh(nextVel / maxSpeed);
      const maxStep = maxSpeed * dt;
      const step = nextPos - pos;
      const smoothStep = maxStep * Math.tanh(step / Math.max(1e-5, maxStep));
      return [pos + smoothStep, nextVel];
    }
    return [nextPos, nextVel];
  }

  function computeArticulatedRig(baseHeadX, baseHeadY, scaleK, opts) {
    const neckSide = opts.neckSide || 1;
    const reachXY = (opts.reachXY !== undefined ? opts.reachXY : 26) * scaleK;
    const neckLenXY = (opts.neckLenXY !== undefined ? opts.neckLenXY : 86) * scaleK;
    const neckLenYScale = opts.neckLenYScale !== undefined ? opts.neckLenYScale : 0.56;
    const neckArchY = (opts.neckArchY !== undefined ? opts.neckArchY : 32) * scaleK;
    const neckLiftBias = (opts.neckLiftBias !== undefined ? opts.neckLiftBias : 14) * scaleK;
    const neckLenZ = opts.neckLenZ !== undefined ? opts.neckLenZ : 0.48;
    const baseHeadZ = opts.baseHeadZ !== undefined ? opts.baseHeadZ : 1.14;
    const p2SwingX = (opts.p2SwingX !== undefined ? opts.p2SwingX : 28) * scaleK;
    const p2SwingY = (opts.p2SwingY !== undefined ? opts.p2SwingY : 12) * scaleK;

    // Head 3D unit look direction from smoothly spring-damped (headYaw, headPitch)
    const hp = clamp(headPitch - nodPos * 0.08, -0.78, 0.78);
    const chp = Math.cos(hp);
    const gx = Math.sin(headYaw) * chp;
    const gy = Math.sin(hp);
    const gz = Math.cos(headYaw) * chp;

    // Cervical neck 3D unit direction (tightly coupled to headYaw/headPitch!)
    const cnp = Math.cos(neckPitch);
    const nx = Math.sin(neckYaw) * cnp;
    const ny = Math.sin(neckPitch);
    const nz = Math.cos(neckYaw) * cnp;

    // P0 (skull base): gentle reach along +neckDir with C-infinity smooth Z clearance
    const p0x = baseHeadX + nx * reachXY;
    const p0y = baseHeadY - ny * reachXY;
    const p0z = baseHeadZ + nz * 0.22 + nx * neckSide * 0.14;

    // P1 (upper cervical spine): true 3D Hermite arc directly behind the skull along -neckDir!
    // Maintains constant anatomical neck length and smooth tangent continuity at every single yaw/pitch.
    const p1x = p0x - nx * neckLenXY;
    const p1y = p0y + ny * (neckLenXY * neckLenYScale) - neckArchY - nx * neckSide * neckLiftBias;
    const p1z = p0z - nz * neckLenZ;

    // P2 (shoulder/upper arch): subtle complementary sway so the S-coil opens naturally during full turns
    const p2dx = -nx * p2SwingX;
    const p2dy = -ny * p2SwingY;
    const p2dz = -nx * neckSide * 0.08;

    // Organic, trigonometric banking roll into head turns (zero hard discontinuities)
    const leadDiff = Math.sin(headYaw - neckYaw);
    const rollX = clamp(-nx * ny * 0.24 - leadDiff * 0.16, -0.22, 0.22);

    return {
      headDir: [gx, gy, gz],
      up: [rollX, 1.0, 0.12],
      p0: { x: p0x, y: p0y, z: p0z },
      p1: { x: p1x, y: p1y, z: p1z },
      p2: { x: p2dx, y: p2dy, z: p2dz },
    };
  }

  function ensureDragon3D() {
    if (dragon3d || !window.createSpiritDragon3D) return dragon3d;
    dragon3d = window.createSpiritDragon3D();
    if (dragon3d) {
      dragon3d.resize(W, H, dpr);
      window.__contactDragonEngine = 'dragon3d';
    }
    return dragon3d;
  }

  // =========================================================================
  // GRACEFUL SERPENTINE POSES (JAPANESE UNRYŪ-ZU CALLIGRAPHY + KEN'S SKETCH)
  // =========================================================================
  function getDragonConfig(track, tSec) {
    const isBlue = track === 'freelance';
    const anchor = getBaseHeadAnchor(track);
    const scaleK = anchor.scaleK;
    const breathe = Math.sin(tSec * 1.45);
    const sway = Math.sin(tSec * 0.88 + 0.5);
    const wave = Math.sin(tSec * 1.72);
    const nod = nodPos * 9;
    const reveal = smoothstep(0, 1, swapAlpha);
    const driftIn = (1 - reveal) * 28;

    // --- MOBILE / TABLET STACKED LAYOUT (<= 1023px) ---
    if (isStacked) {
      if (!isBlue) {
        const headX = anchor.headX;
        const headY = anchor.headY + breathe * 2.8 + nod + driftIn;
        const rig = computeArticulatedRig(headX, headY, scaleK, {
          neckSide: -1, reachXY: 14, neckLenXY: 46, neckArchY: 16, neckLiftBias: 6, neckLenZ: 0.32, baseHeadZ: 0.90, p2SwingX: 12, p2SwingY: 6,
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
            { x: rig.p0.x, y: rig.p0.y, z: rig.p0.z },
            { x: rig.p1.x, y: rig.p1.y + breathe * 3.2, z: rig.p1.z },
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
      const headX = anchor.headX;
      const headY = anchor.headY + breathe * 2.8 + nod + driftIn;
      const rig = computeArticulatedRig(headX, headY, scaleK, {
        neckSide: 1, reachXY: 14, neckLenXY: 46, neckArchY: 16, neckLiftBias: 6, neckLenZ: 0.32, baseHeadZ: 0.90, p2SwingX: 12, p2SwingY: 6,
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
          { x: rig.p0.x, y: rig.p0.y, z: rig.p0.z },
          { x: rig.p1.x, y: rig.p1.y + breathe * 3.2, z: rig.p1.z },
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
    if (!isBlue) {
      const gap = anchor.gap;
      const loopRightX = anchor.loopRightX;
      const headX = anchor.headX - driftIn;
      const headY = anchor.headY + breathe * 4.2 + nod;
      const archTopY = Math.max(40, ui.ojtPill.t - 12 * scaleK);
      const scoopY = lerp(ui.copy.b, ui.tags.t, 0.66);

      const rig = computeArticulatedRig(headX, headY, scaleK, {
        neckSide: 1,
        reachXY: 26,
        neckLenXY: 84,
        neckLenYScale: 0.55,
        neckArchY: 30,
        neckLiftBias: 14,
        neckLenZ: 0.48,
        baseHeadZ: 1.14,
        p2SwingX: 28,
        p2SwingY: 12,
      });

      return {
        isBlue: false,
        splitZ: false,
        scaleK,
        headScale: 0.66 * scaleK,
        bodyRadiusScale: 1.32,
        bodyLen: 13.6 + clamp((gap - 300) / 140, 0, 2.4),
        headDir: rig.headDir,
        up: rig.up,
        spine: [
          { x: rig.p0.x, y: rig.p0.y, z: rig.p0.z },
          { x: rig.p1.x + sway * 4, y: rig.p1.y + breathe * 4.2, z: rig.p1.z },
          { x: loopRightX + sway * 6 + rig.p2.x, y: lerp(archTopY, headY, 0.44) + breathe * 4.4 + rig.p2.y, z: 0.10 + rig.p2.z },
          { x: lerp(ui.main.l + ui.main.w * 0.80, loopRightX, 0.52) + sway * 7 + rig.p2.x * 0.35, y: archTopY + breathe * 3.8 + rig.p2.y * 0.25, z: -0.45 },
          { x: lerp(ui.main.l + ui.main.w * 0.56, loopRightX, 0.22) + sway * 6, y: ui.main.t + 26 * scaleK + breathe * 4.0, z: -0.88 },
          { x: ui.main.l + ui.main.w * 0.32 + sway * 6, y: lerp(ui.copy.t, scoopY, 0.52) + breathe * 4.0, z: -1.04 },
          { x: ui.main.l + ui.main.w * 0.08 + sway * 7, y: scoopY + breathe * 3.6, z: -0.72 },
          { x: Math.max(22, ui.main.l - 22 * scaleK) + sway * 6, y: lerp(ui.copy.t, scoopY, 0.24) + breathe * 4.0, z: -0.96 },
          { x: Math.max(18, ui.main.l - 6 * scaleK) + wave * 6, y: lerp(ui.ojtPill.t, ui.main.t, 0.46) + sway * 4.2, z: -1.30 },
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

    const headX = anchor.headX + driftIn;
    const headY = anchor.headY + breathe * 4.5 + nod;

    const rig = computeArticulatedRig(headX, headY, scaleK, {
      neckSide: 1,
      reachXY: 24,
      neckLenXY: 72,
      neckLenYScale: 0.52,
      neckArchY: 34,
      neckLiftBias: 8,
      neckLenZ: 0.42,
      baseHeadZ: 1.14,
      p2SwingX: 24,
      p2SwingY: 10,
    });

    return {
      isBlue: true,
      splitZ: true,
      scaleK,
      headScale: 0.70 * scaleK,
      bodyRadiusScale: 1.42,
      bodyLen: 12.2,
      headDir: rig.headDir,
      up: rig.up,
      spine: [
        { x: rig.p0.x, y: rig.p0.y, z: rig.p0.z },
        { x: rig.p1.x + sway * 3, y: rig.p1.y + breathe * 4.2, z: rig.p1.z },
        { x: ui.box.l - 6 * scaleK + sway * 5 + rig.p2.x, y: ui.box.t - 52 * scaleK + breathe * 4.6 + rig.p2.y * 0.6, z: 0.56 + rig.p2.z * 0.4 },
        { x: ui.box.l + ui.box.w * 0.52 + sway * 7 + rig.p2.x * 0.45, y: Math.max(20, ui.box.t - 64 * scaleK) + breathe * 4.5 + rig.p2.y * 0.35, z: 0.34 },
        { x: ui.box.r - 12, y: ui.box.t + 44 * scaleK + sway * 5, z: -0.68 },
        { x: Math.min(W - 18, ui.box.r + 38 * scaleK) + sway * 7, y: ui.box.t + ui.box.h * 0.36 + breathe * 4.5, z: -1.15 },
        { x: ui.box.l + ui.box.w * 0.42 + sway * 8, y: ui.box.t + ui.box.h * 0.62 + breathe * 4.0, z: -1.48 },
        { x: ui.box.l - 66 * scaleK + sway * 6, y: ui.brief.t + 26 + breathe * 3.5, z: -0.52 },
        { x: ui.box.l + ui.box.w * 0.56 + wave * 7, y: Math.min(H - 18, ui.box.b + 30) + sway * 4.5, z: -0.45 },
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
    lastDebugSnapshot = {
      engine: 'dragon3d',
      track: activeTrack,
      headYaw,
      neckYaw,
      headPitch,
      neckPitch,
      cursorWeight,
      headDir: cfg.headDir.slice(),
      p0: { ...cfg.spine[0] },
      p1: { ...cfg.spine[1] },
      p2: { ...cfg.spine[2] },
    };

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
    const anchor = getBaseHeadAnchor(activeTrack);
    if (!gazeInit) {
      headYaw = neckYaw = anchor.restYaw;
      headPitch = neckPitch = anchor.restPitch;
      headYawVel = headPitchVel = neckYawVel = neckPitchVel = 0;
      gazeInit = true;
    }

    const weightK = 1 - Math.exp(-dt * (ptrInside ? 4.2 : 1.8));
    cursorWeight += ((ptrInside ? 1 : 0) - cursorWeight) * weightK;

    let targetYaw = anchor.restYaw;
    let targetPitch = anchor.restPitch;
    if (ptrInit && cursorWeight > 0.001) {
      const dx = ptrPxX - anchor.headX;
      const dy = anchor.headY - ptrPxY;
      // C-infinity asymptotic angular range (±73° yaw, ±38° pitch) with generous focal depth so
      // crossing directly over the dragon's face never spikes angular velocity!
      const rawYaw = 1.28 * Math.tanh(Math.atan2(dx, anchor.zFocus) / 1.28);
      const rawPitch = 0.66 * Math.tanh(Math.atan2(dy, Math.hypot(dx, anchor.zFocus)) / 0.66);
      targetYaw = lerp(anchor.restYaw, rawYaw, cursorWeight);
      targetPitch = lerp(anchor.restPitch, rawPitch, cursorWeight);
    }

    // Critically-damped head + tightly-coupled cervical neck springs with smooth slew-rate caps
    [headYaw, headYawVel] = stepSpring(headYaw, headYawVel, targetYaw, 5.4, dt, 3.2);
    [headPitch, headPitchVel] = stepSpring(headPitch, headPitchVel, targetPitch, 5.4, dt, 2.4);
    [neckYaw, neckYawVel] = stepSpring(neckYaw, neckYawVel, headYaw, 4.6, dt, 2.9);
    [neckPitch, neckPitchVel] = stepSpring(neckPitch, neckPitchVel, headPitch, 4.6, dt, 2.2);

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
        const nextAnchor = getBaseHeadAnchor(activeTrack);
        headYaw = neckYaw = nextAnchor.restYaw;
        headPitch = neckPitch = nextAnchor.restPitch;
        headYawVel = headPitchVel = neckYawVel = neckPitchVel = 0;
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

  // Pure smooth full-viewport cursor tracking while #contact is in view (zero boundary cliff, zero button-hover reactions!)
  if (finePointer) {
    window.addEventListener('pointermove', (e) => {
      if (!inView) return;
      const r = section.getBoundingClientRect();
      const rx = e.clientX - r.left;
      const ry = e.clientY - r.top;
      const wSafe = Math.max(1, r.width);
      const hSafe = Math.max(1, r.height);
      ptrPxX = clamp(rx, -wSafe * 0.4, wSafe * 1.4);
      ptrPxY = clamp(ry, -hSafe * 0.6, hSafe * 1.6);
      ptrInit = true;
      ptrInside = true;
    }, { passive: true });
    document.addEventListener('mouseleave', () => {
      ptrInside = false;
    }, { passive: true });
  }

  window.__contactDragonState = () => lastDebugSnapshot;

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
