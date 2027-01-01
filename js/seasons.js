window.AstroModules = window.AstroModules || {};

window.AstroModules.seasons = (() => {
  let dayOfYear = 172; // June 21 Summer Solstice
  let playing = true;
  let dayDemoPlaying = true;
  let dayDemoProg = 1.05; // Start showing the Sidereal -> Solar difference right away!

  let orbitCanvas, beamCanvas, dayCanvas, orbitCtx, beamCtx, dayCtx;
  let els = {};

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  function dayToDate(d) {
    let rem = Math.floor(((d % 365) + 365) % 365);
    for (let m = 0; m < 12; m++) {
      if (rem < MONTH_DAYS[m]) return `${MONTHS[m]} ${rem + 1}`;
      rem -= MONTH_DAYS[m];
    }
    return 'Dec 31';
  }

  function getColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return {
      bg: isLight ? '#f8fafc' : '#060a13',
      fg: isLight ? '#0f172a' : '#f1f5f9',
      muted: isLight ? '#64748b' : '#94a3b8',
      orbit: isLight ? 'rgba(30,41,59,0.3)' : 'rgba(148,163,184,0.32)',
      sun: '#f59e0b',
      sunCore: '#fef08a',
      earthLit: '#3b82f6',
      earthDark: '#1e293b',
      axis: '#ef4444',
      ray: 'rgba(251,191,36,0.55)',
      accent: isLight ? '#0284c7' : '#38bdf8'
    };
  }

  function drawOrbit(c) {
    const w = orbitCanvas.clientWidth || 440;
    const h = orbitCanvas.clientHeight || 280;
    orbitCtx.fillStyle = c.bg;
    orbitCtx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.52;
    const rx = Math.min(w * 0.36, 165);
    const ry = Math.min(h * 0.34, 88);

    // Slight eccentricity offset (Perihelion Jan 3 on right, Aphelion Jul 4 on left)
    // Angle: Day 172 (Jun 21) = left (PI), Day 355 (Dec 21) = right (0)
    const angle = ((dayOfYear - 355) / 365.25) * Math.PI * 2;
    const sunX = cx + rx * 0.08; // slightly shifted toward Dec/Jan (Perihelion!)

    // Orbit ellipse
    orbitCtx.save();
    orbitCtx.setLineDash([4, 4]);
    orbitCtx.strokeStyle = c.orbit;
    orbitCtx.lineWidth = 1.4;
    orbitCtx.beginPath();
    orbitCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    orbitCtx.stroke();
    orbitCtx.restore();

    // Sun
    const sg = orbitCtx.createRadialGradient(sunX - 3, cy - 3, 2, sunX, cy, 18);
    sg.addColorStop(0, c.sunCore);
    sg.addColorStop(1, c.sun);
    orbitCtx.fillStyle = sg;
    orbitCtx.beginPath();
    orbitCtx.arc(sunX, cy, 17, 0, Math.PI * 2);
    orbitCtx.fill();

    // Cardinal markers
    const marks = [
      { label: 'Dec Solstice', sub: 'Perihelion Jan', a: 0, dx: 0, dy: 24 },
      { label: 'Mar Equinox', sub: '', a: Math.PI / 2, dx: 0, dy: -16 },
      { label: 'Jun Solstice', sub: 'Aphelion Jul', a: Math.PI, dx: 0, dy: 24 },
      { label: 'Sep Equinox', sub: '', a: 1.5 * Math.PI, dx: 0, dy: 20 }
    ];
    orbitCtx.font = '11.5px system-ui, sans-serif';
    orbitCtx.textAlign = 'center';
    marks.forEach((m) => {
      const mx = cx + Math.cos(-m.a) * rx;
      const my = cy + Math.sin(-m.a) * ry;
      orbitCtx.fillStyle = c.muted;
      orbitCtx.beginPath();
      orbitCtx.arc(mx, my, 2.5, 0, Math.PI * 2);
      orbitCtx.fill();
      orbitCtx.fillText(m.label, mx + m.dx, my + m.dy);
    });

    // Earth position (CCW = -angle)
    const ex = cx + Math.cos(-angle) * rx;
    const ey = cy + Math.sin(-angle) * ry;
    const eR = 13;

    // Earth body (lit toward Sun)
    const toSun = Math.atan2(cy - ey, sunX - ex);
    orbitCtx.save();
    orbitCtx.translate(ex, ey);
    orbitCtx.rotate(toSun);
    orbitCtx.beginPath(); orbitCtx.arc(0, 0, eR, 0, Math.PI * 2); orbitCtx.fillStyle = c.earthDark; orbitCtx.fill();
    orbitCtx.beginPath(); orbitCtx.arc(0, 0, eR, -Math.PI / 2, Math.PI / 2); orbitCtx.closePath(); orbitCtx.fillStyle = c.earthLit; orbitCtx.fill();
    orbitCtx.restore();

    // Fixed 23.5° axial tilt pointing upper-right (toward Polaris!)
    // At Jun Solstice (left, x = cx - rx), North Pole leans TOWARD Sun!
    // At Dec Solstice (right, x = cx + rx), North Pole leans AWAY from Sun!
    const tiltRad = (23.5 * Math.PI) / 180;
    const axDx = Math.sin(tiltRad) * (eR + 10);
    const axDy = -Math.cos(tiltRad) * (eR + 10);

    orbitCtx.save();
    orbitCtx.strokeStyle = c.axis;
    orbitCtx.lineWidth = 2;
    orbitCtx.beginPath();
    orbitCtx.moveTo(ex - axDx, ey - axDy);
    orbitCtx.lineTo(ex + axDx, ey + axDy);
    orbitCtx.stroke();
    orbitCtx.fillStyle = c.axis;
    orbitCtx.font = 'bold 11px system-ui, sans-serif';
    orbitCtx.fillText('N', ex + axDx + 7, ey + axDy + 2);
    orbitCtx.restore();
  }

  function drawBeam(c, subSolarLat) {
    const w = beamCanvas.clientWidth || 440;
    const h = beamCanvas.clientHeight || 200;
    beamCtx.fillStyle = c.bg;
    beamCtx.fillRect(0, 0, w, h);

    // Show Earth close-up on right with 23.5° tilt relative to incoming horizontal sun rays from left
    const ex = w * 0.68;
    const ey = h * 0.52;
    const r = 56;
    const effTilt = (subSolarLat * Math.PI) / 180; // +23.5° in June (North leans left toward Sun)

    // Parallel sunlight beams from left + highlight direct vs angled beam spread
    beamCtx.save();
    for (let yOff = -44; yOff <= 44; yOff += 22) {
      beamCtx.strokeStyle = c.ray;
      beamCtx.lineWidth = 2;
      beamCtx.beginPath();
      beamCtx.moveTo(16, ey + yOff);
      beamCtx.lineTo(ex - Math.sqrt(Math.max(0, r * r - yOff * yOff)), ey + yOff);
      beamCtx.stroke();
    }
    // Highlight intense direct sunlight band right at sub-solar line (ey)
    beamCtx.fillStyle = 'rgba(251,191,36,0.16)';
    beamCtx.fillRect(16, ey - 10, ex - r - 16, 20);
    beamCtx.restore();

    // Earth disc (left half sunlit, right half night)
    beamCtx.save();
    beamCtx.beginPath(); beamCtx.arc(ex, ey, r, 0, Math.PI * 2); beamCtx.fillStyle = c.earthDark; beamCtx.fill();
    beamCtx.beginPath(); beamCtx.arc(ex, ey, r, Math.PI / 2, (3 * Math.PI) / 2); beamCtx.closePath(); beamCtx.fillStyle = c.earthLit; beamCtx.fill();

    // Draw tilted axis & Equator
    beamCtx.translate(ex, ey);
    beamCtx.rotate(-effTilt); // positive subSolarLat -> North leans LEFT toward Sun!
    // Axis
    beamCtx.strokeStyle = c.axis;
    beamCtx.lineWidth = 2;
    beamCtx.beginPath(); beamCtx.moveTo(0, -r - 12); beamCtx.lineTo(0, r + 12); beamCtx.stroke();
    // Equator
    beamCtx.setLineDash([4, 3]);
    beamCtx.strokeStyle = '#fef08a';
    beamCtx.lineWidth = 1.5;
    beamCtx.beginPath(); beamCtx.moveTo(-r, 0); beamCtx.lineTo(r, 0); beamCtx.stroke();
    beamCtx.setLineDash([]);
    // Northern mid-latitude marker (~40° N)
    const latRad = (40 * Math.PI) / 180;
    const mx = -Math.cos(latRad) * r;
    const my = -Math.sin(latRad) * r;
    beamCtx.fillStyle = '#22c55e';
    beamCtx.beginPath(); beamCtx.arc(mx, my, 4.5, 0, Math.PI * 2); beamCtx.fill();

    beamCtx.fillStyle = c.axis;
    beamCtx.font = 'bold 11.5px system-ui, sans-serif';
    beamCtx.textAlign = 'center';
    beamCtx.fillText('N', 0, -r - 16);
    beamCtx.fillText('S', 0, r + 22);
    beamCtx.restore();

    // Labels on left
    beamCtx.font = '12px system-ui, sans-serif';
    beamCtx.fillStyle = c.fg;
    beamCtx.textAlign = 'left';
    beamCtx.fillText('Direct rays (hotter) →', 14, ey - 14);
    beamCtx.fillStyle = c.muted;
    beamCtx.fillText('Yellow dashed = Equator', 14, 22);
    beamCtx.fillStyle = '#22c55e';
    beamCtx.fillText('● 40° N (Northern Hem.)', 14, h - 14);
  }

  function drawDayDemo(c) {
    const w = dayCanvas.clientWidth || 700;
    const h = dayCanvas.clientHeight || 175;
    dayCtx.fillStyle = c.bg;
    dayCtx.fillRect(0, 0, w, h);

    const sunX = 72;
    const cy = h * 0.54;
    // Sun
    const sg = dayCtx.createRadialGradient(sunX - 3, cy - 3, 2, sunX, cy, 20);
    sg.addColorStop(0, c.sunCore); sg.addColorStop(1, c.sun);
    dayCtx.fillStyle = sg;
    dayCtx.beginPath(); dayCtx.arc(sunX, cy, 19, 0, Math.PI * 2); dayCtx.fill();

    // Distant star rays (parallel horizontal to right)
    const e1x = w * 0.42;
    const e1y = h * 0.68;
    const e2x = w * 0.68;
    const e2y = h * 0.34;
    const r = 18;

    // Orbit arc between Day 1 and Day 2 (exaggerated 28° for clarity)
    dayCtx.save();
    dayCtx.strokeStyle = c.orbit;
    dayCtx.setLineDash([4, 4]);
    dayCtx.lineWidth = 1.4;
    dayCtx.beginPath();
    dayCtx.moveTo(e1x, e1y);
    dayCtx.quadraticCurveTo(w * 0.58, h * 0.56, e2x, e2y);
    dayCtx.stroke();
    dayCtx.restore();

    const p = Math.min(1, dayDemoProg);
    const curX = e1x + (e2x - e1x) * p;
    const curY = e1y + (e2y - e1y) * p;
    // Initial arrow points toward Sun from e1 (also direction of a distant star!)
    const baseAng = Math.atan2(cy - e1y, sunX - e1x);
    const extraAng = Math.atan2(cy - e2y, sunX - e2x) - baseAng; // extra turn needed for Solar Day!
    const spinAng = baseAng - dayDemoProg * Math.PI * 2;
    const finalAng = dayDemoProg <= 1 ? spinAng : baseAng + Math.min(1, (dayDemoProg - 1) / 0.25) * extraAng;

    // Parallel "Distant Star" reference line from Day 2 position (same angle as baseAng!)
    dayCtx.save();
    dayCtx.setLineDash([3, 4]);
    dayCtx.strokeStyle = 'rgba(254,240,138,0.5)';
    dayCtx.lineWidth = 1.3;
    dayCtx.beginPath();
    dayCtx.moveTo(e2x, e2y);
    dayCtx.lineTo(e2x + Math.cos(baseAng) * 95, e2y + Math.sin(baseAng) * 95);
    dayCtx.stroke();
    dayCtx.fillStyle = '#fef08a';
    dayCtx.font = '11.5px system-ui, sans-serif';
    dayCtx.textAlign = 'left';
    dayCtx.fillText('★ Same distant star', e2x + Math.cos(baseAng) * 95 - 50, e2y + Math.sin(baseAng) * 95 - 6);
    dayCtx.restore();

    // Start Earth ghost
    dayCtx.save();
    dayCtx.globalAlpha = 0.4;
    dayCtx.beginPath(); dayCtx.arc(e1x, e1y, r, 0, Math.PI * 2); dayCtx.fillStyle = c.earthLit; dayCtx.fill();
    dayCtx.strokeStyle = '#ef4444'; dayCtx.lineWidth = 2;
    dayCtx.beginPath(); dayCtx.moveTo(e1x, e1y); dayCtx.lineTo(e1x + Math.cos(baseAng) * (r + 12), e1y + Math.sin(baseAng) * (r + 12)); dayCtx.stroke();
    dayCtx.restore();

    // Moving Earth
    dayCtx.save();
    dayCtx.beginPath(); dayCtx.arc(curX, curY, r, 0, Math.PI * 2); dayCtx.fillStyle = c.earthLit; dayCtx.fill();
    dayCtx.strokeStyle = '#ef4444'; dayCtx.lineWidth = 2.5;
    dayCtx.beginPath(); dayCtx.moveTo(curX, curY); dayCtx.lineTo(curX + Math.cos(finalAng) * (r + 14), curY + Math.sin(finalAng) * (r + 14)); dayCtx.stroke();
    dayCtx.restore();

    // Labels
    dayCtx.font = '12px system-ui, sans-serif';
    dayCtx.fillStyle = c.muted;
    dayCtx.textAlign = 'left';
    dayCtx.fillText('Sun', sunX - 10, cy + 34);
    dayCtx.fillText('Day 1 (Noon)', e1x - 32, e1y + 34);
    dayCtx.textAlign = 'right';
    const stageText = dayDemoProg < 1 ? 'Spinning 360°…' : dayDemoProg < 1.24 ? '360° = Sidereal Day (23h 56m) — still needs ~1° more!' : 'Noon again = Solar Day (24h 00m)!';
    dayCtx.fillStyle = dayDemoProg >= 1 ? c.accent : c.fg;
    dayCtx.fillText(stageText, w - 14, 24);
  }

  function render() {
    const c = getColors();
    const angleFromEq = ((dayOfYear - 80) / 365.25) * Math.PI * 2;
    const subSolarLat = Math.sin(angleFromEq) * 23.5;

    drawOrbit(c);
    drawBeam(c, subSolarLat);
    drawDayDemo(c);

    els.daySlider.value = Math.round(dayOfYear);
    els.dayVal.textContent = `Day ${Math.round(dayOfYear)} / 365`;
    els.dateBadge.textContent = dayToDate(dayOfYear);

    const absLat = Math.abs(subSolarLat).toFixed(1);
    const hemi = subSolarLat >= 0.5 ? 'N' : subSolarLat <= -0.5 ? 'S' : 'Equator';
    els.overheadVal.textContent = hemi === 'Equator' ? '0° (Equator)' : `${absLat}° ${hemi}`;

    if (subSolarLat > 16) { els.seasonTag.textContent = 'N. Summer / S. Winter'; els.daylightVal.textContent = 'Long days in N. Hem'; }
    else if (subSolarLat < -16) { els.seasonTag.textContent = 'N. Winter / S. Summer'; els.daylightVal.textContent = 'Short days in N. Hem'; }
    else if (dayOfYear > 40 && dayOfYear < 130) { els.seasonTag.textContent = 'N. Spring Equinox'; els.daylightVal.textContent = '~12 h daylight everywhere'; }
    else { els.seasonTag.textContent = 'N. Autumn Equinox'; els.daylightVal.textContent = '~12 h daylight everywhere'; }

    // Earth distance: Perihelion Jan 3 (~0.983 AU), Aphelion Jul 4 (~1.017 AU)
    const dist = 1.0 - 0.017 * Math.cos(((dayOfYear - 3) / 365.25) * Math.PI * 2);
    els.distVal.textContent = `${dist.toFixed(3)} AU`;
    els.distHint.textContent = dist < 0.992 ? 'Near Perihelion (Closest — Jan!)' : dist > 1.008 ? 'Near Aphelion (Farthest — Jul!)' : 'Mid-distance';
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    [
      { canvas: orbitCanvas, wrap: document.getElementById('se-orbitWrap'), h: 280 },
      { canvas: beamCanvas, wrap: document.getElementById('se-beamWrap'), h: 200 },
      { canvas: dayCanvas, wrap: document.getElementById('se-dayWrap'), h: 175 }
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
    if (playing) { dayOfYear = (dayOfYear + dt * 28) % 365.25; dirty = true; }
    if (dayDemoPlaying) {
      dayDemoProg += dt * 0.35;
      if (dayDemoProg > 1.55) dayDemoProg = 0;
      dirty = true;
    }
    if (dirty) render();
  }

  function init() {
    orbitCanvas = document.getElementById('se-orbitCanvas');
    beamCanvas = document.getElementById('se-beamCanvas');
    dayCanvas = document.getElementById('se-dayCanvas');
    orbitCtx = orbitCanvas.getContext('2d');
    beamCtx = beamCanvas.getContext('2d');
    dayCtx = dayCanvas.getContext('2d');

    els = {
      togglePlay: document.getElementById('se-togglePlay'),
      daySlider: document.getElementById('se-daySlider'),
      dayVal: document.getElementById('se-dayVal'),
      dateBadge: document.getElementById('se-dateBadge'),
      seasonTag: document.getElementById('se-seasonTag'),
      overheadVal: document.getElementById('se-overheadVal'),
      daylightVal: document.getElementById('se-daylightVal'),
      distVal: document.getElementById('se-distVal'),
      distHint: document.getElementById('se-distHint'),
      daySimToggle: document.getElementById('se-daySimToggle')
    };

    els.togglePlay.addEventListener('click', () => { playing = !playing; els.togglePlay.textContent = playing ? 'Pause' : 'Play'; });
    els.daySlider.addEventListener('input', () => { playing = false; els.togglePlay.textContent = 'Play'; dayOfYear = Number(els.daySlider.value); render(); });
    document.querySelectorAll('[data-se-day]').forEach((btn) => {
      btn.addEventListener('click', () => { playing = false; els.togglePlay.textContent = 'Play'; dayOfYear = Number(btn.dataset.seDay); render(); });
    });
    els.daySimToggle.textContent = dayDemoPlaying ? 'Pause Day Demo' : 'Play Day Demo';
    els.daySimToggle.addEventListener('click', () => {
      dayDemoPlaying = !dayDemoPlaying;
      els.daySimToggle.textContent = dayDemoPlaying ? 'Pause Day Demo' : 'Play Day Demo';
    });
  }

  return { init, resize, tick, render };
})();
