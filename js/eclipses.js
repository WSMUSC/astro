window.AstroModules = window.AstroModules || {};

window.AstroModules.eclipses = (() => {
  const YEAR_DAYS = 365.25;
  const SYNODIC_MONTH = 29.53059;

  const PHASES = [
    { id: 0, name: 'New Moon', short: 'New Moon', frac: 0.0, desc: 'Moon sits between Earth and the Sun, so its unlit side faces us. A solar eclipse happens only near a node.' },
    { id: 1, name: 'Waxing Crescent', short: 'Wax. Crescent', frac: 0.125, desc: 'Growing ("waxing") sliver less than half lit ("crescent") as the Moon moves past the Sun.' },
    { id: 2, name: 'First Quarter', short: '1st Quarter', frac: 0.25, desc: 'One quarter through its orbit: we see exactly half of the Moon\'s sunlit hemisphere.' },
    { id: 3, name: 'Waxing Gibbous', short: 'Wax. Gibbous', frac: 0.375, desc: 'Still growing ("waxing") and more than half lit — "gibbous" means bulging or humpbacked.' },
    { id: 4, name: 'Full Moon', short: 'Full Moon', frac: 0.5, desc: 'Earth sits between the Sun and the Moon, illuminating the whole near side. A lunar eclipse happens only near a node.' },
    { id: 5, name: 'Waning Gibbous', short: 'Wan. Gibbous', frac: 0.625, desc: 'Shrinking ("waning") after Full Moon, yet still more than half illuminated ("gibbous").' },
    { id: 6, name: 'Third Quarter', short: '3rd Quarter', frac: 0.75, desc: 'Three quarters through the cycle: exactly half lit again, on the opposite side from First Quarter.' },
    { id: 7, name: 'Waning Crescent', short: 'Wan. Crescent', frac: 0.875, desc: 'Shrinking ("waning") sliver less than half lit ("crescent"), fading back toward New Moon.' }
  ];

  let yearDay = 0;
  let lunarDay = 0;
  let playing = true;
  let tiltEnabled = true;
  let syncMarker = true;
  let southernHemi = false;
  let sideViewMode = 'orbit3d';
  let daysPerSec = 10.0;
  let draggingTop = false;
  let lastDragAngle = 0;

  let sideCanvas, topCanvas, skyCanvas, sideCtx, topCtx, skyCtx;
  let els = {};

  const stars = Array.from({ length: 55 }, (_, i) => {
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233) * 24634.6345;
    const s3 = Math.sin(i * 39.425) * 15731.7431;
    return { x: s1 - Math.floor(s1), y: s2 - Math.floor(s2), r: 0.6 + (s3 - Math.floor(s3)), a: 0.2 + (s1 - Math.floor(s1)) * 0.5 };
  });

  function wrapPi(a) {
    return (((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  }

  function getColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return {
      isLight,
      fg: isLight ? '#0f172a' : '#f1f5f9',
      muted: isLight ? '#64748b' : '#94a3b8',
      spaceBg: isLight ? '#f8fafc' : '#060a13',
      skyBg: '#050811',
      starColor: isLight ? 'rgba(100,116,139,0.2)' : 'rgba(226,232,240,0.55)',
      eclipticLine: isLight ? 'rgba(15,23,42,0.22)' : 'rgba(148,163,184,0.28)',
      orbitStroke: isLight ? 'rgba(30,41,59,0.34)' : 'rgba(148,163,184,0.36)',
      orbitFront: isLight ? '#0284c7' : '#38bdf8',
      orbitBack: isLight ? 'rgba(100,116,139,0.45)' : 'rgba(148,163,184,0.38)',
      nodeLine: isLight ? 'rgba(217,119,6,0.6)' : 'rgba(251,191,36,0.6)',
      sunCore: '#f59e0b',
      sunCenter: '#fef08a',
      earthLit: '#3b82f6',
      earthDark: '#1e293b',
      moonLit: '#e2e8f0',
      moonDark: '#1e293b',
      moonBlood: '#b91c1c',
      umbraFill: isLight ? 'rgba(15,23,42,0.26)' : 'rgba(2,6,23,0.74)',
      penumbraFill: isLight ? 'rgba(15,23,42,0.10)' : 'rgba(148,163,184,0.14)',
      umbraStroke: isLight ? 'rgba(15,23,42,0.4)' : 'rgba(148,163,184,0.34)',
      moonShadowFill: isLight ? 'rgba(15,23,42,0.22)' : 'rgba(15,23,42,0.65)',
      eclipseGlow: '#f97316',
      seasonHighlight: isLight ? 'rgba(245,158,11,0.16)' : 'rgba(251,191,36,0.14)'
    };
  }

  function computeState() {
    const earthAngle = (yearDay / YEAR_DAYS) * Math.PI * 2;
    const phaseRad = (lunarDay / SYNODIC_MONTH) * Math.PI * 2;
    const phaseFrac = (((lunarDay / SYNODIC_MONTH) % 1) + 1) % 1;
    const moonInertial = earthAngle + Math.PI + phaseRad;
    const zNorm = tiltEnabled ? Math.sin(moonInertial) : 0;
    const illum = Math.round(((1 - Math.cos(phaseRad)) / 2) * 100);

    const distNew = Math.abs(wrapPi(phaseRad));
    const distFull = Math.abs(wrapPi(phaseRad - Math.PI));
    const solarOverlap = Math.max(0, 1 - Math.hypot(distNew / 0.16, zNorm / 0.28));
    const lunarOverlap = Math.max(0, 1 - Math.hypot(distFull / 0.18, zNorm / 0.32));

    let eclipseType = 'none';
    let eclipseLabel = 'No Eclipse';
    if (solarOverlap > 0.65) { eclipseType = 'solar-total'; eclipseLabel = 'Total Solar Eclipse (Umbra)'; }
    else if (solarOverlap > 0.05) { eclipseType = 'solar-partial'; eclipseLabel = 'Partial Solar Eclipse (Penumbra)'; }
    else if (lunarOverlap > 0.6) { eclipseType = 'lunar-total'; eclipseLabel = 'Total Lunar Eclipse (Umbra)'; }
    else if (lunarOverlap > 0.05) { eclipseType = 'lunar-partial'; eclipseLabel = 'Partial Lunar Eclipse (Penumbra)'; }
    else if (distNew < 0.15) eclipseLabel = zNorm > 0 ? 'New Moon (Shadow Above)' : 'New Moon (Shadow Below)';
    else if (distFull < 0.15) eclipseLabel = zNorm > 0 ? 'Full Moon (Above Shadow)' : 'Full Moon (Below Shadow)';

    const inEclipseSeason = !tiltEnabled || Math.abs(Math.sin(earthAngle)) < 0.28;
    let phaseIdx = 0;
    if (phaseFrac < 0.04 || phaseFrac >= 0.96) phaseIdx = 0;
    else if (phaseFrac < 0.21) phaseIdx = 1;
    else if (phaseFrac < 0.29) phaseIdx = 2;
    else if (phaseFrac < 0.46) phaseIdx = 3;
    else if (phaseFrac < 0.54) phaseIdx = 4;
    else if (phaseFrac < 0.71) phaseIdx = 5;
    else if (phaseFrac < 0.79) phaseIdx = 6;
    else phaseIdx = 7;

    return { earthAngle, phaseRad, phaseFrac, moonInertial, zNorm, illum, solarOverlap, lunarOverlap, eclipseType, eclipseLabel, inEclipseSeason, phaseIdx, phaseObj: PHASES[phaseIdx] };
  }

  function drawStars(ctx, w, h, color) {
    ctx.save();
    ctx.fillStyle = color;
    for (const s of stars) {
      ctx.globalAlpha = s.a;
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPhaseDisc(ctx, cx, cy, r, phaseRad, litColor, darkColor, strokeColor, flipHemi) {
    ctx.save();
    ctx.translate(cx, cy);
    if (flipHemi) ctx.scale(-1, 1);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = darkColor;
    ctx.fill();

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
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSideOrbit3D(st, c, w, h) {
    const cx = w * 0.5;
    const cy = h * 0.52;
    const earthRx = Math.min(w * 0.36, 185);
    const earthRy = 38;
    const moonRx = 34;
    const moonRy = 18;
    const moonTiltY = tiltEnabled ? 13 : 0;

    function earthPosAt(a) {
      const depth = -Math.sin(a);
      return { x: cx + Math.cos(a) * earthRx, y: cy + depth * earthRy, depth };
    }

    const ePos = earthPosAt(st.earthAngle);
    const earthInFront = ePos.depth >= 0;

    // Back half of Earth's orbit
    sideCtx.save();
    sideCtx.setLineDash([4, 5]);
    sideCtx.strokeStyle = c.orbitBack;
    sideCtx.lineWidth = 1.4;
    sideCtx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const pt = earthPosAt((i / 40) * Math.PI);
      if (i === 0) sideCtx.moveTo(pt.x, pt.y);
      else sideCtx.lineTo(pt.x, pt.y);
    }
    sideCtx.stroke();
    sideCtx.restore();

    function drawSun() {
      const glow = sideCtx.createRadialGradient(cx, cy, 8, cx, cy, 42);
      glow.addColorStop(0, 'rgba(251,191,36,0.35)');
      glow.addColorStop(1, 'rgba(251,191,36,0)');
      sideCtx.fillStyle = glow;
      sideCtx.beginPath();
      sideCtx.arc(cx, cy, 42, 0, Math.PI * 2);
      sideCtx.fill();

      const sg = sideCtx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 20);
      sg.addColorStop(0, c.sunCenter);
      sg.addColorStop(1, c.sunCore);
      sideCtx.fillStyle = sg;
      sideCtx.beginPath();
      sideCtx.arc(cx, cy, 19, 0, Math.PI * 2);
      sideCtx.fill();
    }

    function drawEarthMoonSystem() {
      const scale = 1 + ePos.depth * 0.14;
      const eR = 9.5 * scale;
      const mRx = moonRx * scale;
      const mRy = moonRy * scale;
      const mTilt = moonTiltY * scale;

      function mPosAt(mi) {
        const md = -Math.sin(mi);
        const z = tiltEnabled ? Math.sin(mi) : 0;
        return { x: ePos.x + Math.cos(mi) * mRx, y: ePos.y + md * mRy - z * mTilt, depth: md };
      }

      const mPos = mPosAt(st.moonInertial);
      const mInFront = mPos.depth >= 0;
      const mR = 4.5 * scale * (1 + mPos.depth * 0.16);

      // Earth shadow cone away from Sun
      const away = Math.atan2(ePos.y - cy, ePos.x - cx);
      sideCtx.save();
      sideCtx.translate(ePos.x, ePos.y);
      sideCtx.rotate(away);
      sideCtx.beginPath();
      sideCtx.moveTo(0, -eR * 0.95);
      sideCtx.lineTo(mRx * 1.35, -eR * 0.35);
      sideCtx.lineTo(mRx * 1.35, eR * 0.35);
      sideCtx.lineTo(0, eR * 0.95);
      sideCtx.closePath();
      sideCtx.fillStyle = c.umbraFill;
      sideCtx.fill();
      sideCtx.restore();

      // Flat ecliptic reference ring around Earth (makes 5.14° tilt visually unmistakable!)
      if (tiltEnabled) {
        sideCtx.save();
        sideCtx.setLineDash([2, 3]);
        sideCtx.strokeStyle = c.eclipticLine;
        sideCtx.lineWidth = 1;
        sideCtx.beginPath();
        sideCtx.ellipse(ePos.x, ePos.y, mRx, mRy, 0, 0, Math.PI * 2);
        sideCtx.stroke();
        sideCtx.restore();
      }

      // Moon back arc
      sideCtx.save();
      sideCtx.setLineDash([2.5, 3]);
      sideCtx.strokeStyle = c.orbitBack;
      sideCtx.lineWidth = 1.2;
      sideCtx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const pt = mPosAt((i / 24) * Math.PI);
        if (i === 0) sideCtx.moveTo(pt.x, pt.y);
        else sideCtx.lineTo(pt.x, pt.y);
      }
      sideCtx.stroke();
      sideCtx.restore();

      const drawMoon = () => {
        const mToSun = Math.atan2(cy - mPos.y, cx - mPos.x);
        sideCtx.save();
        if (!mInFront) sideCtx.globalAlpha = 0.72;
        sideCtx.translate(mPos.x, mPos.y);
        sideCtx.rotate(mToSun);
        sideCtx.beginPath();
        sideCtx.arc(0, 0, mR, 0, Math.PI * 2);
        sideCtx.fillStyle = st.lunarOverlap > 0.3 ? c.moonBlood : c.moonDark;
        sideCtx.fill();
        if (st.lunarOverlap < 0.7) {
          sideCtx.beginPath();
          sideCtx.arc(0, 0, mR, -Math.PI / 2, Math.PI / 2);
          sideCtx.closePath();
          sideCtx.fillStyle = c.moonLit;
          sideCtx.fill();
        }
        sideCtx.strokeStyle = mInFront ? c.orbitFront : c.muted;
        sideCtx.lineWidth = mInFront ? 1.3 : 0.9;
        sideCtx.beginPath();
        sideCtx.arc(0, 0, mR, 0, Math.PI * 2);
        sideCtx.stroke();
        sideCtx.restore();
      };

      if (!mInFront) drawMoon();

      const eToSun = Math.atan2(cy - ePos.y, cx - ePos.x);
      sideCtx.save();
      sideCtx.translate(ePos.x, ePos.y);
      sideCtx.rotate(eToSun);
      sideCtx.beginPath();
      sideCtx.arc(0, 0, eR, 0, Math.PI * 2);
      sideCtx.fillStyle = c.earthDark;
      sideCtx.fill();
      sideCtx.beginPath();
      sideCtx.arc(0, 0, eR, -Math.PI / 2, Math.PI / 2);
      sideCtx.closePath();
      sideCtx.fillStyle = c.earthLit;
      sideCtx.fill();
      if (st.solarOverlap > 0.05) {
        sideCtx.beginPath();
        sideCtx.arc(eR * 0.75, 0, 3.2 * scale, 0, Math.PI * 2);
        sideCtx.fillStyle = c.eclipseGlow;
        sideCtx.fill();
      }
      sideCtx.restore();

      // Moon front arc
      sideCtx.save();
      sideCtx.strokeStyle = c.orbitFront;
      sideCtx.lineWidth = 2.0;
      sideCtx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const pt = mPosAt(Math.PI + (i / 24) * Math.PI);
        if (i === 0) sideCtx.moveTo(pt.x, pt.y);
        else sideCtx.lineTo(pt.x, pt.y);
      }
      sideCtx.stroke();
      sideCtx.restore();

      if (mInFront) drawMoon();
    }

    if (!earthInFront) drawEarthMoonSystem();
    drawSun();

    // Front half of Earth's orbit
    sideCtx.save();
    sideCtx.strokeStyle = c.orbitFront;
    sideCtx.lineWidth = 2.4;
    sideCtx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const pt = earthPosAt(Math.PI + (i / 40) * Math.PI);
      if (i === 0) sideCtx.moveTo(pt.x, pt.y);
      else sideCtx.lineTo(pt.x, pt.y);
    }
    sideCtx.stroke();
    const aPt = earthPosAt(Math.PI * 1.5);
    const aNext = earthPosAt(Math.PI * 1.5 + 0.06);
    const aAng = Math.atan2(aNext.y - aPt.y, aNext.x - aPt.x);
    sideCtx.translate(aPt.x, aPt.y);
    sideCtx.rotate(aAng);
    sideCtx.fillStyle = c.orbitFront;
    sideCtx.beginPath();
    sideCtx.moveTo(7, 0);
    sideCtx.lineTo(-5, -4.5);
    sideCtx.lineTo(-5, 4.5);
    sideCtx.closePath();
    sideCtx.fill();
    sideCtx.restore();

    if (earthInFront) drawEarthMoonSystem();

    // Legend
    sideCtx.save();
    sideCtx.font = '12px system-ui, sans-serif';
    sideCtx.textAlign = 'left';
    sideCtx.strokeStyle = c.orbitFront;
    sideCtx.lineWidth = 2.4;
    sideCtx.beginPath(); sideCtx.moveTo(12, 16); sideCtx.lineTo(30, 16); sideCtx.stroke();
    sideCtx.fillStyle = c.fg;
    sideCtx.fillText('Front (→)', 36, 20);
    sideCtx.strokeStyle = c.orbitBack;
    sideCtx.lineWidth = 1.4;
    sideCtx.setLineDash([4, 3]);
    sideCtx.beginPath(); sideCtx.moveTo(12, 34); sideCtx.lineTo(30, 34); sideCtx.stroke();
    sideCtx.setLineDash([]);
    sideCtx.fillStyle = c.muted;
    sideCtx.fillText('Behind (←)', 36, 38);
    sideCtx.textAlign = 'right';
    sideCtx.fillText(tiltEnabled ? '5.14° lunar tilt' : '0° flat orbit', w - 12, h - 12);
    sideCtx.restore();
  }

  function drawSideFollow(st, c, w, h) {
    const cy = h * 0.52;
    const sunX = 36;
    const earthX = w * 0.54;
    const orbitRx = Math.min(w * 0.27, 138);
    const maxTiltY = tiltEnabled ? 28 : 0;
    const perspY = 38;

    const rayGrad = sideCtx.createLinearGradient(sunX, 0, w, 0);
    rayGrad.addColorStop(0, 'rgba(251,191,36,0.16)');
    rayGrad.addColorStop(0.55, 'rgba(251,191,36,0.03)');
    rayGrad.addColorStop(1, 'rgba(251,191,36,0)');
    sideCtx.fillStyle = rayGrad;
    sideCtx.fillRect(sunX, 0, w - sunX, h);

    // Ecliptic plane
    sideCtx.save();
    sideCtx.setLineDash([5, 5]);
    sideCtx.strokeStyle = c.eclipticLine;
    sideCtx.lineWidth = 1.25;
    sideCtx.beginPath(); sideCtx.moveTo(sunX + 20, cy); sideCtx.lineTo(w - 14, cy); sideCtx.stroke();
    sideCtx.restore();

    // Penumbra (wider lighter cone) + Umbra (darker inner cone)
    const earthR = 13.5;
    sideCtx.save();
    sideCtx.beginPath();
    sideCtx.moveTo(earthX, cy - earthR);
    sideCtx.lineTo(w - 10, cy - 22);
    sideCtx.lineTo(w - 10, cy + 22);
    sideCtx.lineTo(earthX, cy + earthR);
    sideCtx.closePath();
    sideCtx.fillStyle = c.penumbraFill;
    sideCtx.fill();

    sideCtx.beginPath();
    sideCtx.moveTo(earthX, cy - earthR);
    sideCtx.lineTo(w - 10, cy - 3);
    sideCtx.lineTo(w - 10, cy + 3);
    sideCtx.lineTo(earthX, cy + earthR);
    sideCtx.closePath();
    sideCtx.fillStyle = c.umbraFill;
    sideCtx.fill();
    sideCtx.strokeStyle = c.umbraStroke;
    sideCtx.lineWidth = 1;
    sideCtx.stroke();
    sideCtx.restore();

    function moonPosAt(p) {
      const depth = Math.sin(p);
      const x = earthX - Math.cos(p) * orbitRx;
      const z = tiltEnabled ? Math.sin(st.earthAngle + Math.PI + p) : 0;
      return { x, y: cy - z * maxTiltY + depth * perspY, depth };
    }

    // Back arc
    sideCtx.save();
    sideCtx.setLineDash([4, 5]);
    sideCtx.strokeStyle = c.orbitBack;
    sideCtx.lineWidth = 1.4;
    sideCtx.beginPath();
    for (let i = 0; i <= 36; i++) {
      const pt = moonPosAt(Math.PI + (i / 36) * Math.PI);
      if (i === 0) sideCtx.moveTo(pt.x, pt.y);
      else sideCtx.lineTo(pt.x, pt.y);
    }
    sideCtx.stroke();
    sideCtx.restore();

    // Sun on left
    const sunGrad = sideCtx.createRadialGradient(sunX - 10, cy, 4, sunX - 10, cy, 34);
    sunGrad.addColorStop(0, c.sunCenter);
    sunGrad.addColorStop(1, c.sunCore);
    sideCtx.fillStyle = sunGrad;
    sideCtx.beginPath();
    sideCtx.arc(sunX - 12, cy, 30, 0, Math.PI * 2);
    sideCtx.fill();

    const mPos = moonPosAt(st.phaseRad);
    const moonIsInFront = mPos.depth >= 0;
    const moonR = 6.5 * (1 + mPos.depth * 0.22);

    const drawMoon = () => {
      sideCtx.save();
      if (!moonIsInFront) sideCtx.globalAlpha = 0.72;
      sideCtx.beginPath();
      sideCtx.moveTo(mPos.x, mPos.y - moonR);
      sideCtx.lineTo(mPos.x + orbitRx * 1.18, mPos.y - 1.5);
      sideCtx.lineTo(mPos.x + orbitRx * 1.18, mPos.y + 1.5);
      sideCtx.lineTo(mPos.x, mPos.y + moonR);
      sideCtx.closePath();
      sideCtx.fillStyle = st.solarOverlap > 0.05 ? 'rgba(249,115,22,0.38)' : c.moonShadowFill;
      sideCtx.fill();

      sideCtx.beginPath();
      sideCtx.arc(mPos.x, mPos.y, moonR, 0, Math.PI * 2);
      sideCtx.fillStyle = st.lunarOverlap > 0.3 ? c.moonBlood : c.moonDark;
      sideCtx.fill();
      if (st.lunarOverlap < 0.7) {
        sideCtx.beginPath();
        sideCtx.arc(mPos.x, mPos.y, moonR, Math.PI / 2, (3 * Math.PI) / 2);
        sideCtx.closePath();
        sideCtx.fillStyle = c.moonLit;
        sideCtx.fill();
      }
      sideCtx.strokeStyle = moonIsInFront ? c.orbitFront : c.muted;
      sideCtx.lineWidth = moonIsInFront ? 1.5 : 1;
      sideCtx.beginPath();
      sideCtx.arc(mPos.x, mPos.y, moonR, 0, Math.PI * 2);
      sideCtx.stroke();
      sideCtx.restore();
    };

    if (!moonIsInFront) drawMoon();

    // Earth
    sideCtx.save();
    sideCtx.beginPath();
    sideCtx.arc(earthX, cy, earthR, 0, Math.PI * 2);
    sideCtx.fillStyle = c.earthDark;
    sideCtx.fill();
    sideCtx.beginPath();
    sideCtx.arc(earthX, cy, earthR, Math.PI / 2, (3 * Math.PI) / 2);
    sideCtx.closePath();
    sideCtx.fillStyle = c.earthLit;
    sideCtx.fill();
    if (st.solarOverlap > 0.05) {
      sideCtx.beginPath();
      sideCtx.arc(earthX - earthR + 1.5, mPos.y, 4.5, 0, Math.PI * 2);
      sideCtx.fillStyle = c.eclipseGlow;
      sideCtx.fill();
    }
    sideCtx.restore();

    // Front arc
    sideCtx.save();
    sideCtx.strokeStyle = c.orbitFront;
    sideCtx.lineWidth = 2.5;
    sideCtx.beginPath();
    for (let i = 0; i <= 36; i++) {
      const pt = moonPosAt((i / 36) * Math.PI);
      if (i === 0) sideCtx.moveTo(pt.x, pt.y);
      else sideCtx.lineTo(pt.x, pt.y);
    }
    sideCtx.stroke();
    sideCtx.restore();

    if (moonIsInFront) drawMoon();

    sideCtx.font = '12px system-ui, sans-serif';
    sideCtx.fillStyle = c.muted;
    sideCtx.textAlign = 'left';
    sideCtx.fillText('Sun', 12, h - 12);
    sideCtx.textAlign = 'center';
    sideCtx.fillStyle = c.fg;
    sideCtx.fillText('Earth', earthX, cy + earthR + 18);
    sideCtx.textAlign = 'right';
    sideCtx.fillStyle = c.fg;
    sideCtx.fillText('Umbra (total)', w - 12, cy - 6);
    sideCtx.fillStyle = c.muted;
    sideCtx.fillText('Penumbra (partial)', w - 12, cy - 26);
    sideCtx.fillText(tiltEnabled ? '5.14° tilt (exaggerated)' : '0° flat orbit', w - 12, h - 12);
  }

  function drawTopView(st, c) {
    const w = topCanvas.clientWidth || 500;
    const h = topCanvas.clientHeight || 235;
    topCtx.fillStyle = c.spaceBg;
    topCtx.fillRect(0, 0, w, h);
    drawStars(topCtx, w, h, c.starColor);

    const cx = w * 0.5;
    const cy = h * 0.52;
    const earthOrbitR = Math.min(w * 0.34, h * 0.37, 90);
    const moonOrbitR = 27;

    if (tiltEnabled) {
      topCtx.save();
      topCtx.fillStyle = c.seasonHighlight;
      for (const baseAng of [0, Math.PI]) {
        topCtx.beginPath();
        topCtx.moveTo(cx, cy);
        topCtx.arc(cx, cy, earthOrbitR + moonOrbitR + 8, baseAng - 0.28, baseAng + 0.28);
        topCtx.closePath();
        topCtx.fill();
      }
      topCtx.restore();
    }

    topCtx.save();
    topCtx.setLineDash([4, 4]);
    topCtx.strokeStyle = c.orbitStroke;
    topCtx.lineWidth = 1.25;
    topCtx.beginPath();
    topCtx.arc(cx, cy, earthOrbitR, 0, Math.PI * 2);
    topCtx.stroke();
    topCtx.setLineDash([]);
    topCtx.strokeStyle = c.orbitFront;
    topCtx.lineWidth = 2.2;
    topCtx.globalAlpha = 0.55;
    topCtx.beginPath();
    topCtx.arc(cx, cy, earthOrbitR, -st.earthAngle, -st.earthAngle + 0.55, false);
    topCtx.stroke();
    topCtx.restore();

    const sunGrad = topCtx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, 17);
    sunGrad.addColorStop(0, c.sunCenter);
    sunGrad.addColorStop(1, c.sunCore);
    topCtx.fillStyle = sunGrad;
    topCtx.beginPath();
    topCtx.arc(cx, cy, 16, 0, Math.PI * 2);
    topCtx.fill();

    const ex = cx + Math.cos(-st.earthAngle) * earthOrbitR;
    const ey = cy + Math.sin(-st.earthAngle) * earthOrbitR;

    // Shadow cone away from Sun
    const awayAng = Math.atan2(ey - cy, ex - cx);
    topCtx.save();
    topCtx.translate(ex, ey);
    topCtx.rotate(awayAng);
    topCtx.beginPath();
    topCtx.moveTo(0, -7.5);
    topCtx.lineTo(moonOrbitR + 10, -2.5);
    topCtx.lineTo(moonOrbitR + 10, 2.5);
    topCtx.lineTo(0, 7.5);
    topCtx.closePath();
    topCtx.fillStyle = c.umbraFill;
    topCtx.fill();
    topCtx.restore();

    // Moon orbit & Line of Nodes
    topCtx.save();
    topCtx.strokeStyle = c.orbitStroke;
    topCtx.lineWidth = 1;
    topCtx.beginPath();
    topCtx.arc(ex, ey, moonOrbitR, 0, Math.PI * 2);
    topCtx.stroke();
    if (tiltEnabled) {
      topCtx.strokeStyle = c.nodeLine;
      topCtx.lineWidth = 1.5;
      topCtx.beginPath();
      topCtx.moveTo(ex - moonOrbitR - 8, ey);
      topCtx.lineTo(ex + moonOrbitR + 8, ey);
      topCtx.stroke();
    }
    topCtx.restore();

    // Earth
    const eToSun = Math.atan2(cy - ey, cx - ex);
    topCtx.save();
    topCtx.translate(ex, ey);
    topCtx.rotate(eToSun);
    topCtx.beginPath();
    topCtx.arc(0, 0, 8, 0, Math.PI * 2);
    topCtx.fillStyle = c.earthDark;
    topCtx.fill();
    topCtx.beginPath();
    topCtx.arc(0, 0, 8, -Math.PI / 2, Math.PI / 2);
    topCtx.closePath();
    topCtx.fillStyle = c.earthLit;
    topCtx.fill();
    topCtx.restore();

    // Moon + synchronous rotation red dot always facing Earth!
    const mx = ex + Math.cos(-st.moonInertial) * moonOrbitR;
    const my = ey + Math.sin(-st.moonInertial) * moonOrbitR;
    const mToSun = Math.atan2(cy - my, cx - mx);

    topCtx.save();
    topCtx.translate(mx, my);
    topCtx.rotate(mToSun);
    topCtx.beginPath();
    topCtx.arc(0, 0, 5, 0, Math.PI * 2);
    topCtx.fillStyle = st.lunarOverlap > 0.3 ? c.moonBlood : c.moonDark;
    topCtx.fill();
    topCtx.beginPath();
    topCtx.arc(0, 0, 5, -Math.PI / 2, Math.PI / 2);
    topCtx.closePath();
    topCtx.fillStyle = c.moonLit;
    topCtx.fill();
    topCtx.restore();

    if (syncMarker) {
      const mToEarth = Math.atan2(ey - my, ex - mx);
      topCtx.save();
      topCtx.fillStyle = '#ef4444';
      topCtx.beginPath();
      topCtx.arc(mx + Math.cos(mToEarth) * 4.5, my + Math.sin(mToEarth) * 4.5, 2.2, 0, Math.PI * 2);
      topCtx.fill();
      topCtx.restore();
    }

    topCtx.font = '12px system-ui, sans-serif';
    topCtx.fillStyle = c.muted;
    topCtx.textAlign = 'left';
    topCtx.fillText(tiltEnabled ? 'Gold line = Line of Nodes' : '0° tilt (nodes everywhere)', 12, 20);
    if (tiltEnabled) {
      topCtx.textAlign = 'right';
      topCtx.fillText('Shaded = Eclipse Seasons', w - 12, 20);
    }
    topCtx.textAlign = 'center';
    topCtx.fillText('Sun', cx, cy + 29);
  }

  function drawSkyView(st, c) {
    const w = skyCanvas.clientWidth || 260;
    const h = skyCanvas.clientHeight || 195;
    skyCtx.fillStyle = c.skyBg;
    skyCtx.fillRect(0, 0, w, h);
    drawStars(skyCtx, w, h, 'rgba(226,232,240,0.55)');

    const cx = w * 0.5;
    const cy = h * 0.48;
    const r = Math.min(w, h) * 0.31;

    if (st.solarOverlap > 0.05) {
      const corona = skyCtx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r * 1.95);
      corona.addColorStop(0, st.solarOverlap > 0.65 ? 'rgba(254,240,138,0.78)' : 'rgba(251,191,36,0.45)');
      corona.addColorStop(1, 'rgba(251,191,36,0)');
      skyCtx.fillStyle = corona;
      skyCtx.beginPath(); skyCtx.arc(cx, cy, r * 1.95, 0, Math.PI * 2); skyCtx.fill();

      skyCtx.fillStyle = '#fde047';
      skyCtx.beginPath(); skyCtx.arc(cx, cy, r, 0, Math.PI * 2); skyCtx.fill();

      const ox = (wrapPi(st.phaseRad) / 0.16) * (r * 1.85);
      const oy = -(st.zNorm / 0.28) * (r * 1.85);
      skyCtx.fillStyle = '#050811';
      skyCtx.beginPath(); skyCtx.arc(cx + ox, cy + oy, r * 1.01, 0, Math.PI * 2); skyCtx.fill();

      skyCtx.font = '12px system-ui, sans-serif';
      skyCtx.fillStyle = '#fef08a';
      skyCtx.textAlign = 'center';
      skyCtx.fillText(st.solarOverlap > 0.65 ? 'Total Solar Eclipse (Corona)' : 'Partial Solar Eclipse', cx, h - 12);
    } else {
      drawPhaseDisc(skyCtx, cx, cy, r, st.phaseRad, '#f1f5f9', '#1e293b', '#475569', southernHemi);
      if (st.lunarOverlap > 0.05) {
        skyCtx.save();
        skyCtx.beginPath(); skyCtx.arc(cx, cy, r, 0, Math.PI * 2); skyCtx.clip();
        const shX = (wrapPi(st.phaseRad - Math.PI) / 0.18) * (r * 2.1);
        const shY = -(st.zNorm / 0.32) * (r * 2.1);
        const shR = r * 1.45;
        const ug = skyCtx.createRadialGradient(cx + shX, cy + shY, shR * 0.2, cx + shX, cy + shY, shR);
        ug.addColorStop(0, 'rgba(153,27,27,0.92)');
        ug.addColorStop(0.75, 'rgba(127,29,29,0.78)');
        ug.addColorStop(1, 'rgba(15,23,42,0.15)');
        skyCtx.fillStyle = ug;
        skyCtx.beginPath(); skyCtx.arc(cx + shX, cy + shY, shR, 0, Math.PI * 2); skyCtx.fill();
        skyCtx.restore();

        skyCtx.font = '12px system-ui, sans-serif';
        skyCtx.fillStyle = '#fca5a5';
        skyCtx.textAlign = 'center';
        skyCtx.fillText(st.lunarOverlap > 0.6 ? 'Blood Moon (Earth Umbra)' : "Entering Earth's Shadow", cx, h - 12);
      } else {
        skyCtx.font = '12px system-ui, sans-serif';
        skyCtx.fillStyle = '#94a3b8';
        skyCtx.textAlign = 'center';
        skyCtx.fillText(southernHemi ? 'Southern Hemisphere view' : 'Northern Hemisphere view', cx, h - 12);
      }
    }
  }

  function buildPhaseStrip() {
    els.phaseStrip.innerHTML = '';
    PHASES.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.phaseId = p.id;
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
      els.phaseStrip.appendChild(btn);
    });
  }

  function render() {
    const c = getColors();
    const st = computeState();
    const sw = sideCanvas.clientWidth || 500;
    const sh = sideCanvas.clientHeight || 225;
    sideCtx.fillStyle = c.spaceBg;
    sideCtx.fillRect(0, 0, sw, sh);
    drawStars(sideCtx, sw, sh, c.starColor);
    if (sideViewMode === 'orbit3d') drawSideOrbit3D(st, c, sw, sh);
    else drawSideFollow(st, c, sw, sh);

    drawTopView(st, c);
    drawSkyView(st, c);

    els.lunarSlider.value = lunarDay.toFixed(2);
    els.yearSlider.value = yearDay.toFixed(1);
    els.lunarDayVal.textContent = `Day ${lunarDay.toFixed(1)} / 29.5`;
    els.yearDayVal.textContent = `Day ${Math.round(yearDay)} / 365`;
    els.seasonBadge.textContent = st.inEclipseSeason ? 'Eclipse Season (Aligned)' : 'Off-Season (Nodes Tilted)';
    els.illumReadout.textContent = `${st.illum}% lit`;
    els.phaseTitle.textContent = st.phaseObj.name;
    els.phaseDesc.textContent = st.phaseObj.desc;

    const litWax = southernHemi ? 'left' : 'right';
    const litWan = southernHemi ? 'right' : 'left';
    if (st.phaseFrac > 0.03 && st.phaseFrac < 0.47) { els.waxWaneTag.textContent = 'Waxing'; els.waxWaneHint.textContent = `Growing (${litWax} lit)`; }
    else if (st.phaseFrac > 0.53 && st.phaseFrac < 0.97) { els.waxWaneTag.textContent = 'Waning'; els.waxWaneHint.textContent = `Shrinking (${litWan} lit)`; }
    else { els.waxWaneTag.textContent = st.phaseIdx === 0 ? 'New' : 'Full'; els.waxWaneHint.textContent = st.phaseIdx === 0 ? 'Start of cycle' : 'Peak illumination'; }

    if (st.illum <= 4) { els.shapeTag.textContent = 'New (Dark)'; els.shapeHint.textContent = 'Near side unlit'; }
    else if (st.illum < 46) { els.shapeTag.textContent = 'Crescent'; els.shapeHint.textContent = 'Less than half lit'; }
    else if (st.illum <= 54) { els.shapeTag.textContent = 'Quarter'; els.shapeHint.textContent = 'Exactly half lit'; }
    else if (st.illum < 96) { els.shapeTag.textContent = 'Gibbous'; els.shapeHint.textContent = 'More than half lit'; }
    else { els.shapeTag.textContent = 'Full'; els.shapeHint.textContent = 'Entire face sunlit'; }

    els.eclipseBadge.textContent = st.eclipseLabel;
    els.eclipseBadge.style.borderColor = st.eclipseType !== 'none' ? 'var(--warning)' : 'var(--border-strong)';
    els.eclipseBadge.style.color = st.eclipseType !== 'none' ? 'var(--warning)' : 'var(--muted)';

    if (els.phaseStrip) {
      els.phaseStrip.querySelectorAll('.phase-card').forEach((card) => {
        card.classList.toggle('active', Number(card.dataset.phaseId) === st.phaseIdx);
      });
    }
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    [
      { canvas: sideCanvas, wrap: document.getElementById('ec-sideWrap'), h: 225 },
      { canvas: topCanvas, wrap: document.getElementById('ec-topWrap'), h: 235 },
      { canvas: skyCanvas, wrap: document.getElementById('ec-skyWrap'), h: 195 }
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
    if (playing && !draggingTop) {
      const adv = dt * daysPerSec;
      lunarDay = (lunarDay + adv) % SYNODIC_MONTH;
      yearDay = (yearDay + adv) % YEAR_DAYS;
      render();
    }
  }

  function init() {
    sideCanvas = document.getElementById('ec-sideCanvas');
    topCanvas = document.getElementById('ec-topCanvas');
    skyCanvas = document.getElementById('ec-skyCanvas');
    sideCtx = sideCanvas.getContext('2d');
    topCtx = topCanvas.getContext('2d');
    skyCtx = skyCanvas.getContext('2d');

    els = {
      togglePlay: document.getElementById('ec-togglePlay'),
      toggleTilt: document.getElementById('ec-toggleTilt'),
      toggleSync: document.getElementById('ec-toggleSync'),
      toggleSideMode: document.getElementById('ec-toggleSideMode'),
      toggleHemi: document.getElementById('ec-toggleHemi'),
      lunarSlider: document.getElementById('ec-lunarSlider'),
      yearSlider: document.getElementById('ec-yearSlider'),
      speedSlider: document.getElementById('ec-speedSlider'),
      lunarDayVal: document.getElementById('ec-lunarDayVal'),
      yearDayVal: document.getElementById('ec-yearDayVal'),
      speedVal: document.getElementById('ec-speedVal'),
      eclipseBadge: document.getElementById('ec-eclipseBadge'),
      seasonBadge: document.getElementById('ec-seasonBadge'),
      illumReadout: document.getElementById('ec-illumReadout'),
      phaseTitle: document.getElementById('ec-phaseTitle'),
      phaseDesc: document.getElementById('ec-phaseDesc'),
      waxWaneTag: document.getElementById('ec-waxWaneTag'),
      waxWaneHint: document.getElementById('ec-waxWaneHint'),
      shapeTag: document.getElementById('ec-shapeTag'),
      shapeHint: document.getElementById('ec-shapeHint'),
      phaseStrip: document.getElementById('ec-phaseStrip'),
      hemiLegend: document.getElementById('ec-hemiLegend')
    };

    els.togglePlay.addEventListener('click', () => { playing = !playing; els.togglePlay.textContent = playing ? 'Pause' : 'Play'; });
    els.toggleTilt.addEventListener('click', () => { tiltEnabled = !tiltEnabled; els.toggleTilt.textContent = tiltEnabled ? 'Orbit Tilt: 5.14° (Real)' : 'Orbit Tilt: 0° (Flat)'; render(); });
    if (els.toggleSync) els.toggleSync.addEventListener('click', () => { syncMarker = !syncMarker; els.toggleSync.textContent = syncMarker ? 'Near-Side Marker: On' : 'Near-Side Marker: Off'; render(); });
    els.toggleSideMode.addEventListener('click', () => { sideViewMode = sideViewMode === 'orbit3d' ? 'follow' : 'orbit3d'; els.toggleSideMode.textContent = sideViewMode === 'orbit3d' ? 'View: Shadow Close-Up' : 'View: 3D Sun Orbit'; render(); });
    els.toggleHemi.addEventListener('click', () => {
      southernHemi = !southernHemi;
      els.toggleHemi.textContent = southernHemi ? 'S. Hem' : 'N. Hem';
      if (els.hemiLegend) els.hemiLegend.textContent = southernHemi ? 'Waxing = growing (lit on left in S. Hemisphere) • Waning = shrinking (lit on right)' : 'Waxing = growing (lit on right in N. Hemisphere) • Waning = shrinking (lit on left)';
      if (els.phaseStrip) buildPhaseStrip();
      render();
    });

    els.lunarSlider.addEventListener('input', () => { playing = false; els.togglePlay.textContent = 'Play'; lunarDay = Number(els.lunarSlider.value); render(); });
    els.yearSlider.addEventListener('input', () => { playing = false; els.togglePlay.textContent = 'Play'; yearDay = Number(els.yearSlider.value); render(); });
    els.speedSlider.addEventListener('input', () => { daysPerSec = Number(els.speedSlider.value); els.speedVal.textContent = `${daysPerSec.toFixed(1)} d/s`; });

    document.querySelectorAll('[data-ec-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playing = false; els.togglePlay.textContent = 'Play';
        const p = btn.dataset.ecPreset;
        if (p === 'solar') { yearDay = 0; lunarDay = 0; }
        else if (p === 'lunar') { yearDay = 0; lunarDay = SYNODIC_MONTH / 2; }
        else if (p === 'new-miss') { yearDay = YEAR_DAYS / 4; lunarDay = 0; }
        else if (p === 'full-miss') { yearDay = YEAR_DAYS / 4; lunarDay = SYNODIC_MONTH / 2; }
        render();
      });
    });

    const getTopAngle = (e) => {
      const r = topCanvas.getBoundingClientRect();
      return Math.atan2(e.clientY - r.top - r.height * 0.52, e.clientX - r.left - r.width * 0.5);
    };
    topCanvas.addEventListener('pointerdown', (e) => { draggingTop = true; lastDragAngle = getTopAngle(e); topCanvas.setPointerCapture(e.pointerId); });
    topCanvas.addEventListener('pointermove', (e) => {
      if (!draggingTop) return;
      const a = getTopAngle(e);
      let d = a - lastDragAngle;
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      lastDragAngle = a;
      const dd = -(d / (Math.PI * 2)) * YEAR_DAYS;
      yearDay = (((yearDay + dd) % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS;
      lunarDay = (((lunarDay + dd) % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
      render();
    });
    topCanvas.addEventListener('pointerup', () => { draggingTop = false; });
    topCanvas.addEventListener('pointercancel', () => { draggingTop = false; });

    if (els.phaseStrip) buildPhaseStrip();
  }

  return { init, resize, tick, render };
})();
