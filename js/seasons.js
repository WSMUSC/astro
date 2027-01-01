window.AstroModules = window.AstroModules || {};

window.AstroModules.seasons = (() => {
  let dayOfYear = 172; // June 21 Summer Solstice
  let axialTilt = 23.5; // Interactive 0°–45° so students can test "What if tilt = 0°?"
  let playing = true;

  let orbitCanvas, beamCanvas, orbitCtx, beamCtx;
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

  function daylightHours(latDeg, declDeg) {
    const lat = (latDeg * Math.PI) / 180;
    const dec = (declDeg * Math.PI) / 180;
    const cosH = Math.max(-1, Math.min(1, -Math.tan(lat) * Math.tan(dec)));
    return (24 / Math.PI) * Math.acos(cosH);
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
      ray: 'rgba(251,191,36,0.55)'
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

    const angle = ((dayOfYear - 355) / 365.25) * Math.PI * 2;
    const sunX = cx + rx * 0.08; // Perihelion in Jan (right), Aphelion in Jul (left)

    orbitCtx.save();
    orbitCtx.setLineDash([4, 4]);
    orbitCtx.strokeStyle = c.orbit;
    orbitCtx.lineWidth = 1.4;
    orbitCtx.beginPath();
    orbitCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    orbitCtx.stroke();
    orbitCtx.restore();

    const sg = orbitCtx.createRadialGradient(sunX - 3, cy - 3, 2, sunX, cy, 18);
    sg.addColorStop(0, c.sunCore); sg.addColorStop(1, c.sun);
    orbitCtx.fillStyle = sg;
    orbitCtx.beginPath(); orbitCtx.arc(sunX, cy, 17, 0, Math.PI * 2); orbitCtx.fill();

    const marks = [
      { label: 'Dec Solstice', a: 0, dy: 24 },
      { label: 'Mar Equinox', a: Math.PI / 2, dy: -16 },
      { label: 'Jun Solstice', a: Math.PI, dy: 24 },
      { label: 'Sep Equinox', a: 1.5 * Math.PI, dy: 20 }
    ];
    orbitCtx.font = '11.5px system-ui, sans-serif';
    orbitCtx.textAlign = 'center';
    marks.forEach((m) => {
      const mx = cx + Math.cos(-m.a) * rx;
      const my = cy + Math.sin(-m.a) * ry;
      orbitCtx.fillStyle = c.muted;
      orbitCtx.beginPath(); orbitCtx.arc(mx, my, 2.5, 0, Math.PI * 2); orbitCtx.fill();
      orbitCtx.fillText(m.label, mx, my + m.dy);
    });

    const ex = cx + Math.cos(-angle) * rx;
    const ey = cy + Math.sin(-angle) * ry;
    const eR = 13;

    const toSun = Math.atan2(cy - ey, sunX - ex);
    orbitCtx.save();
    orbitCtx.translate(ex, ey);
    orbitCtx.rotate(toSun);
    orbitCtx.beginPath(); orbitCtx.arc(0, 0, eR, 0, Math.PI * 2); orbitCtx.fillStyle = c.earthDark; orbitCtx.fill();
    orbitCtx.beginPath(); orbitCtx.arc(0, 0, eR, -Math.PI / 2, Math.PI / 2); orbitCtx.closePath(); orbitCtx.fillStyle = c.earthLit; orbitCtx.fill();
    orbitCtx.restore();

    const tiltRad = (axialTilt * Math.PI) / 180;
    const axDx = Math.sin(tiltRad) * (eR + 11);
    const axDy = -Math.cos(tiltRad) * (eR + 11);
    orbitCtx.save();
    orbitCtx.strokeStyle = c.axis;
    orbitCtx.lineWidth = 2;
    orbitCtx.beginPath(); orbitCtx.moveTo(ex - axDx, ey - axDy); orbitCtx.lineTo(ex + axDx, ey + axDy); orbitCtx.stroke();
    orbitCtx.fillStyle = c.axis;
    orbitCtx.font = 'bold 11px system-ui, sans-serif';
    orbitCtx.fillText('N', ex + axDx + 7, ey + axDy + 2);
    orbitCtx.restore();
  }

  function drawBeam(c, subSolarLat) {
    const w = beamCanvas.clientWidth || 440;
    const h = beamCanvas.clientHeight || 225;
    beamCtx.fillStyle = c.bg;
    beamCtx.fillRect(0, 0, w, h);

    const ex = w * 0.68;
    const ey = h * 0.52;
    const r = 60;
    const effTilt = (subSolarLat * Math.PI) / 180;

    // Parallel rays + intense direct band
    beamCtx.save();
    for (let yOff = -46; yOff <= 46; yOff += 23) {
      beamCtx.strokeStyle = c.ray;
      beamCtx.lineWidth = 2;
      beamCtx.beginPath();
      beamCtx.moveTo(16, ey + yOff);
      beamCtx.lineTo(ex - Math.sqrt(Math.max(0, r * r - yOff * yOff)), ey + yOff);
      beamCtx.stroke();
    }
    beamCtx.fillStyle = 'rgba(251,191,36,0.16)';
    beamCtx.fillRect(16, ey - 10, ex - r - 16, 20);
    beamCtx.restore();

    // Earth
    beamCtx.save();
    beamCtx.beginPath(); beamCtx.arc(ex, ey, r, 0, Math.PI * 2); beamCtx.fillStyle = c.earthDark; beamCtx.fill();
    beamCtx.beginPath(); beamCtx.arc(ex, ey, r, Math.PI / 2, (3 * Math.PI) / 2); beamCtx.closePath(); beamCtx.fillStyle = c.earthLit; beamCtx.fill();

    beamCtx.translate(ex, ey);
    beamCtx.rotate(-effTilt);
    beamCtx.strokeStyle = c.axis;
    beamCtx.lineWidth = 2;
    beamCtx.beginPath(); beamCtx.moveTo(0, -r - 12); beamCtx.lineTo(0, r + 12); beamCtx.stroke();

    beamCtx.setLineDash([4, 3]);
    beamCtx.strokeStyle = '#fef08a';
    beamCtx.lineWidth = 1.5;
    beamCtx.beginPath(); beamCtx.moveTo(-r, 0); beamCtx.lineTo(r, 0); beamCtx.stroke();
    beamCtx.setLineDash([]);

    const latRad = (40 * Math.PI) / 180;
    beamCtx.fillStyle = '#22c55e';
    beamCtx.beginPath(); beamCtx.arc(-Math.cos(latRad) * r, -Math.sin(latRad) * r, 4.5, 0, Math.PI * 2); beamCtx.fill();

    beamCtx.fillStyle = c.axis;
    beamCtx.font = 'bold 11.5px system-ui, sans-serif';
    beamCtx.textAlign = 'center';
    beamCtx.fillText('N', 0, -r - 16);
    beamCtx.fillText('S', 0, r + 22);
    beamCtx.restore();

    beamCtx.font = '12px system-ui, sans-serif';
    beamCtx.fillStyle = c.fg;
    beamCtx.textAlign = 'left';
    beamCtx.fillText('Direct rays (hotter) →', 14, ey - 14);
    beamCtx.fillStyle = c.muted;
    beamCtx.fillText('Yellow dashed = Equator', 14, 22);
    beamCtx.fillStyle = '#22c55e';
    beamCtx.fillText('● 40° N (Northern Hem.)', 14, h - 14);
  }

  function render() {
    const c = getColors();
    const angleFromEq = ((dayOfYear - 80) / 365.25) * Math.PI * 2;
    const subSolarLat = Math.sin(angleFromEq) * axialTilt;

    drawOrbit(c);
    drawBeam(c, subSolarLat);

    els.daySlider.value = Math.round(dayOfYear);
    els.dayVal.textContent = `Day ${Math.round(dayOfYear)} / 365`;
    els.tiltVal.textContent = `${axialTilt.toFixed(1)}°`;
    els.dateBadge.textContent = dayToDate(dayOfYear);

    const absLat = Math.abs(subSolarLat).toFixed(1);
    const hemi = subSolarLat >= 0.5 ? 'N' : subSolarLat <= -0.5 ? 'S' : 'Equator';
    els.overheadVal.textContent = hemi === 'Equator' ? '0° (Equator)' : `${absLat}° ${hemi}`;

    const hrsN = daylightHours(40, subSolarLat);
    const hrsS = daylightHours(-40, subSolarLat);
    els.daylightVal.textContent = `40° N: ${hrsN.toFixed(1)} h • 40° S: ${hrsS.toFixed(1)} h`;

    if (axialTilt < 1) els.seasonTag.textContent = 'No Seasons (0° Tilt!)';
    else if (subSolarLat > axialTilt * 0.55) els.seasonTag.textContent = 'N. Summer / S. Winter';
    else if (subSolarLat < -axialTilt * 0.55) els.seasonTag.textContent = 'N. Winter / S. Summer';
    else if (dayOfYear > 40 && dayOfYear < 130) els.seasonTag.textContent = 'N. Spring Equinox';
    else els.seasonTag.textContent = 'N. Autumn Equinox';

    const dist = 1.0 - 0.017 * Math.cos(((dayOfYear - 3) / 365.25) * Math.PI * 2);
    els.distVal.textContent = `${dist.toFixed(3)} AU`;
    els.distHint.textContent = dist < 0.992 ? 'Near Perihelion (Closest — Jan!)' : dist > 1.008 ? 'Near Aphelion (Farthest — Jul!)' : 'Mid-distance';
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    [
      { canvas: orbitCanvas, wrap: document.getElementById('se-orbitWrap'), h: 280 },
      { canvas: beamCanvas, wrap: document.getElementById('se-beamWrap'), h: 225 }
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
    if (playing) { dayOfYear = (dayOfYear + dt * 28) % 365.25; render(); }
  }

  function init() {
    orbitCanvas = document.getElementById('se-orbitCanvas');
    beamCanvas = document.getElementById('se-beamCanvas');
    orbitCtx = orbitCanvas.getContext('2d');
    beamCtx = beamCanvas.getContext('2d');
    els = {
      togglePlay: document.getElementById('se-togglePlay'),
      daySlider: document.getElementById('se-daySlider'),
      dayVal: document.getElementById('se-dayVal'),
      tiltSlider: document.getElementById('se-tiltSlider'),
      tiltVal: document.getElementById('se-tiltVal'),
      resetTilt: document.getElementById('se-resetTilt'),
      dateBadge: document.getElementById('se-dateBadge'),
      seasonTag: document.getElementById('se-seasonTag'),
      overheadVal: document.getElementById('se-overheadVal'),
      daylightVal: document.getElementById('se-daylightVal'),
      distVal: document.getElementById('se-distVal'),
      distHint: document.getElementById('se-distHint')
    };

    els.togglePlay.addEventListener('click', () => { playing = !playing; els.togglePlay.textContent = playing ? 'Pause' : 'Play'; });
    els.daySlider.addEventListener('input', () => { playing = false; els.togglePlay.textContent = 'Play'; dayOfYear = Number(els.daySlider.value); render(); });
    els.tiltSlider.addEventListener('input', () => { axialTilt = Number(els.tiltSlider.value); render(); });
    els.resetTilt.addEventListener('click', () => { axialTilt = 23.5; els.tiltSlider.value = 23.5; render(); });
    document.querySelectorAll('[data-se-day]').forEach((btn) => {
      btn.addEventListener('click', () => { playing = false; els.togglePlay.textContent = 'Play'; dayOfYear = Number(btn.dataset.seDay); render(); });
    });
  }

  return { init, resize, tick, render };
})();
