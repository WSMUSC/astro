window.AstroModules = window.AstroModules || {};

window.AstroModules.planets = (() => {
  const PLANETS = [
    { name: 'Mercury', group: 'terrestrial', color: '#94a3b8', size: 14, rOrbit: 0.19, ecc: 0.206, tilt: 0.12, speed: 4.1, au: '0.39 AU', period: '88 d', rot: '59 d', density: '5.4 g/cm³', moons: '0', facts: 'Smallest rocky planet; heavily cratered; biggest temperature range (−173 to 427 °C); almost no atmosphere.' },
    { name: 'Venus', group: 'terrestrial', color: '#fbbf24', size: 20, rOrbit: 0.28, ecc: 0.007, tilt: 0.06, speed: 2.6, au: '0.72 AU', period: '225 d', rot: '244 d', density: '5.2 g/cm³', moons: '0', facts: '"Earth\'s twin" in size; hottest planet (475 °C) because its thick 97% CO₂ atmosphere traps heat; thick clouds; volcanic plains.' },
    { name: 'Earth', group: 'terrestrial', color: '#3b82f6', size: 21, rOrbit: 0.37, ecc: 0.017, tilt: 0.0, speed: 1.8, au: '1.00 AU', period: '365.25 d', rot: '23 h 56 m', density: '5.5 g/cm³', moons: '1', facts: 'Liquid water, life, oxygen-rich atmosphere, active volcanism, and one large Moon.' },
    { name: 'Mars', group: 'terrestrial', color: '#ef4444', size: 17, rOrbit: 0.47, ecc: 0.093, tilt: 0.03, speed: 1.15, au: '1.52 AU', period: '687 d', rot: '24 h 37 m', density: '3.9 g/cm³', moons: '2', facts: 'Red planet; thin CO₂ air; dust storms; polar caps; Olympus Mons (volcano) & Valles Marineris (canyon); stream channels & evaporite minerals show past water.' },
    { name: 'Jupiter', group: 'jovian', color: '#f97316', size: 34, rOrbit: 0.62, ecc: 0.049, tilt: 0.02, speed: 0.55, au: '5.20 AU', period: '12 y', rot: '9 h 50 m', density: '1.3 g/cm³', moons: '63†', facts: 'Largest planet (2½× mass of all others combined); Great Red Spot storm; thin rings. Moons: Io (volcanoes from tidal flexing), Europa (icy lines), Ganymede (largest moon), Callisto (cratered).' },
    { name: 'Saturn', group: 'jovian', color: '#eab308', size: 30, rOrbit: 0.75, ecc: 0.056, tilt: 0.04, speed: 0.36, au: '9.54 AU', period: '29.5 y', rot: '10 h 14 m', density: '0.7 g/cm³', moons: '31†', facts: 'Biggest ring system; density less than water (0.7 g/cm³). Largest moon Titan is bigger than Mercury and has a dense atmosphere.' },
    { name: 'Uranus', group: 'jovian', color: '#38bdf8', size: 25, rOrbit: 0.87, ecc: 0.046, tilt: 0.01, speed: 0.22, au: '19.18 AU', period: '84 y', rot: '17 h 14 m', density: '1.2 g/cm³', moons: '25†', facts: 'Rotates on its side (possibly from a giant impact); faint rings; thick H, He, methane atmosphere.' },
    { name: 'Neptune', group: 'jovian', color: '#2563eb', size: 25, rOrbit: 0.98, ecc: 0.009, tilt: 0.03, speed: 0.14, au: '30.06 AU', period: '165 y', rot: '16 h 3 m', density: '1.7 g/cm³', moons: '13†', facts: 'Very windy (>1000 km/h); Great Dark Spot. Moon Triton has a retrograde orbit (probably captured) and active volcanism.' },
    { name: 'Pluto*', group: 'dwarf', color: '#cbd5e1', size: 12, rOrbit: 1.12, ecc: 0.249, tilt: 0.30, speed: 0.10, au: '39.44 AU', period: '248 y', rot: '6.4 d', density: '1.8 g/cm³', moons: '1†', facts: 'Small and icy; sometimes crosses inside Neptune\'s orbit; moon Charon. (*Book counts as 9th planet; since 2006 classified as a dwarf planet.)' }
  ];

  let filter = 'all';
  let selectedIdx = 4; // Jupiter
  let stageMode = 'solar'; // 'solar' (3D Solar System & Halley's Comet) | 'nebula' (3D Nebular Theory Formation)
  let nebProg = 0; // 0 -> 5 continuous across the 5 Nebular Theory stages!
  let simTime = 0;
  let playing = true;

  // 110 deterministic 3D rocky asteroids orbiting between Mars (0.47) and Jupiter (0.62)
  const ASTEROIDS = Array.from({ length: 110 }, (_, i) => {
    const s1 = Math.sin(i * 19.13) * 43758.5453;
    const s2 = Math.sin(i * 73.71) * 24634.6345;
    const s3 = Math.sin(i * 41.29) * 15731.7431;
    return {
      rNorm: 0.515 + (s1 - Math.floor(s1)) * 0.065,
      ang0: (s2 - Math.floor(s2)) * Math.PI * 2,
      zOff: ((s3 - Math.floor(s3)) - 0.5) * 0.03,
      speed: 0.72 + (1 - (s1 - Math.floor(s1))) * 0.22,
      sz: 1.0 + (i % 3) * 0.45
    };
  });

  // 200 deterministic 3D gas & dust particles for Nebular Theory simulation
  const NEB_PARTICLES = Array.from({ length: 200 }, (_, i) => {
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233) * 24634.6345;
    const s3 = Math.sin(i * 39.425) * 15731.7431;
    const r0 = 0.12 + (s1 - Math.floor(s1)) * 0.88;
    const ang0 = (s2 - Math.floor(s2)) * Math.PI * 2;
    const z0 = ((s3 - Math.floor(s3)) - 0.5) * 2;
    const ringIdx = Math.min(7, Math.floor(r0 * 8));
    return { r0, ang0, z0, ringIdx, isInner: r0 < 0.44 };
  });

  let camYaw = -0.35;
  let camPitch = 0.56;
  let draggingCam = false;
  let lastPtrX = 0;
  let lastPtrY = 0;

  let canvas, ctx;
  let els = {};

  const stars = Array.from({ length: 85 }, (_, i) => {
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233) * 24634.6345;
    return { x: s1 - Math.floor(s1), y: s2 - Math.floor(s2), r: 0.6 + (i % 3) * 0.4, a: 0.25 + (s1 - Math.floor(s1)) * 0.55 };
  });

  function solveKepler(M, ecc) {
    let E = M;
    for (let i = 0; i < 6; i++) E = E - (E - ecc * Math.sin(E) - M) / (1 - ecc * Math.cos(E));
    return E;
  }

  function project(wx, wy, wz, cx, cy) {
    const cyaw = Math.cos(camYaw), syaw = Math.sin(camYaw);
    const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
    const x1 = wx * cyaw - wy * syaw;
    const y1 = wx * syaw + wy * cyaw;
    const depth = -y1 * cp + wz * sp;
    const up = y1 * sp + wz * cp;
    const fov = 860;
    const scale = fov / (fov - depth);
    return { x: cx + x1 * scale, y: cy - up * scale, depth, scale };
  }

  function renderNebula3D() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const w = canvas.clientWidth || 760;
    const h = canvas.clientHeight || 420;
    ctx.fillStyle = isLight ? '#f1f5f9' : '#050811';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.fillStyle = isLight ? 'rgba(100,116,139,0.22)' : 'rgba(226,232,240,0.6)';
    for (const s of stars) {
      ctx.globalAlpha = s.a;
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    const cx = w * 0.5;
    const cy = h * 0.52;
    const maxR = Math.min(w * 0.42, h * 0.44, 225);

    // Stage progress values (0 -> 5):
    // 0..1: Large slow nebula shrinking
    // 1..2: Flattens into fast-spinning disk
    // 2..3: Protosun ignites at center + frost line glows
    // 3..4: Accretion into clumps / planetesimals
    // 4..5: Clean rocky inner + gas/ice outer planets!
    const shrink = 1 - Math.min(1, nebProg / 2) * 0.25;
    const flat = Math.max(0, 1 - Math.min(1, Math.max(0, (nebProg - 0.5) / 1.4)));
    const sunIgnite = Math.min(1, Math.max(0, (nebProg - 1.8) / 1.0));
    const accrete = Math.min(1, Math.max(0, (nebProg - 2.8) / 1.3));
    const spinBoost = 0.4 + Math.min(1, nebProg / 2) * 1.4;

    // Draw frost line ring once Sun ignites
    if (sunIgnite > 0.2) {
      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = `rgba(56,189,248,${(sunIgnite * 0.45).toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      const frostR = maxR * 0.44 * shrink;
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const pt = project(Math.cos(a) * frostR, Math.sin(a) * frostR, 0, cx, cy);
        if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Draw particles (smoothly clumping into 8 orbiting planets during accretion!)
    const ringRadii = [0.20, 0.28, 0.36, 0.43, 0.58, 0.72, 0.85, 0.96];
    const items = [];

    NEB_PARTICLES.forEach((pt) => {
      const targetR = ringRadii[pt.ringIdx];
      const rNorm = pt.r0 * (1 - accrete) + targetR * accrete;
      const targetAng = simTime * (1.8 / (0.3 + targetR)) + pt.ringIdx * 1.1;
      const freeAng = pt.ang0 + simTime * spinBoost * (1.2 / (0.35 + pt.r0));
      let dAng = targetAng - freeAng;
      while (dAng > Math.PI) dAng -= Math.PI * 2;
      while (dAng < -Math.PI) dAng += Math.PI * 2;
      const ang = freeAng + dAng * accrete;

      const R = rNorm * maxR * shrink;
      const wx = Math.cos(ang) * R;
      const wy = Math.sin(ang) * R;
      const wz = pt.z0 * maxR * 0.55 * flat;
      const pr = project(wx, wy, wz, cx, cy);
      items.push({
        depth: pr.depth,
        draw: () => {
          ctx.fillStyle = pt.isInner ? '#f59e0b' : '#38bdf8';
          ctx.globalAlpha = 0.75 * (1 - accrete * 0.55);
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, (2.2 + (1 - accrete) * 1.2) * pr.scale, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      });
    });

    // Growing planets during steps 4 & 5
    if (accrete > 0.25) {
      ringRadii.forEach((rN, idx) => {
        const ang = simTime * (1.8 / (0.3 + rN)) + idx * 1.1;
        const R = rN * maxR * shrink;
        const pr = project(Math.cos(ang) * R, Math.sin(ang) * R, 0, cx, cy);
        const pCol = PLANETS[idx].color;
        const pR = (idx < 4 ? 4.8 : (idx === 4 ? 10 : 8)) * accrete * pr.scale;
        items.push({
          depth: pr.depth,
          draw: () => {
            ctx.fillStyle = pCol;
            ctx.beginPath(); ctx.arc(pr.x, pr.y, pR, 0, Math.PI * 2); ctx.fill();
          }
        });
      });
    }

    // Center Protosun / Ignited Sun
    const sunP = project(0, 0, 0, cx, cy);
    items.push({
      depth: sunP.depth,
      draw: () => {
        const sr = (8 + sunIgnite * 13) * sunP.scale;
        const glow = ctx.createRadialGradient(sunP.x, sunP.y, sr * 0.2, sunP.x, sunP.y, sr * (2.6 + sunIgnite));
        glow.addColorStop(0, `rgba(254,240,138,${(0.35 + sunIgnite * 0.55).toFixed(2)})`);
        glow.addColorStop(0.5, `rgba(245,158,11,${(0.2 + sunIgnite * 0.35).toFixed(2)})`);
        glow.addColorStop(1, 'rgba(245,158,11,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(sunP.x, sunP.y, sr * (2.6 + sunIgnite), 0, Math.PI * 2); ctx.fill();
        if (sunIgnite > 0.15) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.arc(sunP.x, sunP.y, sr, 0, Math.PI * 2); ctx.fill();
        }
      }
    });

    items.sort((a, b) => a.depth - b.depth).forEach((it) => it.draw());

    // Step indicator badge (top-left)
    const stepNum = Math.min(5, Math.floor(nebProg) + 1);
    const stepTitles = [
      '1. Rotating Nebula — Gas & dust cloud begins to shrink',
      '2. Flattening — Spins faster & flattens into a disk',
      '3. Sun Ignites — Protosun forms at center (hot inner / icy outer)',
      '4. Accretion — Solid bits collide & stick into planetesimals',
      '5. Planets Formed — Rocky inner planets & gas/ice Jovian planets!'
    ];
    ctx.font = '700 12.5px system-ui, sans-serif';
    ctx.fillStyle = isLight ? '#0f172a' : '#f1f5f9';
    ctx.textAlign = 'left';
    ctx.fillText(stepTitles[stepNum - 1], 14, 24);
    ctx.font = '11.5px system-ui, sans-serif';
    ctx.fillStyle = '#f59e0b'; ctx.fillText('● Inner: Metals & rock (too hot for ice)', 14, 44);
    ctx.fillStyle = '#38bdf8'; ctx.fillText('● Outer: Ices & gases (beyond frost line)', 14, 60);
    ctx.fillStyle = isLight ? '#475569' : '#94a3b8';
    ctx.fillText('Drag to rotate 3D Nebula  •  Click steps 1–5 above to jump', 14, h - 14);
  }

  function render3DSolarSystem() {
    if (stageMode === 'nebula') { renderNebula3D(); return; }
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const w = canvas.clientWidth || 760;
    const h = canvas.clientHeight || 420;
    ctx.fillStyle = isLight ? '#f1f5f9' : '#050811';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.fillStyle = isLight ? 'rgba(100,116,139,0.22)' : 'rgba(226,232,240,0.6)';
    for (const s of stars) {
      ctx.globalAlpha = s.a;
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    const cx = w * 0.5;
    const cy = h * 0.52;
    const maxR = Math.min(w * 0.42, h * 0.44, 240);

    // Helper for realistic elliptical + inclined 3D orbit with Sun at focus (origin)
    const planetWorldPos = (p, E) => {
      const a = p.rOrbit * maxR;
      const b = a * Math.sqrt(1 - p.ecc * p.ecc);
      const lx = a * (Math.cos(E) - p.ecc); // Perihelion at E = 0 -> a*(1-e)
      const ly = b * Math.sin(E);
      return { wx: lx, wy: ly * Math.cos(p.tilt), wz: ly * Math.sin(p.tilt) };
    };

    // Draw all 9 realistic elliptical orbits (including Pluto crossing inside Neptune's orbit!)
    PLANETS.forEach((p, idx) => {
      ctx.save();
      if (p.group === 'dwarf') ctx.setLineDash([3, 4]);
      ctx.strokeStyle = idx === selectedIdx ? p.color : (isLight ? 'rgba(30,41,59,0.22)' : 'rgba(148,163,184,0.22)');
      ctx.lineWidth = idx === selectedIdx ? 1.8 : 1;
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const wpt = planetWorldPos(p, (i / 72) * Math.PI * 2);
        const pt = project(wpt.wx, wpt.wy, wpt.wz, cx, cy);
        if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.restore();
    });

    // Draw Asteroid Belt between Mars (0.47) and Jupiter (0.62) + Ceres!
    ctx.save();
    ctx.fillStyle = isLight ? 'rgba(100,116,139,0.58)' : 'rgba(148,163,184,0.62)';
    ASTEROIDS.forEach((ast) => {
      const a = ast.ang0 + simTime * ast.speed;
      const R = ast.rNorm * maxR;
      const pt = project(Math.cos(a) * R, Math.sin(a) * R, ast.zOff * maxR, cx, cy);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, ast.sz * pt.scale, 0, Math.PI * 2);
      ctx.fill();
    });

    // Largest asteroid: Ceres (orbiting right in the belt)
    const ceresAng = simTime * 0.82 + 2.2;
    const ceresR = 0.545 * maxR;
    const ceresP = project(Math.cos(ceresAng) * ceresR, Math.sin(ceresAng) * ceresR, 0, cx, cy);
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath(); ctx.arc(ceresP.x, ceresP.y, 3.2 * ceresP.scale, 0, Math.PI * 2); ctx.fill();
    ctx.font = '10.5px system-ui, sans-serif';
    ctx.fillStyle = isLight ? '#475569' : '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText('Ceres (Asteroid Belt)', ceresP.x, ceresP.y - 7);
    ctx.restore();

    // Halley's Comet stretched & tilted 3D orbit (e = 0.72, tilted 18°!)
    const ce = 0.72;
    const ca = maxR * 0.68;
    const cb = ca * Math.sqrt(1 - ce * ce);
    const cTilt = 0.34;
    const cometAtE = (E) => {
      const lx = ca * (Math.cos(E) + ce); // Sun at origin (focus) -> Perihelion at E = PI (-ca*(1-ce))
      const ly = cb * Math.sin(E);
      return { wx: lx, wy: ly * Math.cos(cTilt), wz: ly * Math.sin(cTilt) };
    };

    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(56,189,248,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i <= 72; i++) {
      const wpt = cometAtE((i / 72) * Math.PI * 2);
      const pt = project(wpt.wx, wpt.wy, wpt.wz, cx, cy);
      if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
    ctx.restore();

    // Collect depth-sorted drawables: Sun, 8 Planets, and Halley's Comet
    const drawables = [];
    const sunP = project(0, 0, 0, cx, cy);
    drawables.push({
      depth: sunP.depth,
      draw: () => {
        const sr = 18 * sunP.scale;
        const glow = ctx.createRadialGradient(sunP.x, sunP.y, sr * 0.4, sunP.x, sunP.y, sr * 2.2);
        glow.addColorStop(0, 'rgba(251,191,36,0.4)'); glow.addColorStop(1, 'rgba(251,191,36,0)');
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sunP.x, sunP.y, sr * 2.2, 0, Math.PI * 2); ctx.fill();
        const sg = ctx.createRadialGradient(sunP.x - 3, sunP.y - 3, 2, sunP.x, sunP.y, sr);
        sg.addColorStop(0, '#fef08a'); sg.addColorStop(1, '#f59e0b');
        ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunP.x, sunP.y, sr, 0, Math.PI * 2); ctx.fill();
      }
    });

    PLANETS.forEach((p, idx) => {
      const M = (simTime * p.speed + idx * 1.1) % (Math.PI * 2);
      const E = solveKepler(M, p.ecc);
      const wpt = planetWorldPos(p, E);
      const pt = project(wpt.wx, wpt.wy, wpt.wz, cx, cy);
      const r = (p.group === 'dwarf' ? 3.5 : p.group === 'terrestrial' ? 4.5 : (p.name === 'Jupiter' ? 10 : p.name === 'Saturn' ? 8.5 : 7)) * pt.scale;
      drawables.push({
        depth: pt.depth,
        draw: () => {
          if (p.name === 'Saturn') {
            ctx.save();
            ctx.strokeStyle = 'rgba(234,179,8,0.75)';
            ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.ellipse(pt.x, pt.y, r * 2.1, r * 0.65, -0.3, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          }
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2); ctx.fill();
          if (idx === selectedIdx) {
            ctx.strokeStyle = isLight ? '#0f172a' : '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(pt.x, pt.y, r + 4, 0, Math.PI * 2); ctx.stroke();
          }
          if (idx === selectedIdx || p.name === 'Earth' || p.name === 'Jupiter' || p.name === 'Saturn' || p.name === 'Pluto*') {
            ctx.font = '11px system-ui, sans-serif';
            ctx.fillStyle = isLight ? '#0f172a' : '#e2e8f0';
            ctx.textAlign = 'center';
            ctx.fillText(p.name, pt.x, pt.y - r - 6);
          }
        }
      });
    });

    // Halley's Comet with 3D Ion Tail (blue, straight away from Sun) & Dust Tail (yellow, slightly curved)!
    const cM = (simTime * 0.85) % (Math.PI * 2);
    const cE = solveKepler(cM, ce);
    const cW = cometAtE(cE);
    const cP = project(cW.wx, cW.wy, cW.wz, cx, cy);
    const cDist = Math.hypot(cW.wx, cW.wy, cW.wz) || 1;
    const prox = Math.max(0, 1 - (cDist - ca * (1 - ce)) / (2 * ca * ce));
    const tailWorldLen = 22 + Math.pow(prox, 1.25) * 95;

    // Unit vector pointing away from Sun in 3D
    const awX = cW.wx / cDist, awY = cW.wy / cDist, awZ = cW.wz / cDist;
    const ionTip = project(cW.wx + awX * tailWorldLen, cW.wy + awY * tailWorldLen, cW.wz + awZ * tailWorldLen, cx, cy);

    // Slight lag behind comet velocity for dust tail
    const cW2 = cometAtE(solveKepler(cM + 0.05, ce));
    const vx = cW2.wx - cW.wx, vy = cW2.wy - cW.wy, vz = cW2.wz - cW.wz;
    const vLen = Math.hypot(vx, vy, vz) || 1;
    const dustTip = project(
      cW.wx + (awX * 0.85 - (vx / vLen) * 0.35) * tailWorldLen * 0.9,
      cW.wy + (awY * 0.85 - (vy / vLen) * 0.35) * tailWorldLen * 0.9,
      cW.wz + (awZ * 0.85 - (vz / vLen) * 0.35) * tailWorldLen * 0.9,
      cx, cy
    );

    drawables.push({
      depth: cP.depth,
      draw: () => {
        // Dust tail
        ctx.save();
        const dg = ctx.createLinearGradient(cP.x, cP.y, dustTip.x, dustTip.y);
        dg.addColorStop(0, 'rgba(253,224,71,0.7)'); dg.addColorStop(1, 'rgba(253,224,71,0)');
        ctx.strokeStyle = dg; ctx.lineWidth = 6 * cP.scale; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cP.x, cP.y); ctx.lineTo(dustTip.x, dustTip.y); ctx.stroke();

        // Ion tail
        const ig = ctx.createLinearGradient(cP.x, cP.y, ionTip.x, ionTip.y);
        ig.addColorStop(0, 'rgba(56,189,248,0.85)'); ig.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.strokeStyle = ig; ctx.lineWidth = 3.5 * cP.scale;
        ctx.beginPath(); ctx.moveTo(cP.x, cP.y); ctx.lineTo(ionTip.x, ionTip.y); ctx.stroke();

        // Coma + Nucleus
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(cP.x, cP.y, 4 * cP.scale, 0, Math.PI * 2); ctx.fill();
        ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = '#38bdf8'; ctx.textAlign = 'center';
        ctx.fillText("Halley's Comet", cP.x, cP.y - 10);
        ctx.restore();
      }
    });

    drawables.sort((a, b) => a.depth - b.depth).forEach((d) => d.draw());

    // Legend
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8'; ctx.fillText('— Ion tail (solar wind)', 14, 22);
    ctx.fillStyle = '#eab308'; ctx.fillText('— Dust tail (radiation pressure)', 14, 39);
    ctx.fillStyle = isLight ? '#475569' : '#94a3b8';
    ctx.fillText('Drag to rotate 3D Solar System  •  Comet tails ALWAYS point away from the Sun!', 14, h - 14);
  }

  function renderPlanets() {
    els.grid.innerHTML = '';
    const visible = PLANETS.map((p, idx) => ({ ...p, idx })).filter((p) => filter === 'all' || p.group === filter);
    if (!visible.some((p) => p.idx === selectedIdx)) selectedIdx = visible[0].idx;

    visible.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `planet-tile${p.idx === selectedIdx ? ' active' : ''}`;
      btn.innerHTML = `
        <span class="planet-dot" style="width:${p.size}px;height:${p.size}px;background:${p.color};"></span>
        <span class="planet-name">${p.name}</span>
        <span class="planet-au mono">${p.au}</span>
      `;
      btn.addEventListener('click', () => { selectedIdx = p.idx; renderPlanets(); render3DSolarSystem(); });
      els.grid.appendChild(btn);
    });

    const cur = PLANETS[selectedIdx];
    const groupLabel = cur.group === 'terrestrial' ? 'Terrestrial (Inner — small, rocky, high density, slow spin, few moons, no rings)' : cur.group === 'jovian' ? 'Jovian (Outer — huge, gas/ice, low density, fast spin, many moons & rings)' : 'Dwarf Planet (since 2006; small & icy)';
    els.detail.innerHTML = `
      <div class="panel-head">
        <div>
          <strong style="font-size: 1rem;">${cur.name}</strong>
          <span class="panel-sub" style="display:block;">${groupLabel}</span>
        </div>
      </div>
      <div class="planet-stats">
        <div class="stat-box"><span>Distance</span><strong class="mono">${cur.au}</strong></div>
        <div class="stat-box"><span>Orbit Period</span><strong class="mono">${cur.period}</strong></div>
        <div class="stat-box"><span>Rotation</span><strong class="mono">${cur.rot}</strong></div>
        <div class="stat-box"><span>Density</span><strong class="mono">${cur.density}</strong></div>
        <div class="stat-box"><span>Moons</span><strong class="mono">${cur.moons}</strong></div>
      </div>
      <p class="phase-desc" style="font-size: 13px; color: var(--fg); min-height: 2.8em;">${cur.facts}</p>
    `;
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const wrap = document.getElementById('cm-stageWrap');
    const w = Math.max(260, Math.floor(wrap.getBoundingClientRect().width));
    const h = w < 560 ? 350 : 420;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render3DSolarSystem();
  }

  function tick(dt) {
    if (playing) {
      simTime += dt * 0.8;
      if (stageMode === 'nebula') nebProg = (nebProg + dt * 0.35) % 5.6;
      render3DSolarSystem();
    }
  }

  function render() { render3DSolarSystem(); renderPlanets(); }

  function init() {
    canvas = document.getElementById('cm-stageCanvas');
    ctx = canvas.getContext('2d');
    els = {
      togglePlay: document.getElementById('cm-togglePlay'),
      modeSolar: document.getElementById('cm-modeSolar'),
      modeNebula: document.getElementById('cm-modeNebula'),
      nebSteps: document.getElementById('cm-nebSteps'),
      grid: document.getElementById('pl-grid'),
      detail: document.getElementById('pl-detail')
    };

    els.togglePlay.addEventListener('click', () => { playing = !playing; els.togglePlay.textContent = playing ? 'Pause' : 'Play'; });
    if (els.modeSolar && els.modeNebula) {
      els.modeSolar.addEventListener('click', () => {
        stageMode = 'solar';
        els.modeSolar.classList.add('active-chip');
        els.modeNebula.classList.remove('active-chip');
        if (els.nebSteps) els.nebSteps.classList.add('hidden');
        render3DSolarSystem();
      });
      els.modeNebula.addEventListener('click', () => {
        stageMode = 'nebula';
        nebProg = 0;
        els.modeNebula.classList.add('active-chip');
        els.modeSolar.classList.remove('active-chip');
        if (els.nebSteps) els.nebSteps.classList.remove('hidden');
        render3DSolarSystem();
      });
    }
    document.querySelectorAll('[data-neb-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        nebProg = Number(btn.dataset.nebStep);
        render3DSolarSystem();
      });
    });
    document.querySelectorAll('[data-pl-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filter = btn.dataset.plFilter;
        document.querySelectorAll('[data-pl-filter]').forEach((b) => b.classList.toggle('active-chip', b === btn));
        renderPlanets();
      });
    });
    document.querySelectorAll('[data-cm-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = btn.dataset.cmCam;
        if (p === '3d') { camYaw = -0.35; camPitch = 0.56; }
        else if (p === 'top') { camYaw = 0; camPitch = 1.48; }
        else if (p === 'side') { camYaw = 0; camPitch = 0.12; }
        render3DSolarSystem();
      });
    });

    canvas.addEventListener('pointerdown', (e) => { draggingCam = true; lastPtrX = e.clientX; lastPtrY = e.clientY; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!draggingCam) return;
      camYaw += (e.clientX - lastPtrX) * 0.009;
      camPitch = Math.max(-1.48, Math.min(1.48, camPitch + (e.clientY - lastPtrY) * 0.009));
      lastPtrX = e.clientX; lastPtrY = e.clientY;
      render3DSolarSystem();
    });
    canvas.addEventListener('pointerup', () => { draggingCam = false; });
    canvas.addEventListener('pointercancel', () => { draggingCam = false; });

    renderPlanets();
  }

  return { init, resize, tick, render };
})();
