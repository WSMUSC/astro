window.AstroModules = window.AstroModules || {};

window.AstroModules.kepler = (() => {
  let e = 0.55;
  let dAU = 1.52;
  let meanAnomaly = 0;
  let playing = true;

  let camYaw = -0.2;
  let camPitch = 0.92;
  let draggingCam = false;
  let lastPtrX = 0;
  let lastPtrY = 0;

  let canvas, ctx;
  let els = {};

  const stars = Array.from({ length: 70 }, (_, i) => {
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233) * 24634.6345;
    return { x: s1 - Math.floor(s1), y: s2 - Math.floor(s2), r: 0.7 + (i % 3) * 0.4, a: 0.25 + (s1 - Math.floor(s1)) * 0.5 };
  });

  function solveKepler(M, ecc) {
    let E = M;
    for (let i = 0; i < 6; i++) E = E - (E - ecc * Math.sin(E) - M) / (1 - ecc * Math.cos(E));
    return E;
  }

  function getColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return {
      isLight,
      bg: isLight ? '#f1f5f9' : '#050811',
      cardBg: isLight ? 'rgba(255,255,255,0.9)' : 'rgba(15,23,42,0.86)',
      cardBorder: isLight ? '#cbd5e1' : '#334155',
      fg: isLight ? '#0f172a' : '#f1f5f9',
      muted: isLight ? '#475569' : '#94a3b8',
      star: isLight ? 'rgba(100,116,139,0.22)' : 'rgba(226,232,240,0.6)',
      orbit: isLight ? 'rgba(30,41,59,0.36)' : 'rgba(148,163,184,0.38)',
      sunCore: '#f59e0b',
      sunCenter: '#fef08a',
      planet: '#38bdf8',
      wedge1: isLight ? 'rgba(37,99,235,0.24)' : 'rgba(56,189,248,0.26)',
      wedge2: isLight ? 'rgba(245,158,11,0.24)' : 'rgba(251,191,36,0.26)'
    };
  }

  function project(wx, wy, wz, cx, cy) {
    const cyaw = Math.cos(camYaw), syaw = Math.sin(camYaw);
    const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
    const x1 = wx * cyaw - wy * syaw;
    const y1 = wx * syaw + wy * cyaw;
    const depth = -y1 * cp + wz * sp;
    const up = y1 * sp + wz * cp;
    const fov = 840;
    const scale = fov / (fov - depth);
    return { x: cx + x1 * scale, y: cy - up * scale, depth, scale };
  }

  function render() {
    const c = getColors();
    const w = canvas.clientWidth || 760;
    const h = canvas.clientHeight || 420;
    const compact = w < 560;

    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.fillStyle = c.star;
    for (const s of stars) {
      ctx.globalAlpha = s.a;
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    const cx = compact ? w * 0.48 : w * 0.40;
    const cy = h * 0.53;
    const a = Math.min(w * (compact ? 0.38 : 0.31), 215);
    const b = a * Math.sqrt(1 - e * e);
    const focusOff = a * e; // Sun at +X focus (Perihelion on right, Aphelion on left)

    const ptAtM = (M) => {
      const E = solveKepler(M, e);
      return { wx: a * Math.cos(E), wy: b * Math.sin(E), E };
    };

    const sunP = project(focusOff, 0, 0, cx, cy);

    // Draw two Equal-Area wedges in 3D plane (same ΔM = 0.52 rad)
    const dM = 0.52;
    [
      { start: -dM / 2, color: c.wedge2 },
      { start: Math.PI - dM / 2, color: c.wedge1 }
    ].forEach((wd) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sunP.x, sunP.y);
      for (let i = 0; i <= 20; i++) {
        const wpt = ptAtM(wd.start + (i / 20) * dM);
        const p = project(wpt.wx, wpt.wy, 0, cx, cy);
        ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.fillStyle = wd.color;
      ctx.fill();
      ctx.restore();
    });

    // Elliptical orbit
    ctx.save();
    ctx.strokeStyle = c.orbit;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (let i = 0; i <= 88; i++) {
      const E = (i / 88) * Math.PI * 2;
      const p = project(a * Math.cos(E), b * Math.sin(E), 0, cx, cy);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();

    // Empty Focus 2
    if (e > 0.05) {
      const f2P = project(-focusOff, 0, 0, cx, cy);
      ctx.fillStyle = c.muted;
      ctx.beginPath(); ctx.arc(f2P.x, f2P.y, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Focus 2 (empty)', f2P.x, f2P.y + 16);
    }

    // Planet & radius vector
    const curW = ptAtM(meanAnomaly);
    const curP = project(curW.wx, curW.wy, 0, cx, cy);
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = c.muted;
    ctx.beginPath(); ctx.moveTo(sunP.x, sunP.y); ctx.lineTo(curP.x, curP.y); ctx.stroke();
    ctx.restore();

    // Depth sort Sun & Planet
    const drawSun = () => {
      const sr = 18 * sunP.scale;
      const sg = ctx.createRadialGradient(sunP.x - 3, sunP.y - 3, 2, sunP.x, sunP.y, sr);
      sg.addColorStop(0, c.sunCenter); sg.addColorStop(1, c.sunCore);
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunP.x, sunP.y, sr, 0, Math.PI * 2); ctx.fill();
      ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = c.muted; ctx.textAlign = 'center';
      ctx.fillText('Focus 1 (Sun)', sunP.x, sunP.y + sr + 14);
    };
    const drawPlanet = () => {
      ctx.fillStyle = c.planet; ctx.beginPath(); ctx.arc(curP.x, curP.y, 8.5 * curP.scale, 0, Math.PI * 2); ctx.fill();
    };
    if (curP.depth < sunP.depth) { drawPlanet(); drawSun(); } else { drawSun(); drawPlanet(); }

    // Perihelion & Aphelion labels
    const periP = project(a + 18, 0, 0, cx, cy);
    const aphP = project(-a - 18, 0, 0, cx, cy);
    ctx.font = '11.5px system-ui, sans-serif'; ctx.fillStyle = c.muted; ctx.textAlign = 'center';
    ctx.fillText('Perihelion (Fast)', periP.x, periP.y + 4);
    ctx.fillText('Aphelion (Slow)', aphP.x, aphP.y + 4);

    // Floating Kepler's 2nd & 3rd Law Readout Inset (top-right)
    const rNorm = 1 - e * Math.cos(curW.E);
    const relSpeed = Math.sqrt(Math.max(0.1, 2 / rNorm - 1));
    const d3 = Math.pow(dAU, 3);
    const T = Math.sqrt(d3);

    const boxW = compact ? 164 : 196;
    const boxH = 118;
    const boxX = w - boxW - 12;
    const boxY = 12;
    ctx.save();
    ctx.fillStyle = c.cardBg; ctx.strokeStyle = c.cardBorder; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(boxX, boxY, boxW, boxH, 10); ctx.fill(); ctx.stroke();

    ctx.font = '600 11.5px system-ui, sans-serif'; ctx.fillStyle = c.muted; ctx.textAlign = 'center';
    ctx.fillText("Kepler's Laws Live", boxX + boxW / 2, boxY + 20);
    ctx.font = '700 13px ui-monospace, SFMono-Regular, monospace'; ctx.fillStyle = c.planet;
    ctx.fillText(`Speed: ${relSpeed.toFixed(2)}×`, boxX + boxW / 2, boxY + 44);
    ctx.font = '11.5px ui-monospace, SFMono-Regular, monospace'; ctx.fillStyle = c.fg;
    ctx.fillText(`d = ${dAU.toFixed(2)} AU → d³ = ${d3.toFixed(2)}`, boxX + boxW / 2, boxY + 68);
    ctx.font = '700 12.5px ui-monospace, SFMono-Regular, monospace'; ctx.fillStyle = '#f59e0b';
    ctx.fillText(`T = √d³ = ${T.toFixed(2)} yrs`, boxX + boxW / 2, boxY + 90);
    ctx.font = '10.5px system-ui, sans-serif'; ctx.fillStyle = c.muted;
    ctx.fillText('Blue & Gold wedges = Equal Area!', boxX + boxW / 2, boxY + 108);
    ctx.restore();

    ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = c.muted; ctx.textAlign = 'left';
    ctx.fillText('Drag to rotate 3D view  •  Same time Δt sweeps equal areas (faster near Sun)', 14, h - 14);

    els.eccVal.textContent = `e = ${e.toFixed(2)}`;
    els.auVal.textContent = `d = ${dAU.toFixed(2)} AU`;
  }

  function updateGravity() {
    const mult = Number(els.gravDist.value);
    const frac = 1 / (mult * mult);
    els.gravDistVal.textContent = `${mult}× distance`;
    els.gravBar.style.width = `${(frac * 100).toFixed(1)}%`;
    els.gravText.textContent = `Force = 1 / ${(mult * mult).toFixed(mult % 1 === 0 ? 0 : 2)} = ${(frac * 100).toFixed(1)}%`;
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const wrap = document.getElementById('kp-stageWrap');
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
    if (playing) { meanAnomaly = (meanAnomaly + dt * 1.1) % (Math.PI * 2); render(); }
  }

  function init() {
    canvas = document.getElementById('kp-stageCanvas');
    ctx = canvas.getContext('2d');
    els = {
      togglePlay: document.getElementById('kp-togglePlay'),
      eccSlider: document.getElementById('kp-eccSlider'),
      eccVal: document.getElementById('kp-eccVal'),
      auSlider: document.getElementById('kp-auSlider'),
      auVal: document.getElementById('kp-auVal'),
      gravDist: document.getElementById('kp-gravDist'),
      gravDistVal: document.getElementById('kp-gravDistVal'),
      gravBar: document.getElementById('kp-gravBar'),
      gravText: document.getElementById('kp-gravText')
    };

    els.togglePlay.addEventListener('click', () => { playing = !playing; els.togglePlay.textContent = playing ? 'Pause' : 'Play'; });
    els.eccSlider.addEventListener('input', () => { e = Number(els.eccSlider.value); render(); });
    els.auSlider.addEventListener('input', () => { dAU = Number(els.auSlider.value); render(); });
    els.gravDist.addEventListener('input', updateGravity);

    document.querySelectorAll('[data-kp-e]').forEach((btn) => {
      btn.addEventListener('click', () => {
        e = Number(btn.dataset.kpE); dAU = Number(btn.dataset.kpD);
        els.eccSlider.value = e; els.auSlider.value = dAU;
        render();
      });
    });
    document.querySelectorAll('[data-kp-planet]').forEach((btn) => {
      btn.addEventListener('click', () => { dAU = Number(btn.dataset.kpPlanet); els.auSlider.value = dAU; render(); });
    });
    document.querySelectorAll('[data-kp-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = btn.dataset.kpCam;
        if (p === '3d') { camYaw = -0.2; camPitch = 0.92; }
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

    updateGravity();
  }

  return { init, resize, tick, render };
})();
