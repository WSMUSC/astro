window.AstroModules = window.AstroModules || {};

window.AstroModules.moonphases = (() => {
  const SYNODIC_MONTH = 29.53059;
  const PHASES = [
    { id: 0, num: 1, name: 'New Moon', short: '1. New', frac: 0.0, desc: 'Moon is between Earth and the Sun; its unlit side faces Earth (0% lit).' },
    { id: 1, num: 2, name: 'Waxing Crescent', short: '2. Wax. Cres.', frac: 0.125, desc: 'Growing ("waxing") thin sliver less than half lit ("crescent").' },
    { id: 2, num: 3, name: 'First Quarter', short: '3. 1st Qtr', frac: 0.25, desc: 'One quarter of the orbit: exactly half of the Moon\'s sunlit face is visible.' },
    { id: 3, num: 4, name: 'Waxing Gibbous', short: '4. Wax. Gibb.', frac: 0.375, desc: 'Still growing ("waxing") and more than half lit ("gibbous" = bulging).' },
    { id: 4, num: 5, name: 'Full Moon', short: '5. Full', frac: 0.5, desc: 'Opposite the Sun: the entire near side of the Moon is illuminated (100% lit).' },
    { id: 5, num: 6, name: 'Waning Gibbous', short: '6. Wan. Gibb.', frac: 0.625, desc: 'Shrinking ("waning") after Full Moon, yet still more than half lit ("gibbous").' },
    { id: 6, num: 7, name: 'Third Quarter', short: '7. 3rd Qtr', frac: 0.75, desc: 'Three quarters of the orbit: half lit again, now on the opposite side.' },
    { id: 7, num: 8, name: 'Waning Crescent', short: '8. Wan. Cres.', frac: 0.875, desc: 'Shrinking ("waning") sliver less than half lit ("crescent"), returning to New Moon.' }
  ];

  let lunarDay = 3.7; // Start at Waxing Crescent so lit/unlit geometry is immediately obvious
  let playing = true;
  let speed = 0.65; // Calm ~1.5s per Earth day so you can watch Earth spin through day & night!
  let southernHemi = false;
  let syncRotation = true; // true = Real (rotates once per orbit -> same side faces Earth); false = No spin (would show all sides!)
  let dragging = false;

  let orbitCanvas, skyCanvas, orbitCtx, skyCtx;
  let els = {};

  function getColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return {
      isLight,
      bg: isLight ? '#f8fafc' : '#060a13',
      skyBg: '#050811',
      fg: isLight ? '#0f172a' : '#f1f5f9',
      muted: isLight ? '#64748b' : '#94a3b8',
      orbit: isLight ? 'rgba(30,41,59,0.3)' : 'rgba(148,163,184,0.32)',
      ray: 'rgba(251,191,36,0.45)',
      earthLit: '#3b82f6',
      earthDark: '#1e293b',
      moonLit: '#f1f5f9',
      moonDark: '#1e293b',
      accent: isLight ? '#0284c7' : '#38bdf8'
    };
  }

  function drawPhaseDisc(ctx, cx, cy, r, phaseRad, litColor, darkColor, strokeColor, flipHemi) {
    ctx.save();
    ctx.translate(cx, cy);
    if (flipHemi) ctx.scale(-1, 1);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = darkColor; ctx.fill();

    const p = ((phaseRad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const isWaxing = p < Math.PI;
    ctx.beginPath();
    if (isWaxing) ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
    else ctx.arc(0, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
    ctx.closePath();
    ctx.fillStyle = litColor;
    ctx.fill();

    const rx = Math.abs(Math.cos(p)) * r;
    if (rx > 0.3) {
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, r, 0, 0, Math.PI * 2);
      ctx.fillStyle = (p > Math.PI / 2 && p < (3 * Math.PI) / 2) ? litColor : darkColor;
      ctx.fill();
    }
    if (strokeColor) {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.strokeStyle = strokeColor; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.restore();
  }

  function drawOrbit(c, phaseRad) {
    const w = orbitCanvas.clientWidth || 500;
    const h = orbitCanvas.clientHeight || 310;
    orbitCtx.fillStyle = c.bg;
    orbitCtx.fillRect(0, 0, w, h);

    // Matches the textbook diagram: Sunlight comes horizontally from the RIGHT!
    // So position 1 (New Moon) is on the right (angle = 0), moving counter-clockwise:
    // 1 New (0°), 2 Waxing Crescent (45°), 3 First Quarter (90° top), 5 Full (180° left), 7 Third Quarter (270° bottom)
    const cx = w * 0.44;
    const cy = h * 0.52;
    const orbitR = Math.min(w * 0.31, h * 0.36, 108);

    // Sunlight arrows coming from the right edge
    orbitCtx.save();
    orbitCtx.strokeStyle = c.ray;
    orbitCtx.fillStyle = '#f59e0b';
    orbitCtx.lineWidth = 2;
    for (let yOff = -72; yOff <= 72; yOff += 36) {
      const y = cy + yOff;
      orbitCtx.beginPath();
      orbitCtx.moveTo(w - 14, y);
      orbitCtx.lineTo(w - 58, y);
      orbitCtx.stroke();
      orbitCtx.beginPath();
      orbitCtx.moveTo(w - 64, y);
      orbitCtx.lineTo(w - 54, y - 4.5);
      orbitCtx.lineTo(w - 54, y + 4.5);
      orbitCtx.closePath();
      orbitCtx.fill();
    }
    orbitCtx.font = '600 12px system-ui, sans-serif';
    orbitCtx.fillStyle = '#f59e0b';
    orbitCtx.textAlign = 'right';
    orbitCtx.fillText('← Sunlight', w - 12, cy + 96);
    orbitCtx.restore();

    // Orbit ring
    orbitCtx.save();
    orbitCtx.setLineDash([4, 4]);
    orbitCtx.strokeStyle = c.orbit;
    orbitCtx.lineWidth = 1.4;
    orbitCtx.beginPath(); orbitCtx.arc(cx, cy, orbitR, 0, Math.PI * 2); orbitCtx.stroke();
    orbitCtx.restore();

    // Ghost markers for all 8 positions (numbered 1-8 like the study sheet)
    orbitCtx.save();
    orbitCtx.font = '11px system-ui, sans-serif';
    orbitCtx.textAlign = 'center';
    PHASES.forEach((p) => {
      const a = -p.frac * Math.PI * 2;
      const gx = cx + Math.cos(a) * orbitR;
      const gy = cy + Math.sin(a) * orbitR;
      orbitCtx.fillStyle = c.orbit;
      orbitCtx.beginPath(); orbitCtx.arc(gx, gy, 3, 0, Math.PI * 2); orbitCtx.fill();
      const lx = cx + Math.cos(a) * (orbitR + 22);
      const ly = cy + Math.sin(a) * (orbitR + 22) + 4;
      orbitCtx.fillStyle = c.muted;
      orbitCtx.fillText(String(p.num), lx, ly);
    });
    orbitCtx.restore();

    // Earth in center (right half sunlit, left half dark) + spinning CCW once per day!
    const earthR = 23;
    const earthSpinAng = -(lunarDay * Math.PI * 2); // 1 full CCW turn per day!
    orbitCtx.save();
    orbitCtx.beginPath(); orbitCtx.arc(cx, cy, earthR, 0, Math.PI * 2); orbitCtx.fillStyle = c.earthDark; orbitCtx.fill();
    orbitCtx.beginPath(); orbitCtx.arc(cx, cy, earthR, -Math.PI / 2, Math.PI / 2); orbitCtx.closePath(); orbitCtx.fillStyle = c.earthLit; orbitCtx.fill();

    // Rotating longitude spokes + subtle continents so Earth's spin is unmistakably visible
    orbitCtx.save();
    orbitCtx.beginPath(); orbitCtx.arc(cx, cy, earthR, 0, Math.PI * 2); orbitCtx.clip();
    orbitCtx.translate(cx, cy);
    orbitCtx.rotate(earthSpinAng);
    orbitCtx.strokeStyle = 'rgba(255,255,255,0.22)';
    orbitCtx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      orbitCtx.beginPath();
      orbitCtx.moveTo(0, 0);
      orbitCtx.lineTo(Math.cos(a) * earthR, Math.sin(a) * earthR);
      orbitCtx.stroke();
    }
    // Subtle rotating green landmass patches
    orbitCtx.fillStyle = 'rgba(34,197,94,0.45)';
    orbitCtx.beginPath(); orbitCtx.arc(9, -6, 6, 0, Math.PI * 2); orbitCtx.fill();
    orbitCtx.beginPath(); orbitCtx.arc(-8, 7, 5, 0, Math.PI * 2); orbitCtx.fill();
    orbitCtx.restore();

    // Rim around Earth
    orbitCtx.strokeStyle = c.orbit;
    orbitCtx.lineWidth = 1.2;
    orbitCtx.beginPath(); orbitCtx.arc(cx, cy, earthR, 0, Math.PI * 2); orbitCtx.stroke();

    // Observer pin ("You") riding on Earth's spinning surface
    const obsX = cx + Math.cos(earthSpinAng) * earthR;
    const obsY = cy + Math.sin(earthSpinAng) * earthR;
    orbitCtx.fillStyle = '#22c55e';
    orbitCtx.beginPath(); orbitCtx.arc(obsX, obsY, 4.2, 0, Math.PI * 2); orbitCtx.fill();
    orbitCtx.strokeStyle = '#ffffff';
    orbitCtx.lineWidth = 1.2;
    orbitCtx.stroke();

    // Subtle Noon / Sunset / Midnight / Sunrise time cues around Earth
    orbitCtx.font = '10.5px system-ui, sans-serif';
    orbitCtx.fillStyle = c.muted;
    orbitCtx.textAlign = 'center';
    orbitCtx.fillText('Sunset', cx, cy - earthR - 6);
    orbitCtx.fillText('Sunrise', cx, cy + earthR + 13);
    orbitCtx.textAlign = 'right';
    orbitCtx.fillText('Midnight', cx - earthR - 6, cy + 4);
    orbitCtx.textAlign = 'left';
    orbitCtx.fillText('Noon', cx + earthR + 6, cy + 4);
    orbitCtx.restore();

    // Current Moon position (CCW from right: angle = -phaseRad)
    const mx = cx + Math.cos(-phaseRad) * orbitR;
    const my = cy + Math.sin(-phaseRad) * orbitR;
    const moonR = 12;

    // Check if Moon is above the spinning observer's horizon: dot(obsNormal, toMoon) > 0
    const moonDirX = Math.cos(-phaseRad);
    const moonDirY = Math.sin(-phaseRad);
    const obsDirX = Math.cos(earthSpinAng);
    const obsDirY = Math.sin(earthSpinAng);
    const moonAboveHorizon = (obsDirX * moonDirX + obsDirY * moonDirY) > 0;

    // Sight line from observer to Moon when visible in their sky, otherwise faint dashed Earth-Moon line
    orbitCtx.save();
    orbitCtx.setLineDash(moonAboveHorizon ? [] : [3, 4]);
    orbitCtx.strokeStyle = moonAboveHorizon ? 'rgba(34,197,94,0.65)' : c.accent;
    orbitCtx.lineWidth = moonAboveHorizon ? 1.8 : 1.1;
    orbitCtx.globalAlpha = moonAboveHorizon ? 1 : 0.45;
    orbitCtx.beginPath();
    orbitCtx.moveTo(moonAboveHorizon ? obsX : cx, moonAboveHorizon ? obsY : cy);
    orbitCtx.lineTo(mx, my);
    orbitCtx.stroke();
    orbitCtx.restore();

    // Moon body: right half is ALWAYS sunlit (facing Sun on right)!
    orbitCtx.save();
    orbitCtx.beginPath(); orbitCtx.arc(mx, my, moonR, 0, Math.PI * 2); orbitCtx.fillStyle = c.moonDark; orbitCtx.fill();
    orbitCtx.beginPath(); orbitCtx.arc(mx, my, moonR, -Math.PI / 2, Math.PI / 2); orbitCtx.closePath(); orbitCtx.fillStyle = c.moonLit; orbitCtx.fill();
    orbitCtx.strokeStyle = c.muted;
    orbitCtx.lineWidth = 1.2;
    orbitCtx.beginPath(); orbitCtx.arc(mx, my, moonR, 0, Math.PI * 2); orbitCtx.stroke();

    // Near-side marker (red flag/dot) to demonstrate Synchronous Rotation!
    // If syncRotation = true: dot always points toward Earth (angle = Math.atan2(cy - my, cx - mx))
    // If syncRotation = false: dot stays pointing fixed left (PI) so you see all sides as it orbits!
    const dotAng = syncRotation ? Math.atan2(cy - my, cx - mx) : Math.PI;
    orbitCtx.fillStyle = '#ef4444';
    orbitCtx.beginPath();
    orbitCtx.arc(mx + Math.cos(dotAng) * (moonR - 2.5), my + Math.sin(dotAng) * (moonR - 2.5), 3.2, 0, Math.PI * 2);
    orbitCtx.fill();
    orbitCtx.restore();

    // Bottom hint
    orbitCtx.font = '12px system-ui, sans-serif';
    orbitCtx.fillStyle = c.muted;
    orbitCtx.textAlign = 'left';
    orbitCtx.fillText(
      syncRotation
        ? '● Green dot = You spinning (1 day/turn)  •  ● Red dot = Moon near side'
        : '● Green dot = You spinning  •  ● Red dot = If Moon didn\'t spin',
      12,
      h - 12
    );
  }

  function drawSky(c, phaseRad, illum) {
    const w = skyCanvas.clientWidth || 300;
    const h = skyCanvas.clientHeight || 220;
    skyCtx.fillStyle = c.skyBg;
    skyCtx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.46;
    const r = Math.min(w, h) * 0.34;
    drawPhaseDisc(skyCtx, cx, cy, r, phaseRad, '#f1f5f9', '#1e293b', '#475569', southernHemi);

    skyCtx.font = '12px system-ui, sans-serif';
    skyCtx.fillStyle = '#94a3b8';
    skyCtx.textAlign = 'center';
    skyCtx.fillText(`${southernHemi ? 'Southern' : 'Northern'} Hemisphere • ${illum}% illuminated`, cx, h - 14);
  }

  function buildStrip() {
    els.strip.innerHTML = '';
    PHASES.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.mpId = p.id;
      btn.className = 'phase-card';
      const mini = document.createElement('canvas');
      mini.width = 56; mini.height = 56;
      mini.style.width = '34px'; mini.style.height = '34px';
      drawPhaseDisc(mini.getContext('2d'), 28, 28, 23, p.frac * Math.PI * 2, '#f1f5f9', '#1e293b', '#64748b', southernHemi);
      const label = document.createElement('span');
      label.textContent = p.short;
      btn.appendChild(mini);
      btn.appendChild(label);
      btn.addEventListener('click', () => {
        playing = false;
        els.togglePlay.textContent = 'Play';
        lunarDay = p.frac * SYNODIC_MONTH;
        render();
      });
      els.strip.appendChild(btn);
    });
  }

  function render() {
    const c = getColors();
    const phaseFrac = (((lunarDay / SYNODIC_MONTH) % 1) + 1) % 1;
    const phaseRad = phaseFrac * Math.PI * 2;
    const illum = Math.round(((1 - Math.cos(phaseRad)) / 2) * 100);

    let idx = 0;
    if (phaseFrac < 0.04 || phaseFrac >= 0.96) idx = 0;
    else if (phaseFrac < 0.21) idx = 1;
    else if (phaseFrac < 0.29) idx = 2;
    else if (phaseFrac < 0.46) idx = 3;
    else if (phaseFrac < 0.54) idx = 4;
    else if (phaseFrac < 0.71) idx = 5;
    else if (phaseFrac < 0.79) idx = 6;
    else idx = 7;

    drawOrbit(c, phaseRad);
    drawSky(c, phaseRad, illum);

    els.slider.value = lunarDay.toFixed(2);
    els.dayVal.textContent = `Day ${lunarDay.toFixed(1)} / 29.5`;
    els.illumVal.textContent = `${illum}% lit`;
    els.title.textContent = `${PHASES[idx].num}. ${PHASES[idx].name}`;
    els.desc.textContent = PHASES[idx].desc;

    const litWax = southernHemi ? 'left' : 'right';
    const litWan = southernHemi ? 'right' : 'left';
    if (phaseFrac > 0.03 && phaseFrac < 0.47) { els.waxTag.textContent = 'Waxing'; els.waxHint.textContent = `Growing (${litWax} lit)`; }
    else if (phaseFrac > 0.53 && phaseFrac < 0.97) { els.waxTag.textContent = 'Waning'; els.waxHint.textContent = `Shrinking (${litWan} lit)`; }
    else { els.waxTag.textContent = idx === 0 ? 'New' : 'Full'; els.waxHint.textContent = idx === 0 ? 'Cycle start' : 'Peak light'; }

    if (illum <= 4) { els.shapeTag.textContent = 'New (Dark)'; els.shapeHint.textContent = '0% visible'; }
    else if (illum < 46) { els.shapeTag.textContent = 'Crescent'; els.shapeHint.textContent = 'Less than half lit'; }
    else if (illum <= 54) { els.shapeTag.textContent = 'Quarter'; els.shapeHint.textContent = 'Exactly half lit'; }
    else if (illum < 96) { els.shapeTag.textContent = 'Gibbous'; els.shapeHint.textContent = 'More than half lit'; }
    else { els.shapeTag.textContent = 'Full'; els.shapeHint.textContent = '100% sunlit'; }

    els.strip.querySelectorAll('.phase-card').forEach((card) => {
      card.classList.toggle('active', Number(card.dataset.mpId) === idx);
    });
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    [
      { canvas: orbitCanvas, wrap: document.getElementById('mp-orbitWrap'), h: 310 },
      { canvas: skyCanvas, wrap: document.getElementById('mp-skyWrap'), h: 220 }
    ].forEach(({ canvas, wrap, h }) => {
      const w = Math.max(240, Math.floor(wrap.getBoundingClientRect().width));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      canvas.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    });
    render();
  }

  function tick(dt) {
    if (playing && !dragging) {
      lunarDay = (lunarDay + dt * speed) % SYNODIC_MONTH;
      render();
    }
  }

  function init() {
    orbitCanvas = document.getElementById('mp-orbitCanvas');
    skyCanvas = document.getElementById('mp-skyCanvas');
    orbitCtx = orbitCanvas.getContext('2d');
    skyCtx = skyCanvas.getContext('2d');
    els = {
      togglePlay: document.getElementById('mp-togglePlay'),
      toggleSync: document.getElementById('mp-toggleSync'),
      toggleHemi: document.getElementById('mp-toggleHemi'),
      slider: document.getElementById('mp-slider'),
      speedSlider: document.getElementById('mp-speed'),
      speedVal: document.getElementById('mp-speedVal'),
      dayVal: document.getElementById('mp-dayVal'),
      illumVal: document.getElementById('mp-illumVal'),
      title: document.getElementById('mp-title'),
      desc: document.getElementById('mp-desc'),
      waxTag: document.getElementById('mp-waxTag'),
      waxHint: document.getElementById('mp-waxHint'),
      shapeTag: document.getElementById('mp-shapeTag'),
      shapeHint: document.getElementById('mp-shapeHint'),
      strip: document.getElementById('mp-strip'),
      hemiLegend: document.getElementById('mp-hemiLegend')
    };

    els.togglePlay.addEventListener('click', () => { playing = !playing; els.togglePlay.textContent = playing ? 'Pause' : 'Play'; });
    els.toggleSync.addEventListener('click', () => {
      syncRotation = !syncRotation;
      els.toggleSync.textContent = syncRotation ? 'Spin: Synchronous (Real 27⅓ d)' : 'Spin: None (Hypothetical)';
      render();
    });
    els.toggleHemi.addEventListener('click', () => {
      southernHemi = !southernHemi;
      els.toggleHemi.textContent = southernHemi ? 'S. Hem' : 'N. Hem';
      els.hemiLegend.textContent = southernHemi ? 'Waxing = growing (lit on left in S. Hemisphere) • Waning = shrinking (lit on right)' : 'Waxing = growing (lit on right in N. Hemisphere) • Waning = shrinking (lit on left)';
      buildStrip();
      render();
    });
    els.slider.addEventListener('input', () => { playing = false; els.togglePlay.textContent = 'Play'; lunarDay = Number(els.slider.value); render(); });
    if (els.speedSlider) {
      els.speedSlider.addEventListener('input', () => {
        speed = Number(els.speedSlider.value);
        if (els.speedVal) els.speedVal.textContent = `${speed.toFixed(2)} d/s`;
      });
    }

    const setFromPointer = (e) => {
      const r = orbitCanvas.getBoundingClientRect();
      const ang = Math.atan2(e.clientY - r.top - r.height * 0.52, e.clientX - r.left - r.width * 0.44);
      const frac = (((-ang) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2);
      lunarDay = frac * SYNODIC_MONTH;
      render();
    };
    orbitCanvas.addEventListener('pointerdown', (e) => { dragging = true; playing = false; els.togglePlay.textContent = 'Play'; orbitCanvas.setPointerCapture(e.pointerId); setFromPointer(e); });
    orbitCanvas.addEventListener('pointermove', (e) => { if (dragging) setFromPointer(e); });
    orbitCanvas.addEventListener('pointerup', () => { dragging = false; });
    orbitCanvas.addEventListener('pointercancel', () => { dragging = false; });

    buildStrip();
  }

  return { init, resize, tick, render };
})();
