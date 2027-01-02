window.AstroModules = window.AstroModules || {};

window.AstroModules.days = (() => {
  // Continuous 3D rotatable animation!
  // Exaggerated ratio: 7 Sidereal cycles = 6 Solar/Synodic cycles per 1 full orbit around the Sun
  // (Real life: 366.25 Sidereal = 365.25 Solar days/yr; 13.37 Sidereal = 12.37 Synodic months/yr)
  const SIDEREAL_PER_ORBIT = 7;
  const SOLAR_PER_ORBIT = 6;

  let mode = 'day'; // 'day' | 'month'
  let aEarth = 0;   // continuous Earth orbital angle (radians, keeps going!)
  let playing = true;
  let speed = 0.24; // radians of Earth orbit per second

  let lastSiderealCount = 0;
  let lastSolarCount = 0;
  let siderealFlash = 0; // 1 -> 0 glow when Sidereal Day/Month hits
  let solarFlash = 0;    // 1 -> 0 glow when Solar Day/Synodic Month hits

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
      orbit: isLight ? 'rgba(30,41,59,0.28)' : 'rgba(148,163,184,0.3)',
      sunCore: '#f59e0b',
      sunCenter: '#fef08a',
      earth: '#3b82f6',
      moon: '#f1f5f9',
      starRay: isLight ? '#d97706' : '#fef08a',
      solarRay: '#f97316',
      extraWedge: 'rgba(249,115,22,0.34)'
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

  function syncCounts(triggerFlash) {
    const sCount = Math.floor((SIDEREAL_PER_ORBIT * aEarth + 1e-6) / (Math.PI * 2));
    const solCount = Math.floor((SOLAR_PER_ORBIT * aEarth + 1e-6) / (Math.PI * 2));
    if (triggerFlash) {
      if (sCount > lastSiderealCount) siderealFlash = 1.0;
      if (solCount > lastSolarCount) solarFlash = 1.0;
    }
    lastSiderealCount = sCount;
    lastSolarCount = solCount;
    return { sCount, solCount };
  }

  function render() {
    const c = getColors();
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

    const { sCount, solCount } = syncCounts(false);
    const cx = compact ? w * 0.45 : w * 0.41;
    const cy = h * 0.53;
    const orbitR = Math.min(w * (compact ? 0.32 : 0.27), h * 0.36, 162);

    // Parallel ★ Distant Star reference arrows along the left side (-X direction)
    ctx.save();
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = c.starRay;
    ctx.textAlign = 'left';
    ctx.fillText('← ★ Distant Stars (fixed direction)', 14, 24);
    ctx.restore();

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

    // Reference angles at Earth:
    // Distant Star direction is ALWAYS PI (-X)
    // Sun direction from Earth is ALWAYS aEarth + PI
    const starAng = Math.PI;
    const sunAng = aEarth + Math.PI;
    const curAng = Math.PI + SIDEREAL_PER_ORBIT * aEarth; // Earth arrow (day mode) or Moon angle (month mode)

    // Are we currently in the "extra catch-up" gap right after Sidereal and before Solar/Synodic?
    const inExtraGap = sCount > solCount;

    const drawEarthSystem = () => {
      // 1. Distant Star reference line from Earth (always pointing -X!)
      const starTip = project(ex + Math.cos(starAng) * 86, ey + Math.sin(starAng) * 86, 0, cx, cy);
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = c.starRay;
      ctx.lineWidth = siderealFlash > 0.1 ? 2.6 : 1.4;
      ctx.beginPath(); ctx.moveTo(eP.x, eP.y); ctx.lineTo(starTip.x, starTip.y); ctx.stroke();
      ctx.restore();

      // 2. Line from Earth to Sun
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = solarFlash > 0.1 ? '#fb923c' : 'rgba(245,158,11,0.45)';
      ctx.lineWidth = solarFlash > 0.1 ? 2.6 : 1.3;
      ctx.beginPath(); ctx.moveTo(eP.x, eP.y); ctx.lineTo(sunP.x, sunP.y); ctx.stroke();
      ctx.restore();

      // 3. Draw glowing orange extra-turn wedge whenever we are between Sidereal and Solar/Synodic!
      const wedgeR = mode === 'day' ? 46 : 48;
      if (inExtraGap || solarFlash > 0.2) {
        let diff = sunAng - starAng;
        diff = ((diff % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        if (diff > 0.05 && diff < Math.PI) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(eP.x, eP.y);
          for (let i = 0; i <= 14; i++) {
            const a = starAng + (i / 14) * diff;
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
        ctx.beginPath(); ctx.arc(eP.x, eP.y, (24 + (1 - siderealFlash) * 24) * eP.scale, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      if (solarFlash > 0.02) {
        ctx.save();
        ctx.globalAlpha = solarFlash;
        ctx.strokeStyle = c.solarRay;
        ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.arc(eP.x, eP.y, (24 + (1 - solarFlash) * 24) * eP.scale, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // 5. Earth (+ red observer arrow in Day mode, or orbiting Moon in Month mode)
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

      // 6. Floating live event callout right above Earth when Sidereal or Solar hits!
      if (siderealFlash > 0.12 || solarFlash > 0.12) {
        const isSol = solarFlash >= siderealFlash;
        const alpha = Math.min(1, (isSol ? solarFlash : siderealFlash) * 1.4);
        const txt = isSol
          ? (mode === 'day' ? `☀ SOLAR DAY #${solCount}! (24h)` : `🌑 SYNODIC MONTH #${solCount}! (29½d)`)
          : (mode === 'day' ? `★ SIDEREAL DAY #${sCount}! (23h 56m)` : `★ SIDEREAL MONTH #${sCount}! (27⅓d)`);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '700 12px system-ui, sans-serif';
        const tw = ctx.measureText(txt).width + 16;
        const bx = Math.max(10, Math.min(w - tw - 10, eP.x - tw / 2));
        const by = Math.max(36, eP.y - 54);
        ctx.fillStyle = c.cardBg;
        ctx.strokeStyle = isSol ? c.solarRay : c.starRay;
        ctx.lineWidth = 1.5;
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

    // Top-right Live Counter Card (shows Sidereal always hits FIRST, ahead of Solar!)
    const boxW = compact ? 164 : 210;
    const boxH = 122;
    const boxX = w - boxW - 12;
    const boxY = 12;
    ctx.save();
    ctx.fillStyle = c.cardBg; ctx.strokeStyle = c.cardBorder; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(boxX, boxY, boxW, boxH, 10); ctx.fill(); ctx.stroke();

    ctx.font = '600 11.5px system-ui, sans-serif'; ctx.fillStyle = c.muted; ctx.textAlign = 'center';
    ctx.fillText(mode === 'day' ? 'Continuous Day Counter' : 'Continuous Month Counter', boxX + boxW / 2, boxY + 20);

    ctx.font = '700 13px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = c.starRay;
    ctx.fillText(`★ Sidereal: ${sCount}`, boxX + boxW / 2, boxY + 46);
    ctx.fillStyle = c.solarRay;
    ctx.fillText(mode === 'day' ? `☀ Solar:    ${solCount}` : `🌑 Synodic:  ${solCount}`, boxX + boxW / 2, boxY + 68);

    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = inExtraGap ? c.solarRay : c.muted;
    ctx.fillText(
      inExtraGap
        ? (mode === 'day' ? '360° done → turning extra to Sun!' : '360° done → catching up to Sun!')
        : (mode === 'day' ? 'Sidereal hits 1st (~4 min earlier)' : 'Sidereal hits 1st (~2.2 d earlier)'),
      boxX + boxW / 2,
      boxY + 92
    );
    ctx.fillStyle = c.muted;
    ctx.fillText('1 full orbit = +1 extra Sidereal!', boxX + boxW / 2, boxY + 110);
    ctx.restore();

    // Bottom hint
    ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = c.muted; ctx.textAlign = 'left';
    ctx.fillText('Drag to rotate 3D view  •  Watch ★ Sidereal flash first, then ☀ Solar/Synodic moments later!', 14, h - 14);

    // Live explanation bar (fixed min-height -> zero layout shift)
    if (inExtraGap) {
      els.status.innerHTML = mode === 'day'
        ? `<strong>Between Sidereal #${sCount} and Solar #${solCount + 1}:</strong> Earth finished a 360° spin (★ Sidereal = 23h 56m 4s) and is turning the extra ~1° (~4 min) to face the Sun again!`
        : `<strong>Between Sidereal #${sCount} and Synodic #${solCount + 1}:</strong> Moon finished a 360° orbit (★ Sidereal = 27⅓ d) and is traveling the extra ~27° (~2.2 d) to reach New Moon!`;
    } else {
      els.status.innerHTML = mode === 'day'
        ? `<strong>Continuous Orbit:</strong> Watch Earth spin past <strong>★ Sidereal Day (23h 56m 4s)</strong> first, then turn a bit extra to hit <strong>☀ Solar Day (24h 00m)</strong>. After 1 full year, Sidereal is ahead by +1!`
        : `<strong>Continuous Orbit:</strong> Watch the Moon pass <strong>★ Sidereal Month (27⅓ d)</strong> first, then catch up to the Sun for <strong>🌑 Synodic Month (29½ d)</strong>.`;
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
    if (siderealFlash > 0) siderealFlash = Math.max(0, siderealFlash - dt * 0.7);
    if (solarFlash > 0) solarFlash = Math.max(0, solarFlash - dt * 0.7);
    if (playing) {
      aEarth += dt * speed;
      syncCounts(true);
      render();
    } else if (siderealFlash > 0 || solarFlash > 0) {
      render();
    }
  }

  function resetSim() {
    aEarth = 0;
    lastSiderealCount = 0;
    lastSolarCount = 0;
    siderealFlash = 0;
    solarFlash = 0;
    render();
  }

  function setMode(next) {
    mode = next;
    els.modeDay.classList.toggle('active-chip', mode === 'day');
    els.modeMonth.classList.toggle('active-chip', mode === 'month');
    els.step2.textContent = mode === 'day' ? 'Jump: 1st Sidereal' : 'Jump: 1st Sidereal';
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

    // Jump buttons freeze at the exact 1st Sidereal or 1st Solar/Synodic moment for inspection
    els.step2.addEventListener('click', () => {
      playing = false; els.play.textContent = 'Play';
      aEarth = (Math.PI * 2) / SIDEREAL_PER_ORBIT;
      syncCounts(false);
      siderealFlash = 1.0; solarFlash = 0;
      render();
    });
    els.step3.addEventListener('click', () => {
      playing = false; els.play.textContent = 'Play';
      aEarth = (Math.PI * 2) / SOLAR_PER_ORBIT;
      syncCounts(false);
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
