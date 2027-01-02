window.AstroModules = window.AstroModules || {};

window.AstroModules.retrograde = (() => {
  let mode = 'mars'; // 'mars' | 'venus' | 'eratosthenes'
  let playing = true;
  let speed = 1.0;
  let simTime = 0;
  let trail = [];
  let eratoAngleDeg = 7.2; // 7.2° = 1/50 of 360° (Syene to Alexandria = 800 km -> 40,000 km!)

  let camYaw = -0.25;
  let camPitch = 0.78;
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

  function getColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return {
      isLight,
      bg: isLight ? '#f1f5f9' : '#050811',
      cardBg: isLight ? 'rgba(255,255,255,0.9)' : 'rgba(10,15,28,0.88)',
      cardBorder: isLight ? '#cbd5e1' : '#334155',
      fg: isLight ? '#0f172a' : '#f1f5f9',
      muted: isLight ? '#475569' : '#94a3b8',
      star: isLight ? 'rgba(100,116,139,0.22)' : 'rgba(226,232,240,0.6)',
      orbit: isLight ? 'rgba(30,41,59,0.32)' : 'rgba(148,163,184,0.34)',
      sunCore: '#f59e0b',
      sunCenter: '#fef08a',
      earth: '#3b82f6',
      mars: '#ef4444',
      venus: '#fbbf24'
    };
  }

  function project(wx, wy, wz, cx, cy) {
    const cyaw = Math.cos(camYaw), syaw = Math.sin(camYaw);
    const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
    const x1 = wx * cyaw - wy * syaw;
    const y1 = wx * syaw + wy * cyaw;
    const depth = -y1 * cp + wz * sp;
    const up = y1 * sp + wz * cp;
    const fov = 820;
    const scale = fov / (fov - depth);
    return { x: cx + x1 * scale, y: cy - up * scale, depth, scale };
  }

  function solveKepler(M, ecc) {
    let E = M;
    for (let i = 0; i < 6; i++) E = E - (E - ecc * Math.sin(E) - M) / (1 - ecc * Math.cos(E));
    return E;
  }

  function ellipsePos(a, ecc, M) {
    const E = solveKepler(M, ecc);
    const b = a * Math.sqrt(1 - ecc * ecc);
    return { x: a * (Math.cos(E) - ecc), y: b * Math.sin(E) };
  }

  function drawOrbitRing(a, ecc, cx, cy, color) {
    const b = a * Math.sqrt(1 - ecc * ecc);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const E = (i / 80) * Math.PI * 2;
      const p = project(a * (Math.cos(E) - ecc), b * Math.sin(E), 0, cx, cy);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function render() {
    const c = getColors();
    const w = canvas.clientWidth || 760;
    const h = canvas.clientHeight || 440;
    const compact = w < 580;

    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.fillStyle = c.star;
    for (const s of stars) {
      ctx.globalAlpha = s.a;
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    const cx = compact ? w * 0.44 : w * 0.36;
    const cy = h * 0.53;
    const maxR = Math.min(w * (compact ? 0.34 : 0.28), h * 0.39, 175);

    const sunP = project(0, 0, 0, cx, cy);

    // Floating inset box (right side of 3D stage!)
    const boxW = compact ? 168 : 240;
    const boxH = compact ? 162 : 205;
    const boxX = w - boxW - 12;
    const boxY = 12;

    if (mode === 'mars') {
      const rEarth = maxR * 0.62, eEarth = 0.017;
      const rMars = maxR, eMars = 0.093; // Real eccentricities!
      const aEarth = simTime * 1.0;
      const aMars = simTime / 1.88;

      drawOrbitRing(rEarth, eEarth, cx, cy, 'rgba(59,130,246,0.45)');
      drawOrbitRing(rMars, eMars, cx, cy, 'rgba(239,68,68,0.42)');

      const ePos = ellipsePos(rEarth, eEarth, aEarth);
      const mPos = ellipsePos(rMars, eMars, aMars);
      const ex = ePos.x, ey = ePos.y;
      const mx = mPos.x, my = mPos.y;
      const sightAng = Math.atan2(my - ey, mx - ex);

      // Detect retrograde (d(sightAng)/dt < 0 in CCW math coords means moving backwards!)
      const eps = 0.01;
      const ePos2 = ellipsePos(rEarth, eEarth, aEarth + eps);
      const mPos2 = ellipsePos(rMars, eMars, aMars + eps / 1.88);
      let dAng = Math.atan2(mPos2.y - ePos2.y, mPos2.x - ePos2.x) - sightAng;
      while (dAng > Math.PI) dAng -= Math.PI * 2;
      while (dAng < -Math.PI) dAng += Math.PI * 2;
      const isRetro = dAng < 0;

      // 3D Line of sight ray from Earth through Mars out to stars
      const eP = project(ex, ey, 0, cx, cy);
      const mP = project(mx, my, 0, cx, cy);
      const farP = project(ex + Math.cos(sightAng) * (maxR * 2.2), ey + Math.sin(sightAng) * (maxR * 2.2), 0, cx, cy);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = isRetro ? '#fbbf24' : 'rgba(248,113,113,0.65)';
      ctx.lineWidth = isRetro ? 2 : 1.4;
      ctx.beginPath(); ctx.moveTo(eP.x, eP.y); ctx.lineTo(farP.x, farP.y); ctx.stroke();
      ctx.restore();

      // Depth-sorted bodies
      const bodies = [
        { p: sunP, draw: () => {
          const sr = 18 * sunP.scale;
          const sg = ctx.createRadialGradient(sunP.x - 3, sunP.y - 3, 2, sunP.x, sunP.y, sr);
          sg.addColorStop(0, c.sunCenter); sg.addColorStop(1, c.sunCore);
          ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunP.x, sunP.y, sr, 0, Math.PI * 2); ctx.fill();
        }},
        { p: eP, draw: () => {
          ctx.fillStyle = c.earth; ctx.beginPath(); ctx.arc(eP.x, eP.y, 9 * eP.scale, 0, Math.PI * 2); ctx.fill();
          ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = c.fg; ctx.textAlign = 'center';
          ctx.fillText('Earth', eP.x, eP.y + 18);
        }},
        { p: mP, draw: () => {
          ctx.fillStyle = isRetro ? '#fbbf24' : c.mars; ctx.beginPath(); ctx.arc(mP.x, mP.y, 8 * mP.scale, 0, Math.PI * 2); ctx.fill();
          ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = c.fg; ctx.textAlign = 'center';
          ctx.fillText('Mars', mP.x, mP.y + 17);
        }}
      ].sort((a, b) => a.p.depth - b.p.depth);
      bodies.forEach((b) => b.draw());

      // Track zoomed retrograde S-loop trail
      if (trail.length === 0) {
        trail.push({ lon: sightAng, rawY: 0, retro: isRetro });
      } else {
        const prev = trail[trail.length - 1];
        let diff = sightAng - prev.lon;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > 0.012) {
          trail.push({ lon: prev.lon + diff, rawY: Math.sin(aMars * 2.2) * 26, retro: isRetro });
          if (trail.length > 220) trail.shift();
        }
      }

      // Draw Floating Starfield Inset (zoomed ~95° window)
      ctx.save();
      ctx.fillStyle = '#050811';
      ctx.strokeStyle = isRetro ? '#fbbf24' : c.cardBorder;
      ctx.lineWidth = isRetro ? 1.6 : 1;
      ctx.beginPath(); ctx.roundRect(boxX, boxY, boxW, boxH, 10); ctx.fill(); ctx.stroke();
      ctx.clip();

      const latest = trail[trail.length - 1];
      const windowSpan = 1.65;
      const toIX = (l) => boxX + boxW * 0.56 + ((l - latest.lon) / windowSpan) * (boxW - 24);
      const midIY = boxY + boxH * 0.52;

      // Scrolling fixed background stars
      ctx.fillStyle = 'rgba(226,232,240,0.55)';
      for (let i = 0; i < 42; i++) {
        const sLon = (i / 42) * Math.PI * 8;
        const rel = ((sLon - latest.lon + Math.PI * 4) % (Math.PI * 2)) - Math.PI;
        const sx = boxX + boxW * 0.56 + (rel / windowSpan) * (boxW - 24);
        if (sx < boxX + 4 || sx > boxX + boxW - 4) continue;
        const sy = boxY + 26 + ((((Math.sin(i * 91.3) * 15731) % 1) + 1) % 1) * (boxH - 54);
        ctx.beginPath(); ctx.arc(sx, sy, 1.1, 0, Math.PI * 2); ctx.fill();
      }

      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1], b = trail[i];
        ctx.strokeStyle = b.retro ? '#fbbf24' : '#ef4444';
        ctx.lineWidth = b.retro ? 3.2 : 2;
        ctx.beginPath(); ctx.moveTo(toIX(a.lon), midIY + a.rawY); ctx.lineTo(toIX(b.lon), midIY + b.rawY); ctx.stroke();
      }
      ctx.fillStyle = isRetro ? '#fbbf24' : '#ef4444';
      ctx.beginPath(); ctx.arc(toIX(latest.lon), midIY + latest.rawY, 5.5, 0, Math.PI * 2); ctx.fill();

      ctx.font = '600 11.5px system-ui, sans-serif';
      ctx.fillStyle = '#94a3b8'; ctx.textAlign = 'center';
      ctx.fillText('Mars Against Background Stars', boxX + boxW / 2, boxY + 18);
      ctx.fillStyle = isRetro ? '#fbbf24' : '#f87171';
      ctx.fillText(isRetro ? '← RETROGRADE (Overtaking!)' : 'Forward (Prograde) →', boxX + boxW / 2, boxY + boxH - 10);
      ctx.restore();
    } else if (mode === 'venus') {
      // === GALILEO'S PHASES OF VENUS ===
      const rVenus = maxR * 0.62, eVenus = 0.007;
      const rEarth = maxR, eEarth = 0.017;
      const aEarth = simTime * 0.55;
      const aVenus = simTime * (0.55 / 0.615);

      drawOrbitRing(rVenus, eVenus, cx, cy, 'rgba(251,191,36,0.45)');
      drawOrbitRing(rEarth, eEarth, cx, cy, 'rgba(59,130,246,0.45)');

      const ePos = ellipsePos(rEarth, eEarth, aEarth);
      const vPos = ellipsePos(rVenus, eVenus, aVenus);
      const ex = ePos.x, ey = ePos.y;
      const vx = vPos.x, vy = vPos.y;
      const eP = project(ex, ey, 0, cx, cy);
      const vP = project(vx, vy, 0, cx, cy);

      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(251,191,36,0.5)';
      ctx.beginPath(); ctx.moveTo(eP.x, eP.y); ctx.lineTo(vP.x, vP.y); ctx.stroke();
      ctx.restore();

      const bodies = [
        { p: sunP, draw: () => {
          const sr = 18 * sunP.scale;
          const sg = ctx.createRadialGradient(sunP.x - 3, sunP.y - 3, 2, sunP.x, sunP.y, sr);
          sg.addColorStop(0, c.sunCenter); sg.addColorStop(1, c.sunCore);
          ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunP.x, sunP.y, sr, 0, Math.PI * 2); ctx.fill();
        }},
        { p: eP, draw: () => {
          ctx.fillStyle = c.earth; ctx.beginPath(); ctx.arc(eP.x, eP.y, 9 * eP.scale, 0, Math.PI * 2); ctx.fill();
          ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = c.fg; ctx.textAlign = 'center';
          ctx.fillText('Earth', eP.x, eP.y + 18);
        }},
        { p: vP, draw: () => {
          ctx.fillStyle = c.venus; ctx.beginPath(); ctx.arc(vP.x, vP.y, 8 * vP.scale, 0, Math.PI * 2); ctx.fill();
          ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = c.fg; ctx.textAlign = 'center';
          ctx.fillText('Venus', vP.x, vP.y + 17);
        }}
      ].sort((a, b) => a.p.depth - b.p.depth);
      bodies.forEach((b) => b.draw());

      // Telescope Inset
      const dist = Math.hypot(vx - ex, vy - ey);
      const appR = 12 + (1 - (dist - (rEarth - rVenus)) / (2 * rVenus)) * 42;
      const vToSun = Math.atan2(-vy, -vx);
      const vToEarth = Math.atan2(ey - vy, ex - vx);
      const pAng = (((vToEarth - vToSun) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const illum = Math.round(((1 + Math.cos(pAng)) / 2) * 100);

      ctx.save();
      ctx.fillStyle = '#050811';
      ctx.strokeStyle = illum > 55 ? '#fbbf24' : c.cardBorder;
      ctx.lineWidth = illum > 55 ? 1.5 : 1;
      ctx.beginPath(); ctx.roundRect(boxX, boxY, boxW, boxH, 10); ctx.fill(); ctx.stroke();

      const tcx = boxX + boxW / 2, tcy = boxY + boxH * 0.48;
      ctx.beginPath(); ctx.arc(tcx, tcy, appR, 0, Math.PI * 2); ctx.fillStyle = '#1e293b'; ctx.fill();
      ctx.beginPath();
      if (pAng < Math.PI) ctx.arc(tcx, tcy, appR, -Math.PI / 2, Math.PI / 2, false);
      else ctx.arc(tcx, tcy, appR, Math.PI / 2, (3 * Math.PI) / 2, false);
      ctx.closePath();
      ctx.fillStyle = '#fef3c7'; ctx.fill();
      const rx = Math.abs(Math.cos(pAng)) * appR;
      if (rx > 0.3) {
        ctx.beginPath(); ctx.ellipse(tcx, tcy, rx, appR, 0, 0, Math.PI * 2);
        ctx.fillStyle = illum > 50 ? '#fef3c7' : '#1e293b'; ctx.fill();
      }

      ctx.font = '600 11.5px system-ui, sans-serif';
      ctx.fillStyle = '#94a3b8'; ctx.textAlign = 'center';
      ctx.fillText(`Galileo's Telescope (${illum}% lit)`, tcx, boxY + 18);
      ctx.fillStyle = illum > 55 ? '#fbbf24' : '#cbd5e1';
      ctx.fillText(illum > 55 ? 'Full/Gibbous (Disproves Geocentric!)' : 'Large Crescent (Close to Earth)', tcx, boxY + boxH - 10);
      ctx.restore();
    } else if (mode === 'eratosthenes') {
      // === ERATOSTHENES' SHADOW EXPERIMENT (Measuring Earth's Circumference!) ===
      const ex = compact ? w * 0.42 : w * 0.36;
      const ey = h * 0.56;
      const eR = Math.min(w * 0.28, h * 0.34, 132);
      const thetaRad = (eratoAngleDeg * Math.PI) / 180;

      // Parallel incoming sunlight rays from right (+X)
      ctx.save();
      ctx.strokeStyle = 'rgba(251,191,36,0.45)';
      ctx.fillStyle = '#f59e0b';
      ctx.lineWidth = 1.8;
      for (let yOff = -eR * 0.8; yOff <= eR * 0.8; yOff += eR * 0.4) {
        const y = ey + yOff;
        ctx.beginPath(); ctx.moveTo(w - 18, y); ctx.lineTo(ex + eR + 30, y); ctx.stroke();
      }
      ctx.restore();

      // Earth disc
      ctx.save();
      ctx.beginPath(); ctx.arc(ex, ey, eR, 0, Math.PI * 2); ctx.fillStyle = '#172554'; ctx.fill();
      ctx.beginPath(); ctx.arc(ex, ey, eR, -Math.PI / 2, Math.PI / 2); ctx.closePath(); ctx.fillStyle = '#3b82f6'; ctx.fill();
      ctx.strokeStyle = 'rgba(148,163,184,0.5)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(ex, ey, eR, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();

      // City 1: Syene (angle = 0, straight right -> Sun shines straight down well, 0° shadow!)
      const syX = ex + eR, syY = ey;
      ctx.save();
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(syX + 60, syY); ctx.stroke();
      ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(syX, syY, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.font = '600 11.5px system-ui, sans-serif'; ctx.fillStyle = '#22c55e'; ctx.textAlign = 'left';
      ctx.fillText('Syene (0° shadow — Sun straight down well)', syX + 10, syY + 16);
      ctx.restore();

      // City 2: Alexandria at angle = -thetaRad (north along Earth's curve — DRAGGABLE!)
      const alX = ex + Math.cos(-thetaRad) * eR;
      const alY = ey + Math.sin(-thetaRad) * eR;
      const obeliskH = 44;
      const tipX = ex + Math.cos(-thetaRad) * (eR + obeliskH);
      const tipY = ey + Math.sin(-thetaRad) * (eR + obeliskH);

      // Radius line from Earth center through Alexandria & obelisk
      ctx.save();
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(tipX, tipY); ctx.stroke();

      // Sun ray grazing top of obelisk horizontally left -> casts shadow!
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(tipX + 85, tipY); ctx.lineTo(tipX - 55, tipY); ctx.stroke();

      // Angle θ arc right at top of obelisk (alternate interior angle = central angle θ!)
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.arc(tipX, tipY, 22, Math.PI - thetaRad, Math.PI);
      ctx.closePath();
      ctx.fillStyle = 'rgba(249,115,22,0.45)'; ctx.fill();
      ctx.strokeStyle = '#f97316'; ctx.lineWidth = 1.2; ctx.stroke();

      // Draggable handle at Alexandria
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(alX, alY, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();

      // Central angle wedge θ at Earth's center
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.arc(ex, ey, 48, -thetaRad, 0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(249,115,22,0.38)'; ctx.fill();
      ctx.strokeStyle = '#f97316'; ctx.lineWidth = 1.4; ctx.stroke();

      ctx.fillStyle = '#f97316'; ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(`θ = ${eratoAngleDeg.toFixed(1)}°`, ex + 54, ey - Math.max(8, Math.sin(thetaRad * 0.5) * 48));
      ctx.fillStyle = '#ef4444';
      ctx.fillText(`Alexandria (${eratoAngleDeg.toFixed(1)}° shadow — drag me!)`, tipX + 10, tipY - 8);
      ctx.restore();

      // Floating Eratosthenes Math Card (top-right)
      const frac = 360 / eratoAngleDeg;
      const distKm = Math.round((eratoAngleDeg / 7.2) * 800);
      const circKm = Math.round(frac * distKm);
      ctx.save();
      ctx.fillStyle = c.cardBg; ctx.strokeStyle = c.cardBorder; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(boxX, boxY, boxW, 172, 10); ctx.fill(); ctx.stroke();
      ctx.font = '600 12px system-ui, sans-serif'; ctx.fillStyle = c.muted; ctx.textAlign = 'center';
      ctx.fillText("Eratosthenes' Calculation", boxX + boxW / 2, boxY + 22);
      ctx.font = '700 13px ui-monospace, SFMono-Regular, monospace'; ctx.fillStyle = '#f97316';
      ctx.fillText(`Shadow Angle θ = ${eratoAngleDeg.toFixed(1)}°`, boxX + boxW / 2, boxY + 48);
      ctx.font = '12px ui-monospace, SFMono-Regular, monospace'; ctx.fillStyle = c.fg;
      ctx.fillText(`360° / ${eratoAngleDeg.toFixed(1)}° = ${frac.toFixed(1)} slices`, boxX + boxW / 2, boxY + 72);
      ctx.fillText(`City distance = ${distKm.toLocaleString()} km`, boxX + boxW / 2, boxY + 94);
      ctx.font = '700 13px ui-monospace, SFMono-Regular, monospace'; ctx.fillStyle = '#22c55e';
      ctx.fillText(`Earth ≈ ${circKm.toLocaleString()} km`, boxX + boxW / 2, boxY + 122);
      ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = c.muted;
      ctx.fillText('Same θ at center & obelisk!', boxX + boxW / 2, boxY + 144);
      ctx.fillText('(Real Earth ≈ 40,075 km)', boxX + boxW / 2, boxY + 160);
      ctx.restore();
    }

    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = c.muted; ctx.textAlign = 'left';
    ctx.fillText(
      mode === 'eratosthenes'
        ? 'Drag Alexandria along Earth (or use slider below) to change shadow angle θ!'
        : 'Drag to rotate 3D view  •  Watch Earth overtake Mars or switch to Galileo\'s Phases of Venus',
      14,
      h - 14
    );
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const wrap = document.getElementById('rt-stageWrap');
    const w = Math.max(260, Math.floor(wrap.getBoundingClientRect().width));
    const h = w < 560 ? 360 : 440;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
  }

  function tick(dt) {
    if (playing) { simTime += dt * speed; render(); }
  }

  function setMode(next) {
    mode = next;
    trail = [];
    els.modeMars.classList.toggle('active-chip', mode === 'mars');
    els.modeVenus.classList.toggle('active-chip', mode === 'venus');
    if (els.modeErato) els.modeErato.classList.toggle('active-chip', mode === 'eratosthenes');
    if (els.eratoRow) els.eratoRow.classList.toggle('hidden', mode !== 'eratosthenes');
    render();
  }

  function init() {
    canvas = document.getElementById('rt-stageCanvas');
    ctx = canvas.getContext('2d');
    els = {
      togglePlay: document.getElementById('rt-togglePlay'),
      reset: document.getElementById('rt-reset'),
      modeMars: document.getElementById('rt-modeMars'),
      modeVenus: document.getElementById('rt-modeVenus'),
      modeErato: document.getElementById('rt-modeErato'),
      eratoRow: document.getElementById('rt-eratoRow'),
      eratoSlider: document.getElementById('rt-eratoSlider'),
      eratoVal: document.getElementById('rt-eratoVal'),
      speed: document.getElementById('rt-speed')
    };

    els.togglePlay.addEventListener('click', () => { playing = !playing; els.togglePlay.textContent = playing ? 'Pause' : 'Play'; });
    els.reset.addEventListener('click', () => { trail = []; render(); });
    els.modeMars.addEventListener('click', () => setMode('mars'));
    els.modeVenus.addEventListener('click', () => setMode('venus'));
    if (els.modeErato) els.modeErato.addEventListener('click', () => setMode('eratosthenes'));
    if (els.eratoSlider) {
      els.eratoSlider.addEventListener('input', () => {
        eratoAngleDeg = Number(els.eratoSlider.value);
        if (els.eratoVal) els.eratoVal.textContent = `${eratoAngleDeg.toFixed(1)}°`;
        render();
      });
    }
    els.speed.addEventListener('input', () => { speed = Number(els.speed.value); });

    document.querySelectorAll('[data-rt-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = btn.dataset.rtCam;
        if (p === '3d') { camYaw = -0.25; camPitch = 0.78; }
        else if (p === 'top') { camYaw = 0; camPitch = 1.48; }
        render();
      });
    });

    const updateEratoFromPointer = (e) => {
      const r = canvas.getBoundingClientRect();
      const ex = (r.width < 580 ? r.width * 0.42 : r.width * 0.36);
      const ey = r.height * 0.56;
      const ang = -Math.atan2(e.clientY - r.top - ey, e.clientX - r.left - ex);
      const deg = Math.max(2, Math.min(35, (ang * 180) / Math.PI));
      eratoAngleDeg = deg;
      if (els.eratoSlider) els.eratoSlider.value = deg.toFixed(1);
      if (els.eratoVal) els.eratoVal.textContent = `${deg.toFixed(1)}°`;
      render();
    };

    canvas.addEventListener('pointerdown', (e) => {
      draggingCam = true;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
      if (mode === 'eratosthenes') updateEratoFromPointer(e);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!draggingCam) return;
      if (mode === 'eratosthenes') { updateEratoFromPointer(e); return; }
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
