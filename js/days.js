window.AstroModules = window.AstroModules || {};

window.AstroModules.days = (() => {
  // Continuous, constant-speed 3D rotatable animation!
  // Day mode: 18 Solar Days per orbit (exaggerated from 365 so the extra turn is clearly visible, while Earth spins fast)
  // Month mode: 12 Synodic Months per orbit (matches the real ~12.4 months/year ratio!)
  let mode = 'day'; // 'day' | 'month'
  let cycle = 0;    // Continuous elapsed Solar Days (or Synodic Months)
  let playing = true;
  let speed = 0.28; // Solar Days (or Synodic Months) per second

  let lastSiderealIdx = -1;
  let lastSolarIdx = 0;
  let siderealFlash = 0;
  let solarFlash = 0;

  let camYaw = 0;
  let camPitch = 1.15;
  let draggingCam = false;
  let lastPtrX = 0;
  let lastPtrY = 0;

  let canvas, ctx;
  let els = {};

  const stars = Array.from({ length: 80 }, (_, i) => {
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233) * 24634.6345;
    return { x: s1 - Math.floor(s1), y: s2 - Math.floor(s2), r: 0.7 + (i % 3) * 0.4, a: 0.25 + (s1 - Math.floor(s1)) * 0.5 };
  });

  function getParams() {
    const nPerOrbit = mode === 'day' ? 18 : 12;
    const stepOrb = (Math.PI * 2) / nPerOrbit;
    const sidFrac = (Math.PI * 2) / (Math.PI * 2 + stepOrb); // exact fraction where 360° Sidereal completes!
    return { nPerOrbit, stepOrb, sidFrac };
  }

  function getColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return {
      isLight,
      bg: isLight ? '#f1f5f9' : '#050811',
      cardBg: isLight ? 'rgba(255,255,255,0.9)' : 'rgba(15,23,42,0.88)',
      cardBorder: isLight ? '#cbd5e1' : '#334155',
      fg: isLight ? '#0f172a' : '#f1f5f9',
      muted: isLight ? '#475569' : '#94a3b8',
      star: isLight ? 'rgba(100,116,139,0.22)' : 'rgba(226,232,240,0.6)',
      orbit: isLight ? 'rgba(30,41,59,0.28)' : 'rgba(148,163,184,0.3)',
      sunCore: '#f59e0b',
      sunCenter: '#fef08a',
      earth: '#3b82f6',
      moon: '#f1f5f9',
      starRay: isLight ? '#d97706' : '#fef08a',
      solarRay: '#f97316',
      extraWedge: 'rgba(249,115,22,0.38)'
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
    const { stepOrb, sidFrac } = getParams();
    const w = canvas.clientWidth || 760;
    const h = canvas.clientHeight || 430;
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

    const dayIdx = Math.floor(cycle);
    const frac = cycle - dayIdx;
    const aEarth = cycle * stepOrb;
    const aStart = dayIdx * stepOrb;

    // Reference ★ Distant Star direction = where the Sun was at the start of THIS day/month!
    const starAng = aStart + Math.PI;
    // Current direction from Earth to Sun
    const sunAng = aEarth + Math.PI;
    // Smooth constant-speed rotation/revolution: completes 360° at frac = sidFrac, and 360° + stepOrb at frac = 1.0!
    const curAng = starAng + frac * (Math.PI * 2 + stepOrb);

    const inExtraGap = frac >= sidFrac;
    const siderealTotal = dayIdx + (inExtraGap ? 1 : 0);
    const solarTotal = dayIdx;

    const cx = compact ? w * 0.45 : w * 0.41;
    const cy = h * 0.53;
    const orbitR = Math.min(w * (compact ? 0.32 : 0.27), h * 0.36, 162);

    // Earth's full 3D orbit ring around Sun
    ctx.save();
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = c.orbit;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= 88; i++) {
      const a = (i / 88) * Math.PI * 2;
      const p = project(Math.cos(a) * orbitR, Math.sin(a) * orbitR, 0, cx, cy);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();

    const sunP = project(0, 0, 0, cx, cy);
    const ex = Math.cos(aEarth) * orbitR;
    const ey = Math.sin(aEarth) * orbitR;
    const eP = project(ex, ey, 0, cx, cy);

    const drawEarthSystem = () => {
      // 1. Reference ★ Distant Star line from Earth (fixed parallel to start of this day/month)
      const starTip = project(ex + Math.cos(starAng) * 86, ey + Math.sin(starAng) * 86, 0, cx, cy);
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = c.starRay;
      ctx.lineWidth = siderealFlash > 0.1 ? 2.6 : 1.4;
      ctx.beginPath(); ctx.moveTo(eP.x, eP.y); ctx.lineTo(starTip.x, starTip.y); ctx.stroke();
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillStyle = c.starRay;
      ctx.textAlign = 'center';
      ctx.fillText('★ Star (360°)', starTip.x, starTip.y - 6);
      ctx.restore();

      // 2. Line from Earth to Sun
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = solarFlash > 0.1 ? '#fb923c' : 'rgba(245,158,11,0.45)';
      ctx.lineWidth = solarFlash > 0.1 ? 2.6 : 1.3;
      ctx.beginPath(); ctx.moveTo(eP.x, eP.y); ctx.lineTo(sunP.x, sunP.y); ctx.stroke();
      ctx.restore();

      // 3. Always show the clean extra-angle wedge between ★ Star (360°) and Sun as Earth nears Sidereal -> Solar!
      const wedgeR = mode === 'day' ? 46 : 48;
      if (frac > 0.6 || solarFlash > 0.15) {
        const diff = sunAng - starAng; // always between 0 and stepOrb (~20° or 30°)!
        if (diff > 0.03) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(eP.x, eP.y);
          for (let i = 0; i <= 12; i++) {
            const a = starAng + (i / 12) * diff;
            const pt = project(ex + Math.cos(a) * wedgeR, ey + Math.sin(a) * wedgeR, 0, cx, cy);
            ctx.lineTo(pt.x, pt.y);
          }
          ctx.closePath();
          ctx.fillStyle = c.extraWedge;
          ctx.fill();
          ctx.strokeStyle = c.solarRay;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.restore();
        }
      }

      // 4. Pulse rings when Sidereal or Solar hits!
      if (siderealFlash > 0.02) {
        ctx.save();
        ctx.globalAlpha = siderealFlash;
        ctx.strokeStyle = c.starRay;
        ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.arc(eP.x, eP.y, (22 + (1 - siderealFlash) * 26) * eP.scale, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      if (solarFlash > 0.02) {
        ctx.save();
        ctx.globalAlpha = solarFlash;
        ctx.strokeStyle = c.solarRay;
        ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.arc(eP.x, eP.y, (22 + (1 - solarFlash) * 26) * eP.scale, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // 5. Earth (+ spinning red observer arrow in Day mode, or orbiting Moon in Month mode)
      if (mode === 'day') {
        const eR = 20 * eP.scale;
        ctx.fillStyle = c.earth;
        ctx.beginPath(); ctx.arc(eP.x, eP.y, eR, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();

        const tip = project(ex + Math.cos(curAng) * 40, ey + Math.sin(curAng) * 40, 0, cx, cy);
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(eP.x, eP.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
      } else {
        const mR = 48;
        ctx.save();
        ctx.strokeStyle = c.orbit; ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const a = (i / 40) * Math.PI * 2;
          const p = project(ex + Math.cos(a) * mR, ey + Math.sin(a) * mR, 0, cx, cy);
          if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = c.earth;
        ctx.beginPath(); ctx.arc(eP.x, eP.y, 12 * eP.scale, 0, Math.PI * 2); ctx.fill();

        const mP = project(ex + Math.cos(curAng) * mR, ey + Math.sin(curAng) * mR, 0, cx, cy);
        ctx.fillStyle = c.moon;
        ctx.beginPath(); ctx.arc(mP.x, mP.y, 7 * mP.scale, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = c.muted; ctx.lineWidth = 1.2; ctx.stroke();
      }

      // 6. Floating event callout right above Earth!
      if (siderealFlash > 0.1 || solarFlash > 0.1) {
        const isSol = solarFlash >= siderealFlash;
        const alpha = Math.min(1, (isSol ? solarFlash : siderealFlash) * 1.4);
        const txt = isSol
          ? (mode === 'day' ? `☀ 1 SOLAR DAY! (24h 00m)` : `🌑 1 SYNODIC MONTH! (29½ d)`)
          : (mode === 'day' ? `★ 1 SIDEREAL DAY! (23h 56m 4s)` : `★ 1 SIDEREAL MONTH! (27⅓ d)`);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '700 12px system-ui, sans-serif';
        const tw = ctx.measureText(txt).width + 16;
        const bx = Math.max(10, Math.min(w - tw - 10, eP.x - tw / 2));
        const by = Math.max(36, eP.y - 54);
        ctx.fillStyle = c.cardBg;
        ctx.strokeStyle = isSol ? c.solarRay : c.starRay;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.roundRect(bx, by, tw, 24, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = isSol ? c.solarRay : c.starRay;
        ctx.textAlign = 'center';
        ctx.fillText(txt, bx + tw / 2, by + 16);
        ctx.restore();
      }
    };

    const drawSun = () => {
      const sr = 24 * sunP.scale;
      const glow = ctx.createRadialGradient(sunP.x, sunP.y, sr * 0.4, sunP.x, sunP.y, sr * 2.2);
      glow.addColorStop(0, 'rgba(251,191,36,0.38)'); glow.addColorStop(1, 'rgba(251,191,36,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sunP.x, sunP.y, sr * 2.2, 0, Math.PI * 2); ctx.fill();
      const sg = ctx.createRadialGradient(sunP.x - 4, sunP.y - 4, 2, sunP.x, sunP.y, sr);
      sg.addColorStop(0, c.sunCenter); sg.addColorStop(1, c.sunCore);
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunP.x, sunP.y, sr, 0, Math.PI * 2); ctx.fill();
      ctx.font = '600 11.5px system-ui, sans-serif'; ctx.fillStyle = c.muted; ctx.textAlign = 'center';
      ctx.fillText('Sun', sunP.x, sunP.y + sr + 14);
    };

    if (eP.depth < sunP.depth) { drawEarthSystem(); drawSun(); } else { drawSun(); drawEarthSystem(); }

    // Top-right Live Readout Card
    const boxW = compact ? 168 : 218;
    const boxH = 128;
    const boxX = w - boxW - 12;
    const boxY = 12;
    ctx.save();
    ctx.fillStyle = c.cardBg; ctx.strokeStyle = c.cardBorder; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(boxX, boxY, boxW, boxH, 10); ctx.fill(); ctx.stroke();

    const degTurned = Math.round(frac * (360 + (stepOrb * 180) / Math.PI));
    ctx.font = '600 11.5px system-ui, sans-serif'; ctx.fillStyle = c.muted; ctx.textAlign = 'center';
    ctx.fillText(mode === 'day' ? 'Current Spin Progress' : 'Current Lunar Orbit', boxX + boxW / 2, boxY + 20);

    ctx.font = '700 14px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = inExtraGap ? c.solarRay : c.fg;
    ctx.fillText(`${degTurned}° / ${Math.round(360 + (stepOrb * 180) / Math.PI)}°`, boxX + boxW / 2, boxY + 44);

    ctx.font = '700 12px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = c.starRay;
    ctx.fillText(`★ Sidereal: ${siderealTotal}`, boxX + boxW / 2, boxY + 68);
    ctx.fillStyle = c.solarRay;
    ctx.fillText(mode === 'day' ? `☀ Solar:    ${solarTotal}` : `🌑 Synodic:  ${solarTotal}`, boxX + boxW / 2, boxY + 88);

    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = inExtraGap ? c.solarRay : c.muted;
    ctx.fillText(
      inExtraGap
        ? (mode === 'day' ? '360° done → +4 min extra to Noon!' : '360° done → +2.2 d extra to Sun!')
        : (mode === 'day' ? '360° = 23h 56m • Noon = 24h' : '360° = 27⅓ d • New Moon = 29½ d'),
      boxX + boxW / 2,
      boxY + 112
    );
    ctx.restore();

    ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = c.muted; ctx.textAlign = 'left';
    ctx.fillText('Drag to rotate 3D view  •  Same constant time scale for spin & orbit', 14, h - 14);

    if (inExtraGap) {
      els.status.innerHTML = mode === 'day'
        ? `<strong>★ 1 Sidereal Day complete (360° = 23h 56m 4s)!</strong> Now Earth is spinning the extra orange wedge (~1° / ~4 min) to face the Sun again for <strong>☀ 1 Solar Day (24h)</strong>.`
        : `<strong>★ 1 Sidereal Month complete (360° = 27⅓ d)!</strong> Now the Moon is traveling the extra orange wedge (~27° / ~2.2 d) to catch up to the Sun for <strong>🌑 1 Synodic Month (29½ d)</strong>.`;
    } else {
      els.status.innerHTML = mode === 'day'
        ? `<strong>Day ${dayIdx + 1} in progress (${degTurned}°):</strong> Earth orbits smoothly while spinning. At <strong>360°</strong> it hits <strong>★ Sidereal Day</strong> first, then turns a bit extra (orange wedge) to hit <strong>☀ Solar Day</strong>!`
        : `<strong>Month ${dayIdx + 1} in progress (${degTurned}°):</strong> Moon orbits smoothly around Earth. At <strong>360°</strong> it hits <strong>★ Sidereal Month</strong> first, then travels the orange wedge to hit <strong>🌑 Synodic Month</strong>!`;
    }
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const wrap = document.getElementById('dy-stageWrap');
    const w = Math.max(260, Math.floor(wrap.getBoundingClientRect().width));
    const h = w < 560 ? 360 : 430;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
  }

  function tick(dt) {
    if (siderealFlash > 0) siderealFlash = Math.max(0, siderealFlash - dt * 0.75);
    if (solarFlash > 0) solarFlash = Math.max(0, solarFlash - dt * 0.75);

    if (playing) {
      const { sidFrac } = getParams();
      cycle += dt * speed;
      const dIdx = Math.floor(cycle);
      const frac = cycle - dIdx;
      if (frac >= sidFrac && lastSiderealIdx < dIdx) {
        lastSiderealIdx = dIdx;
        siderealFlash = 1.0;
      }
      if (dIdx > lastSolarIdx) {
        lastSolarIdx = dIdx;
        solarFlash = 1.0;
      }
      render();
    } else if (siderealFlash > 0 || solarFlash > 0) {
      render();
    }
  }

  function resetSim() {
    cycle = 0;
    lastSiderealIdx = -1;
    lastSolarIdx = 0;
    siderealFlash = 0;
    solarFlash = 0;
    render();
  }

  function setMode(next) {
    mode = next;
    els.modeDay.classList.toggle('active-chip', mode === 'day');
    els.modeMonth.classList.toggle('active-chip', mode === 'month');
    els.step2.textContent = 'Jump: 1st Sidereal';
    els.step3.textContent = mode === 'day' ? 'Jump: 1st Solar' : 'Jump: 1st Synodic';
    resetSim();
  }

  function init() {
    canvas = document.getElementById('dy-stageCanvas');
    ctx = canvas.getContext('2d');
    els = {
      play: document.getElementById('dy-play'),
      reset: document.getElementById('dy-reset'),
      modeDay: document.getElementById('dy-modeDay'),
      modeMonth: document.getElementById('dy-modeMonth'),
      step2: document.getElementById('dy-step2'),
      step3: document.getElementById('dy-step3'),
      speed: document.getElementById('dy-speed'),
      status: document.getElementById('dy-status')
    };

    els.play.addEventListener('click', () => { playing = !playing; els.play.textContent = playing ? 'Pause' : 'Play'; });
    els.reset.addEventListener('click', resetSim);
    els.modeDay.addEventListener('click', () => setMode('day'));
    els.modeMonth.addEventListener('click', () => setMode('month'));
    els.speed.addEventListener('input', () => { speed = Number(els.speed.value); });

    els.step2.addEventListener('click', () => {
      const { sidFrac } = getParams();
      playing = false; els.play.textContent = 'Play';
      cycle = Math.floor(cycle) + sidFrac;
      lastSiderealIdx = Math.floor(cycle);
      siderealFlash = 1.0; solarFlash = 0;
      render();
    });
    els.step3.addEventListener('click', () => {
      playing = false; els.play.textContent = 'Play';
      cycle = Math.floor(cycle) + 1.0;
      lastSolarIdx = Math.floor(cycle);
      lastSiderealIdx = Math.floor(cycle) - 1;
      solarFlash = 1.0; siderealFlash = 0;
      render();
    });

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
