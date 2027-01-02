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

  const MATCH_SETS = {
    astronomers: [
      { term: 'Aristotle', def: 'Earth is round (casts a curved shadow on the Moon)' },
      { term: 'Eratosthenes', def: 'Measured Earth\'s size from 7° shadow angles' },
      { term: 'Aristarchus', def: 'First Sun-centred (heliocentric) model' },
      { term: 'Hipparchus', def: 'Catalogued ~850 stars in 6 brightness groups' },
      { term: 'Ptolemy', def: 'Geocentric model predicting retrograde motion' },
      { term: 'Copernicus', def: 'Sun at center, but still used circles' },
      { term: 'Tycho Brahe', def: 'Most precise pre-telescope Mars data' },
      { term: 'Kepler', def: 'Three laws of elliptical planetary motion' },
      { term: 'Galileo', def: 'Telescope: 4 moons of Jupiter & Phases of Venus' },
      { term: 'Newton', def: 'Law of universal gravitation (1/d²)' }
    ],
    mixed: [
      { term: 'Rotation', def: 'Spin on an axis → day and night' },
      { term: 'Revolution', def: 'Orbit around another body' },
      { term: 'Precession', def: 'Slow 26,000-year wobble of Earth\'s axis' },
      { term: 'Perihelion', def: 'Earth closest to the Sun (January)' },
      { term: 'Aphelion', def: 'Earth farthest from the Sun (July)' },
      { term: 'Perigee', def: 'Moon closest to Earth' },
      { term: 'Apogee', def: 'Moon farthest from Earth' },
      { term: 'Solar Day', def: 'Noon to noon (24 h)' },
      { term: 'Sidereal Day', def: 'One 360° turn vs. stars (23 h 56 m 4 s)' },
      { term: 'Meteoroid', def: 'Small solid particle in space' },
      { term: 'Meteor', def: 'Streak of light burning in the atmosphere' },
      { term: 'Meteorite', def: 'Piece that reaches the ground' }
    ]
  };

  let mode = 'flash'; // 'flash' | 'quiz' | 'match'
  let cat = 'all';
  let deck = [...CARDS];
  let idx = 0;
  let revealed = false;
  const mastered = new Set();

  // Match game state
  let matchTopic = 'astronomers';
  let matchPairs = [];
  let selectedTerm = null;
  let selectedDef = null;
  let matchedSet = new Set();
  let matchMistakes = 0;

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

  function startMatch() {
    const pool = MATCH_SETS[matchTopic] || MATCH_SETS.astronomers;
    matchPairs = shuffleArr(pool).slice(0, 6);
    selectedTerm = null;
    selectedDef = null;
    matchedSet = new Set();
    matchMistakes = 0;
    renderMatch();
  }

  function renderMatch() {
    els.matchProgress.textContent = `Matched: ${matchedSet.size} / ${matchPairs.length}`;
    els.matchMistakes.textContent = `Mistakes: ${matchMistakes}`;

    if (!els.matchTerms.dataset.roundId || els.matchTerms.dataset.roundId !== matchPairs.map((p) => p.term).join('|')) {
      els.matchTerms.dataset.roundId = matchPairs.map((p) => p.term).join('|');
      const termsShuf = shuffleArr(matchPairs);
      const defsShuf = shuffleArr(matchPairs);

      els.matchTerms.innerHTML = '';
      termsShuf.forEach((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'quiz-opt match-btn';
        b.dataset.term = p.term;
        b.textContent = p.term;
        b.addEventListener('click', () => onPickMatch('term', p.term));
        els.matchTerms.appendChild(b);
      });

      els.matchDefs.innerHTML = '';
      defsShuf.forEach((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'quiz-opt match-btn';
        b.dataset.term = p.term;
        b.textContent = p.def;
        b.addEventListener('click', () => onPickMatch('def', p.term));
        els.matchDefs.appendChild(b);
      });
    }

    els.matchTerms.querySelectorAll('.match-btn').forEach((b) => {
      const done = matchedSet.has(b.dataset.term);
      b.disabled = done;
      b.classList.toggle('correct', done);
      b.classList.toggle('active-chip', !done && selectedTerm === b.dataset.term);
    });
    els.matchDefs.querySelectorAll('.match-btn').forEach((b) => {
      const done = matchedSet.has(b.dataset.term);
      b.disabled = done;
      b.classList.toggle('correct', done);
      b.classList.toggle('active-chip', !done && selectedDef === b.dataset.term);
    });

    if (matchedSet.size === matchPairs.length && matchPairs.length > 0) {
      els.matchFeedback.textContent = `Round complete! All ${matchPairs.length} matched with ${matchMistakes} mistake${matchMistakes === 1 ? '' : 's'}. Click "New Round" to play again!`;
    } else {
      els.matchFeedback.textContent = 'Click a term on the left, then click its matching description on the right.';
    }
  }

  function onPickMatch(side, key) {
    if (matchedSet.has(key)) return;
    if (side === 'term') selectedTerm = key;
    else selectedDef = key;

    if (selectedTerm && selectedDef) {
      if (selectedTerm === selectedDef) {
        matchedSet.add(selectedTerm);
        selectedTerm = null;
        selectedDef = null;
      } else {
        matchMistakes++;
        const wrongT = selectedTerm, wrongD = selectedDef;
        selectedTerm = null;
        selectedDef = null;
        els.matchFeedback.textContent = `Not a match — try again!`;
        els.matchTerms.querySelector(`[data-term="${CSS.escape(wrongT)}"]`)?.classList.add('wrong');
        els.matchDefs.querySelector(`[data-term="${CSS.escape(wrongD)}"]`)?.classList.add('wrong');
        setTimeout(() => {
          els.matchTerms.querySelectorAll('.wrong').forEach((el) => el.classList.remove('wrong'));
          els.matchDefs.querySelectorAll('.wrong').forEach((el) => el.classList.remove('wrong'));
        }, 420);
      }
    }
    renderMatch();
  }

  function setMode(next) {
    mode = next;
    els.modeFlash.className = mode === 'flash' ? 'btn btn-primary' : 'btn btn-secondary';
    els.modeQuiz.className = mode === 'quiz' ? 'btn btn-primary' : 'btn btn-secondary';
    if (els.modeMatch) els.modeMatch.className = mode === 'match' ? 'btn btn-primary' : 'btn btn-secondary';
    els.flashView.classList.toggle('hidden', mode !== 'flash');
    els.quizView.classList.toggle('hidden', mode !== 'quiz');
    if (els.matchView) els.matchView.classList.toggle('hidden', mode !== 'match');
    if (mode === 'quiz') startQuiz();
    else if (mode === 'match') startMatch();
    else renderFlash();
  }

  function init() {
    els = {
      modeFlash: document.getElementById('qz-modeFlash'),
      modeQuiz: document.getElementById('qz-modeQuiz'),
      modeMatch: document.getElementById('qz-modeMatch'),
      flashView: document.getElementById('qz-flashView'),
      quizView: document.getElementById('qz-quizView'),
      matchView: document.getElementById('qz-matchView'),
      matchProgress: document.getElementById('qz-matchProgress'),
      matchMistakes: document.getElementById('qz-matchMistakes'),
      matchTerms: document.getElementById('qz-matchTerms'),
      matchDefs: document.getElementById('qz-matchDefs'),
      matchFeedback: document.getElementById('qz-matchFeedback'),
      matchRestart: document.getElementById('qz-matchRestart'),
      matchAstro: document.getElementById('qz-matchAstro'),
      matchMixed: document.getElementById('qz-matchMixed'),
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
    if (els.modeMatch) els.modeMatch.addEventListener('click', () => setMode('match'));
    if (els.matchRestart) els.matchRestart.addEventListener('click', startMatch);
    if (els.matchAstro && els.matchMixed) {
      els.matchAstro.addEventListener('click', () => {
        matchTopic = 'astronomers';
        els.matchAstro.classList.add('active-chip');
        els.matchMixed.classList.remove('active-chip');
        startMatch();
      });
      els.matchMixed.addEventListener('click', () => {
        matchTopic = 'mixed';
        els.matchMixed.classList.add('active-chip');
        els.matchAstro.classList.remove('active-chip');
        startMatch();
      });
    }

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
