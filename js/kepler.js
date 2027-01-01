window.AstroModules = window.AstroModules || {};

window.AstroModules.kepler = (() => {
  let e = 0.55;
  let dAU = 1.52;
  let meanAnomaly = 0;
  let playing = true;
  let canvas, ctx;
  let els = {};

  function solveKepler(M, ecc) {
    let E = M;
    for (let i = 0; i < 6; i++) E = E - (E - ecc * Math.sin(E) - M) / (1 - ecc * Math.cos(E));
    return E;
  }

  function getColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return {
      bg: isLight ? '#f8fafc' : '#060a13',
      fg: isLight ? '#0f172a' : '#f1f5f9',
      muted: isLight ? '#64748b' : '#94a3b8',
      orbit: isLight ? 'rgba(30,41,59,0.34)' : 'rgba(148,163,184,0.35)',
      sun: '#f59e0b',
      sunCore: '#fef08a',
      planet: '#38bdf8',
      wedge1: isLight ? 'rgba(37,99,235,0.22)' : 'rgba(56,189,248,0.25)',
      wedge2: isLight ? 'rgba(245,158,11,0.22)' : 'rgba(251,191,36,0.24)'
    };
  }

  function render() {
    const c = getColors();
    const w = canvas.clientWidth || 520;
    const h = canvas.clientHeight || 300;
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, w, h);

    const a = Math.min(w * 0.39, 195);
    const b = a * Math.sqrt(1 - e * e);
    const focusOffset = a * e;
    const cx = w * 0.5;
    const cy = h * 0.52;
    const sunX = cx + focusOffset; // Sun at right focus -> Perihelion on right, Aphelion on left

    function posForM(M) {
      const E = solveKepler(M, e);
      return { x: cx + a * Math.cos(E), y: cy - b * Math.sin(E), E };
    }

    // Draw two Equal-Area wedges (same delta-M = 0.55 rad): one near Perihelion (M=0), one near Aphelion (M=PI)
    const dM = 0.52;
    [
      { start: -dM / 2, color: c.wedge2, label: 'Equal Area (Fast)' },
      { start: Math.PI - dM / 2, color: c.wedge1, label: 'Equal Area (Slow)' }
    ].forEach((wd) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sunX, cy);
      for (let i = 0; i <= 20; i++) {
        const pt = posForM(wd.start + (i / 20) * dM);
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.fillStyle = wd.color;
      ctx.fill();
      ctx.restore();
    });

    // Orbit ellipse
    ctx.save();
    ctx.strokeStyle = c.orbit;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy, a, b, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Empty second focus marker + labels
    if (e > 0.05) {
      ctx.fillStyle = c.muted;
      ctx.beginPath(); ctx.arc(cx - focusOffset, cy, 3, 0, Math.PI * 2); ctx.fill();
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Focus 2 (empty)', cx - focusOffset, cy + 16);
    }

    // Sun at Focus 1
    const sg = ctx.createRadialGradient(sunX - 3, cy - 3, 2, sunX, cy, 16);
    sg.addColorStop(0, c.sunCore); sg.addColorStop(1, c.sun);
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(sunX, cy, 15, 0, Math.PI * 2); ctx.fill();
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = c.muted;
    ctx.textAlign = 'center';
    ctx.fillText('Focus 1 (Sun)', sunX, cy + 28);

    // Planet & radius vector
    const pt = posForM(meanAnomaly);
    ctx.save();
    ctx.strokeStyle = c.muted;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(sunX, cy); ctx.lineTo(pt.x, pt.y); ctx.stroke();
    ctx.restore();

    ctx.fillStyle = c.planet;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, 7.5, 0, Math.PI * 2); ctx.fill();

    // Relative speed from vis-viva: v ~ sqrt(2/r - 1)
    const rNorm = 1 - e * Math.cos(pt.E);
    const relSpeed = Math.sqrt(Math.max(0.1, 2 / rNorm - 1));
    els.speedBadge.textContent = `Speed: ${relSpeed.toFixed(2)}×`;

    // Labels
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = c.muted;
    ctx.textAlign = 'left';
    ctx.fillText('Blue & Gold wedges = Same time Δt → Equal Area!', 12, 20);
    ctx.fillText('Aphelion (Slow)', cx - a + 4, h - 12);
    ctx.textAlign = 'right';
    ctx.fillText('Perihelion (Fast)', cx + a - 4, h - 12);

    // Update 3rd law & sliders
    els.eccVal.textContent = `e = ${e.toFixed(2)}`;
    els.auVal.textContent = `d = ${dAU.toFixed(2)} AU`;
    const d3 = Math.pow(dAU, 3);
    const T = Math.sqrt(d3);
    els.eqLine.textContent = `d = ${dAU.toFixed(2)} AU → d³ = ${d3.toFixed(2)}`;
    els.tLine.textContent = `T = √d³ = ${T.toFixed(2)} Earth years`;
  }

  function updateGravity() {
    const mult = Number(els.gravDist.value);
    const frac = 1 / (mult * mult);
    els.gravDistVal.textContent = `${mult}× distance`;
    els.gravBar.style.width = `${(frac * 100).toFixed(1)}%`;
    els.gravText.textContent = `Force = 1 / ${(mult * mult).toFixed(mult % 1 === 0 ? 0 : 2)} = ${(frac * 100).toFixed(1)}%`;
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const wrap = document.getElementById('kp-wrap');
    const w = Math.max(240, Math.floor(wrap.getBoundingClientRect().width));
    const h = 300;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
  }

  function tick(dt) {
    if (playing) {
      meanAnomaly = (meanAnomaly + dt * 1.15) % (Math.PI * 2);
      render();
    }
  }

  function init() {
    canvas = document.getElementById('kp-canvas');
    ctx = canvas.getContext('2d');
    els = {
      togglePlay: document.getElementById('kp-togglePlay'),
      eccSlider: document.getElementById('kp-eccSlider'),
      eccVal: document.getElementById('kp-eccVal'),
      auSlider: document.getElementById('kp-auSlider'),
      auVal: document.getElementById('kp-auVal'),
      speedBadge: document.getElementById('kp-speedBadge'),
      eqLine: document.getElementById('kp-eqLine'),
      tLine: document.getElementById('kp-tLine'),
      gravDist: document.getElementById('kp-gravDist'),
      gravDistVal: document.getElementById('kp-gravDistVal'),
      gravBar: document.getElementById('kp-gravBar'),
      gravText: document.getElementById('kp-gravText')
    };

    els.togglePlay.addEventListener('click', () => { playing = !playing; els.togglePlay.textContent = playing ? 'Pause' : 'Play'; });
    els.eccSlider.addEventListener('input', () => { e = Number(els.eccSlider.value); render(); });
    els.auSlider.addEventListener('input', () => { dAU = Number(els.auSlider.value); render(); });
    els.gravDist.addEventListener('input', updateGravity);

    document.querySelectorAll('[data-kp-e]').forEach((btn) => {
      btn.addEventListener('click', () => {
        e = Number(btn.dataset.kpE);
        dAU = Number(btn.dataset.kpD);
        els.eccSlider.value = e;
        els.auSlider.value = dAU;
        render();
      });
    });

    document.querySelectorAll('[data-kp-planet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        dAU = Number(btn.dataset.kpPlanet);
        els.auSlider.value = dAU;
        render();
      });
    });

    updateGravity();
  }

  return { init, resize, tick, render };
})();
