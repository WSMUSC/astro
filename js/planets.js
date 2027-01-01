window.AstroModules = window.AstroModules || {};

window.AstroModules.planets = (() => {
  const PLANETS = [
    { name: 'Mercury', group: 'terrestrial', color: '#94a3b8', size: 14, au: '0.39 AU', period: '88 d', rot: '59 d', density: '5.4 g/cm³', moons: '0', facts: 'Smallest rocky planet; heavily cratered; biggest temperature range (−173 to 427 °C); almost no atmosphere.' },
    { name: 'Venus', group: 'terrestrial', color: '#fbbf24', size: 20, au: '0.72 AU', period: '225 d', rot: '244 d', density: '5.2 g/cm³', moons: '0', facts: '"Earth\'s twin" in size; hottest planet (475 °C) because its thick 97% CO₂ atmosphere traps heat; thick clouds; volcanic plains.' },
    { name: 'Earth', group: 'terrestrial', color: '#3b82f6', size: 21, au: '1.00 AU', period: '365.25 d', rot: '23 h 56 m', density: '5.5 g/cm³', moons: '1', facts: 'Liquid water, life, oxygen-rich atmosphere, active volcanism, and one large Moon.' },
    { name: 'Mars', group: 'terrestrial', color: '#ef4444', size: 17, au: '1.52 AU', period: '687 d', rot: '24 h 37 m', density: '3.9 g/cm³', moons: '2', facts: 'Red planet; thin CO₂ air; dust storms; polar caps; Olympus Mons (largest volcano) & Valles Marineris (canyon); stream channels & evaporite minerals show past water.' },
    { name: 'Jupiter', group: 'jovian', color: '#f97316', size: 36, au: '5.20 AU', period: '12 y', rot: '9 h 50 m', density: '1.3 g/cm³', moons: '63†', facts: 'Largest planet (2½× mass of all others combined); Great Red Spot storm; thin rings. Galilean moons: Io (active volcanoes from tidal flexing), Europa (icy lines), Ganymede (largest moon), Callisto (cratered).' },
    { name: 'Saturn', group: 'jovian', color: '#eab308', size: 32, au: '9.54 AU', period: '29.5 y', rot: '10 h 14 m', density: '0.7 g/cm³', moons: '31†', facts: 'Biggest ring system; density less than water (0.7 g/cm³). Largest moon Titan is bigger than Mercury and has a dense atmosphere.' },
    { name: 'Uranus', group: 'jovian', color: '#38bdf8', size: 26, au: '19.18 AU', period: '84 y', rot: '17 h 14 m', density: '1.2 g/cm³', moons: '25†', facts: 'Rotates on its side (possibly from a giant impact); faint rings; thick H, He, methane atmosphere.' },
    { name: 'Neptune', group: 'jovian', color: '#2563eb', size: 26, au: '30.06 AU', period: '165 y', rot: '16 h 3 m', density: '1.7 g/cm³', moons: '13†', facts: 'Very windy (>1000 km/h); Great Dark Spot. Moon Triton has a retrograde orbit (probably captured) and active volcanism.' },
    { name: 'Pluto*', group: 'dwarf', color: '#cbd5e1', size: 12, au: '39.44 AU', period: '248 y', rot: '6.4 d', density: '1.8 g/cm³', moons: '1†', facts: 'Small and icy; sometimes crosses inside Neptune\'s orbit; moon Charon. (*Book counts as 9th planet; since 2006 classified as a dwarf planet.)' }
  ];

  let filter = 'all';
  let selectedIdx = 4; // Jupiter
  let cometM = 0;
  let playing = true;
  let canvas, ctx;
  let els = {};

  function solveKepler(M, ecc) {
    let E = M;
    for (let i = 0; i < 6; i++) E = E - (E - ecc * Math.sin(E) - M) / (1 - ecc * Math.cos(E));
    return E;
  }

  function renderComet() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const w = canvas.clientWidth || 440;
    const h = canvas.clientHeight || 240;
    ctx.fillStyle = isLight ? '#f8fafc' : '#060a13';
    ctx.fillRect(0, 0, w, h);

    const e = 0.72;
    const a = Math.min(w * 0.4, 175);
    const b = a * Math.sqrt(1 - e * e);
    const cx = w * 0.54;
    const cy = h * 0.52;
    const sunX = cx - a * e; // Sun at left focus

    // Stretched comet orbit
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = isLight ? 'rgba(30,41,59,0.28)' : 'rgba(148,163,184,0.3)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.ellipse(cx, cy, a, b, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Solar wind subtle rays radiating from Sun
    ctx.save();
    ctx.strokeStyle = 'rgba(251,191,36,0.28)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 8; i++) {
      const aRay = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(sunX + Math.cos(aRay) * 16, cy + Math.sin(aRay) * 16);
      ctx.lineTo(sunX + Math.cos(aRay) * 32, cy + Math.sin(aRay) * 32);
      ctx.stroke();
    }
    const sg = ctx.createRadialGradient(sunX, cy, 3, sunX, cy, 24);
    sg.addColorStop(0, '#fef08a');
    sg.addColorStop(0.55, '#f59e0b');
    sg.addColorStop(1, 'rgba(245,158,11,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(sunX, cy, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.arc(sunX, cy, 12, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Comet position (E = PI at Perihelion near left focus)
    const E = solveKepler(cometM, e);
    const px = cx - a * Math.cos(E);
    const py = cy - b * Math.sin(E);

    const dist = Math.hypot(px - sunX, py - cy);
    const minD = a * (1 - e);
    const maxD = a * (1 + e);
    // Tail length grows dramatically near Sun, fades when far away
    const prox = Math.max(0, 1 - (dist - minD) / (maxD - minD));
    const tailLen = 14 + Math.pow(prox, 1.3) * 86;

    const awayAng = Math.atan2(py - cy, px - sunX);
    // Tangent direction for slight lag on dust tail
    const E2 = solveKepler(cometM + 0.04, e);
    const vx = (cx - a * Math.cos(E2)) - px;
    const vy = (cy - b * Math.sin(E2)) - py;
    const behindVelAng = Math.atan2(-vy, -vx);

    // 1. Dust tail (warm yellowish, slightly curved/lagging behind orbit, pushed by radiation pressure)
    const dustAng = awayAng + Math.sin(behindVelAng - awayAng) * 0.22;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(dustAng);
    const dg = ctx.createLinearGradient(0, 0, tailLen * 0.9, 0);
    dg.addColorStop(0, 'rgba(253,224,71,0.55)');
    dg.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.lineTo(tailLen * 0.9, -11);
    ctx.lineTo(tailLen * 0.9, 11);
    ctx.lineTo(0, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 2. Ion (gas) tail (straight blue, directly away from Sun, pushed by solar wind)
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(awayAng);
    const ig = ctx.createLinearGradient(0, 0, tailLen, 0);
    ig.addColorStop(0, 'rgba(56,189,248,0.8)');
    ig.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.moveTo(0, -2.2);
    ctx.lineTo(tailLen, -5);
    ctx.lineTo(tailLen, 5);
    ctx.lineTo(0, 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Coma & Nucleus
    const coma = ctx.createRadialGradient(px, py, 1, px, py, 7 + prox * 5);
    coma.addColorStop(0, '#ffffff');
    coma.addColorStop(0.5, 'rgba(186,230,253,0.6)');
    coma.addColorStop(1, 'rgba(186,230,253,0)');
    ctx.fillStyle = coma;
    ctx.beginPath(); ctx.arc(px, py, 7 + prox * 5, 0, Math.PI * 2); ctx.fill();

    // Legend
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'left';
    ctx.fillText('— Ion (gas) tail (solar wind)', 12, 20);
    ctx.fillStyle = '#eab308';
    ctx.fillText('— Dust tail (radiation pressure)', 12, 37);
    ctx.fillStyle = isLight ? '#64748b' : '#94a3b8';
    ctx.textAlign = 'right';
    ctx.fillText('Tails always point away from Sun', w - 12, h - 12);
  }

  function renderPlanets() {
    els.grid.innerHTML = '';
    const visible = PLANETS.map((p, idx) => ({ ...p, idx })).filter((p) => filter === 'all' || p.group === filter);
    if (!visible.some((p) => p.idx === selectedIdx)) selectedIdx = visible[0].idx;

    visible.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `planet-tile${p.idx === selectedIdx ? ' active' : ''}`;
      btn.innerHTML = `
        <span class="planet-dot" style="width:${p.size}px;height:${p.size}px;background:${p.color};"></span>
        <span class="planet-name">${p.name}</span>
        <span class="planet-au mono">${p.au}</span>
      `;
      btn.addEventListener('click', () => { selectedIdx = p.idx; renderPlanets(); });
      els.grid.appendChild(btn);
    });

    const cur = PLANETS[selectedIdx];
    const groupLabel = cur.group === 'terrestrial' ? 'Terrestrial (Inner — small, rocky, high density, slow spin, few moons, no rings)' : cur.group === 'jovian' ? 'Jovian (Outer — huge, gas/ice, low density, fast spin, many moons & rings)' : 'Dwarf Planet (since 2006; small & icy)';
    els.detail.innerHTML = `
      <div class="panel-head">
        <div>
          <strong style="font-size: 1rem;">${cur.name}</strong>
          <span class="panel-sub" style="display:block;">${groupLabel}</span>
        </div>
      </div>
      <div class="planet-stats">
        <div class="stat-box"><span>Distance</span><strong class="mono">${cur.au}</strong></div>
        <div class="stat-box"><span>Orbit Period</span><strong class="mono">${cur.period}</strong></div>
        <div class="stat-box"><span>Rotation</span><strong class="mono">${cur.rot}</strong></div>
        <div class="stat-box"><span>Density</span><strong class="mono">${cur.density}</strong></div>
        <div class="stat-box"><span>Moons</span><strong class="mono">${cur.moons}</strong></div>
      </div>
      <p class="phase-desc" style="font-size: 13px; color: var(--fg);">${cur.facts}</p>
    `;
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const wrap = document.getElementById('cm-wrap');
    const w = Math.max(240, Math.floor(wrap.getBoundingClientRect().width));
    const h = 240;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderComet();
  }

  function tick(dt) {
    if (playing) {
      cometM = (cometM + dt * 0.95) % (Math.PI * 2);
      renderComet();
    }
  }

  function render() { renderComet(); renderPlanets(); }

  function init() {
    canvas = document.getElementById('cm-canvas');
    ctx = canvas.getContext('2d');
    els = {
      togglePlay: document.getElementById('cm-togglePlay'),
      grid: document.getElementById('pl-grid'),
      detail: document.getElementById('pl-detail')
    };

    els.togglePlay.addEventListener('click', () => { playing = !playing; els.togglePlay.textContent = playing ? 'Pause' : 'Play'; });
    document.querySelectorAll('[data-pl-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filter = btn.dataset.plFilter;
        document.querySelectorAll('[data-pl-filter]').forEach((b) => b.classList.toggle('active-chip', b === btn));
        renderPlanets();
      });
    });

    renderPlanets();
  }

  return { init, resize, tick, render };
})();
