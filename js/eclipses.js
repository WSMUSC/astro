window.AstroModules = window.AstroModules || {};

window.AstroModules.eclipses = (() => {
  const YEAR_DAYS = 365.25;
  const SYNODIC_MONTH = 29.53059;

  // Simulation state
  let yearDay = 0;
  let lunarDay = 0;
  let playing = true;
  let tiltEnabled = true;
  let focusMode = 'sun'; // 'sun' (Full 3D Sun-Earth-Moon orbit) | 'earth' (3D close-up on Earth & shadows)
  let daysPerSec = 10.0;

  // 3D rotatable camera state
  let camYaw = -0.35;
  let camPitch = 0.42;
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

  function wrapPi(a) {
    return (((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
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
      ecliptic: isLight ? 'rgba(15,23,42,0.22)' : 'rgba(148,163,184,0.26)',
      nodeLine: isLight ? 'rgba(217,119,6,0.75)' : 'rgba(251,191,36,0.75)',
      seasonFill: isLight ? 'rgba(245,158,11,0.14)' : 'rgba(251,191,36,0.13)',
      sunCore: '#f59e0b',
      sunCenter: '#fef08a',
      earthLit: '#3b82f6',
      earthDark: '#172554',
      moonLit: '#f1f5f9',
      moonDark: '#1e293b',
      moonBlood: '#b91c1c',
      umbraFill: isLight ? 'rgba(15,23,42,0.28)' : 'rgba(2,6,23,0.78)',
      penumbraFill: isLight ? 'rgba(15,23,42,0.10)' : 'rgba(148,163,184,0.14)',
      eclipseGlow: '#f97316'
    };
  }

  function computeState() {
    const earthAngle = (yearDay / YEAR_DAYS) * Math.PI * 2;
    const phaseRad = (lunarDay / SYNODIC_MONTH) * Math.PI * 2;
    const phaseFrac = (((lunarDay / SYNODIC_MONTH) % 1) + 1) % 1;
    // Inertial angle of Moon around Earth; Nodes fixed at 0 and PI (X-axis)
    const moonInertial = earthAngle + Math.PI + phaseRad;
    const zNorm = tiltEnabled ? Math.sin(moonInertial) : 0;
    const illum = Math.round(((1 - Math.cos(phaseRad)) / 2) * 100);

    const distNew = Math.abs(wrapPi(phaseRad));
    const distFull = Math.abs(wrapPi(phaseRad - Math.PI));
    const solarOverlap = Math.max(0, 1 - Math.hypot(distNew / 0.16, zNorm / 0.28));
    const lunarOverlap = Math.max(0, 1 - Math.hypot(distFull / 0.18, zNorm / 0.32));

    let eclipseType = 'none';
    let eclipseLabel = 'No Eclipse';
    if (solarOverlap > 0.65) { eclipseType = 'solar-total'; eclipseLabel = 'Total Solar Eclipse'; }
    else if (solarOverlap > 0.05) { eclipseType = 'solar-partial'; eclipseLabel = 'Partial Solar Eclipse'; }
    else if (lunarOverlap > 0.6) { eclipseType = 'lunar-total'; eclipseLabel = 'Total Lunar Eclipse'; }
    else if (lunarOverlap > 0.05) { eclipseType = 'lunar-partial'; eclipseLabel = 'Partial Lunar Eclipse'; }
    else if (distNew < 0.15) eclipseLabel = zNorm > 0 ? 'Shadow Above Earth' : 'Shadow Below Earth';
    else if (distFull < 0.15) eclipseLabel = zNorm > 0 ? 'Moon Above Shadow' : 'Moon Below Shadow';

    const inEclipseSeason = !tiltEnabled || Math.abs(Math.sin(earthAngle)) < 0.28;
    return { earthAngle, phaseRad, phaseFrac, moonInertial, zNorm, illum, solarOverlap, lunarOverlap, eclipseType, eclipseLabel, inEclipseSeason };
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

  // Draw a 3D shadow cone from body position (bx,by,bz) pointing along unit dir (dx,dy,dz)
  function drawShadowCone3D(bx, by, bz, rStart, dx, dy, dz, length, rEnd, fill, cx, cy) {
    const p1 = project(bx, by, bz, cx, cy);
    const p2 = project(bx + dx * length, by + dy * length, bz + dz * length, cx, cy);
    const sx = p2.x - p1.x, sy = p2.y - p1.y;
    const slen = Math.hypot(sx, sy) || 1;
    const nx = -sy / slen, ny = sx / slen;
    const rs = rStart * p1.scale;
    const re = rEnd * p2.scale;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p1.x + nx * rs, p1.y + ny * rs);
    ctx.lineTo(p2.x + nx * re, p2.y + ny * re);
    ctx.lineTo(p2.x - nx * re, p2.y - ny * re);
    ctx.lineTo(p1.x - nx * rs, p1.y - ny * rs);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  }

  function drawPhaseDisc(cx, cy, r, phaseRad, litColor, darkColor, strokeColor) {
    ctx.save();
    ctx.translate(cx, cy);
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
      ctx.beginPath(); ctx.ellipse(0, 0, rx, r, 0, 0, Math.PI * 2);
      ctx.fillStyle = (p > Math.PI / 2 && p < (3 * Math.PI) / 2) ? litColor : darkColor;
      ctx.fill();
    }
    if (strokeColor) {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.strokeStyle = strokeColor; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.restore();
  }

  function drawInset(st, c, w, compact) {
    const boxW = compact ? 138 : 168;
    const boxH = compact ? 152 : 168;
    const boxX = w - boxW - 12;
    const boxY = 12;

    ctx.save();
    ctx.fillStyle = c.cardBg;
    ctx.strokeStyle = st.eclipseType !== 'none' ? '#f59e0b' : c.cardBorder;
    ctx.lineWidth = st.eclipseType !== 'none' ? 1.5 : 1;
    ctx.beginPath(); ctx.roundRect(boxX, boxY, boxW, boxH, 10); ctx.fill(); ctx.stroke();

    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = c.muted;
    ctx.textAlign = 'center';
    ctx.fillText('View from Earth', boxX + boxW / 2, boxY + 20);

    const vx = boxX + boxW / 2;
    const vy = boxY + 68;
    const r = compact ? 25 : 30;

    if (st.solarOverlap > 0.05) {
      // Solar eclipse corona!
      const cor = ctx.createRadialGradient(vx, vy, r * 0.85, vx, vy, r * 1.7);
      cor.addColorStop(0, st.solarOverlap > 0.65 ? 'rgba(254,240,138,0.8)' : 'rgba(251,191,36,0.45)');
      cor.addColorStop(1, 'rgba(251,191,36,0)');
      ctx.fillStyle = cor;
      ctx.beginPath(); ctx.arc(vx, vy, r * 1.7, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(vx, vy, r, 0, Math.PI * 2); ctx.fill();

      const ox = (wrapPi(st.phaseRad) / 0.16) * (r * 1.8);
      const oy = -(st.zNorm / 0.28) * (r * 1.8);
      ctx.fillStyle = '#050811';
      ctx.beginPath(); ctx.arc(vx + ox, vy + oy, r * 1.01, 0, Math.PI * 2); ctx.fill();
    } else {
      drawPhaseDisc(vx, vy, r, st.phaseRad, '#f1f5f9', '#1e293b', '#475569');
      if (st.lunarOverlap > 0.05) {
        ctx.save();
        ctx.beginPath(); ctx.arc(vx, vy, r, 0, Math.PI * 2); ctx.clip();
        const shX = (wrapPi(st.phaseRad - Math.PI) / 0.18) * (r * 2.0);
        const shY = -(st.zNorm / 0.32) * (r * 2.0);
        const shR = r * 1.45;
        const ug = ctx.createRadialGradient(vx + shX, vy + shY, shR * 0.2, vx + shX, vy + shY, shR);
        ug.addColorStop(0, 'rgba(153,27,27,0.92)');
        ug.addColorStop(0.75, 'rgba(127,29,29,0.78)');
        ug.addColorStop(1, 'rgba(15,23,42,0.15)');
        ctx.fillStyle = ug;
        ctx.beginPath(); ctx.arc(vx + shX, vy + shY, shR, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillStyle = st.eclipseType !== 'none' ? '#f59e0b' : c.fg;
    ctx.fillText(st.eclipseLabel, vx, boxY + (compact ? 118 : 124));

    ctx.font = '11.5px system-ui, sans-serif';
    ctx.fillStyle = c.muted;
    ctx.fillText(st.inEclipseSeason ? 'Eclipse Season (Aligned)' : 'Off-Season (Nodes Tilted)', vx, boxY + (compact ? 136 : 144));
    ctx.restore();
  }

  function render() {
    const c = getColors();
    const st = computeState();
    const w = canvas.clientWidth || 760;
    const h = canvas.clientHeight || 440;
    const compact = w < 560;

    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, w, h);

    // Stars
    ctx.save();
    ctx.fillStyle = c.star;
    for (const s of stars) {
      ctx.globalAlpha = s.a;
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    const cx = compact ? w * 0.48 : w * 0.42;
    const cy = h * 0.53;
    const tiltAngle = tiltEnabled ? (20 * Math.PI) / 180 : 0; // Exaggerated 5.14° -> 20° so 3D tilt is crystal clear

    if (focusMode === 'sun') {
      // === MODE A: FULL 3D SUN–EARTH–MOON ORBIT ===
      const earthOrbitR = Math.min(w * (compact ? 0.34 : 0.29), h * 0.37, 175);
      const eEarth = 0.017; // Real Earth eccentricity
      const earthOrbitB = earthOrbitR * Math.sqrt(1 - eEarth * eEarth);
      const moonOrbitR = Math.max(36, earthOrbitR * 0.3);
      const eMoon = 0.055; // Real Moon eccentricity (Perigee vs Apogee!)
      const moonOrbitB = moonOrbitR * Math.sqrt(1 - eMoon * eMoon);
      const sunR = 22;
      const earthR = 11.5;
      const moonR = 5.5;

      // Eclipse Season wedges on ecliptic plane (around X-axis: 0 and PI)
      if (tiltEnabled) {
        ctx.save();
        ctx.fillStyle = c.seasonFill;
        for (const base of [0, Math.PI]) {
          ctx.beginPath();
          const p0 = project(0, 0, 0, cx, cy);
          ctx.moveTo(p0.x, p0.y);
          for (let i = 0; i <= 12; i++) {
            const a = base - 0.28 + (i / 12) * 0.56;
            const pt = project(Math.cos(a) * (earthOrbitR + moonOrbitR), Math.sin(a) * (earthOrbitR + moonOrbitR), 0, cx, cy);
            ctx.lineTo(pt.x, pt.y);
          }
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      const sunProj = project(0, 0, 0, cx, cy);
      const ex = (Math.cos(st.earthAngle) - eEarth) * earthOrbitR;
      const ey = Math.sin(st.earthAngle) * earthOrbitB;
      const eProj = project(ex, ey, 0, cx, cy);

      const mx = ex + (Math.cos(st.moonInertial) - eMoon) * moonOrbitR;
      const my = ey + Math.sin(st.moonInertial) * moonOrbitB * Math.cos(tiltAngle);
      const mz = Math.sin(st.moonInertial) * moonOrbitB * Math.sin(tiltAngle);
      const mProj = project(mx, my, mz, cx, cy);

      // Draw Earth elliptical orbit ring split by depth
      const drawEarthOrbit = (inFront) => {
        ctx.save();
        ctx.strokeStyle = inFront ? c.orbitFront : c.orbitBack;
        ctx.lineWidth = inFront ? 2.1 : 1.3;
        if (!inFront) ctx.setLineDash([4, 5]);
        let drawing = false;
        for (let i = 0; i <= 96; i++) {
          const a = (i / 96) * Math.PI * 2;
          const p = project((Math.cos(a) - eEarth) * earthOrbitR, Math.sin(a) * earthOrbitB, 0, cx, cy);
          if ((p.depth >= sunProj.depth) === inFront) {
            if (!drawing) { ctx.beginPath(); ctx.moveTo(p.x, p.y); drawing = true; }
            else ctx.lineTo(p.x, p.y);
          } else if (drawing) { ctx.stroke(); drawing = false; }
        }
        if (drawing) ctx.stroke();
        ctx.restore();
      };

      const drawSun = () => {
        const sr = sunR * sunProj.scale;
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

      const drawEarthMoon = () => {
        // Away-from-Sun unit direction
        const dx = Math.cos(st.earthAngle), dy = Math.sin(st.earthAngle);

        // Flat ecliptic reference ring around Earth
        if (tiltEnabled) {
          ctx.save();
          ctx.setLineDash([2, 3]);
          ctx.strokeStyle = c.ecliptic;
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let i = 0; i <= 40; i++) {
            const a = (i / 40) * Math.PI * 2;
            const p = project(ex + Math.cos(a) * moonOrbitR, ey + Math.sin(a) * moonOrbitR, 0, cx, cy);
            if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
          }
          ctx.stroke();
          ctx.restore();

          // Gold Line of Nodes through Earth (along X-axis) + labeled Node dots
          const n1 = project(ex - moonOrbitR, ey, 0, cx, cy);
          const n2 = project(ex + moonOrbitR, ey, 0, cx, cy);
          const n1Out = project(ex - moonOrbitR - 10, ey, 0, cx, cy);
          const n2Out = project(ex + moonOrbitR + 10, ey, 0, cx, cy);
          ctx.save();
          ctx.strokeStyle = c.nodeLine;
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(n1Out.x, n1Out.y); ctx.lineTo(n2Out.x, n2Out.y); ctx.stroke();
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath(); ctx.arc(n1.x, n1.y, 3.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(n2.x, n2.y, 3.5, 0, Math.PI * 2); ctx.fill();
          ctx.font = '600 10.5px system-ui, sans-serif';
          ctx.fillStyle = c.nodeLine;
          ctx.textAlign = 'center';
          ctx.fillText('Node', n1Out.x, n1Out.y - 6);
          ctx.fillText('Node', n2Out.x, n2Out.y - 6);
          ctx.restore();
        }

        // Earth shadow cone (Umbra + Penumbra)
        drawShadowCone3D(ex, ey, 0, earthR, dx, dy, 0, moonOrbitR * 1.45, earthR * 1.45, c.penumbraFill, cx, cy);
        drawShadowCone3D(ex, ey, 0, earthR * 0.95, dx, dy, 0, moonOrbitR * 1.45, earthR * 0.35, c.umbraFill, cx, cy);

        // Tilted Moon orbit ring
        ctx.save();
        ctx.strokeStyle = c.orbitFront;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const a = (i / 48) * Math.PI * 2;
          const p = project(ex + Math.cos(a) * moonOrbitR, ey + Math.sin(a) * moonOrbitR * Math.cos(tiltAngle), Math.sin(a) * moonOrbitR * Math.sin(tiltAngle), cx, cy);
          if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
        ctx.restore();

        const drawMoon = () => {
          drawShadowCone3D(mx, my, mz, moonR * 0.9, dx, dy, 0, moonOrbitR * 1.15, 1.5, st.solarOverlap > 0.05 ? 'rgba(249,115,22,0.45)' : c.umbraFill, cx, cy);
          drawLitSphere3D(mProj.x, mProj.y, moonR * mProj.scale, [-mx, -my, -mz], st.lunarOverlap > 0.55 ? c.moonBlood : c.moonLit, st.lunarOverlap > 0.25 ? c.moonBlood : c.moonDark, 'rgba(148,163,184,0.6)');
        };
        const drawEarth = () => {
          // Earth's 23.5° tilted North-South axis
          const tRad = (23.5 * Math.PI) / 180;
          const axLen = earthR * 1.85;
          const nP = project(ex + Math.sin(tRad) * axLen, ey, Math.cos(tRad) * axLen, cx, cy);
          const sP = project(ex - Math.sin(tRad) * axLen, ey, -Math.cos(tRad) * axLen, cx, cy);
          ctx.save();
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(sP.x, sP.y); ctx.lineTo(nP.x, nP.y); ctx.stroke();
          ctx.restore();

          drawLitSphere3D(eProj.x, eProj.y, earthR * eProj.scale, [-ex, -ey, 0], c.earthLit, c.earthDark, 'rgba(148,163,184,0.5)');

          ctx.font = 'bold 10.5px system-ui, sans-serif';
          ctx.fillStyle = '#ef4444';
          ctx.textAlign = 'center';
          ctx.fillText('N', nP.x, nP.y - 4);
        };

        if (mProj.depth < eProj.depth) { drawMoon(); drawEarth(); }
        else { drawEarth(); drawMoon(); }
      };

      drawEarthOrbit(false);
      if (eProj.depth < sunProj.depth) { drawEarthMoon(); drawSun(); }
      else { drawSun(); drawEarthMoon(); }
      drawEarthOrbit(true);

    } else {
      // === MODE B: 3D CLOSE-UP CENTERED ON EARTH & SHADOW CONES ===
      const moonOrbitR = Math.min(w * (compact ? 0.34 : 0.28), h * 0.38, 165);
      const earthR = Math.max(20, moonOrbitR * 0.16);
      const moonR = Math.max(8, moonOrbitR * 0.068);

      // Sun direction from Earth is along (-cos(earthAngle), -sin(earthAngle), 0)
      // Rotate close-up frame so Sun is ALWAYS to the LEFT (-X) and Earth's shadow extends RIGHT (+X)!
      // Then the Moon's orbital position in this Earth-Sun frame is:
      //   x = -cos(phaseRad) * R (New Moon = -X toward Sun, Full Moon = +X in Earth's shadow)
      //   y = -sin(phaseRad) * R
      //   z = sin(earthAngle + PI + phaseRad) * R * sin(tiltAngle)
      const eProj = project(0, 0, 0, cx, cy);

      // Incoming sunlight rays from left (-X)
      ctx.save();
      ctx.strokeStyle = 'rgba(251,191,36,0.45)';
      ctx.fillStyle = '#f59e0b';
      ctx.lineWidth = 2;
      for (const ry of [-moonOrbitR * 0.55, 0, moonOrbitR * 0.55]) {
        const p1 = project(-moonOrbitR - 90, ry, 0, cx, cy);
        const p2 = project(-moonOrbitR - 30, ry, 0, cx, cy);
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
        const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        ctx.save(); ctx.translate(p2.x, p2.y); ctx.rotate(ang);
        ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-5, -4); ctx.lineTo(-5, 4); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Flat ecliptic reference ring + Gold Line of Nodes & Node dots
      if (tiltEnabled) {
        ctx.save();
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = c.ecliptic;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i <= 64; i++) {
          const a = (i / 64) * Math.PI * 2;
          const p = project(-Math.cos(a) * moonOrbitR, -Math.sin(a) * moonOrbitR, 0, cx, cy);
          if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
        ctx.restore();

        // Line of Nodes in Earth-Sun close-up frame (nodes at p = -earthAngle and -earthAngle + PI)
        const nx = -Math.cos(-st.earthAngle) * moonOrbitR;
        const ny = -Math.sin(-st.earthAngle) * moonOrbitR;
        const n1 = project(nx, ny, 0, cx, cy);
        const n2 = project(-nx, -ny, 0, cx, cy);
        const n1Out = project(nx * 1.12, ny * 1.12, 0, cx, cy);
        const n2Out = project(-nx * 1.12, -ny * 1.12, 0, cx, cy);
        ctx.save();
        ctx.strokeStyle = c.nodeLine;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(n1Out.x, n1Out.y); ctx.lineTo(n2Out.x, n2Out.y); ctx.stroke();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath(); ctx.arc(n1.x, n1.y, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(n2.x, n2.y, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.font = '600 11px system-ui, sans-serif';
        ctx.fillStyle = c.nodeLine;
        ctx.textAlign = 'center';
        ctx.fillText('Node', n1Out.x, n1Out.y - 7);
        ctx.fillText('Node', n2Out.x, n2Out.y - 7);
        ctx.restore();
      }

      // Earth's Penumbra & Umbra shadow cones extending +X
      drawShadowCone3D(0, 0, 0, earthR, 1, 0, 0, moonOrbitR * 1.45, earthR * 1.55, c.penumbraFill, cx, cy);
      drawShadowCone3D(0, 0, 0, earthR * 0.96, 1, 0, 0, moonOrbitR * 1.45, earthR * 0.3, c.umbraFill, cx, cy);

      const eMoon = 0.055; // Real Moon eccentricity (Perigee vs Apogee!)
      const moonOrbitB = moonOrbitR * Math.sqrt(1 - eMoon * eMoon);
      const moonPt = (p) => {
        const z = tiltEnabled ? Math.sin(st.earthAngle + Math.PI + p) * moonOrbitB * Math.sin(tiltAngle) : 0;
        return { x: -(Math.cos(p) - eMoon) * moonOrbitR, y: -Math.sin(p) * moonOrbitB, z };
      };

      // Subtle Perigee / Apogee markers in Close-Up view
      const periP = project(-(1 - eMoon) * moonOrbitR, 0, 0, cx, cy);
      const apoP = project((1 + eMoon) * moonOrbitR, 0, 0, cx, cy);
      ctx.font = '10.5px system-ui, sans-serif';
      ctx.fillStyle = c.muted;
      ctx.textAlign = 'center';
      ctx.fillText('Perigee (e=0.055)', periP.x, periP.y + 20);
      ctx.fillText('Apogee', apoP.x, apoP.y + 20);

      const mW = moonPt(st.phaseRad);
      const mProj = project(mW.x, mW.y, mW.z, cx, cy);

      // Draw tilted lunar orbit split by depth
      const drawMoonOrbit = (inFront) => {
        ctx.save();
        ctx.strokeStyle = inFront ? c.orbitFront : c.orbitBack;
        ctx.lineWidth = inFront ? 2.4 : 1.3;
        if (!inFront) ctx.setLineDash([4, 5]);
        let drawing = false;
        for (let i = 0; i <= 80; i++) {
          const wpt = moonPt((i / 80) * Math.PI * 2);
          const p = project(wpt.x, wpt.y, wpt.z, cx, cy);
          if ((p.depth >= eProj.depth) === inFront) {
            if (!drawing) { ctx.beginPath(); ctx.moveTo(p.x, p.y); drawing = true; }
            else ctx.lineTo(p.x, p.y);
          } else if (drawing) { ctx.stroke(); drawing = false; }
        }
        if (drawing) ctx.stroke();
        ctx.restore();
      };

      const drawMoon = () => {
        drawShadowCone3D(mW.x, mW.y, mW.z, moonR * 0.92, 1, 0, 0, moonOrbitR * 1.25, 1.5, st.solarOverlap > 0.05 ? 'rgba(249,115,22,0.5)' : c.umbraFill, cx, cy);
        drawLitSphere3D(mProj.x, mProj.y, moonR * mProj.scale, [-1, 0, 0], st.lunarOverlap > 0.55 ? c.moonBlood : c.moonLit, st.lunarOverlap > 0.25 ? c.moonBlood : c.moonDark, 'rgba(148,163,184,0.65)');
      };
      const drawEarth = () => {
        // Earth's 23.5° tilted North-South axis (rotated into Earth-Sun frame)
        const tRad = (23.5 * Math.PI) / 180;
        const axLen = earthR * 1.65;
        const axX = Math.sin(tRad) * Math.cos(st.earthAngle) * axLen;
        const axY = -Math.sin(tRad) * Math.sin(st.earthAngle) * axLen;
        const axZ = Math.cos(tRad) * axLen;
        const nP = project(axX, axY, axZ, cx, cy);
        const sP = project(-axX, -axY, -axZ, cx, cy);

        ctx.save();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(sP.x, sP.y); ctx.lineTo(nP.x, nP.y); ctx.stroke();
        ctx.restore();

        drawLitSphere3D(eProj.x, eProj.y, earthR * eProj.scale, [-1, 0, 0], c.earthLit, c.earthDark, 'rgba(148,163,184,0.55)');

        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.fillStyle = '#ef4444';
        ctx.textAlign = 'center';
        ctx.fillText('N', nP.x, nP.y - 5);
      };

      drawMoonOrbit(false);
      if (mProj.depth < eProj.depth) { drawMoon(); drawEarth(); }
      else { drawEarth(); drawMoon(); }
      drawMoonOrbit(true);

      // Umbra/Penumbra label
      const uLbl = project(moonOrbitR * 1.15, 0, 26, cx, cy);
      ctx.font = '11.5px system-ui, sans-serif';
      ctx.fillStyle = c.muted;
      ctx.textAlign = 'center';
      ctx.fillText('Umbra (dark) / Penumbra (outer)', uLbl.x, uLbl.y);
    }

    drawInset(st, c, w, compact);

    // Bottom hint
    ctx.save();
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = c.muted;
    ctx.textAlign = 'left';
    ctx.fillText(
      focusMode === 'sun'
        ? 'Drag to rotate 3D view  •  Gold line = Line of Nodes  •  Shaded = Eclipse Seasons'
        : 'Drag to rotate 3D view  •  Sunlight from left  •  Dashed ring = Ecliptic plane',
      14,
      h - 14
    );
    ctx.restore();

    // Update slider readouts (no layout shift)
    els.lunarSlider.value = lunarDay.toFixed(2);
    els.yearSlider.value = yearDay.toFixed(1);
    els.lunarDayVal.textContent = `Day ${lunarDay.toFixed(1)} / 29.5`;
    els.yearDayVal.textContent = `Day ${Math.round(yearDay)} / 365`;
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const wrap = document.getElementById('ec-stageWrap');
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
      const adv = dt * daysPerSec;
      lunarDay = (lunarDay + adv) % SYNODIC_MONTH;
      yearDay = (yearDay + adv) % YEAR_DAYS;
      render();
    }
  }

  function init() {
    canvas = document.getElementById('ec-stageCanvas');
    ctx = canvas.getContext('2d');
    els = {
      togglePlay: document.getElementById('ec-togglePlay'),
      toggleFocus: document.getElementById('ec-toggleFocus'),
      toggleTilt: document.getElementById('ec-toggleTilt'),
      lunarSlider: document.getElementById('ec-lunarSlider'),
      yearSlider: document.getElementById('ec-yearSlider'),
      speedSlider: document.getElementById('ec-speedSlider'),
      lunarDayVal: document.getElementById('ec-lunarDayVal'),
      yearDayVal: document.getElementById('ec-yearDayVal'),
      speedVal: document.getElementById('ec-speedVal')
    };

    els.togglePlay.addEventListener('click', () => { playing = !playing; els.togglePlay.textContent = playing ? 'Pause' : 'Play'; });
    els.toggleTilt.addEventListener('click', () => {
      tiltEnabled = !tiltEnabled;
      els.toggleTilt.textContent = tiltEnabled ? 'Orbit Tilt: 5.14° (Real)' : 'Orbit Tilt: 0° (Flat)';
      render();
    });
    els.toggleFocus.addEventListener('click', () => {
      focusMode = focusMode === 'sun' ? 'earth' : 'sun';
      els.toggleFocus.textContent = focusMode === 'sun' ? 'Focus: Earth Close-Up' : 'Focus: Sun Orbit';
      render();
    });

    document.querySelectorAll('[data-ec-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = btn.dataset.ecCam;
        if (p === '3d') { camYaw = -0.35; camPitch = 0.42; }
        else if (p === 'top') { camYaw = 0; camPitch = 1.48; }
        else if (p === 'side') { camYaw = 0; camPitch = 0.06; }
        render();
      });
    });

    els.lunarSlider.addEventListener('input', () => { playing = false; els.togglePlay.textContent = 'Play'; lunarDay = Number(els.lunarSlider.value); render(); });
    els.yearSlider.addEventListener('input', () => { playing = false; els.togglePlay.textContent = 'Play'; yearDay = Number(els.yearSlider.value); render(); });
    els.speedSlider.addEventListener('input', () => { daysPerSec = Number(els.speedSlider.value); els.speedVal.textContent = `${daysPerSec.toFixed(1)} d/s`; });

    document.querySelectorAll('[data-ec-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playing = false;
        els.togglePlay.textContent = 'Play';
        // Switch to Earth close-up at a clean side-ish 3D angle so the hit or miss is instantly obvious!
        focusMode = 'earth';
        els.toggleFocus.textContent = 'Focus: Sun Orbit';
        camYaw = -0.18;
        camPitch = 0.16;
        const p = btn.dataset.ecPreset;
        if (p === 'solar') { yearDay = 0; lunarDay = 0; }
        else if (p === 'lunar') { yearDay = 0; lunarDay = SYNODIC_MONTH / 2; }
        else if (p === 'new-miss') { yearDay = YEAR_DAYS / 4; lunarDay = 0; }
        else if (p === 'full-miss') { yearDay = YEAR_DAYS / 4; lunarDay = SYNODIC_MONTH / 2; }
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
  }

  return { init, resize, tick, render };
})();
