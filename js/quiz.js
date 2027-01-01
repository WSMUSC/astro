window.AstroModules = window.AstroModules || {};

window.AstroModules.quiz = (() => {
  const CARDS = [
    // 22.1 Early Astronomy
    { cat: '22.1', q: 'Who deduced Earth is round because it casts a curved shadow on the Moon?', a: 'Aristotle' },
    { cat: '22.1', q: 'Who first measured Earth\'s circumference (~50 × distance between two cities, 7° shadow angle)?', a: 'Eratosthenes' },
    { cat: '22.1', q: 'Who proposed the FIRST Sun-centred (heliocentric) model?', a: 'Aristarchus' },
    { cat: '22.1', q: 'Who catalogued ~850 stars into 6 brightness groups and predicted eclipses?', a: 'Hipparchus' },
    { cat: '22.1', q: 'Who created the Earth-centred (geocentric) model that predicted retrograde motion?', a: 'Ptolemy' },
    { cat: '22.1', q: 'Why were Copernicus\'s heliocentric predictions still slightly wrong?', a: 'He still used circular orbits instead of ellipses.' },
    { cat: '22.1', q: 'Whose precise pre-telescope Mars observations did Kepler use to discover his three laws?', a: 'Tycho Brahe' },
    { cat: '22.1', q: 'What are Kepler\'s three laws of planetary motion?', a: '1) Orbits are ellipses with the Sun at one focus. 2) Equal areas in equal times (faster near Sun). 3) T² = d³ (years & AU).' },
    { cat: '22.1', q: 'What did Galileo\'s observation of Jupiter\'s 4 moons and the Phases of Venus prove?', a: 'Not everything orbits Earth (Jupiter\'s moons), and Venus orbits the Sun (full set of phases).' },
    { cat: '22.1', q: 'According to Newton, what happens to gravity if distance triples (3×)?', a: 'It drops to 1/9 of the force (inverse-square law: 1/d²).' },
    { cat: '22.1', q: 'What is the difference between mass and weight?', a: 'Mass stays the same everywhere; weight (in N) = mass × g, so it changes with gravity.' },

    // 22.2–22.3 Earth, Moon and Sun
    { cat: '22.2', q: 'Rotation vs. Revolution vs. Precession?', a: 'Rotation = spin on axis (day/night). Revolution = orbit another body. Precession = 26,000-year wobble of Earth\'s axis.' },
    { cat: '22.2', q: 'Perihelion vs. Aphelion (and when do they happen)?', a: 'Perihelion = closest to the Sun (January). Aphelion = farthest from the Sun (July).' },
    { cat: '22.2', q: 'Perigee vs. Apogee?', a: 'Perigee = Moon closest to Earth. Apogee = Moon farthest from Earth.' },
    { cat: '22.2', q: 'Solar day vs. Sidereal day?', a: 'Solar day = noon to noon (24 h). Sidereal day = one 360° turn relative to stars (23 h 56 m 4 s).' },
    { cat: '22.2', q: 'Synodic month vs. Sidereal month?', a: 'Synodic month = New Moon to New Moon (29½ days). Sidereal month = one true orbit around Earth (27⅓ days).' },
    { cat: '22.2', q: 'Umbra vs. Penumbra in an eclipse?', a: 'Umbra = dark inner shadow (causes a total eclipse). Penumbra = lighter outer shadow (causes a partial eclipse).' },
    { cat: '22.2', q: 'Highlands vs. Maria vs. Regolith on the Moon?', a: 'Highlands = light, heavily cratered, oldest. Maria = dark smooth basalt lava, younger. Regolith = grey dust & broken rock.' },
    { cat: '22.2', q: 'How did the Moon form, and how did Apollo study its interior?', a: 'A Mars-sized body hit Earth and debris formed the Moon. Apollo crashed used rocket stages into the Moon while seismometers measured the shaking.' },

    // Ch. 23 Planets, Moons & Small Bodies
    { cat: '23', q: 'Compare Terrestrial (inner) vs. Jovian (outer) planets.', a: 'Terrestrial (Mercury–Mars): small, rocky/metal, high density (~5× water), slow spin, thin/no atmosphere, few moons, no rings. Jovian (Jupiter–Neptune): huge, gas/ice, low density (~1.5× water), fast spin, thick atmosphere, many moons & rings.' },
    { cat: '23', q: 'Which planet is less dense than water (0.7 g/cm³) and has the moon Titan?', a: 'Saturn (Titan is bigger than Mercury and has a dense atmosphere).' },
    { cat: '23', q: 'Which planet rotates on its side, and which has winds >1000 km/h and retrograde moon Triton?', a: 'Uranus rotates on its side; Neptune has >1000 km/h winds and captured retrograde moon Triton.' },
    { cat: '23', q: 'Meteoroid vs. Meteor vs. Meteorite?', a: 'Meteoroid = particle in space. Meteor = streak of light burning in the atmosphere. Meteorite = piece that reaches the ground.' },
    { cat: '23', q: 'Kuiper Belt vs. Oort Cloud?', a: 'Kuiper Belt = beyond Neptune near the planets\' plane (short-period comets like Halley, 76 y). Oort Cloud = sphere around the whole solar system (long-period comets).' },
    { cat: '23', q: 'Which way does a comet\'s tail point, and why are there two tails?', a: 'Always AWAY from the Sun. Radiation pressure pushes the dust tail; solar wind pushes the ionized gas tail.' },
    { cat: '23', q: 'Name the 5 steps of Nebular Theory.', a: '1) Nebula rotates & shrinks → 2) Spins faster & flattens into a disk → 3) Sun forms at center → 4) Accretion into planetesimals → 5) Planetesimals grow into planets.' },

    // Explain Why...
    { cat: 'why', q: 'Explain why we have seasons.', a: 'Because Earth\'s axis is tilted 23.5° (changing sunlight angle and daylight hours), NOT because of distance from the Sun.' },
    { cat: 'why', q: 'Explain why there is no eclipse every month.', a: 'Because the Moon\'s orbit is tilted about 5° to Earth\'s orbital plane, so at most New and Full Moons the shadows miss.' },
    { cat: 'why', q: 'Explain why we always see the same side of the Moon.', a: 'Because the Moon rotates on its axis and revolves around Earth in the exact same time (27⅓ days).' },
    { cat: 'why', q: 'Explain why Venus is hotter than Mercury.', a: 'Venus\'s thick CO₂ atmosphere traps heat (runaway greenhouse effect), whereas Mercury has almost no atmosphere to hold heat.' },
    { cat: 'why', q: 'Explain why inner planets are rocky while Jovian planets kept thick atmospheres.', a: 'Near the Sun it was too hot for ices, so only metals and silicates solidified. Outer Jovian planets had strong gravity (high escape velocity) and cold temperatures so gases couldn\'t escape.' },
    { cat: 'why', q: 'Explain why Jupiter\'s moon Io has active volcanoes.', a: 'Gravitational tidal pulling from Jupiter and its other moons flexes Io, generating internal heat.' }
  ];

  let mode = 'flash'; // 'flash' | 'quiz'
  let cat = 'all';
  let deck = [...CARDS];
  let idx = 0;
  let revealed = false;
  const mastered = new Set();

  // Quiz state
  let quizSet = [];
  let qIdx = 0;
  let score = 0;
  let answered = false;

  let els = {};

  function filteredCards() {
    return cat === 'all' ? [...CARDS] : CARDS.filter((c) => c.cat === cat);
  }

  function shuffleArr(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function renderFlash() {
    if (deck.length === 0) deck = filteredCards();
    const card = deck[idx % deck.length];
    els.flashCounter.textContent = `Card ${(idx % deck.length) + 1} / ${deck.length}`;
    const catNames = { '22.1': '22.1 Early Astronomy', '22.2': '22.2–22.3 Earth, Moon & Sun', '23': 'Ch. 23 Planets & Comets', 'why': 'Explain Why…' };
    els.flashCat.textContent = catNames[card.cat] || card.cat;
    els.cardFront.textContent = card.q;
    els.cardBack.textContent = card.a;
    els.cardBack.classList.toggle('hidden', !revealed);
    els.flipHint.textContent = revealed ? 'Click to hide answer' : 'Click or press Space to reveal answer (← / → to navigate)';
    els.reveal.textContent = revealed ? 'Hide Answer' : 'Reveal Answer';
    const isMastered = mastered.has(card.q);
    els.gotIt.textContent = isMastered ? 'Mastered ✓' : 'Got It ✓';
    els.gotIt.classList.toggle('active-chip', isMastered);
    els.masteredBadge.textContent = `Mastered: ${mastered.size} / ${CARDS.length}`;
  }

  function startQuiz() {
    const pool = filteredCards();
    quizSet = shuffleArr(pool).slice(0, Math.min(10, pool.length));
    qIdx = 0;
    score = 0;
    answered = false;
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    if (qIdx >= quizSet.length) {
      els.quizProgress.textContent = 'Quiz Complete!';
      els.quizScore.textContent = `Final Score: ${score} / ${quizSet.length}`;
      els.questionText.textContent = `You scored ${score} out of ${quizSet.length} (${Math.round((score / quizSet.length) * 100)}%)!`;
      els.options.innerHTML = '';
      els.feedback.classList.add('hidden');
      els.nextQ.classList.add('hidden');
      return;
    }

    answered = false;
    const item = quizSet[qIdx];
    els.quizProgress.textContent = `Question ${qIdx + 1} / ${quizSet.length}`;
    els.quizScore.textContent = `Score: ${score}`;
    els.questionText.textContent = item.q;
    els.feedback.classList.add('hidden');
    els.nextQ.classList.add('hidden');

    // Pick 3 distractors from CARDS
    const distractors = shuffleArr(CARDS.filter((c) => c.a !== item.a)).slice(0, 3).map((c) => c.a);
    const choices = shuffleArr([item.a, ...distractors]);

    els.options.innerHTML = '';
    choices.forEach((choice) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quiz-opt';
      btn.textContent = choice;
      btn.addEventListener('click', () => {
        if (answered) return;
        answered = true;
        const correct = choice === item.a;
        if (correct) score++;
        els.quizScore.textContent = `Score: ${score}`;
        els.options.querySelectorAll('.quiz-opt').forEach((b) => {
          b.disabled = true;
          if (b.textContent === item.a) b.classList.add('correct');
          else if (b === btn && !correct) b.classList.add('wrong');
        });
        els.feedback.textContent = correct ? 'Correct!' : `Answer: ${item.a}`;
        els.feedback.classList.remove('hidden');
        els.nextQ.classList.remove('hidden');
      });
      els.options.appendChild(btn);
    });
  }

  function setMode(next) {
    mode = next;
    els.modeFlash.className = mode === 'flash' ? 'btn btn-primary' : 'btn btn-secondary';
    els.modeQuiz.className = mode === 'quiz' ? 'btn btn-primary' : 'btn btn-secondary';
    els.flashView.classList.toggle('hidden', mode !== 'flash');
    els.quizView.classList.toggle('hidden', mode !== 'quiz');
    if (mode === 'quiz') startQuiz();
    else renderFlash();
  }

  function init() {
    els = {
      modeFlash: document.getElementById('qz-modeFlash'),
      modeQuiz: document.getElementById('qz-modeQuiz'),
      flashView: document.getElementById('qz-flashView'),
      quizView: document.getElementById('qz-quizView'),
      flashCounter: document.getElementById('qz-flashCounter'),
      masteredBadge: document.getElementById('qz-masteredBadge'),
      flashCat: document.getElementById('qz-flashCat'),
      cardBox: document.getElementById('qz-cardBox'),
      cardFront: document.getElementById('qz-cardFront'),
      cardBack: document.getElementById('qz-cardBack'),
      flipHint: document.getElementById('qz-flipHint'),
      prev: document.getElementById('qz-prev'),
      next: document.getElementById('qz-next'),
      reveal: document.getElementById('qz-reveal'),
      gotIt: document.getElementById('qz-gotIt'),
      shuffle: document.getElementById('qz-shuffle'),
      quizProgress: document.getElementById('qz-quizProgress'),
      quizScore: document.getElementById('qz-quizScore'),
      questionText: document.getElementById('qz-questionText'),
      options: document.getElementById('qz-options'),
      feedback: document.getElementById('qz-feedback'),
      nextQ: document.getElementById('qz-nextQ'),
      restartQ: document.getElementById('qz-restartQ')
    };

    els.modeFlash.addEventListener('click', () => setMode('flash'));
    els.modeQuiz.addEventListener('click', () => setMode('quiz'));

    document.querySelectorAll('[data-qz-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        cat = btn.dataset.qzCat;
        document.querySelectorAll('[data-qz-cat]').forEach((b) => b.classList.toggle('active-chip', b === btn));
        deck = filteredCards();
        idx = 0;
        revealed = false;
        if (mode === 'quiz') startQuiz();
        else renderFlash();
      });
    });

    const toggleReveal = () => { revealed = !revealed; renderFlash(); };
    els.cardBox.addEventListener('click', toggleReveal);
    els.cardBox.addEventListener('keydown', (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); toggleReveal(); } });
    els.reveal.addEventListener('click', toggleReveal);
    els.gotIt.addEventListener('click', () => {
      const card = deck[idx % deck.length];
      if (mastered.has(card.q)) mastered.delete(card.q);
      else {
        mastered.add(card.q);
        idx = (idx + 1) % deck.length;
        revealed = false;
      }
      renderFlash();
    });
    els.prev.addEventListener('click', () => { idx = (idx - 1 + deck.length) % deck.length; revealed = false; renderFlash(); });
    els.next.addEventListener('click', () => { idx = (idx + 1) % deck.length; revealed = false; renderFlash(); });
    els.shuffle.addEventListener('click', () => { deck = shuffleArr(filteredCards()); idx = 0; revealed = false; renderFlash(); });

    document.addEventListener('keydown', (e) => {
      const quizPanel = document.getElementById('tab-quiz');
      if (!quizPanel || !quizPanel.classList.contains('active') || mode !== 'flash') return;
      if (e.code === 'ArrowRight') { idx = (idx + 1) % deck.length; revealed = false; renderFlash(); }
      else if (e.code === 'ArrowLeft') { idx = (idx - 1 + deck.length) % deck.length; revealed = false; renderFlash(); }
    });

    els.nextQ.addEventListener('click', () => { qIdx++; renderQuizQuestion(); });
    els.restartQ.addEventListener('click', startQuiz);

    renderFlash();
  }

  return { init, resize: () => {}, tick: () => {}, render: renderFlash };
})();
