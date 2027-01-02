window.AstroModules = window.AstroModules || {};

window.AstroModules.moonphases = (() => {
  const SYNODIC_MONTH = 29.53059;
  const PHASES = [
    { id: 0, num: 1, name: 'New Moon', short: '1. New', frac: 0.0, desc: 'Between Earth & Sun: unlit side faces us (0% lit).' },
    { id: 1, num: 2, name: 'Waxing Crescent', short: '2. Wax. Cres.', frac: 0.125, desc: 'Growing ("waxing") sliver less than half lit ("crescent").' },
    { id: 2, num: 3, name: 'First Quarter', short: '3. 1st Qtr', frac: 0.25, desc: 'One quarter around orbit: exactly half sunlit (rises noon, sets midnight).' },
    { id: 3, num: 4, name: 'Waxing Gibbous', short: '4. Wax. Gibb.', frac: 0.375, desc: 'Still growing ("waxing") and more than half lit ("gibbous" = bulging).' },
    { id: 4, num: 5, name: 'Full Moon', short: '5. Full', frac: 0.5, desc: 'Opposite the Sun: entire near side sunlit (rises sunset, sets sunrise).' },
    { id: 5, num: 6, name: 'Waning Gibbous', short: '6. Wan. Gibb.', frac: 0.625, desc: 'Shrinking ("waning") after Full Moon, still more than half lit.' },
    { id: 6, num: 7, name: 'Third Quarter', short: '7. 3rd Qtr', frac: 0.75, desc: 'Three quarters around orbit: half lit again (rises midnight, sets noon).' },
    { id: 7, num: 8, name: 'Waning Crescent', short: '8. Wan. Cres.', frac: 0.875, desc: 'Shrinking ("waning") sliver less than half lit, returning to New Moon.' }
  ];

  // Simulation state
  let lunarDay = 3.7;
  let playing = true;
  let speed = 0.6;
  let southernHemi = false;
  let syncRotation = true;

  // 3D rotatable camera state
  let camYaw = -0.42;   // radians around Z
  let camPitch = 0.62;  // radians elevation (0 = side, PI/2 = top-down)
  let draggingCam = false;
  let lastPtrX = 0;
  let lastPtrY = 0;

  let canvas, ctx;
  let els = {};

  const stars = Array.from({ length: 85 }, (_, i) => {
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233) * 24634.6345;
    const s3 = Math.sin(i * 39.425) * 15731.7431;
    return { x: s1 - Math.floor(s1), y: s2 - Math.floor(s2), r: 0.6 + (s3 - Math.floor(s3)) * 1.1, a: 0.2 + (s1 - Math.floor(s1)) * 0.55 };
  });

  function getColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return {
      isLight,
      bg: isLight ? '#f1f5f9' : '#050811',
      cardBg: isLight ? 'rgba(255,255,255,0.88)' : 'rgba(15,23,42,0.84)',
      cardBorder: isLight ? '#cbd5e1' : '#334155',
      fg: isLight ? '#0f172a' : '#f1f5f9',
      muted: isLight ? '#475569' : '#94a3b8',
      star: isLight ? 'rgba(100,116,139,0.22)' : 'rgba(226,232,240,0.6)',
      orbitFront: isLight ? '#0284c7' : '#38bdf8',
      orbitBack: isLight ? 'rgba(100,116,139,0.45)' : 'rgba(148,163,184,0.38)',
      ray: 'rgba(251,191,36,0.45)',
      earthLit: '#3b82f6',
      earthDark: '#172554',
      moonLit: '#f1f5f9',
      moonDark: '#1e293b'
    };
  }

  // Transform world (wx, wy, wz) to camera space + screen projection
  function project(wx, wy, wz, cx, cy) {
    const cyaw = Math.cos(camYaw), syaw = Math.sin(camYaw);
    const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
    const x1 = wx * cyaw - wy * syaw;
    const y1 = wx * syaw + wy * cyaw;
    const z1 = wz;
    const depth = -y1 * cp + z1 * sp;
    const up = y1 * sp + z1 * cp;
    const fov = 760;
    const scale = fov / (fov - depth);
    return { x: cx + x1 * scale, y: cy - up * scale, depth, scale };
  }

  // Light direction (+X in world) transformed into camera space
  function lightInCam() {
    const cyaw = Math.cos(camYaw), syaw = Math.sin(camYaw);
    const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
    return {
      lx: cyaw,
      ly: syaw * sp,
      lz: -syaw * cp
    };
  }

  // Draw a 3D-lit sphere given camera-space light vector (lx, ly, lz)
  function drawLitSphere(ctx, sx, sy, r, litColor, darkColor, strokeColor) {
    const { lx, ly, lz } = lightInCam();
    const ang = Math.atan2(-ly, lx);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ang);

    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = darkColor; ctx.fill();

    // Lit hemisphere facing light direction (+X after rotate)
    ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false); ctx.closePath();
    ctx.fillStyle = litColor;
    ctx.fill();

    // Terminator ellipse determined by z-component of light
    const rx = Math.abs(lz) * r;
    if (rx > 0.25) {
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, r, 0, 0, Math.PI * 2);
      ctx.fillStyle = lz > 0 ? litColor : darkColor;
      ctx.fill();
    }

    if (strokeColor) {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.strokeStyle = strokeColor; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.restore();
  }

  function drawPhaseDisc(ctx, cx, cy, r, phaseRad, litColor, darkColor, strokeColor, flipHemi) {
    ctx.save();
    ctx.translate(cx, cy);
    if (flipHemi) ctx.scale(-1, 1);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = darkColor; ctx.fill();
    const p = ((phaseRad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    ctx.beginPath();
    if (p < Math.PI) ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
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

  function draw3DScene(c, phaseRad, phaseIdx, illum) {
    const w = canvas.clientWidth || 760;
    const h = canvas.clientHeight || 440;
    const compact = w < 560;
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle starfield
    ctx.save();
    ctx.fillStyle = c.star;
    for (const s of stars) {
      ctx.globalAlpha = s.a;
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    const cx = compact ? w * 0.48 : w * 0.42;
    const cy = h * 0.53;
    const orbitR = Math.min(w * (compact ? 0.34 : 0.28), h * 0.38, 175);
    const earthWorldR = Math.max(24, orbitR * 0.22);
    const moonWorldR = Math.max(12, orbitR * 0.115);

    // 1. Incoming 3D Sunlight Rays from +X direction
    ctx.save();
    ctx.strokeStyle = c.ray;
    ctx.fillStyle = '#f59e0b';
    ctx.lineWidth = 2;
    const raySpan = orbitR * 0.72;
    for (const ry of [-raySpan, 0, raySpan]) {
      const p1 = project(orbitR + 92, ry, 0, cx, cy);
      const p2 = project(orbitR + 32, ry, 0, cx, cy);
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      ctx.save();
      ctx.translate(p2.x, p2.y);
      ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-5, -4); ctx.lineTo(-5, 4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    const sunLbl = project(orbitR + 68, -raySpan - 22, 0, cx, cy);
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = '#f59e0b';
    ctx.textAlign = 'center';
    ctx.fillText('Sunlight', sunLbl.x, sunLbl.y);
    ctx.restore();

    // 2. Compute Moon & Earth 3D positions
    const earthSpin = lunarDay * Math.PI * 2; // 1 full CCW turn per day!
    const moonWx = Math.cos(phaseRad) * orbitR;
    const moonWy = Math.sin(phaseRad) * orbitR;
    const eProj = project(0, 0, 0, cx, cy);
    const mProj = project(moonWx, moonWy, 0, cx, cy);

    // Draw Orbit Ring split by depth (behind Earth vs in front of Earth)
    function drawOrbitSegments(inFront) {
      ctx.save();
      ctx.strokeStyle = inFront ? c.orbitFront : c.orbitBack;
      ctx.lineWidth = inFront ? 2.2 : 1.3;
      if (!inFront) ctx.setLineDash([4, 5]);
      let drawing = false;
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        const p = project(Math.cos(a) * orbitR, Math.sin(a) * orbitR, 0, cx, cy);
        const isF = p.depth >= eProj.depth;
        if (isF === inFront) {
          if (!drawing) { ctx.beginPath(); ctx.moveTo(p.x, p.y); drawing = true; }
          else ctx.lineTo(p.x, p.y);
        } else if (drawing) {
          ctx.stroke();
          drawing = false;
        }
      }
      if (drawing) ctx.stroke();
      ctx.restore();
    }

    // Numbered 1-8 phase nodes around the 3D orbit
    function drawOrbitNodes(inFront) {
      ctx.save();
      ctx.font = '11.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      PHASES.forEach((ph) => {
        const a = ph.frac * Math.PI * 2;
        const p = project(Math.cos(a) * orbitR, Math.sin(a) * orbitR, 0, cx, cy);
        if ((p.depth >= eProj.depth) !== inFront) return;
        ctx.fillStyle = ph.id === phaseIdx ? c.orbitFront : c.muted;
        ctx.beginPath(); ctx.arc(p.x, p.y, ph.id === phaseIdx ? 4 : 2.5, 0, Math.PI * 2); ctx.fill();
        const lp = project(Math.cos(a) * (orbitR + 18), Math.sin(a) * (orbitR + 18), 0, cx, cy);
        ctx.fillText(String(ph.num), lp.x, lp.y + 4);
      });
      ctx.restore();
    }

    // Draw Earth (with 3D spinning meridians, axis, green "You" observer pin, and Noon/Sunset/Midnight/Sunrise cues)
    const obsWx = Math.cos(earthSpin) * earthWorldR;
    const obsWy = Math.sin(earthSpin) * earthWorldR;
    const obsProj = project(obsWx, obsWy, 0, cx, cy);
    const moonAboveHorizon = (Math.cos(earthSpin) * Math.cos(phaseRad) + Math.sin(earthSpin) * Math.sin(phaseRad)) > 0;

    function drawEarth3D() {
      const eR = earthWorldR * eProj.scale;

      // North-South spin axis
      const nPole = project(0, 0, earthWorldR * 1.45, cx, cy);
      const sPole = project(0, 0, -earthWorldR * 1.45, cx, cy);
      ctx.save();
      ctx.strokeStyle = 'rgba(148,163,184,0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(sPole.x, sPole.y); ctx.lineTo(nPole.x, nPole.y); ctx.stroke();
      ctx.restore();

      // Base 3D-lit Earth sphere
      drawLitSphere(ctx, eProj.x, eProj.y, eR, c.earthLit, c.earthDark, 'rgba(148,163,184,0.45)');

      // Rotating 3D longitude meridians & Equator so spin is unmistakably visible!
      ctx.save();
      ctx.beginPath(); ctx.arc(eProj.x, eProj.y, eR, 0, Math.PI * 2); ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;

      // 6 rotating meridians
      for (let m = 0; m < 6; m++) {
        const lon = earthSpin + (m * Math.PI) / 3;
        ctx.beginPath();
        let started = false;
        for (let k = 0; k <= 16; k++) {
          const lat = -Math.PI / 2 + (k / 16) * Math.PI;
          const vx = Math.cos(lat) * Math.cos(lon) * earthWorldR;
          const vy = Math.cos(lat) * Math.sin(lon) * earthWorldR;
          const vz = Math.sin(lat) * earthWorldR;
          const vp = project(vx, vy, vz, cx, cy);
          if (vp.depth >= eProj.depth - 2) {
            if (!started) { ctx.moveTo(vp.x, vp.y); started = true; }
            else ctx.lineTo(vp.x, vp.y);
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }

      // Rotating green continent dots on the front hemisphere
      const continents = [
        { lon: 0.4, lat: 0.35, sz: 0.24 },
        { lon: 1.5, lat: -0.2, sz: 0.22 },
        { lon: 2.9, lat: 0.45, sz: 0.25 },
        { lon: 4.5, lat: -0.35, sz: 0.20 }
      ];
      ctx.fillStyle = 'rgba(34,197,94,0.52)';
      continents.forEach((ct) => {
        const lon = earthSpin + ct.lon;
        const vx = Math.cos(ct.lat) * Math.cos(lon) * earthWorldR;
        const vy = Math.cos(ct.lat) * Math.sin(lon) * earthWorldR;
        const vz = Math.sin(ct.lat) * earthWorldR;
        const vp = project(vx, vy, vz, cx, cy);
        if (vp.depth >= eProj.depth) {
          ctx.beginPath(); ctx.arc(vp.x, vp.y, eR * ct.sz, 0, Math.PI * 2); ctx.fill();
        }
      });
      ctx.restore();

      // North Pole "N" label
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillStyle = c.muted;
      ctx.textAlign = 'center';
      ctx.fillText('N', nPole.x, nPole.y - 5);

      // Green observer pin ("You") on Earth's equator (dim slightly when on back of sphere)
      ctx.save();
      ctx.globalAlpha = obsProj.depth >= eProj.depth ? 1 : 0.35;
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.arc(obsProj.x, obsProj.y, 4.8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      // Time-of-day labels floating around Earth's equator
      const timeLabels = [
        { text: 'Noon', a: 0 },
        { text: 'Sunset', a: Math.PI / 2 },
        { text: 'Midnight', a: Math.PI },
        { text: 'Sunrise', a: 1.5 * Math.PI }
      ];
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = c.muted;
      ctx.textAlign = 'center';
      timeLabels.forEach((tl) => {
        const tp = project(Math.cos(tl.a) * (earthWorldR + 22), Math.sin(tl.a) * (earthWorldR + 22), 0, cx, cy);
        ctx.fillText(tl.text, tp.x, tp.y + 4);
      });
    }

    function drawMoon3D() {
      const mR = moonWorldR * mProj.scale;

      // Sight line from observer to Moon when above horizon
      ctx.save();
      ctx.setLineDash(moonAboveHorizon ? [] : [3, 4]);
      ctx.strokeStyle = moonAboveHorizon ? 'rgba(34,197,94,0.65)' : 'rgba(56,189,248,0.35)';
      ctx.lineWidth = moonAboveHorizon ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.moveTo(moonAboveHorizon ? obsProj.x : eProj.x, moonAboveHorizon ? obsProj.y : eProj.y);
      ctx.lineTo(mProj.x, mProj.y);
      ctx.stroke();
      ctx.restore();

      drawLitSphere(ctx, mProj.x, mProj.y, mR, c.moonLit, c.moonDark, 'rgba(148,163,184,0.55)');

      // Near-side red marker on Moon (demonstrates synchronous rotation!)
      const nearAng = syncRotation ? phaseRad + Math.PI : Math.PI;
      const dotWx = moonWx + Math.cos(nearAng) * moonWorldR;
      const dotWy = moonWy + Math.sin(nearAng) * moonWorldR;
      const dotProj = project(dotWx, dotWy, 0, cx, cy);
      if (dotProj.depth >= mProj.depth - 2) {
        ctx.save();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(dotProj.x, dotProj.y, 3.2 * mProj.scale, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    // 3. True 3D depth-sorted rendering!
    drawOrbitSegments(false);
    drawOrbitNodes(false);
    if (mProj.depth < eProj.depth) {
      drawMoon3D();
      drawEarth3D();
    } else {
      drawEarth3D();
      drawMoon3D();
    }
    drawOrbitSegments(true);
    drawOrbitNodes(true);

    // 4. Floating "View from Earth" Inset Card (top-right inside the big 3D viewport)
    const boxW = compact ? 132 : 162;
    const boxH = compact ? 150 : 166;
    const boxX = w - boxW - 12;
    const boxY = 12;

    ctx.save();
    ctx.fillStyle = c.cardBg;
    ctx.strokeStyle = c.cardBorder;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(boxX, boxY, boxW, boxH, 10); ctx.fill(); ctx.stroke();

    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = c.muted;
    ctx.textAlign = 'center';
    ctx.fillText('View from Earth', boxX + boxW / 2, boxY + 20);

    drawPhaseDisc(ctx, boxX + boxW / 2, boxY + 64, compact ? 26 : 31, phaseRad, '#f1f5f9', '#1e293b', '#475569', southernHemi);

    ctx.font = '700 12.5px system-ui, sans-serif';
    ctx.fillStyle = c.fg;
    ctx.fillText(PHASES[phaseIdx].name, boxX + boxW / 2, boxY + (compact ? 112 : 118));

    const phaseFrac = (phaseRad / (Math.PI * 2)) % 1;
    const dirTxt = (phaseFrac > 0.03 && phaseFrac < 0.47) ? 'Waxing' : (phaseFrac > 0.53 && phaseFrac < 0.97) ? 'Waning' : (phaseIdx === 0 ? 'New' : 'Full');
    const shpTxt = illum <= 4 ? 'Dark' : illum < 46 ? 'Crescent' : illum <= 54 ? 'Quarter' : illum < 96 ? 'Gibbous' : 'Full';
    ctx.font = '12px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = c.orbitFront;
    ctx.fillText(`${illum}% • ${dirTxt} ${shpTxt !== dirTxt ? shpTxt : ''}`.trim(), boxX + boxW / 2, boxY + (compact ? 130 : 138));

    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = c.muted;
    ctx.fillText(southernHemi ? 'Southern Hem.' : 'Northern Hem.', boxX + boxW / 2, boxY + (compact ? 144 : 155));
    ctx.restore();

    // 5. Bottom-left legend & drag hint
    ctx.save();
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = c.muted;
    ctx.textAlign = 'left';
    ctx.fillText('Drag to rotate 3D view  •  ● Green = You spinning (1 day/turn)  •  ● Red = Moon near side', 14, h - 14);
    ctx.restore();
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

    draw3DScene(c, phaseRad, idx, illum);

    els.slider.value = lunarDay.toFixed(2);
    els.dayVal.textContent = `Day ${lunarDay.toFixed(1)} / 29.5`;
    els.strip.querySelectorAll('.phase-card').forEach((card) => {
      card.classList.toggle('active', Number(card.dataset.mpId) === idx);
    });
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const wrap = document.getElementById('mp-stageWrap');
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
    if (playing) {
      lunarDay = (lunarDay + dt * speed) % SYNODIC_MONTH;
      render();
    }
  }

  function init() {
    canvas = document.getElementById('mp-stageCanvas');
    ctx = canvas.getContext('2d');
    els = {
      togglePlay: document.getElementById('mp-togglePlay'),
      toggleSync: document.getElementById('mp-toggleSync'),
      toggleHemi: document.getElementById('mp-toggleHemi'),
      slider: document.getElementById('mp-slider'),
      speedSlider: document.getElementById('mp-speed'),
      speedVal: document.getElementById('mp-speedVal'),
      dayVal: document.getElementById('mp-dayVal'),
      strip: document.getElementById('mp-strip'),
      hemiLegend: document.getElementById('mp-hemiLegend')
    };

    els.togglePlay.addEventListener('click', () => { playing = !playing; els.togglePlay.textContent = playing ? 'Pause' : 'Play'; });
    els.toggleSync.addEventListener('click', () => {
      syncRotation = !syncRotation;
      els.toggleSync.textContent = syncRotation ? 'Moon Spin: Synchronous (Real)' : 'Moon Spin: None';
      render();
    });
    els.toggleHemi.addEventListener('click', () => {
      southernHemi = !southernHemi;
      els.toggleHemi.textContent = southernHemi ? 'View: S. Hem' : 'View: N. Hem';
      els.hemiLegend.textContent = southernHemi ? 'Waxing = growing (lit on left in S. Hemisphere) • Waning = shrinking (lit on right)' : 'Waxing = growing (lit on right in N. Hemisphere) • Waning = shrinking (lit on left)';
      buildStrip();
      render();
    });
    els.slider.addEventListener('input', () => { playing = false; els.togglePlay.textContent = 'Play'; lunarDay = Number(els.slider.value); render(); });
    els.speedSlider.addEventListener('input', () => {
      speed = Number(els.speedSlider.value);
      els.speedVal.textContent = `${speed.toFixed(2)} d/s`;
    });

    // Camera presets
    document.querySelectorAll('[data-mp-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.mpCam;
        if (preset === '3d') { camYaw = -0.42; camPitch = 0.62; }
        else if (preset === 'top') { camYaw = 0; camPitch = 1.48; }
        else if (preset === 'side') { camYaw = 0; camPitch = 0.08; }
        render();
      });
    });

    // Drag anywhere on the 3D stage to rotate the camera!
    canvas.addEventListener('pointerdown', (e) => {
      draggingCam = true;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!draggingCam) return;
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      camYaw += dx * 0.009;
      camPitch = Math.max(-1.48, Math.min(1.48, camPitch + dy * 0.009));
      render();
    });
    canvas.addEventListener('pointerup', () => { draggingCam = false; });
    canvas.addEventListener('pointercancel', () => { draggingCam = false; });

    buildStrip();
  }

  return { init, resize, tick, render };
})();
