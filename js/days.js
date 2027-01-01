window.AstroModules = window.AstroModules || {};

window.AstroModules.days = (() => {
  // Demo A: Solar Day (24 h) vs Sidereal Day (23 h 56 m 4 s)
  let dayProg = 0; // 0 -> 1.0 (360° Sidereal) -> 1.25 (Solar Noon) -> 1.55 pause
  let dayPlaying = true;

  // Demo B: Synodic Month (29.53 d) vs Sidereal Month (27.32 d)
  let monthProg = 0; // 0 -> 1.0 (360° Sidereal 27.3 d) -> 1.25 (Synodic New Moon 29.5 d) -> 1.55 pause
  let monthPlaying = true;

  let dayCanvas, monthCanvas, dayCtx, monthCtx;
  let els = {};

  function getColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return {
      bg: isLight ? '#f8fafc' : '#060a13',
      fg: isLight ? '#0f172a' : '#f1f5f9',
      muted: isLight ? '#64748b' : '#94a3b8',
      orbit: isLight ? 'rgba(30,41,59,0.3)' : 'rgba(148,163,184,0.34)',
      sun: '#f59e0b',
      sunCore: '#fef08a',
      earth: '#3b82f6',
      moon: '#e2e8f0',
      starRay: isLight ? 'rgba(217,119,6,0.55)' : 'rgba(254,240,138,0.55)',
      accent: isLight ? '#0284c7' : '#38bdf8'
    };
  }

  function drawDaySim(c) {
    const w = dayCanvas.clientWidth || 500;
    const h = dayCanvas.clientHeight || 235;
    dayCtx.fillStyle = c.bg;
    dayCtx.fillRect(0, 0, w, h);

    const sunX = 76;
    const cy = h * 0.54;
    const sg = dayCtx.createRadialGradient(sunX - 3, cy - 3, 2, sunX, cy, 24);
    sg.addColorStop(0, c.sunCore); sg.addColorStop(1, c.sun);
    dayCtx.fillStyle = sg;
    dayCtx.beginPath(); dayCtx.arc(sunX, cy, 22, 0, Math.PI * 2); dayCtx.fill();

    // Exaggerated orbital arc from Day 1 (bottom-center) to Day 2 (top-right)
    const e1x = w * 0.44, e1y = h * 0.72;
    const e2x = w * 0.72, e2y = h * 0.30;
    const r = 20;

    dayCtx.save();
    dayCtx.setLineDash([4, 4]);
    dayCtx.strokeStyle = c.orbit;
    dayCtx.lineWidth = 1.4;
    dayCtx.beginPath();
    dayCtx.moveTo(e1x, e1y);
    dayCtx.quadraticCurveTo(w * 0.62, h * 0.55, e2x, e2y);
    dayCtx.stroke();
    dayCtx.restore();

    const moveT = Math.min(1, dayProg);
    const curX = e1x + (e2x - e1x) * moveT;
    const curY = e1y + (e2y - e1y) * moveT;

    const baseAng = Math.atan2(cy - e1y, sunX - e1x); // Day 1 Noon (points toward Sun AND distant star!)
    const day2SunAng = Math.atan2(cy - e2y, sunX - e2x); // Day 2 Noon (points toward Sun!)
    const extraTurn = day2SunAng - baseAng;

    let arrowAng;
    if (dayProg <= 1.0) {
      arrowAng = baseAng - dayProg * Math.PI * 2; // 360° CCW rotation
    } else {
      const extraFrac = Math.min(1, (dayProg - 1.0) / 0.25);
      arrowAng = baseAng + extraFrac * extraTurn;
    }

    // Parallel "Distant Star" reference line at Day 2
    dayCtx.save();
    dayCtx.setLineDash([3, 4]);
    dayCtx.strokeStyle = c.starRay;
    dayCtx.lineWidth = 1.5;
    dayCtx.beginPath();
    dayCtx.moveTo(e2x, e2y);
    dayCtx.lineTo(e2x + Math.cos(baseAng) * 110, e2y + Math.sin(baseAng) * 110);
    dayCtx.stroke();
    dayCtx.fillStyle = c.starRay;
    dayCtx.font = '12px system-ui, sans-serif';
    dayCtx.fillText('★ Same distant star', e2x + Math.cos(baseAng) * 110 - 20, e2y + Math.sin(baseAng) * 110 - 8);
    dayCtx.restore();

    // Line from Day 2 Earth to Sun (Solar Noon target)
    dayCtx.save();
    dayCtx.setLineDash([3, 4]);
    dayCtx.strokeStyle = 'rgba(245,158,11,0.45)';
    dayCtx.beginPath(); dayCtx.moveTo(e2x, e2y); dayCtx.lineTo(sunX, cy); dayCtx.stroke();
    dayCtx.restore();

    // Day 1 ghost Earth
    dayCtx.save();
    dayCtx.globalAlpha = 0.35;
    dayCtx.beginPath(); dayCtx.arc(e1x, e1y, r, 0, Math.PI * 2); dayCtx.fillStyle = c.earth; dayCtx.fill();
    dayCtx.strokeStyle = '#ef4444'; dayCtx.lineWidth = 2;
    dayCtx.beginPath(); dayCtx.moveTo(e1x, e1y); dayCtx.lineTo(e1x + Math.cos(baseAng) * (r + 12), e1y + Math.sin(baseAng) * (r + 12)); dayCtx.stroke();
    dayCtx.restore();

    // Current Earth + red observer arrow
    dayCtx.save();
    dayCtx.beginPath(); dayCtx.arc(curX, curY, r, 0, Math.PI * 2); dayCtx.fillStyle = c.earth; dayCtx.fill();
    dayCtx.strokeStyle = '#ef4444'; dayCtx.lineWidth = 2.8;
    dayCtx.beginPath(); dayCtx.moveTo(curX, curY); dayCtx.lineTo(curX + Math.cos(arrowAng) * (r + 15), curY + Math.sin(arrowAng) * (r + 15)); dayCtx.stroke();
    dayCtx.restore();

    // Status text
    dayCtx.font = '12px system-ui, sans-serif';
    dayCtx.fillStyle = c.muted;
    dayCtx.textAlign = 'left';
    dayCtx.fillText('Sun', sunX - 10, cy + 38);
    dayCtx.fillText('Day 1 (Noon)', e1x - 36, e1y + 36);

    const status = dayProg < 0.98
      ? 'Rotating 360° while orbiting the Sun…'
      : dayProg < 1.23
        ? 'Sidereal Day (23h 56m 4s): 360° done! Needs ~1° extra (~4 min) to face Sun.'
        : 'Solar Day (24h 00m): Red arrow points at Sun again (Noon)!';
    els.dayStatus.textContent = status;
  }

  function drawMonthSim(c) {
    const w = monthCanvas.clientWidth || 500;
    const h = monthCanvas.clientHeight || 235;
    monthCtx.fillStyle = c.bg;
    monthCtx.fillRect(0, 0, w, h);

    const sunX = 76;
    const cy = h * 0.54;
    const sg = monthCtx.createRadialGradient(sunX - 3, cy - 3, 2, sunX, cy, 24);
    sg.addColorStop(0, c.sunCore); sg.addColorStop(1, c.sun);
    monthCtx.fillStyle = sg;
    monthCtx.beginPath(); monthCtx.arc(sunX, cy, 22, 0, Math.PI * 2); monthCtx.fill();

    // Earth moves ~27° around Sun during one lunar month (exaggerated slightly for visibility)
    const e1x = w * 0.44, e1y = h * 0.72;
    const e2x = w * 0.72, e2y = h * 0.30;
    const moonOrbitR = 38;

    monthCtx.save();
    monthCtx.setLineDash([4, 4]);
    monthCtx.strokeStyle = c.orbit;
    monthCtx.lineWidth = 1.4;
    monthCtx.beginPath();
    monthCtx.moveTo(e1x, e1y);
    monthCtx.quadraticCurveTo(w * 0.62, h * 0.55, e2x, e2y);
    monthCtx.stroke();
    monthCtx.restore();

    const moveT = Math.min(1, monthProg);
    const curX = e1x + (e2x - e1x) * moveT;
    const curY = e1y + (e2y - e1y) * moveT;

    const baseAng = Math.atan2(cy - e1y, sunX - e1x); // Month 1 New Moon (Moon between Earth & Sun)
    const m2SunAng = Math.atan2(cy - e2y, sunX - e2x); // Month 2 New Moon target!
    const extraArc = m2SunAng - baseAng;

    let moonAng;
    if (monthProg <= 1.0) {
      moonAng = baseAng - monthProg * Math.PI * 2;
    } else {
      const extraFrac = Math.min(1, (monthProg - 1.0) / 0.25);
      moonAng = baseAng + extraFrac * extraArc;
    }

    // Parallel Distant Star direction at Month 2
    monthCtx.save();
    monthCtx.setLineDash([3, 4]);
    monthCtx.strokeStyle = c.starRay;
    monthCtx.lineWidth = 1.5;
    monthCtx.beginPath();
    monthCtx.moveTo(e2x, e2y);
    monthCtx.lineTo(e2x + Math.cos(baseAng) * 95, e2y + Math.sin(baseAng) * 95);
    monthCtx.stroke();
    monthCtx.fillStyle = c.starRay;
    monthCtx.font = '12px system-ui, sans-serif';
    monthCtx.fillText('★ Same distant star', e2x + Math.cos(baseAng) * 95 - 20, e2y + Math.sin(baseAng) * 95 - 8);
    monthCtx.restore();

    // Line from Month 2 Earth to Sun (New Moon line)
    monthCtx.save();
    monthCtx.setLineDash([3, 4]);
    monthCtx.strokeStyle = 'rgba(245,158,11,0.45)';
    monthCtx.beginPath(); monthCtx.moveTo(e2x, e2y); monthCtx.lineTo(sunX, cy); monthCtx.stroke();
    monthCtx.restore();

    // Lunar orbit ring around current Earth
    monthCtx.save();
    monthCtx.strokeStyle = c.orbit;
    monthCtx.lineWidth = 1.2;
    monthCtx.beginPath(); monthCtx.arc(curX, curY, moonOrbitR, 0, Math.PI * 2); monthCtx.stroke();
    monthCtx.restore();

    // Earth & Moon
    monthCtx.fillStyle = c.earth;
    monthCtx.beginPath(); monthCtx.arc(curX, curY, 11, 0, Math.PI * 2); monthCtx.fill();

    const mx = curX + Math.cos(moonAng) * moonOrbitR;
    const my = curY + Math.sin(moonAng) * moonOrbitR;
    monthCtx.fillStyle = c.moon;
    monthCtx.beginPath(); monthCtx.arc(mx, my, 6, 0, Math.PI * 2); monthCtx.fill();
    monthCtx.strokeStyle = c.muted; monthCtx.lineWidth = 1; monthCtx.stroke();

    monthCtx.font = '12px system-ui, sans-serif';
    monthCtx.fillStyle = c.muted;
    monthCtx.textAlign = 'left';
    monthCtx.fillText('Sun', sunX - 10, cy + 38);
    monthCtx.fillText('Start: New Moon', e1x - 42, e1y + 32);

    const status = monthProg < 0.98
      ? 'Moon completing 360° orbit while Earth moves around Sun…'
      : monthProg < 1.23
        ? 'Sidereal Month (27⅓ days): 360° orbit done! Needs ~2.2 extra days to realign with Sun.'
        : 'Synodic Month (29½ days): New Moon to New Moon complete!';
    els.monthStatus.textContent = status;
  }

  function render() {
    const c = getColors();
    drawDaySim(c);
    drawMonthSim(c);
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    [
      { canvas: dayCanvas, wrap: document.getElementById('dy-dayWrap'), h: 235 },
      { canvas: monthCanvas, wrap: document.getElementById('dy-monthWrap'), h: 235 }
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
    let dirty = false;
    if (dayPlaying) { dayProg = (dayProg + dt * 0.28) % 1.55; dirty = true; }
    if (monthPlaying) { monthProg = (monthProg + dt * 0.28) % 1.55; dirty = true; }
    if (dirty) render();
  }

  function init() {
    dayCanvas = document.getElementById('dy-dayCanvas');
    monthCanvas = document.getElementById('dy-monthCanvas');
    dayCtx = dayCanvas.getContext('2d');
    monthCtx = monthCanvas.getContext('2d');
    els = {
      dayPlay: document.getElementById('dy-dayPlay'),
      daySidereal: document.getElementById('dy-daySidereal'),
      daySolar: document.getElementById('dy-daySolar'),
      dayStatus: document.getElementById('dy-dayStatus'),
      monthPlay: document.getElementById('dy-monthPlay'),
      monthSidereal: document.getElementById('dy-monthSidereal'),
      monthSynodic: document.getElementById('dy-monthSynodic'),
      monthStatus: document.getElementById('dy-monthStatus')
    };

    els.dayPlay.addEventListener('click', () => { dayPlaying = !dayPlaying; els.dayPlay.textContent = dayPlaying ? 'Pause' : 'Play'; });
    els.daySidereal.addEventListener('click', () => { dayPlaying = false; els.dayPlay.textContent = 'Play'; dayProg = 1.0; render(); });
    els.daySolar.addEventListener('click', () => { dayPlaying = false; els.dayPlay.textContent = 'Play'; dayProg = 1.25; render(); });

    els.monthPlay.addEventListener('click', () => { monthPlaying = !monthPlaying; els.monthPlay.textContent = monthPlaying ? 'Pause' : 'Play'; });
    els.monthSidereal.addEventListener('click', () => { monthPlaying = false; els.monthPlay.textContent = 'Play'; monthProg = 1.0; render(); });
    els.monthSynodic.addEventListener('click', () => { monthPlaying = false; els.monthPlay.textContent = 'Play'; monthProg = 1.25; render(); });
  }

  return { init, resize, tick, render };
})();
