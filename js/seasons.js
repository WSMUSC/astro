window.AstroModules = window.AstroModules || {};

window.AstroModules.seasons = (() => {
  const COUNTRIES = [
    { id: 'thailand', name: 'Thailand', lat: 13.7 },
    { id: 'japan', name: 'Japan', lat: 36.0 },
    { id: 'usa', name: 'USA', lat: 41.0 },
    { id: 'uk', name: 'UK', lat: 51.5 },
    { id: 'norway', name: 'Norway (Arctic)', lat: 69.0 },
    { id: 'singapore', name: 'Singapore', lat: 1.3 },
    { id: 'australia', name: 'Australia', lat: -33.9 }
  ];

  let dayOfYear = 172; // June 21 Summer Solstice
  let axialTilt = 23.5;
  let countryIdx = 0; // Thailand by default
  let playing = true;
  let focusMode = 'sun'; // 'sun' | 'earth' | 'precession'
  let precYear = 2000;   // 2000 -> 28000 (26,000-year precession wobble!)
  const DAYS_PER_VISUAL_SPIN = 6;

  let camYaw = -0.32;
  let camPitch = 0.44;
  let draggingCam = false;
  let lastPtrX = 0;
  let lastPtrY = 0;

  let canvas, ctx;
  let els = {};

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const stars = Array.from({ length: 80 }, (_, i) => {
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233) * 24634.6345;
    const s3 = Math.sin(i * 39.425) * 15731.7431;
    return { x: s1 - Math.floor(s1), y: s2 - Math.floor(s2), r: 0.6 + (s3 - Math.floor(s3)), a: 0.2 + (s1 - Math.floor(s1)) * 0.55 };
  });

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
      isLight,
      bg: isLight ? '#f1f5f9' : '#050811',
      cardBg: isLight ? 'rgba(255,255,255,0.88)' : 'rgba(15,23,42,0.84)',
      cardBorder: isLight ? '#cbd5e1' : '#334155',
      fg: isLight ? '#0f172a' : '#f1f5f9',
      muted: isLight ? '#475569' : '#94a3b8',
      star: isLight ? 'rgba(100,116,139,0.22)' : 'rgba(226,232,240,0.6)',
      orbitFront: isLight ? '#0284c7' : '#38bdf8',
      orbitBack: isLight ? 'rgba(100,116,139,0.45)' : 'rgba(148,163,184,0.38)',
      sunCore: '#f59e0b',
      sunCenter: '#fef08a',
      earthLit: '#3b82f6',
      earthDark: '#172554',
      axis: '#ef4444',
      ground: isLight ? '#cbd5e1' : '#334155'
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

  function vecToCam(vx, vy, vz) {
    const cyaw = Math.cos(camYaw), syaw = Math.sin(camYaw);
    const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
    const x1 = vx * cyaw - vy * syaw;
    const y1 = vx * syaw + vy * cyaw;
    return { lx: x1, ly: y1 * sp + vz * cp, lz: -y1 * cp + vz * sp };
  }

  function drawLitSphere3D(sx, sy, r, lightVecWorld, litColor, darkColor, strokeColor) {
    const len = Math.hypot(lightVecWorld[0], lightVecWorld[1], lightVecWorld[2]) || 1;
    const { lx, ly, lz } = vecToCam(lightVecWorld[0] / len, lightVecWorld[1] / len, lightVecWorld[2] / len);
    const ang = Math.atan2(-ly, lx);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ang);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = darkColor; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false); ctx.closePath(); ctx.fillStyle = litColor; ctx.fill();
    const rx = Math.abs(lz) * r;
    if (rx > 0.25) {
      ctx.beginPath(); ctx.ellipse(0, 0, rx, r, 0, 0, Math.PI * 2);
      ctx.fillStyle = lz > 0 ? litColor : darkColor;
      ctx.fill();
    }
    if (strokeColor) {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.strokeStyle = strokeColor; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.restore();
  }

  function drawEarthWithTilt(ex, ey, ez, eR, lightVec, c, cx, cy, showDetails) {
    const eProj = project(ex, ey, ez, cx, cy);
    const r = eR * eProj.scale;
    const tiltRad = (axialTilt * Math.PI) / 180;
    // Fixed North Pole axis leans toward +X (so at Jun Solstice when Earth is at -X, North leans TOWARD Sun at origin!)
    const axX = Math.sin(tiltRad), axY = 0, axZ = Math.cos(tiltRad);

    const nPole = project(ex + axX * eR * 1.55, ey + axY * eR * 1.55, ez + axZ * eR * 1.55, cx, cy);
    const sPole = project(ex - axX * eR * 1.55, ey - axY * eR * 1.55, ez - axZ * eR * 1.55, cx, cy);

    // Draw back half of axis
    ctx.save();
    ctx.strokeStyle = c.axis;
    ctx.lineWidth = showDetails ? 2.4 : 2;
    ctx.beginPath(); ctx.moveTo(sPole.x, sPole.y); ctx.lineTo(nPole.x, nPole.y); ctx.stroke();
    ctx.restore();

    drawLitSphere3D(eProj.x, eProj.y, r, lightVec, c.earthLit, c.earthDark, 'rgba(148,163,184,0.5)');

    // Draw tilted Equator ring + spinning longitude lines + selected country latitude & pin!
    // Derive spin directly from dayOfYear so spin & orbit share ONE synchronized time scale!
    const earthSpin = (dayOfYear / DAYS_PER_VISUAL_SPIN) * Math.PI * 2;
    const country = COUNTRIES[countryIdx];
    const latRad = (country.lat * Math.PI) / 180;
    const surfacePt = (latR, lon) => {
      const cLat = Math.cos(latR), sLat = Math.sin(latR);
      const cLon = Math.cos(lon), sLon = Math.sin(lon);
      // U = (cosT, 0, -sinT), V = (0, 1, 0), N = (sinT, 0, cosT)
      const lx = cLat * cLon * Math.cos(tiltRad) + sLat * Math.sin(tiltRad);
      const ly = cLat * sLon;
      const lz = -cLat * cLon * Math.sin(tiltRad) + sLat * Math.cos(tiltRad);
      return { wx: ex + lx * eR, wy: ey + ly * eR, wz: ez + lz * eR };
    };

    if (showDetails) {
      ctx.save();
      ctx.beginPath(); ctx.arc(eProj.x, eProj.y, r, 0, Math.PI * 2); ctx.clip();

      // Rotating faint longitude meridians so Earth's spin is clearly visible
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1;
      for (let m = 0; m < 6; m++) {
        const lon = earthSpin + (m * Math.PI) / 3;
        ctx.beginPath();
        let started = false;
        for (let k = 0; k <= 16; k++) {
          const lt = -Math.PI / 2 + (k / 16) * Math.PI;
          const sp = surfacePt(lt, lon);
          const vp = project(sp.wx, sp.wy, sp.wz, cx, cy);
          if (vp.depth >= eProj.depth - 2) {
            if (!started) { ctx.moveTo(vp.x, vp.y); started = true; }
            else ctx.lineTo(vp.x, vp.y);
          } else started = false;
        }
        ctx.stroke();
      }

      // Equator (yellow dashed)
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= 48; i++) {
        const sp = surfacePt(0, (i / 48) * Math.PI * 2);
        const vp = project(sp.wx, sp.wy, sp.wz, cx, cy);
        if (vp.depth >= eProj.depth - 2) {
          if (!started) { ctx.moveTo(vp.x, vp.y); started = true; }
          else ctx.lineTo(vp.x, vp.y);
        } else started = false;
      }
      ctx.stroke();

      // Country's latitude path (green dashed — shows day vs night arc length!)
      ctx.strokeStyle = 'rgba(34,197,94,0.75)';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      started = false;
      for (let i = 0; i <= 48; i++) {
        const sp = surfacePt(latRad, (i / 48) * Math.PI * 2);
        const vp = project(sp.wx, sp.wy, sp.wz, cx, cy);
        if (vp.depth >= eProj.depth - 2) {
          if (!started) { ctx.moveTo(vp.x, vp.y); started = true; }
          else ctx.lineTo(vp.x, vp.y);
        } else started = false;
      }
      ctx.stroke();
      ctx.restore();
    }

    // Spinning country marker pin + label!
    const pinW = surfacePt(latRad, earthSpin);
    const pinP = project(pinW.wx, pinW.wy, pinW.wz, cx, cy);
    const pinVisible = pinP.depth >= eProj.depth - 2;
    ctx.save();
    ctx.globalAlpha = pinVisible ? 1 : 0.35;
    ctx.fillStyle = '#22c55e';
    ctx.beginPath(); ctx.arc(pinP.x, pinP.y, (focusMode === 'earth' ? 5.5 : 4.2), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.stroke();
    if (pinVisible) {
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.fillStyle = '#22c55e';
      ctx.textAlign = 'left';
      ctx.fillText(country.name.split(' ')[0], pinP.x + 8, pinP.y + 4);
    }
    ctx.restore();

    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillStyle = c.axis;
    ctx.textAlign = 'center';
    ctx.fillText('N', nPole.x, nPole.y - 5);
  }

  function drawFlashlightInset(c, subSolarLat, w, compact) {
    const country = COUNTRIES[countryIdx];
    const boxW = compact ? 164 : 204;
    const boxH = compact ? 168 : 186;
    const boxX = w - boxW - 12;
    const boxY = 12;

    ctx.save();
    ctx.fillStyle = c.cardBg;
    ctx.strokeStyle = c.cardBorder;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(boxX, boxY, boxW, boxH, 10); ctx.fill(); ctx.stroke();

    const noonAltDeg = Math.max(0, Math.min(90, 90 - Math.abs(country.lat - subSolarLat)));
    const noonAltRad = (Math.max(4, noonAltDeg) * Math.PI) / 180;
    const intensity = noonAltDeg <= 0 ? 0 : Math.sin(noonAltRad);
    const hrs = daylightHours(country.lat, subSolarLat);

    ctx.font = '600 11.5px system-ui, sans-serif';
    ctx.fillStyle = c.muted;
    ctx.textAlign = 'center';
    ctx.fillText(`${country.name} (${dayToDate(dayOfYear)})`, boxX + boxW / 2, boxY + 18);

    // Flashlight beam hitting ground inside inset
    const gx = boxX + boxW / 2;
    const gy = boxY + 96;
    ctx.fillStyle = c.ground;
    ctx.fillRect(boxX + 16, gy, boxW - 32, 6);

    if (noonAltDeg > 0) {
      const beamW = 20;
      const spread = Math.min(boxW - 40, beamW / Math.sin(noonAltRad));
      const hs = spread / 2;
      const bLen = 58;
      const dx = -Math.cos(noonAltRad) * bLen;
      const dy = -Math.sin(noonAltRad) * bLen;

      ctx.beginPath();
      ctx.moveTo(gx - hs, gy);
      ctx.lineTo(gx + hs, gy);
      ctx.lineTo(gx + hs + dx, gy + dy);
      ctx.lineTo(gx - hs + dx, gy + dy);
      ctx.closePath();
      ctx.fillStyle = `rgba(251,191,36,${(0.18 + intensity * 0.34).toFixed(2)})`;
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.fillStyle = intensity > 0.78 ? '#ef4444' : intensity > 0.55 ? '#f59e0b' : '#38bdf8';
      ctx.fillRect(gx - hs, gy, spread, 5);
    } else {
      ctx.font = '600 11.5px system-ui, sans-serif';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('Polar Night (Sun below horizon)', gx, gy - 22);
    }

    // Local season label for the selected country!
    let seasonTxt;
    if (axialTilt < 1) seasonTxt = 'No Seasons (0° Tilt)';
    else if (Math.abs(country.lat) < 16) seasonTxt = 'Tropical (Warm All Year)';
    else {
      const sameHemi = (country.lat > 0 && subSolarLat > axialTilt * 0.45) || (country.lat < 0 && subSolarLat < -axialTilt * 0.45);
      const oppHemi = (country.lat > 0 && subSolarLat < -axialTilt * 0.45) || (country.lat < 0 && subSolarLat > axialTilt * 0.45);
      seasonTxt = sameHemi ? (hrs >= 23.5 ? 'Summer (Midnight Sun!)' : 'Summer') : oppHemi ? (hrs <= 0.5 ? 'Winter (Polar Night!)' : 'Winter') : 'Spring / Autumn';
    }

    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillStyle = c.fg;
    ctx.fillText(seasonTxt, gx, boxY + 122);

    ctx.font = '11.5px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = c.orbitFront;
    ctx.fillText(`Sun Angle ${noonAltDeg.toFixed(0)}° • ${Math.round(intensity * 100)}% energy`, gx, boxY + 140);

    ctx.font = '11.5px system-ui, sans-serif';
    ctx.fillStyle = '#22c55e';
    ctx.fillText(`Daylight: ${hrs.toFixed(1)} hours`, gx, boxY + 158);
    const dist = 1.0 - 0.017 * Math.cos(((dayOfYear - 3) / 365.25) * Math.PI * 2);
    if (!compact) {
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = c.muted;
      ctx.fillText(`Sun dist: ${dist.toFixed(3)} AU (${dist < 0.992 ? 'Perihelion Jan' : dist > 1.008 ? 'Aphelion Jul' : 'Mid'})`, gx, boxY + 175);
    }
    ctx.restore();
  }

  function render() {
    const c = getColors();
    const w = canvas.clientWidth || 760;
    const h = canvas.clientHeight || 440;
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

    const cx = compact ? w * 0.45 : w * 0.41;
    const cy = h * 0.53;
    const angleFromEq = ((dayOfYear - 80) / 365.25) * Math.PI * 2;
    const subSolarLat = Math.sin(angleFromEq) * axialTilt;
    // Orbit angle: Dec 21 = 0 (+X, North leans away from Sun); Jun 21 = PI (-X, North leans toward Sun!)
    const orbitAng = ((dayOfYear - 355) / 365.25) * Math.PI * 2;

    if (focusMode === 'sun') {
      const orbitR = Math.min(w * (compact ? 0.34 : 0.28), h * 0.37, 175);
      const eEarth = 0.017; // Real Earth eccentricity (nearly circular — Perihelion Jan 3, Aphelion Jul 4)
      const orbitB = orbitR * Math.sqrt(1 - eEarth * eEarth);
      const sunOffX = orbitR * eEarth; // Sun at right focus (Jan Perihelion)
      const sunProj = project(sunOffX, 0, 0, cx, cy);

      // Solve Kepler's equation for realistic orbital speed
      let E = orbitAng;
      for (let i = 0; i < 4; i++) E = E - (E - eEarth * Math.sin(E) - orbitAng) / (1 - eEarth * Math.cos(E));
      const ex = Math.cos(E) * orbitR;
      const ey = Math.sin(E) * orbitB;
      const eProj = project(ex, ey, 0, cx, cy);

      const drawOrbit = (inFront) => {
        ctx.save();
        ctx.strokeStyle = inFront ? c.orbitFront : c.orbitBack;
        ctx.lineWidth = inFront ? 2.1 : 1.3;
        if (!inFront) ctx.setLineDash([4, 5]);
        let drawing = false;
        for (let i = 0; i <= 96; i++) {
          const a = (i / 96) * Math.PI * 2;
          const p = project(Math.cos(a) * orbitR, Math.sin(a) * orbitB, 0, cx, cy);
          if ((p.depth >= sunProj.depth) === inFront) {
            if (!drawing) { ctx.beginPath(); ctx.moveTo(p.x, p.y); drawing = true; }
            else ctx.lineTo(p.x, p.y);
          } else if (drawing) { ctx.stroke(); drawing = false; }
        }
        if (drawing) ctx.stroke();
        ctx.restore();
      };

      const drawSun = () => {
        const sr = 22 * sunProj.scale;
        const glow = ctx.createRadialGradient(sunProj.x, sunProj.y, sr * 0.4, sunProj.x, sunProj.y, sr * 2.2);
        glow.addColorStop(0, 'rgba(251,191,36,0.38)');
        glow.addColorStop(1, 'rgba(251,191,36,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(sunProj.x, sunProj.y, sr * 2.2, 0, Math.PI * 2); ctx.fill();
        const sg = ctx.createRadialGradient(sunProj.x - 3, sunProj.y - 3, 2, sunProj.x, sunProj.y, sr);
        sg.addColorStop(0, c.sunCenter); sg.addColorStop(1, c.sunCore);
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.arc(sunProj.x, sunProj.y, sr, 0, Math.PI * 2); ctx.fill();
      };

      // Seasonal markers around the 3D orbit
      const marks = [
        { label: 'Dec 21 (Perihelion Jan)', a: 0 },
        { label: 'Mar 21 Equinox', a: Math.PI / 2 },
        { label: 'Jun 21 (Aphelion Jul)', a: Math.PI },
        { label: 'Sep 22 Equinox', a: 1.5 * Math.PI }
      ];
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = c.muted;
      ctx.textAlign = 'center';
      marks.forEach((m) => {
        const mp = project(Math.cos(m.a) * (orbitR + 24), Math.sin(m.a) * (orbitR + 24), 0, cx, cy);
        ctx.fillText(m.label, mp.x, mp.y + 4);
      });

      drawOrbit(false);
      if (eProj.depth < sunProj.depth) {
        drawEarthWithTilt(ex, ey, 0, 18, [sunOffX - ex, -ey, 0], c, cx, cy, true);
        drawSun();
      } else {
        drawSun();
        drawEarthWithTilt(ex, ey, 0, 18, [sunOffX - ex, -ey, 0], c, cx, cy, true);
      }
      drawOrbit(true);
    } else if (focusMode === 'precession') {
      // === 26,000-YEAR PRECESSION WOBBLE MODE ===
      const precAng = ((precYear - 2000) / 26000) * Math.PI * 2;
      const eR = Math.min(w, h) * 0.19;
      const tiltRad = (axialTilt * Math.PI) / 180;
      const coneH = eR * 2.25;
      const coneR = Math.tan(tiltRad) * coneH;

      // Draw precession circle in the sky (top cone rim)
      ctx.save();
      ctx.strokeStyle = 'rgba(251,191,36,0.65)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const pt = project(Math.cos(a) * coneR, Math.sin(a) * coneR, coneH, cx, cy);
        if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.restore();

      // ★ Polaris (at precAng = 0, Today / Year 2000) and ★ Vega (at precAng = PI, Year 15,000)
      const polP = project(coneR, 0, coneH, cx, cy);
      const vegP = project(-coneR, 0, coneH, cx, cy);
      ctx.save();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(polP.x, polP.y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(vegP.x, vegP.y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ Polaris (Today)', polP.x, polP.y - 10);
      ctx.fillText('★ Vega (~13,000 yrs)', vegP.x, vegP.y - 10);
      ctx.restore();

      // Earth at center with slowly precessing North-South axis
      const eProj = project(0, 0, 0, cx, cy);
      const axX = Math.sin(tiltRad) * Math.cos(precAng);
      const axY = Math.sin(tiltRad) * Math.sin(precAng);
      const axZ = Math.cos(tiltRad);
      const nTip = project(axX * coneH / Math.cos(tiltRad), axY * coneH / Math.cos(tiltRad), coneH, cx, cy);
      const sTip = project(-axX * eR * 1.45, -axY * eR * 1.45, -axZ * eR * 1.45, cx, cy);

      // Subtle translucent cone sides
      ctx.save();
      ctx.strokeStyle = 'rgba(251,191,36,0.22)';
      ctx.beginPath(); ctx.moveTo(eProj.x, eProj.y); ctx.lineTo(polP.x, polP.y); ctx.moveTo(eProj.x, eProj.y); ctx.lineTo(vegP.x, vegP.y); ctx.stroke();
      ctx.restore();

      // Precessing red axis
      ctx.save();
      ctx.strokeStyle = c.axis;
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(sTip.x, sTip.y); ctx.lineTo(nTip.x, nTip.y); ctx.stroke();
      ctx.restore();

      drawLitSphere3D(eProj.x, eProj.y, eR * eProj.scale, [1, 0, 0], c.earthLit, c.earthDark, 'rgba(148,163,184,0.5)');

      // Highlight tip pointer on the precession circle
      ctx.fillStyle = c.axis;
      ctx.beginPath(); ctx.arc(nTip.x, nTip.y, 4.5, 0, Math.PI * 2); ctx.fill();

      // Floating Precession Readout Card (top-right)
      const boxW = compact ? 164 : 204;
      const boxH = 112;
      const boxX = w - boxW - 12;
      const boxY = 12;
      ctx.save();
      ctx.fillStyle = c.cardBg; ctx.strokeStyle = c.cardBorder; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(boxX, boxY, boxW, boxH, 10); ctx.fill(); ctx.stroke();
      ctx.font = '600 11.5px system-ui, sans-serif'; ctx.fillStyle = c.muted; ctx.textAlign = 'center';
      ctx.fillText('Axial Precession (Wobble)', boxX + boxW / 2, boxY + 20);
      ctx.font = '700 14px ui-monospace, SFMono-Regular, monospace'; ctx.fillStyle = c.orbitFront;
      ctx.fillText(`Year ${Math.round(precYear).toLocaleString()}`, boxX + boxW / 2, boxY + 46);
      const nearPolaris = Math.cos(precAng) > 0.45;
      const nearVega = Math.cos(precAng) < -0.45;
      ctx.font = '700 12px system-ui, sans-serif'; ctx.fillStyle = '#fef08a';
      ctx.fillText(nearPolaris ? 'North Star: ★ Polaris' : nearVega ? 'North Star: ★ Vega' : 'Between Polaris & Vega', boxX + boxW / 2, boxY + 72);
      ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = c.muted;
      ctx.fillText('1 full wobble = 26,000 years', boxX + boxW / 2, boxY + 96);
      ctx.restore();
    } else {
      // === EARTH CLOSE-UP MODE ===
      // Sun rays arrive from direction L = (-cos(orbitAng), -sin(orbitAng), 0)
      const lx = -Math.cos(orbitAng), ly = -Math.sin(orbitAng);
      const eR = Math.min(w, h) * 0.21;

      // Incoming sunlight arrows in 3D along (lx, ly, 0)
      ctx.save();
      ctx.strokeStyle = 'rgba(251,191,36,0.45)';
      ctx.fillStyle = '#f59e0b';
      ctx.lineWidth = 2;
      const perpX = -ly, perpY = lx;
      for (const off of [-eR * 0.7, 0, eR * 0.7]) {
        const p1 = project(lx * (eR + 105) + perpX * off, ly * (eR + 105) + perpY * off, 0, cx, cy);
        const p2 = project(lx * (eR + 30) + perpX * off, ly * (eR + 30) + perpY * off, 0, cx, cy);
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
        const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        ctx.save(); ctx.translate(p2.x, p2.y); ctx.rotate(ang);
        ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-5, -4); ctx.lineTo(-5, 4); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      drawEarthWithTilt(0, 0, 0, eR, [lx, ly, 0], c, cx, cy, true);
    }

    if (focusMode !== 'precession') drawFlashlightInset(c, subSolarLat, w, compact);

    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = c.muted;
    ctx.textAlign = 'left';
    ctx.fillText(
      focusMode === 'precession'
        ? 'Drag to rotate 3D view  •  Earth\'s axis wobbles like a spinning top once every 26,000 years'
        : 'Drag to rotate 3D view  •  Red axis always points toward Polaris  •  Try setting Tilt to 0°!',
      14,
      h - 14
    );

    els.daySlider.value = Math.round(dayOfYear);
    els.dayVal.textContent = `${dayToDate(dayOfYear)} (Day ${Math.round(dayOfYear)})`;
    els.tiltVal.textContent = `${axialTilt.toFixed(1)}°`;
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const wrap = document.getElementById('se-stageWrap');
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
      if (focusMode === 'precession') precYear = 2000 + ((precYear - 2000 + dt * 2400) % 26000);
      else dayOfYear = (dayOfYear + dt * 4.5) % 365.25;
      render();
    }
  }

  function init() {
    canvas = document.getElementById('se-stageCanvas');
    ctx = canvas.getContext('2d');
    els = {
      togglePlay: document.getElementById('se-togglePlay'),
      toggleFocus: document.getElementById('se-toggleFocus'),
      countrySelect: document.getElementById('se-country'),
      daySlider: document.getElementById('se-daySlider'),
      dayVal: document.getElementById('se-dayVal'),
      tiltSlider: document.getElementById('se-tiltSlider'),
      tiltVal: document.getElementById('se-tiltVal'),
      resetTilt: document.getElementById('se-resetTilt')
    };

    if (els.countrySelect) {
      els.countrySelect.addEventListener('change', () => {
        countryIdx = Math.max(0, COUNTRIES.findIndex((c) => c.id === els.countrySelect.value));
        render();
      });
    }

    els.togglePlay.addEventListener('click', () => { playing = !playing; els.togglePlay.textContent = playing ? 'Pause' : 'Play'; });
    els.toggleFocus.addEventListener('click', () => {
      if (focusMode === 'sun') focusMode = 'earth';
      else if (focusMode === 'earth') focusMode = 'precession';
      else focusMode = 'sun';
      const labels = { sun: 'Mode: Sun Orbit', earth: 'Mode: Earth Close-Up', precession: 'Mode: Precession (26,000 y)' };
      els.toggleFocus.textContent = labels[focusMode];
      render();
    });
    els.daySlider.addEventListener('input', () => { playing = false; els.togglePlay.textContent = 'Play'; dayOfYear = Number(els.daySlider.value); render(); });
    els.tiltSlider.addEventListener('input', () => { axialTilt = Number(els.tiltSlider.value); render(); });
    els.resetTilt.addEventListener('click', () => { axialTilt = 23.5; els.tiltSlider.value = 23.5; render(); });

    document.querySelectorAll('[data-se-day]').forEach((btn) => {
      btn.addEventListener('click', () => { playing = false; els.togglePlay.textContent = 'Play'; dayOfYear = Number(btn.dataset.seDay); render(); });
    });
    document.querySelectorAll('[data-se-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = btn.dataset.seCam;
        if (p === '3d') { camYaw = -0.32; camPitch = 0.44; }
        else if (p === 'top') { camYaw = 0; camPitch = 1.48; }
        else if (p === 'side') { camYaw = 0; camPitch = 0.06; }
        render();
      });
    });

    canvas.addEventListener('pointerdown', (e) => { draggingCam = true; lastPtrX = e.clientX; lastPtrY = e.clientY; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!draggingCam) return;
      camYaw += (e.clientX - lastPtrX) * 0.009;
      camPitch = Math.max(-1.48, Math.min(1.48, camPitch + (e.clientY - lastPtrY) * 0.009));
      lastPtrX = e.clientX; lastPtrY = e.clientY;
      render();
    });
    canvas.addEventListener('pointerup', () => { draggingCam = false; });
    canvas.addEventListener('pointercancel', () => { draggingCam = false; });
  }

  return { init, resize, tick, render };
})();
