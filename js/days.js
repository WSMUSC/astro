window.AstroModules = window.AstroModules || {};

window.AstroModules.days = (() => {
  // Timeline for both sims:
  // 0.00 -> 1.00 : Earth/Moon moves along orbit while spinning/revolving 360° (ends at Sidereal!)
  // 1.00 -> 1.35 : Pause beat at Sidereal so student sees it points at ★ Distant Star, NOT Sun!
  // 1.35 -> 1.65 : Extra turn (~1° / ~27°) to align with the Sun again (Solar / Synodic!)
  // 1.65 -> 2.10 : Pause beat at Solar/Synodic before looping
  let dayT = 1.05;
  let dayPlaying = true;

  let monthT = 1.05;
  let monthPlaying = true;

  let dayCanvas, monthCanvas, dayCtx, monthCtx;
  let els = {};

  function getColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return {
      isLight,
      bg: isLight ? '#f8fafc' : '#060a13',
      fg: isLight ? '#0f172a' : '#f1f5f9',
      muted: isLight ? '#64748b' : '#94a3b8',
      orbit: isLight ? 'rgba(30,41,59,0.3)' : 'rgba(148,163,184,0.34)',
      sun: '#f59e0b',
      sunCore: '#fef08a',
      earth: '#3b82f6',
      moon: '#e2e8f0',
      starRay: isLight ? '#d97706' : '#fef08a',
      extraWedge: 'rgba(249,115,22,0.35)',
      extraStroke: '#f97316',
      accent: isLight ? '#0284c7' : '#38bdf8'
    };
  }

  function drawWedge(ctx, cx, cy, r, a1, a2, fill, stroke) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    // Always draw the shorter arc between a1 and a2
    let diff = a2 - a1;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ctx.arc(cx, cy, r, a1, a1 + diff, diff < 0);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawDaySim(c) {
    const w = dayCanvas.clientWidth || 500;
    const h = dayCanvas.clientHeight || 255;
    dayCtx.fillStyle = c.bg;
    dayCtx.fillRect(0, 0, w, h);

    const sunX = 68;
    const cy = h * 0.56;
    const sg = dayCtx.createRadialGradient(sunX - 3, cy - 3, 2, sunX, cy, 24);
    sg.addColorStop(0, c.sunCore); sg.addColorStop(1, c.sun);
    dayCtx.fillStyle = sg;
    dayCtx.beginPath(); dayCtx.arc(sunX, cy, 21, 0, Math.PI * 2); dayCtx.fill();

    // Exaggerated orbital step from Day 1 (lower-center) to Day 2 (upper-right)
    const e1x = w * 0.43, e1y = h * 0.74;
    const e2x = w * 0.72, e2y = h * 0.30;
    const r = 20;

    // Orbit path
    dayCtx.save();
    dayCtx.setLineDash([4, 4]);
    dayCtx.strokeStyle = c.orbit;
    dayCtx.lineWidth = 1.4;
    dayCtx.beginPath();
    dayCtx.moveTo(e1x, e1y);
    dayCtx.quadraticCurveTo(w * 0.62, h * 0.58, e2x, e2y);
    dayCtx.stroke();
    dayCtx.restore();

    const moveFrac = Math.min(1, dayT);
    const curX = e1x + (e2x - e1x) * moveFrac;
    const curY = e1y + (e2y - e1y) * moveFrac;

    // Day 1 Noon direction (points straight toward Sun AND toward a distant star in the same line!)
    const baseAng = Math.atan2(cy - e1y, sunX - e1x);
    const day2SunAng = Math.atan2(cy - e2y, sunX - e2x);
    let extraDiff = day2SunAng - baseAng;
    while (extraDiff > Math.PI) extraDiff -= Math.PI * 2;
    while (extraDiff < -Math.PI) extraDiff += Math.PI * 2;

    let arrowAng;
    if (dayT <= 1.0) {
      arrowAng = baseAng - dayT * Math.PI * 2; // 360° CCW rotation
    } else if (dayT <= 1.35) {
      arrowAng = baseAng; // Pause at Sidereal Day (360° complete!)
    } else {
      const exFrac = Math.min(1, (dayT - 1.35) / 0.3);
      arrowAng = baseAng + exFrac * extraDiff; // Extra ~1° turn to face Sun again!
    }

    // Parallel "★ Same distant star" rays from both Day 1 & Day 2 (stars are so far away their rays are parallel!)
    dayCtx.save();
    dayCtx.setLineDash([3, 4]);
    dayCtx.strokeStyle = c.starRay;
    dayCtx.lineWidth = 1.4;
    dayCtx.beginPath();
    dayCtx.moveTo(e2x, e2y);
    dayCtx.lineTo(e2x + Math.cos(baseAng) * 115, e2y + Math.sin(baseAng) * 115);
    dayCtx.stroke();
    dayCtx.fillStyle = c.starRay;
    dayCtx.font = '600 11.5px system-ui, sans-serif';
    dayCtx.textAlign = 'left';
    dayCtx.fillText('★ Distant Star (360°)', e2x + Math.cos(baseAng) * 115 - 24, e2y + Math.sin(baseAng) * 115 - 8);
    dayCtx.restore();

    // Line from Day 2 Earth to Sun (Solar Noon direction)
    dayCtx.save();
    dayCtx.setLineDash([3, 4]);
    dayCtx.strokeStyle = 'rgba(245,158,11,0.5)';
    dayCtx.lineWidth = 1.4;
    dayCtx.beginPath(); dayCtx.moveTo(e2x, e2y); dayCtx.lineTo(sunX, cy); dayCtx.stroke();
    dayCtx.restore();

    // Highlight the EXTRA ANGLE WEDGE once Earth reaches Day 2 (Sidereal -> Solar)
    if (dayT >= 0.98) {
      drawWedge(dayCtx, e2x, e2y, 46, baseAng, day2SunAng, c.extraWedge, c.extraStroke);
      const midAng = baseAng + extraDiff * 0.5;
      dayCtx.font = '600 11px system-ui, sans-serif';
      dayCtx.fillStyle = c.extraStroke;
      dayCtx.textAlign = 'right';
      dayCtx.fillText('+1° extra (~4 min)', e2x + Math.cos(midAng) * 52, e2y + Math.sin(midAng) * 52 + 4);
    }

    // Day 1 ghost Earth
    dayCtx.save();
    dayCtx.globalAlpha = 0.35;
    dayCtx.beginPath(); dayCtx.arc(e1x, e1y, r, 0, Math.PI * 2); dayCtx.fillStyle = c.earth; dayCtx.fill();
    dayCtx.strokeStyle = '#ef4444'; dayCtx.lineWidth = 2;
    dayCtx.beginPath(); dayCtx.moveTo(e1x, e1y); dayCtx.lineTo(e1x + Math.cos(baseAng) * (r + 12), e1y + Math.sin(baseAng) * (r + 12)); dayCtx.stroke();
    dayCtx.restore();

    // Moving Earth + Red Observer Arrow
    dayCtx.save();
    dayCtx.beginPath(); dayCtx.arc(curX, curY, r, 0, Math.PI * 2); dayCtx.fillStyle = c.earth; dayCtx.fill();
    dayCtx.strokeStyle = '#ef4444'; dayCtx.lineWidth = 3;
    dayCtx.beginPath(); dayCtx.moveTo(curX, curY); dayCtx.lineTo(curX + Math.cos(arrowAng) * (r + 16), curY + Math.sin(arrowAng) * (r + 16)); dayCtx.stroke();
    dayCtx.restore();

    // Labels
    dayCtx.font = '12px system-ui, sans-serif';
    dayCtx.fillStyle = c.muted;
    dayCtx.textAlign = 'left';
    dayCtx.fillText('Sun', sunX - 10, cy + 38);
    dayCtx.fillText('1. Start: Day 1 Noon', e1x - 48, e1y + 36);
    dayCtx.textAlign = 'right';
    dayCtx.fillText('Orbit angle exaggerated for clarity', w - 12, h - 10);

    // Stage readout & slider sync
    els.daySlider.value = Math.min(1.65, dayT).toFixed(2);
    if (dayT < 0.05) {
      els.dayStatus.innerHTML = '<strong>Step 1 (Start — Day 1 Noon):</strong> Red observer arrow points straight at both the <strong>Sun</strong> and a <strong>★ Distant Star</strong>.';
    } else if (dayT < 0.98) {
      els.dayStatus.innerHTML = `<strong>Spinning (${Math.round(dayT * 360)}° / 360°):</strong> Earth rotates counter-clockwise while also moving forward around the Sun.`;
    } else if (dayT <= 1.35) {
      els.dayStatus.innerHTML = '<strong>Step 2 — Sidereal Day (23 h 56 m 4 s):</strong> Exactly 360° complete! Arrow points back at the <strong>★ Distant Star</strong>—NOT yet at the Sun (see orange gap!).';
    } else if (dayT < 1.64) {
      els.dayStatus.innerHTML = '<strong>Turning the extra ~1° (~4 minutes)…</strong> Catching up to the Sun because Earth moved along its orbit.';
    } else {
      els.dayStatus.innerHTML = '<strong>Step 3 — Solar Day (24 h 00 m):</strong> Arrow points at the <strong>Sun</strong> again (Day 2 Noon)! That\'s why Solar Day is ~4 min longer than Sidereal Day.';
    }
  }

  function drawMonthSim(c) {
    const w = monthCanvas.clientWidth || 500;
    const h = monthCanvas.clientHeight || 255;
    monthCtx.fillStyle = c.bg;
    monthCtx.fillRect(0, 0, w, h);

    const sunX = 68;
    const cy = h * 0.56;
    const sg = monthCtx.createRadialGradient(sunX - 3, cy - 3, 2, sunX, cy, 24);
    sg.addColorStop(0, c.sunCore); sg.addColorStop(1, c.sun);
    monthCtx.fillStyle = sg;
    monthCtx.beginPath(); monthCtx.arc(sunX, cy, 21, 0, Math.PI * 2); monthCtx.fill();

    const e1x = w * 0.43, e1y = h * 0.74;
    const e2x = w * 0.72, e2y = h * 0.30;
    const moonOrbitR = 40;

    monthCtx.save();
    monthCtx.setLineDash([4, 4]);
    monthCtx.strokeStyle = c.orbit;
    monthCtx.lineWidth = 1.4;
    monthCtx.beginPath();
    monthCtx.moveTo(e1x, e1y);
    monthCtx.quadraticCurveTo(w * 0.62, h * 0.58, e2x, e2y);
    monthCtx.stroke();
    monthCtx.restore();

    const moveFrac = Math.min(1, monthT);
    const curX = e1x + (e2x - e1x) * moveFrac;
    const curY = e1y + (e2y - e1y) * moveFrac;

    const baseAng = Math.atan2(cy - e1y, sunX - e1x);
    const m2SunAng = Math.atan2(cy - e2y, sunX - e2x);
    let extraDiff = m2SunAng - baseAng;
    while (extraDiff > Math.PI) extraDiff -= Math.PI * 2;
    while (extraDiff < -Math.PI) extraDiff += Math.PI * 2;

    let moonAng;
    if (monthT <= 1.0) {
      moonAng = baseAng - monthT * Math.PI * 2;
    } else if (monthT <= 1.35) {
      moonAng = baseAng;
    } else {
      const exFrac = Math.min(1, (monthT - 1.35) / 0.3);
      moonAng = baseAng + exFrac * extraDiff;
    }

    // Distant Star line at Month 2
    monthCtx.save();
    monthCtx.setLineDash([3, 4]);
    monthCtx.strokeStyle = c.starRay;
    monthCtx.lineWidth = 1.4;
    monthCtx.beginPath();
    monthCtx.moveTo(e2x, e2y);
    monthCtx.lineTo(e2x + Math.cos(baseAng) * 110, e2y + Math.sin(baseAng) * 110);
    monthCtx.stroke();
    monthCtx.fillStyle = c.starRay;
    monthCtx.font = '600 11.5px system-ui, sans-serif';
    monthCtx.textAlign = 'left';
    monthCtx.fillText('★ Distant Star (360°)', e2x + Math.cos(baseAng) * 110 - 24, e2y + Math.sin(baseAng) * 110 - 8);
    monthCtx.restore();

    // Sun line at Month 2
    monthCtx.save();
    monthCtx.setLineDash([3, 4]);
    monthCtx.strokeStyle = 'rgba(245,158,11,0.5)';
    monthCtx.lineWidth = 1.4;
    monthCtx.beginPath(); monthCtx.moveTo(e2x, e2y); monthCtx.lineTo(sunX, cy); monthCtx.stroke();
    monthCtx.restore();

    // Extra arc wedge for Synodic Month (+27° / ~2.2 extra days)
    if (monthT >= 0.98) {
      drawWedge(monthCtx, e2x, e2y, moonOrbitR, baseAng, m2SunAng, c.extraWedge, c.extraStroke);
      const midAng = baseAng + extraDiff * 0.5;
      monthCtx.font = '600 11px system-ui, sans-serif';
      monthCtx.fillStyle = c.extraStroke;
      monthCtx.textAlign = 'right';
      monthCtx.fillText('+27° (~2.2 d extra)', e2x + Math.cos(midAng) * (moonOrbitR + 10), e2y + Math.sin(midAng) * (moonOrbitR + 10) + 4);
    }

    // Lunar orbit ring
    monthCtx.save();
    monthCtx.strokeStyle = c.orbit;
    monthCtx.lineWidth = 1.25;
    monthCtx.beginPath(); monthCtx.arc(curX, curY, moonOrbitR, 0, Math.PI * 2); monthCtx.stroke();
    monthCtx.restore();

    // Earth & Moon
    monthCtx.fillStyle = c.earth;
    monthCtx.beginPath(); monthCtx.arc(curX, curY, 11, 0, Math.PI * 2); monthCtx.fill();

    const mx = curX + Math.cos(moonAng) * moonOrbitR;
    const my = curY + Math.sin(moonAng) * moonOrbitR;
    monthCtx.fillStyle = c.moon;
    monthCtx.beginPath(); monthCtx.arc(mx, my, 6.5, 0, Math.PI * 2); monthCtx.fill();
    monthCtx.strokeStyle = c.muted; monthCtx.lineWidth = 1; monthCtx.stroke();

    monthCtx.font = '12px system-ui, sans-serif';
    monthCtx.fillStyle = c.muted;
    monthCtx.textAlign = 'left';
    monthCtx.fillText('Sun', sunX - 10, cy + 38);
    monthCtx.fillText('1. Start: New Moon', e1x - 48, e1y + 32);

    els.monthSlider.value = Math.min(1.65, monthT).toFixed(2);
    if (monthT < 0.05) {
      els.monthStatus.innerHTML = '<strong>Step 1 (Start — Month 1 New Moon):</strong> Moon lines up with both the <strong>Sun</strong> and a <strong>★ Distant Star</strong>.';
    } else if (monthT < 0.98) {
      els.monthStatus.innerHTML = `<strong>Orbiting (${Math.round(monthT * 360)}° / 360°):</strong> Moon orbits Earth while Earth moves ~27° around the Sun.`;
    } else if (monthT <= 1.35) {
      els.monthStatus.innerHTML = '<strong>Step 2 — Sidereal Month (27⅓ days):</strong> True 360° orbit done (aligned with <strong>★ Distant Star</strong>)—NOT yet New Moon!';
    } else if (monthT < 1.64) {
      els.monthStatus.innerHTML = '<strong>Traveling the extra ~27° (~2.2 days)…</strong> Catching up to the Sun–Earth line.';
    } else {
      els.monthStatus.innerHTML = '<strong>Step 3 — Synodic Month (29½ days):</strong> Aligned with the <strong>Sun</strong> again (Month 2 New Moon)!';
    }
  }

  function render() {
    const c = getColors();
    drawDaySim(c);
    drawMonthSim(c);
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    [
      { canvas: dayCanvas, wrap: document.getElementById('dy-dayWrap'), h: 255 },
      { canvas: monthCanvas, wrap: document.getElementById('dy-monthWrap'), h: 255 }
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
    if (dayPlaying) { dayT = (dayT + dt * 0.25) % 2.1; dirty = true; }
    if (monthPlaying) { monthT = (monthT + dt * 0.25) % 2.1; dirty = true; }
    if (dirty) render();
  }

  function init() {
    dayCanvas = document.getElementById('dy-dayCanvas');
    monthCanvas = document.getElementById('dy-monthCanvas');
    dayCtx = dayCanvas.getContext('2d');
    monthCtx = monthCanvas.getContext('2d');
    els = {
      dayPlay: document.getElementById('dy-dayPlay'),
      dayStart: document.getElementById('dy-dayStart'),
      daySidereal: document.getElementById('dy-daySidereal'),
      daySolar: document.getElementById('dy-daySolar'),
      daySlider: document.getElementById('dy-daySlider'),
      dayStatus: document.getElementById('dy-dayStatus'),
      monthPlay: document.getElementById('dy-monthPlay'),
      monthStart: document.getElementById('dy-monthStart'),
      monthSidereal: document.getElementById('dy-monthSidereal'),
      monthSynodic: document.getElementById('dy-monthSynodic'),
      monthSlider: document.getElementById('dy-monthSlider'),
      monthStatus: document.getElementById('dy-monthStatus')
    };

    els.dayPlay.addEventListener('click', () => { dayPlaying = !dayPlaying; els.dayPlay.textContent = dayPlaying ? 'Pause' : 'Play'; });
    els.dayStart.addEventListener('click', () => { dayPlaying = false; els.dayPlay.textContent = 'Play'; dayT = 0; render(); });
    els.daySidereal.addEventListener('click', () => { dayPlaying = false; els.dayPlay.textContent = 'Play'; dayT = 1.05; render(); });
    els.daySolar.addEventListener('click', () => { dayPlaying = false; els.dayPlay.textContent = 'Play'; dayT = 1.65; render(); });
    els.daySlider.addEventListener('input', () => { dayPlaying = false; els.dayPlay.textContent = 'Play'; dayT = Number(els.daySlider.value); render(); });

    els.monthPlay.addEventListener('click', () => { monthPlaying = !monthPlaying; els.monthPlay.textContent = monthPlaying ? 'Pause' : 'Play'; });
    els.monthStart.addEventListener('click', () => { monthPlaying = false; els.monthPlay.textContent = 'Play'; monthT = 0; render(); });
    els.monthSidereal.addEventListener('click', () => { monthPlaying = false; els.monthPlay.textContent = 'Play'; monthT = 1.05; render(); });
    els.monthSynodic.addEventListener('click', () => { monthPlaying = false; els.monthPlay.textContent = 'Play'; monthT = 1.65; render(); });
    els.monthSlider.addEventListener('input', () => { monthPlaying = false; els.monthPlay.textContent = 'Play'; monthT = Number(els.monthSlider.value); render(); });
  }

  return { init, resize, tick, render };
})();
