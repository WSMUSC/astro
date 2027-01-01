window.AstroModules = window.AstroModules || {};

window.AstroModules.retrograde = (() => {
  let mode = 'mars'; // 'mars' | 'venus'
  let playing = true;
  let speed = 1.0;
  let simTime = 0;
  let trail = [];

  let orbitCanvas, viewCanvas, orbitCtx, viewCtx;
  let els = {};

  function getColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return {
      bg: isLight ? '#f8fafc' : '#060a13',
      skyBg: '#050811',
      fg: isLight ? '#0f172a' : '#f1f5f9',
      muted: isLight ? '#64748b' : '#94a3b8',
      orbit: isLight ? 'rgba(30,41,59,0.28)' : 'rgba(148,163,184,0.3)',
      sun: '#f59e0b',
      earth: '#3b82f6',
      mars: '#ef4444',
      venus: '#fbbf24',
      sight: isLight ? 'rgba(239,68,68,0.45)' : 'rgba(248,113,113,0.5)'
    };
  }

  function render() {
    const c = getColors();
    const ow = orbitCanvas.clientWidth || 440;
    const oh = orbitCanvas.clientHeight || 295;
    const vw = viewCanvas.clientWidth || 440;
    const vh = viewCanvas.clientHeight || 295;

    orbitCtx.fillStyle = c.bg;
    orbitCtx.fillRect(0, 0, ow, oh);
    viewCtx.fillStyle = c.skyBg;
    viewCtx.fillRect(0, 0, vw, vh);

    const cx = ow * 0.5;
    const cy = oh * 0.52;

    if (mode === 'mars') {
      const rEarth = Math.min(ow, oh) * 0.24;
      const rMars = Math.min(ow, oh) * 0.39;
      const aEarth = simTime * 1.0;
      const aMars = simTime * (1 / 1.88); // Mars period = 1.88 Earth years

      // Orbits
      orbitCtx.strokeStyle = c.orbit;
      orbitCtx.lineWidth = 1.2;
      orbitCtx.beginPath(); orbitCtx.arc(cx, cy, rEarth, 0, Math.PI * 2); orbitCtx.stroke();
      orbitCtx.beginPath(); orbitCtx.arc(cx, cy, rMars, 0, Math.PI * 2); orbitCtx.stroke();

      // Sun
      orbitCtx.fillStyle = c.sun;
      orbitCtx.beginPath(); orbitCtx.arc(cx, cy, 13, 0, Math.PI * 2); orbitCtx.fill();

      const ex = cx + Math.cos(-aEarth) * rEarth;
      const ey = cy + Math.sin(-aEarth) * rEarth;
      const mx = cx + Math.cos(-aMars) * rMars;
      const my = cy + Math.sin(-aMars) * rMars;

      // Line of sight from Earth through Mars
      const sightAng = Math.atan2(my - ey, mx - ex);
      orbitCtx.save();
      orbitCtx.setLineDash([4, 4]);
      orbitCtx.strokeStyle = c.sight;
      orbitCtx.lineWidth = 1.5;
      orbitCtx.beginPath();
      orbitCtx.moveTo(ex, ey);
      orbitCtx.lineTo(ex + Math.cos(sightAng) * 260, ey + Math.sin(sightAng) * 260);
      orbitCtx.stroke();
      orbitCtx.restore();

      // Planets
      orbitCtx.fillStyle = c.earth;
      orbitCtx.beginPath(); orbitCtx.arc(ex, ey, 7, 0, Math.PI * 2); orbitCtx.fill();
      orbitCtx.fillStyle = c.mars;
      orbitCtx.beginPath(); orbitCtx.arc(mx, my, 6.5, 0, Math.PI * 2); orbitCtx.fill();

      // Detect retrograde (apparent angular velocity d(sightAng)/dt > 0 in screen coords means moving backwards!)
      const dtEps = 0.01;
      const ex2 = cx + Math.cos(-(aEarth + dtEps)) * rEarth;
      const ey2 = cy + Math.sin(-(aEarth + dtEps)) * rEarth;
      const mx2 = cx + Math.cos(-(aMars + dtEps / 1.88)) * rMars;
      const my2 = cy + Math.sin(-(aMars + dtEps / 1.88)) * rMars;
      let dAng = Math.atan2(my2 - ey2, mx2 - ex2) - sightAng;
      if (dAng > Math.PI) dAng -= Math.PI * 2;
      if (dAng < -Math.PI) dAng += Math.PI * 2;
      const isRetro = dAng > 0;

      els.statusBadge.textContent = isRetro ? 'Retrograde (Moving Backwards!)' : 'Prograde (Forward)';
      els.statusBadge.style.borderColor = isRetro ? 'var(--warning)' : 'var(--border-strong)';
      els.statusBadge.style.color = isRetro ? 'var(--warning)' : 'var(--muted)';

      // Draw zoomed starfield projection on right canvas so the Retrograde S-loop is HUGE and unmistakable!
      // Track continuous unwrapped ecliptic longitude relative to a 100° sliding window
      const lon = -sightAng; // increases as Mars moves forward (prograde), decreases during retrograde
      if (trail.length === 0) {
        trail.push({ lon, rawY: 0, retro: isRetro });
      } else {
        const prev = trail[trail.length - 1];
        let diff = lon - prev.lon;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const nextLon = prev.lon + diff;
        if (Math.abs(diff) > 0.012) {
          // Slight vertical wave so the backward loop opens into a clear S-shape
          const rawY = Math.sin(aMars * 2.2) * 34;
          trail.push({ lon: nextLon, rawY, retro: isRetro });
          if (trail.length > 220) trail.shift();
        }
      }

      const latest = trail[trail.length - 1];
      const windowSpan = 1.65; // ~95 degrees wide -> makes the ~18° retrograde loop ~85px wide!
      const centerLon = latest.lon;
      const toScreenX = (l) => vw * 0.55 + ((l - centerLon) / windowSpan) * (vw - 40);

      // Background scrolling stars tied to ecliptic longitude so you SEE Mars reversing past fixed stars!
      viewCtx.fillStyle = 'rgba(226,232,240,0.55)';
      for (let i = 0; i < 48; i++) {
        const starLon = (i / 48) * Math.PI * 8;
        let rel = ((starLon - centerLon + Math.PI * 4) % (Math.PI * 2)) - Math.PI;
        const sx = vw * 0.55 + (rel / windowSpan) * (vw - 40);
        if (sx < 0 || sx > vw) continue;
        const sy = (((Math.sin(i * 91.3) * 15731) % 1) + 1) % 1 * (vh - 40) + 16;
        viewCtx.beginPath(); viewCtx.arc(sx, sy, (i % 3 === 0 ? 1.5 : 1), 0, Math.PI * 2); viewCtx.fill();
      }

      // Draw zoomed trail
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1];
        const b = trail[i];
        const ax = toScreenX(a.lon), ay = vh * 0.48 + a.rawY;
        const bx = toScreenX(b.lon), by = vh * 0.48 + b.rawY;
        if ((ax < -20 && bx < -20) || (ax > vw + 20 && bx > vw + 20)) continue;
        viewCtx.strokeStyle = b.retro ? '#fbbf24' : '#ef4444';
        viewCtx.lineWidth = b.retro ? 3.5 : 2;
        viewCtx.beginPath(); viewCtx.moveTo(ax, ay); viewCtx.lineTo(bx, by); viewCtx.stroke();
      }

      // Current Mars dot
      const px = toScreenX(latest.lon);
      const py = vh * 0.48 + latest.rawY;
      viewCtx.fillStyle = isRetro ? '#fbbf24' : '#ef4444';
      viewCtx.beginPath(); viewCtx.arc(px, py, 6.5, 0, Math.PI * 2); viewCtx.fill();

      viewCtx.font = '12px system-ui, sans-serif';
      viewCtx.fillStyle = isRetro ? '#fbbf24' : '#94a3b8';
      viewCtx.textAlign = 'left';
      viewCtx.fillText(isRetro ? '← EARTH OVERTAKING: Mars loops BACKWARDS (Gold)!' : 'Red = Forward (East) →   •   Gold = Retrograde Loop ←', 12, vh - 12);
    } else {
      // Phases of Venus mode (Galileo's proof!)
      const rVenus = Math.min(ow, oh) * 0.22;
      const rEarth = Math.min(ow, oh) * 0.37;
      const aEarth = simTime * 0.55;
      const aVenus = simTime * (0.55 / 0.615); // Venus period = 225 d = 0.615 yr

      orbitCtx.strokeStyle = c.orbit;
      orbitCtx.lineWidth = 1.2;
      orbitCtx.beginPath(); orbitCtx.arc(cx, cy, rVenus, 0, Math.PI * 2); orbitCtx.stroke();
      orbitCtx.beginPath(); orbitCtx.arc(cx, cy, rEarth, 0, Math.PI * 2); orbitCtx.stroke();

      orbitCtx.fillStyle = c.sun;
      orbitCtx.beginPath(); orbitCtx.arc(cx, cy, 13, 0, Math.PI * 2); orbitCtx.fill();

      const ex = cx + Math.cos(-aEarth) * rEarth;
      const ey = cy + Math.sin(-aEarth) * rEarth;
      const vx = cx + Math.cos(-aVenus) * rVenus;
      const vy = cy + Math.sin(-aVenus) * rVenus;

      // Sight line Earth -> Venus
      orbitCtx.save();
      orbitCtx.setLineDash([4, 4]);
      orbitCtx.strokeStyle = 'rgba(251,191,36,0.45)';
      orbitCtx.beginPath(); orbitCtx.moveTo(ex, ey); orbitCtx.lineTo(vx, vy); orbitCtx.stroke();
      orbitCtx.restore();

      orbitCtx.fillStyle = c.earth;
      orbitCtx.beginPath(); orbitCtx.arc(ex, ey, 7, 0, Math.PI * 2); orbitCtx.fill();
      orbitCtx.fillStyle = c.venus;
      orbitCtx.beginPath(); orbitCtx.arc(vx, vy, 6, 0, Math.PI * 2); orbitCtx.fill();

      // Compute Venus phase angle & apparent size (closer to Earth = MUCH larger crescent!)
      const dist = Math.hypot(vx - ex, vy - ey);
      const minD = rEarth - rVenus;
      const maxD = rEarth + rVenus;
      const appR = 14 + (1 - (dist - minD) / (maxD - minD)) * 54;

      // Phase angle at Venus between Sun and Earth
      const vToSun = Math.atan2(cy - vy, cx - vx);
      const vToEarth = Math.atan2(ey - vy, ex - vx);
      const phaseAngle = (((vToEarth - vToSun) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const illum = Math.round(((1 + Math.cos(phaseAngle)) / 2) * 100);

      els.statusBadge.textContent = `Venus ${illum}% lit`;
      els.statusBadge.style.borderColor = 'var(--primary)';
      els.statusBadge.style.color = 'var(--primary)';

      // Render Venus through Galileo's telescope
      const vcx = vw * 0.5;
      const vcy = vh * 0.48;
      viewCtx.save();
      viewCtx.beginPath(); viewCtx.arc(vcx, vcy, appR, 0, Math.PI * 2); viewCtx.fillStyle = '#1e293b'; viewCtx.fill();
      const litRight = phaseAngle < Math.PI;
      viewCtx.beginPath();
      if (litRight) viewCtx.arc(vcx, vcy, appR, -Math.PI / 2, Math.PI / 2, false);
      else viewCtx.arc(vcx, vcy, appR, Math.PI / 2, (3 * Math.PI) / 2, false);
      viewCtx.closePath();
      viewCtx.fillStyle = '#fef3c7';
      viewCtx.fill();
      const rx = Math.abs(Math.cos(phaseAngle)) * appR;
      if (rx > 0.3) {
        viewCtx.beginPath();
        viewCtx.ellipse(vcx, vcy, rx, appR, 0, 0, Math.PI * 2);
        viewCtx.fillStyle = illum > 50 ? '#fef3c7' : '#1e293b';
        viewCtx.fill();
      }
      viewCtx.restore();

      viewCtx.font = '12px system-ui, sans-serif';
      viewCtx.fillStyle = illum > 55 ? '#fbbf24' : '#cbd5e1';
      viewCtx.textAlign = 'center';
      viewCtx.fillText(illum > 55 ? 'Gibbous/Full (far side of Sun — impossible in Geocentric model!)' : illum < 30 ? 'Large Crescent (close to Earth)' : 'Quarter Venus', vcx, vh - 14);
    }

    orbitCtx.font = '12px system-ui, sans-serif';
    orbitCtx.fillStyle = c.muted;
    orbitCtx.textAlign = 'left';
    orbitCtx.fillText(mode === 'mars' ? 'Blue = Earth (faster) • Red = Mars (slower)' : 'Blue = Earth • Gold = Venus (inner orbit)', 12, oh - 12);
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    [
      { canvas: orbitCanvas, wrap: document.getElementById('rt-orbitWrap'), h: 295 },
      { canvas: viewCanvas, wrap: document.getElementById('rt-viewWrap'), h: 295 }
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
    if (playing) {
      simTime += dt * speed;
      render();
    }
  }

  function setMode(next) {
    mode = next;
    trail = [];
    els.modeMars.classList.toggle('active-chip', mode === 'mars');
    els.modeVenus.classList.toggle('active-chip', mode === 'venus');
    els.leftTitle.textContent = mode === 'mars' ? 'Heliocentric Orbits: Earth Overtakes Mars' : 'Heliocentric Orbits: Venus Inside Earth\'s Orbit';
    els.leftSub.textContent = mode === 'mars' ? 'Earth orbits faster (inner track) than Mars (outer track), creating an apparent backward loop.' : 'Because Venus orbits closer to the Sun, we see a full cycle of phases and huge size changes.';
    els.rightTitle.textContent = mode === 'mars' ? 'Mars Path Against Background Stars' : 'Venus Through Galileo\'s Telescope';
    els.rightSub.textContent = mode === 'mars' ? 'Line of sight from Earth through Mars projected onto the distant starfield.' : 'Notice Venus is huge when crescent (close) and tiny when full (far side of Sun).';
    render();
  }

  function init() {
    orbitCanvas = document.getElementById('rt-orbitCanvas');
    viewCanvas = document.getElementById('rt-viewCanvas');
    orbitCtx = orbitCanvas.getContext('2d');
    viewCtx = viewCanvas.getContext('2d');
    els = {
      togglePlay: document.getElementById('rt-togglePlay'),
      reset: document.getElementById('rt-reset'),
      modeMars: document.getElementById('rt-modeMars'),
      modeVenus: document.getElementById('rt-modeVenus'),
      speed: document.getElementById('rt-speed'),
      statusBadge: document.getElementById('rt-statusBadge'),
      leftTitle: document.getElementById('rt-leftTitle'),
      leftSub: document.getElementById('rt-leftSub'),
      rightTitle: document.getElementById('rt-rightTitle'),
      rightSub: document.getElementById('rt-rightSub')
    };

    els.togglePlay.addEventListener('click', () => { playing = !playing; els.togglePlay.textContent = playing ? 'Pause' : 'Play'; });
    els.reset.addEventListener('click', () => { trail = []; render(); });
    els.modeMars.addEventListener('click', () => setMode('mars'));
    els.modeVenus.addEventListener('click', () => setMode('venus'));
    els.speed.addEventListener('input', () => { speed = Number(els.speed.value); });
  }

  return { init, resize, tick, render };
})();
