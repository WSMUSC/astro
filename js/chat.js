(() => {
  const STORAGE_KEY = 'astro_gemini_api_key';
  const MODEL = 'gemini-2.5-flash';

  const TAB_SUGGESTIONS = {
    moonphases: ['Why do we see the same phase all night?', 'Waxing vs. waning & crescent vs. gibbous?', 'Why do we always see the same side of the Moon?'],
    eclipses: ['Why is there no eclipse every month?', 'What is the Line of Nodes?', 'Umbra vs. penumbra in eclipses?'],
    seasons: ['Why do we have seasons (not distance)?', 'What happens at solstices and equinoxes?', 'What is Earth\'s 26,000-year precession?'],
    days: ['Why is a solar day longer than a sidereal day?', 'Synodic month vs. sidereal month?', 'Perihelion vs. perigee?'],
    retrograde: ['What causes retrograde motion of Mars?', 'How did Galileo\'s Phases of Venus prove heliocentrism?', 'How did Eratosthenes measure Earth?'],
    kepler: ['Explain Kepler\'s 3 laws simply', 'How does T² = d³ work for Mars?', 'How does gravity change at 3× distance?'],
    planets: ['Why does Halley\'s Comet have a blue and orange tail?', 'Why is Venus hotter than Mercury?', 'What are the 5 steps of Nebular Theory?'],
    quiz: ['Quiz me on Chapter 22 astronomers', 'Compare Terrestrial vs. Jovian planets', 'Meteoroid vs. meteor vs. meteorite?']
  };

  // Built-in offline knowledge base covering Chapters 22 & 23 (works immediately with no API key!)
  const OFFLINE_KB = [
    { keys: ['comet', 'halley', 'tail', 'blue', 'orange', 'ion', 'dust', 'kuiper', 'oort'], answer: '**Comets & Tails:** A comet\'s tails **always point away from the Sun**.\n• **Blue ion (gas) tail:** pushed straight away by the **solar wind**.\n• **Yellow/orange dust tail:** pushed away by **radiation pressure** (sunlight) and curves slightly.\n• **Kuiper Belt** (beyond Neptune) = short-period comets like Halley\'s (every 76 years, next in 2061). **Oort Cloud** = distant sphere of long-period comets.' },
    { keys: ['eclipse', 'every month', 'tilt', 'node', 'umbra', 'penumbra', 'blood'], answer: '**Eclipses & Why Not Every Month:**\n• **Solar eclipse (New Moon):** Moon\'s shadow falls on Earth.\n• **Lunar eclipse (Full Moon):** Moon enters Earth\'s shadow (turns red = Blood Moon).\n• **Why not every month?** The Moon\'s orbit is tilted **~5.14°**, so shadows usually miss. Eclipses only happen during **Eclipse Seasons** (~twice a year) when the **Line of Nodes** aligns with the Sun.\n• **Umbra** = dark inner shadow (total eclipse). **Penumbra** = lighter outer shadow (partial eclipse).' },
    { keys: ['waxing', 'waning', 'crescent', 'gibbous', 'phase', 'all night', 'same side'], answer: '**Moon Phases & Synchronous Rotation:**\n• Half the Moon is always sunlit; phases are how much of that lit half we see.\n• **Waxing** = growing brighter (New → Full). **Waning** = shrinking (Full → New).\n• **Crescent** = less than half lit. **Gibbous** = more than half lit.\n• **Same phase all night:** Earth spins in 24 h while the Moon takes 29½ days to cycle, so the Moon barely moves in one night.\n• **Same side always faces us:** The Moon rotates and revolves in the exact same time (**27⅓ days**).' },
    { keys: ['season', 'solstice', 'equinox', 'distance', '23.5', 'perihelion', 'aphelion'], answer: '**Seasons (23.5° Axial Tilt):**\n• Seasons are caused by Earth\'s **23.5° axial tilt** (changing sunlight angle and daylight hours)—**NOT** distance! Earth is actually closest to the Sun in **January (Perihelion)** and farthest in **July (Aphelion)**.\n• **Summer Solstice (Jun 21–22):** Sun overhead at 23.5° N (longest day in N. Hem).\n• **Winter Solstice (Dec 21–22):** Sun overhead at 23.5° S (shortest day in N. Hem).\n• **Equinoxes (Mar 21 & Sep 22–23):** Sun overhead at Equator (~12 h daylight everywhere).' },
    { keys: ['precession', 'polaris', 'vega', 'wobble', '26,000', '26000'], answer: '**Precession:** Earth\'s tilted axis slowly wobbles like a spinning top, completing one full circle every **26,000 years**. Today the North Pole points near **Polaris**; in ~13,000 years it will point near **Vega**.' },
    { keys: ['solar day', 'sidereal', 'synodic', '23 h 56', '27', '29'], answer: '**Solar vs. Sidereal Day & Month:**\n• **Sidereal day (23 h 56 m 4 s):** One true 360° spin relative to distant stars.\n• **Solar day (24 h):** Noon to noon. Because Earth moves ~1° along its orbit each day, it must spin ~1° extra (~4 min) to face the Sun again.\n• **Sidereal month (27⅓ d):** One true 360° lunar orbit. **Synodic month (29½ d):** New Moon to New Moon (~2.2 extra days to realign with the Sun).' },
    { keys: ['retrograde', 'mars', 'geocentric', 'heliocentric', 'ptolemy', 'copernicus', 'aristarchus'], answer: '**Retrograde Motion & Models:**\n• **Geocentric** (Aristotle, Ptolemy): Earth fixed at center.\n• **Heliocentric** (Aristarchus, Copernicus): Sun at center.\n• **Retrograde motion:** Mars *appears* to stop and move backwards against the stars because **Earth orbits faster** on the inner track and overtakes Mars.' },
    { keys: ['galileo', 'venus', 'jupiter', 'telescope', 'sunspot'], answer: '**What Galileo Saw:**\n• **4 moons of Jupiter:** Not everything orbits Earth.\n• **Phases of Venus:** Venus shows a full set of phases (including Gibbous/Full), proving Venus orbits the Sun.\n• **Rough Moon surface** (craters/mountains) and **moving sunspots** (proving the Sun rotates).' },
    { keys: ['eratosthenes', 'circumference', 'shadow', 'syene', 'alexandria'], answer: '**Eratosthenes:** First to measure Earth\'s size using noon shadows in two cities. At Syene the Sun shone straight down a well (0°); in Alexandria it cast a **7.2° shadow** (≈ 1/50 of a 360° circle), so Earth\'s circumference ≈ **50 × distance between the cities** (~40,000 km).' },
    { keys: ['kepler', 'ellipse', 'focus', 'equal area', 't2', 'd3', 'newton', 'gravity', 'mass', 'weight'], answer: '**Kepler\'s Laws & Newton:**\n• **1st Law:** Orbits are ellipses with the Sun at one focus.\n• **2nd Law:** Equal areas in equal times (faster near Perihelion, slower near Aphelion).\n• **3rd Law:** **T² = d³** (T in years, d in AU; e.g., Mars: T = 1.88 y → d = 1.52 AU).\n• **Newton\'s Gravity:** Drops as **1/d²** (3× distance → 1/9 force). **Mass** stays constant everywhere; **Weight (N) = mass × g** changes with gravity.' },
    { keys: ['terrestrial', 'jovian', 'inner', 'outer', 'planet', 'mercury', 'saturn', 'uranus', 'neptune', 'pluto'], answer: '**Terrestrial vs. Jovian Planets:**\n• **Terrestrial (Mercury, Venus, Earth, Mars):** Small, rocky/metal, high density (~5× water), slower spin, thin/no atmosphere, few moons, no rings.\n• **Jovian (Jupiter, Saturn, Uranus, Neptune):** Huge, H/He gases & ices over rocky core, low density (~1.5× water; Saturn is 0.7 g/cm³ < water!), faster spin, thick atmospheres, many moons & rings.\n• **Venus** is hottest (475 °C) due to its thick 97% CO₂ atmosphere trapping heat.' },
    { keys: ['nebula', 'nebular', 'formation', 'accretion', 'planetesimal'], answer: '**Nebular Theory (5 Steps):**\n1. A **nebula** (gas & dust cloud) starts to rotate and shrink.\n2. It spins faster and **flattens into a disk**.\n3. The **Sun** forms at the center.\n4. Solid bits collide and stick (**accretion**) → **planetesimals**.\n5. Planetesimals grow into planets (hot inner = rocky; cold outer = icy/gas).' },
    { keys: ['asteroid', 'ceres', 'meteoroid', 'meteor', 'meteorite', 'shower'], answer: '**Small Bodies:**\n• **Asteroid:** Small rocky body mostly between Mars & Jupiter (largest = **Ceres**).\n• **Meteoroid** = in space → **Meteor** = streak of light burning in air → **Meteorite** = piece that hits the ground.\n• **Meteor shower:** Earth passes through debris left by a comet.' },
    { keys: ['io', 'europa', 'ganymede', 'callisto', 'titan', 'triton', 'volcan', 'moon', 'maria', 'highland', 'regolith', 'apollo'], answer: '**Notable Moons & Lunar Surface:**\n• **Io (Jupiter):** Active volcanoes from tidal flexing. **Europa:** icy lines. **Ganymede:** Jupiter\'s largest moon. **Callisto:** cratered.\n• **Titan (Saturn):** Bigger than Mercury, dense atmosphere. **Triton (Neptune):** retrograde orbit (captured) + active volcanism.\n• **Earth\'s Moon:** **Highlands** (light, cratered, oldest), **Maria** (dark basalt lava, younger), **Regolith** (grey dust). Apollo crashed rocket stages for seismometers.' }
  ];

  const SYSTEM_PROMPT = `You are a friendly, concise astronomy tutor inside "Astro Lab", an interactive Chapters 22 & 23 study app.
Keep answers clear, accurate, and student-friendly (2–5 short sentences or clean bullet points).
Reference the user's current simulation tab when helpful. Topics include: Early Astronomy (Aristotle, Eratosthenes, Aristarchus, Hipparchus, Ptolemy, Copernicus, Brahe, Kepler's 3 laws, Galileo, Newton), Earth-Moon-Sun (rotation/revolution/precession, perihelion/aphelion, perigee/apogee, solar vs sidereal day & month, seasons & 23.5° tilt, Moon phases, synchronous rotation, solar & lunar eclipses, 5.14° tilt, Line of Nodes, umbra/penumbra, lunar surface & Apollo), and Planets & Small Bodies (Terrestrial vs Jovian, Mercury–Pluto, Io/Europa/Ganymede/Callisto/Titan/Triton, Asteroid Belt/Ceres, Halley's Comet ion & dust tails, Kuiper Belt/Oort Cloud, meteoroid/meteor/meteorite, Nebular Theory).`;

  let isOpen = false;
  let sending = false;
  let history = []; // { role: 'user'|'model', text: string }
  let els = {};

  function getApiKey() {
    try { return localStorage.getItem(STORAGE_KEY) || ''; } catch { return ''; }
  }

  function setApiKey(val) {
    try {
      if (val) localStorage.setItem(STORAGE_KEY, val.trim());
      else localStorage.removeItem(STORAGE_KEY);
    } catch {}
    updateKeyStatus();
  }

  function getActiveTabId() {
    const btn = document.querySelector('.tab-btn.active');
    return btn ? btn.dataset.tab : 'moonphases';
  }

  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function formatMsg(text) {
    return escapeHtml(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code class="mono">$1</code>')
      .replace(/\n/g, '<br/>');
  }

  function appendMessage(role, text, metaNote) {
    const row = document.createElement('div');
    row.className = `chat-msg ${role === 'user' ? 'chat-user' : 'chat-bot'}`;
    row.innerHTML = `<div>${formatMsg(text)}</div>${metaNote ? `<div class="chat-meta">${escapeHtml(metaNote)}</div>` : ''}`;
    els.messages.appendChild(row);
    els.messages.scrollTop = els.messages.scrollHeight;
    return row;
  }

  function updateKeyStatus() {
    const hasKey = Boolean(getApiKey());
    els.statusPill.textContent = hasKey ? '✦ Gemini 2.5 Flash' : 'Offline Notes';
    els.statusPill.style.color = hasKey ? 'var(--success)' : 'var(--muted)';
    els.statusPill.style.borderColor = hasKey ? 'var(--success)' : 'var(--border-strong)';
  }

  function renderSuggestions() {
    const tab = getActiveTabId();
    const list = TAB_SUGGESTIONS[tab] || TAB_SUGGESTIONS.moonphases;
    els.suggestions.innerHTML = '';
    list.forEach((q) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chat-chip';
      b.textContent = q;
      b.addEventListener('click', () => sendQuestion(q));
      els.suggestions.appendChild(b);
    });
  }

  function offlineAnswer(question) {
    const lower = question.toLowerCase();
    let best = null;
    let bestScore = 0;
    for (const entry of OFFLINE_KB) {
      let score = 0;
      for (const k of entry.keys) {
        if (lower.includes(k)) score += k.length;
      }
      if (score > bestScore) { bestScore = score; best = entry; }
    }
    if (best) return best.answer;
    return 'I can answer that right away with **Gemini**! Click **⚙ Key** above and paste a free Gemini API key (saved only in your browser) to unlock full AI answers—or ask about eclipses, moon phases, seasons, solar/sidereal days, Kepler\'s laws, planets, or comets.';
  }

  async function askGemini(question, apiKey) {
    const tabName = document.querySelector('.tab-btn.active')?.textContent?.trim() || 'Astro Lab';
    const contents = [
      ...history.slice(-8).map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
      { role: 'user', parts: [{ text: `[Viewing tab: ${tabName}] ${question}` }] }
    ];

    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents,
        generationConfig: { temperature: 0.5, maxOutputTokens: 450 }
      })
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const msg = errData?.error?.message || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || 'No response received.';
    return reply.trim();
  }

  async function sendQuestion(rawText) {
    const q = (rawText ?? els.input.value).trim();
    if (!q || sending) return;
    els.input.value = '';
    appendMessage('user', q);

    const apiKey = getApiKey();
    if (!apiKey) {
      const ans = offlineAnswer(q);
      appendMessage('model', ans, 'Offline Ch. 22–23 notes • Add a free Gemini key (⚙) for live AI');
      return;
    }

    sending = true;
    els.sendBtn.disabled = true;
    const typingEl = appendMessage('model', 'Thinking…');
    try {
      const reply = await askGemini(q, apiKey);
      typingEl.remove();
      appendMessage('model', reply);
      history.push({ role: 'user', text: q }, { role: 'model', text: reply });
    } catch (err) {
      typingEl.remove();
      appendMessage('model', `Could not reach Gemini (${err.message}). Check your API key in ⚙ Key or try again.`, 'Falling back to offline notes:');
      appendMessage('model', offlineAnswer(q));
    } finally {
      sending = false;
      els.sendBtn.disabled = false;
      els.input.focus();
    }
  }

  function init() {
    els = {
      fab: document.getElementById('chat-fab'),
      drawer: document.getElementById('chat-drawer'),
      closeBtn: document.getElementById('chat-close'),
      keyToggle: document.getElementById('chat-keyToggle'),
      keyBox: document.getElementById('chat-keyBox'),
      keyInput: document.getElementById('chat-keyInput'),
      keySave: document.getElementById('chat-keySave'),
      keyClear: document.getElementById('chat-keyClear'),
      statusPill: document.getElementById('chat-statusPill'),
      clearChat: document.getElementById('chat-clear'),
      suggestions: document.getElementById('chat-suggestions'),
      messages: document.getElementById('chat-messages'),
      form: document.getElementById('chat-form'),
      input: document.getElementById('chat-input'),
      sendBtn: document.getElementById('chat-send')
    };
    if (!els.fab) return;

    const toggleDrawer = (open) => {
      isOpen = open ?? !isOpen;
      els.drawer.classList.toggle('hidden', !isOpen);
      if (isOpen) {
        renderSuggestions();
        els.input.focus();
      }
    };

    els.fab.addEventListener('click', () => toggleDrawer());
    els.closeBtn.addEventListener('click', () => toggleDrawer(false));

    els.keyToggle.addEventListener('click', () => {
      const show = els.keyBox.classList.toggle('hidden');
      if (!show) els.keyInput.value = getApiKey();
    });

    els.keySave.addEventListener('click', () => {
      const val = els.keyInput.value.trim();
      setApiKey(val);
      els.keyBox.classList.add('hidden');
      if (val) appendMessage('model', 'Gemini API key saved locally in your browser! Ask me anything about astronomy.');
    });

    els.keyClear.addEventListener('click', () => {
      setApiKey('');
      els.keyInput.value = '';
      els.keyBox.classList.add('hidden');
      appendMessage('model', 'API key removed. Switched back to Offline Ch. 22–23 notes.');
    });

    els.clearChat.addEventListener('click', () => {
      history = [];
      els.messages.innerHTML = '';
      appendMessage('model', 'Hi! Ask me anything about **Chapters 22 & 23** or the 3D simulation you\'re viewing.');
    });

    els.form.addEventListener('submit', (e) => {
      e.preventDefault();
      sendQuestion();
    });

    // Update starter chips whenever user switches tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => { if (isOpen) setTimeout(renderSuggestions, 20); });
    });

    updateKeyStatus();
    appendMessage('model', 'Hi! Ask me anything about **Chapters 22 & 23** or the simulation you\'re looking at. Add a free Gemini API key in **⚙ Key** for full AI tutoring!');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
