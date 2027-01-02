window.AstroModules = window.AstroModules || {};

window.AstroModules.days = (() => {
  // Single big 3D rotatable stage with mode toggle: 'day' (Solar vs Sidereal Day) | 'month' (Synodic vs Sidereal Month)
  let mode = 'day';
  let t = 1.05; // 0..1.0 (360° Sidereal) -> 1.0..1.35 (pause beat) -> 1.35..1.65 (extra turn) -> 1.65..2.10 (pause beat)
  let playing = true;

  let camYaw = 0;
  let camPitch = 1.22; // Slight 3D tilt by default (drag to rotate freely!)
  let draggingCam = false;
  let lastPtrX = 0;
  let lastPtrY = 0;

  let canvas, ctx;
  let els = {};

  const stars = Array.from({ length: 75 }, (_, i) => {
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233) * 24634.6345;
    return { x: s1 - Math.floor(s1), y: s2 - Math.floor(s2), r: 0.8 + (i % 3) * 0.4, a: 0.25 + (s1 - Math.floor(s1)) * 0.5 };
  });

  function getColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return {
      isLight,
      bg: isLight ? '#f1f5f9' : '#050811',
      cardBg: isLight ? 'rgba(255,255,255,0.88)' : 'rgba(15,23,42,0.84)',
      cardBorder: isLight ? '#cbd5e1' : '#334155',
      fg: isLight ? '#0f172a' : '#f1f5f9',
      muted: isLight ? '#475569' : '#94a3b8',
      star: isLight ? 'rgba(100,116,139,0.22)' : 'rgba(226,232,240,0.6)',
      orbit: isLight ? 'rgba(30,41,59,0.32)' : 'rgba(148,163,184,0.34)',
      sunCore: '#f59e0b',
      sunCenter: '#fef08a',
      earth: '#3b82f6',
      moon: '#f1f5f9',
      starRay: isLight ? '#d97706' : '#fef08a',
      extraWedge: 'rgba(249,115,22,0.35)',
      extraStroke: '#f97316'
    };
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

  function render() {
    const c = getColors();
    const w = canvas.clientWidth || 760;
    const h = canvas.clientHeight || 420;
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.fillStyle = c.star;
    for (const s of stars) {
      ctx.globalAlpha = s.a;
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    const cx = w * 0.44;
    const cy = h * 0.54;
    const orbitR = Math.min(w * 0.34, h * 0.42, 195);

    // Sun sits at (-orbitR * 0.55, 0, 0) in world space
    const sunWx = -orbitR * 0.55;
    const sunProj = project(sunWx, 0, 0, cx, cy);

    // Earth starts at angle -0.35 rad around Sun, moves CCW to +0.25 rad (exaggerated ~34° for crystal clarity!)
    const a1 = -0.32;
    const a2 = 0.28;
    const moveFrac = Math.min(1, t);
    const aCur = a1 + (a2 - a1) * moveFrac;

    const e1x = sunWx + Math.cos(a1) * orbitR, e1y = Math.sin(a1) * orbitR;
    const e2x = sunWx + Math.cos(a2) * orbitR, e2y = Math.sin(a2) * orbitR;
    const eCx = sunWx + Math.cos(aCur) * orbitR, eCy = Math.sin(aCur) * orbitR;

    // Orbit arc around Sun
    ctx.save();
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = c.orbit;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = a1 - 0.3 + (i / 48) * (a2 - a1 + 0.6);
      const p = project(sunWx + Math.cos(a) * orbitR, Math.sin(a) * orbitR, 0, cx, cy);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();

    // Base direction: from Earth1 to Sun (also points toward a ★ Distant Star in that exact direction!)
    const baseAng = a1 + Math.PI;
    const targetAng = a2 + Math.PI;
    const extraAngle = targetAng - baseAng; // positive CCW extra turn!

    let curAng;
    if (t <= 1.0) curAng = baseAng + t * Math.PI * 2;
    else if (t <= 1.35) curAng = baseAng;
    else curAng = baseAng + Math.min(1, (t - 1.35) / 0.3) * extraAngle;

    // Parallel ★ Distant Star ray from Day/Month 2 position
    const pE2 = project(e2x, e2y, 0, cx, cy);
    const pStar = project(e2x + Math.cos(baseAng) * 145, e2y + Math.sin(baseAng) * 145, 0, cx, cy);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = c.starRay;
    ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(pE2.x, pE2.y); ctx.lineTo(pStar.x, pStar.y); ctx.stroke();
    ctx.fillStyle = c.starRay;
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ Same Distant Star (360°)', pStar.x, pStar.y - 10);
    ctx.restore();

    // Line from Position 2 to Sun
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(245,158,11,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(pE2.x, pE2.y); ctx.lineTo(sunProj.x, sunProj.y); ctx.stroke();
    ctx.restore();

    // Highlight EXTRA ANGLE WEDGE in 3D plane once t >= 0.98!
    const wedgeR = mode === 'day' ? 68 : 66;
    if (t >= 0.98) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pE2.x, pE2.y);
      for (let i = 0; i <= 16; i++) {
        const a = baseAng + (i / 16) * extraAngle;
        const p = project(e2x + Math.cos(a) * wedgeR, e2y + Math.sin(a) * wedgeR, 0, cx, cy);
        ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.fillStyle = c.extraWedge;
      ctx.fill();
      ctx.strokeStyle = c.extraStroke;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const midA = baseAng + extraAngle * 0.5;
      const lblP = project(e2x + Math.cos(midA) * (wedgeR + 26), e2y + Math.sin(midA) * (wedgeR + 26), 0, cx, cy);
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.fillStyle = c.extraStroke;
      ctx.textAlign = 'center';
      ctx.fillText(mode === 'day' ? '+1° extra (~4 min)' : '+27° extra (~2.2 d)', lblP.x, lblP.y + 4);
      ctx.restore();
    }

    // Sun
    const sr = 28 * sunProj.scale;
    const glow = ctx.createRadialGradient(sunProj.x, sunProj.y, sr * 0.4, sunProj.x, sunProj.y, sr * 2.2);
    glow.addColorStop(0, 'rgba(251,191,36,0.38)'); glow.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sunProj.x, sunProj.y, sr * 2.2, 0, Math.PI * 2); ctx.fill();
    const sg = ctx.createRadialGradient(sunProj.x - 4, sunProj.y - 4, 2, sunProj.x, sunProj.y, sr);
    sg.addColorStop(0, c.sunCenter); sg.addColorStop(1, c.sunCore);
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(sunProj.x, sunProj.y, sr, 0, Math.PI * 2); ctx.fill();
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = c.muted; ctx.textAlign = 'center';
    ctx.fillText('Sun', sunProj.x, sunProj.y + sr + 16);

    // Ghost Earth at Start Position 1
    const pE1 = project(e1x, e1y, 0, cx, cy);
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = c.earth;
    ctx.beginPath(); ctx.arc(pE1.x, pE1.y, (mode === 'day' ? 22 : 13) * pE1.scale, 0, Math.PI * 2); ctx.fill();
    const pA1 = project(e1x + Math.cos(baseAng) * 42, e1y + Math.sin(baseAng) * 42, 0, cx, cy);
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(pE1.x, pE1.y); ctx.lineTo(pA1.x, pA1.y); ctx.stroke();
    ctx.restore();
    ctx.font = '11.5px system-ui, sans-serif';
    ctx.fillStyle = c.muted; ctx.textAlign = 'center';
    ctx.fillText(mode === 'day' ? '1. Start: Day 1 Noon' : '1. Start: New Moon', pE1.x, pE1.y + 38);

    // Current moving Earth (+ Moon if month mode)
    const pCur = project(eCx, eCy, 0, cx, cy);
    if (mode === 'day') {
      const eR = 24 * pCur.scale;
      ctx.fillStyle = c.earth;
      ctx.beginPath(); ctx.arc(pCur.x, pCur.y, eR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
      const tip = project(eCx + Math.cos(curAng) * 46, eCy + Math.sin(curAng) * 46, 0, cx, cy);
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(pCur.x, pCur.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
    } else {
      const mOrbitR = 66;
      // Moon orbit ring around current Earth
      ctx.save();
      ctx.strokeStyle = c.orbit; ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const p = project(eCx + Math.cos(a) * mOrbitR, eCy + Math.sin(a) * mOrbitR, 0, cx, cy);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = c.earth;
      ctx.beginPath(); ctx.arc(pCur.x, pCur.y, 14 * pCur.scale, 0, Math.PI * 2); ctx.fill();

      const mP = project(eCx + Math.cos(curAng) * mOrbitR, eCy + Math.sin(curAng) * mOrbitR, 0, cx, cy);
      ctx.fillStyle = c.moon;
      ctx.beginPath(); ctx.arc(mP.x, mP.y, 8 * mP.scale, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = c.muted; ctx.lineWidth = 1.2; ctx.stroke();
    }

    // Bottom legend
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = c.muted; ctx.textAlign = 'left';
    ctx.fillText('Drag to rotate 3D view  •  Orbital angle exaggerated so the extra turn is clearly visible', 14, h - 14);

    // Sync slider & status
    els.slider.value = Math.min(1.65, t).toFixed(2);
    if (mode === 'day') {
      if (t < 0.05) els.status.innerHTML = '<strong>Step 1 — Day 1 Noon:</strong> Red observer arrow points straight at both the <strong>Sun</strong> and a <strong>★ Distant Star</strong>.';
      else if (t < 0.98) els.status.innerHTML = `<strong>Spinning (${Math.round(t * 360)}° / 360°):</strong> Earth spins counter-clockwise while moving forward along its orbit around the Sun.`;
      else if (t <= 1.35) els.status.innerHTML = '<strong>Step 2 — Sidereal Day (23 h 56 m 4 s):</strong> Exactly 360° complete! Arrow points back at the <strong>★ Distant Star</strong>—NOT yet at the Sun (see orange gap).';
      else if (t < 1.64) els.status.innerHTML = '<strong>Spinning the extra ~1° (~4 minutes)…</strong> Catching up to the Sun because Earth moved along its orbit.';
      else els.status.innerHTML = '<strong>Step 3 — Solar Day (24 h 00 m):</strong> Arrow points straight at the <strong>Sun</strong> again (Day 2 Noon)!';
    } else {
      if (t < 0.05) els.status.innerHTML = '<strong>Step 1 — Month 1 New Moon:</strong> Moon lines up with both the <strong>Sun</strong> and a <strong>★ Distant Star</strong>.';
      else if (t < 0.98) els.status.innerHTML = `<strong>Orbiting (${Math.round(t * 360)}° / 360°):</strong> Moon orbits Earth while Earth moves ~27° around the Sun.`;
      else if (t <= 1.35) els.status.innerHTML = '<strong>Step 2 — Sidereal Month (27⅓ days):</strong> True 360° orbit done (aligned with <strong>★ Distant Star</strong>)—NOT yet New Moon!';
      else if (t < 1.64) els.status.innerHTML = '<strong>Traveling the extra ~27° (~2.2 days)…</strong> Catching back up to the Sun–Earth line.';
      else els.status.innerHTML = '<strong>Step 3 — Synodic Month (29½ days):</strong> Aligned with the <strong>Sun</strong> again (Month 2 New Moon)!';
    }
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const wrap = document.getElementById('dy-stageWrap');
    const w = Math.max(260, Math.floor(wrap.getBoundingClientRect().width));
    const h = w < 560 ? 350 : 420;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
  }

  function tick(dt) {
    if (playing) { t = (t + dt * 0.26) % 2.1; render(); }
  }

  function setMode(next) {
    mode = next;
    els.modeDay.classList.toggle('active-chip', mode === 'day');
    els.modeMonth.classList.toggle('active-chip', mode === 'month');
    els.step2.textContent = mode === 'day' ? '2. Sidereal (23h 56m)' : '2. Sidereal (27⅓ d)';
    els.step3.textContent = mode === 'day' ? '3. Solar (24h)' : '3. Synodic (29½ d)';
    render();
  }

  function init() {
    canvas = document.getElementById('dy-stageCanvas');
    ctx = canvas.getContext('2d');
    els = {
      play: document.getElementById('dy-play'),
      modeDay: document.getElementById('dy-modeDay'),
      modeMonth: document.getElementById('dy-modeMonth'),
      step1: document.getElementById('dy-step1'),
      step2: document.getElementById('dy-step2'),
      step3: document.getElementById('dy-step3'),
      slider: document.getElementById('dy-slider'),
      status: document.getElementById('dy-status')
    };

    els.play.addEventListener('click', () => { playing = !playing; els.play.textContent = playing ? 'Pause' : 'Play'; });
    els.modeDay.addEventListener('click', () => setMode('day'));
    els.modeMonth.addEventListener('click', () => setMode('month'));
    els.step1.addEventListener('click', () => { playing = false; els.play.textContent = 'Play'; t = 0; render(); });
    els.step2.addEventListener('click', () => { playing = false; els.play.textContent = 'Play'; t = 1.05; render(); });
    els.step3.addEventListener('click', () => { playing = false; els.play.textContent = 'Play'; t = 1.65; render(); });
    els.slider.addEventListener('input', () => { playing = false; els.play.textContent = 'Play'; t = Number(els.slider.value); render(); });

    document.querySelectorAll('[data-dy-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = btn.dataset.dyCam;
        if (p === '3d') { camYaw = 0; camPitch = 0.72; }
        else if (p === 'top') { camYaw = 0; camPitch = 1.48; }
        render();
      });
    });

    canvas.addEventListener('pointerdown', (e) => { draggingCam = true; lastPtrX = e.clientX; lastPtrY = e.clientY; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!draggingCam) return;
      camYaw += (e.clientX - lastPtrX) * 0.009;
      camPitch = Math.max(0.15, Math.min(1.5, camPitch + (e.clientY - lastPtrY) * 0.009));
      lastPtrX = e.clientX; lastPtrY = e.clientY;
      render();
    });
    canvas.addEventListener('pointerup', () => { draggingCam = false; });
    canvas.addEventListener('pointercancel', () => { draggingCam = false; });
  }

  return { init, resize, tick, render };
})();
