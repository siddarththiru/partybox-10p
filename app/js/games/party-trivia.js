// Holiday Trivia Blitz — 1-10 player fast 4-button portrait quiz (answer choices sent straight to phones!).

const CHOICE_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b'];
const KEYS = ['a', 'b', 'c', 'd'];

const QUESTION_BANK = {
  holiday: [
    { q: 'Which country started the tradition of decorating Christmas trees in the 16th century?', c: ['Germany', 'Norway', 'France', 'Switzerland'], a: 0 },
    { q: 'How many total gifts are given in the song "The Twelve Days of Christmas"?', c: ['78', '144', '364', '365'], a: 2 },
    { q: 'In "Home Alone", where is Kevin’s family flying for Christmas vacation?', c: ['London', 'Paris', 'Rome', 'Madrid'], a: 1 },
    { q: 'Which reindeer is NOT one of Santa’s original eight from the 1823 poem?', c: ['Vixen', 'Comet', 'Rudolph', 'Donner'], a: 2 },
    { q: 'In Japan, which fast-food chain is famously eaten on Christmas Eve?', c: ['McDonald’s', 'KFC', 'Subway', 'Domino’s'], a: 1 },
    { q: 'What is the traditional holiday beverage "glühwein" made from?', c: ['Apple cider', 'Spiced mulled wine', 'Egg yolk & rum', 'Dark stout'], a: 1 },
    { q: 'Which ballet features the Sugar Plum Fairy and the Mouse King?', c: ['Swan Lake', 'The Nutcracker', 'Giselle', 'Cinderella'], a: 1 },
    { q: 'What color are the berries of traditional European mistletoe?', c: ['Bright red', 'White', 'Deep purple', 'Gold'], a: 1 },
    { q: 'In "Elf", what is Buddy’s favorite food group?', c: ['Cheese', 'Candy', 'Maple syrup', 'Cookies'], a: 1 },
    { q: 'Which iconic Christmas song was originally written for Thanksgiving?', c: ['Silent Night', 'Jingle Bells', 'Deck the Halls', 'White Christmas'], a: 1 },
    { q: 'What does the name "Hanukkah" mean in Hebrew?', c: ['Festival of Stars', 'Dedication', 'Miracle of Oil', 'Winter Light'], a: 1 },
    { q: 'Which U.S. state was the first to declare Christmas an official holiday?', c: ['New York', 'Alabama', 'Massachusetts', 'Virginia'], a: 1 },
    { q: 'In Charles Dickens’ "A Christmas Carol", how many ghosts visit Ebenezer Scrooge in total?', c: ['Three', 'Four', 'Five', 'Two'], a: 1 },
    { q: 'Which spice gives gingerbread its signature warming zing alongside ginger?', c: ['Cumin', 'Cardamom', 'Cinnamon', 'Turmeric'], a: 2 },
    { q: 'What traditional Christmas treat is a sweet Italian domed bread filled with candied fruit?', c: ['Stollen', 'Panettone', 'Bûche de Noël', 'Churro'], a: 1 },
    { q: 'Which real-life polar region has NO native penguins?', c: ['The Arctic (North Pole)', 'Antarctica', 'New Zealand', 'Patagonia'], a: 0 },
    { q: 'In which city does the famous Rockefeller Center Christmas Tree stand?', c: ['Chicago', 'Boston', 'New York City', 'Toronto'], a: 2 },
    { q: 'What is the shortest day of the year in the Northern Hemisphere called?', c: ['Autumn Equinox', 'Winter Solstice', 'Perihelion', 'Vernal Noon'], a: 1 },
    { q: 'Which soda company helped popularize the modern red-suited Santa image in 1930s ads?', c: ['Pepsi', 'Coca-Cola', 'Dr Pepper', '7Up'], a: 1 },
    { q: 'What are "latkes", traditionally enjoyed during Hanukkah?', c: ['Sweet pastries', 'Crispy potato pancakes', 'Spiced meatballs', 'Honey biscuits'], a: 1 },
  ],
  movies: [
    { q: 'Which 1994 Pixar short/feature became the first completely computer-animated feature film?', c: ['A Bug’s Life', 'Toy Story', 'Shrek', 'Monsters, Inc.'], a: 1 },
    { q: 'What is the name of the fictional African nation in Marvel’s "Black Panther"?', c: ['Genosha', 'Wakanda', 'Sokovia', 'Zamunda'], a: 1 },
    { q: 'Which movie won the very first Academy Award for Best Animated Feature?', c: ['Spirited Away', 'Shrek', 'Finding Nemo', 'The Incredibles'], a: 1 },
    { q: 'In "The Matrix", what color pill does Neo take to learn the truth?', c: ['Blue', 'Red', 'Green', 'Silver'], a: 1 },
    { q: 'Which classic video game plumber first appeared in 1981’s "Donkey Kong"?', c: ['Luigi', 'Mario', 'Wario', 'Sonic'], a: 1 },
    { q: 'Who composed the iconic scores for "Star Wars", "Jurassic Park", and "Indiana Jones"?', c: ['Hans Zimmer', 'John Williams', 'Howard Shore', 'Ennio Morricone'], a: 1 },
    { q: 'In "Harry Potter", what position does Harry play on the Gryffindor Quidditch team?', c: ['Keeper', 'Beater', 'Seeker', 'Chaser'], a: 2 },
    { q: 'Which TV comedy takes place at Dunder Mifflin’s Scranton branch?', c: ['Parks & Rec', 'The Office', 'Brooklyn Nine-Nine', '30 Rock'], a: 1 },
    { q: 'What is the highest-grossing video game of all time by copies sold?', c: ['Grand Theft Auto V', 'Minecraft', 'Tetris (EA)', 'Wii Sports'], a: 1 },
    { q: 'In "Finding Nemo", what kind of fish is Nemo?', c: ['Blue tang', 'Clownfish', 'Pufferfish', 'Angelfish'], a: 1 },
    { q: 'Which streaming hit features Hawkins, Indiana and the Upside Down?', c: ['Dark', 'Stranger Things', 'Wednesday', 'Severance'], a: 1 },
    { q: 'Which iconic rock band released "Bohemian Rhapsody" in 1975?', c: ['The Beatles', 'Queen', 'Led Zeppelin', 'Pink Floyd'], a: 1 },
    { q: 'In "The Lord of the Rings", where must the One Ring be destroyed?', c: ['Helm’s Deep', 'Mount Doom', 'Minas Tirith', 'Isengard'], a: 1 },
    { q: 'Which Nintendo console introduced motion-controlled bowling and tennis in 2006?', c: ['GameCube', 'Wii', 'Switch', 'DS'], a: 1 },
    { q: 'What is the name of the coffee shop where the cast of "Friends" hangs out?', c: ['Monk’s', 'Central Perk', 'Luke’s Diner', 'MacLaren’s'], a: 1 },
    { q: 'Which animated Studio Ghibli film features a bathhouse for spirits?', c: ['My Neighbor Totoro', 'Spirited Away', 'Ponyo', 'Howl’s Moving Castle'], a: 1 },
    { q: 'In "Back to the Future", what speed must the DeLorean reach to time travel?', c: ['66 mph', '88 mph', '100 mph', '121 mph'], a: 1 },
    { q: 'Which board game has players buying Boardwalk and Park Place?', c: ['Catan', 'Monopoly', 'Clue', 'Risk'], a: 1 },
    { q: 'Which superhero is known as the "Friendly Neighborhood" hero of Queens, NY?', c: ['Daredevil', 'Spider-Man', 'Iron Man', 'Ant-Man'], a: 1 },
    { q: 'What instrument does Lisa Simpson famously play?', c: ['Trumpet', 'Saxophone', 'Clarinet', 'Violin'], a: 1 },
  ],
  general: [
    { q: 'Which planet in our solar system has the most known moons?', c: ['Jupiter', 'Saturn', 'Uranus', 'Neptune'], a: 1 },
    { q: 'What is the only mammal capable of true sustained flight?', c: ['Flying squirrel', 'Bat', 'Sugar glider', 'Colugo'], a: 1 },
    { q: 'Which element has the chemical symbol "Au"?', c: ['Silver', 'Gold', 'Argon', 'Aluminum'], a: 1 },
    { q: 'How many hearts does an octopus have?', c: ['One', 'Two', 'Three', 'Four'], a: 2 },
    { q: 'Which country has the longest coastline in the world?', c: ['Russia', 'Canada', 'Indonesia', 'Australia'], a: 1 },
    { q: 'What is the hardest naturally occurring mineral on Earth?', c: ['Quartz', 'Diamond', 'Topaz', 'Ruby'], a: 1 },
    { q: 'Which city hosted the 2024 Summer Olympics?', c: ['Tokyo', 'Paris', 'London', 'Los Angeles'], a: 1 },
    { q: 'What is the smallest country in the world by land area?', c: ['Monaco', 'Vatican City', 'San Marino', 'Liechtenstein'], a: 1 },
    { q: 'Which spice is the most expensive in the world by weight?', c: ['Vanilla', 'Saffron', 'Cardamom', 'Cloves'], a: 1 },
    { q: 'In which ocean is the Mariana Trench located?', c: ['Atlantic', 'Indian', 'Pacific', 'Arctic'], a: 2 },
    { q: 'How many keys are on a standard full-size piano?', c: ['76', '88', '92', '104'], a: 1 },
    { q: 'Which animal’s fingerprint is remarkably close to a human’s?', c: ['Dolphin', 'Koala', 'Raccoon', 'Otter'], a: 1 },
    { q: 'What is the capital city of Australia?', c: ['Sydney', 'Melbourne', 'Canberra', 'Brisbane'], a: 2 },
    { q: 'Which vitamin do humans primarily produce when sunlight hits their skin?', c: ['Vitamin A', 'Vitamin C', 'Vitamin D', 'Vitamin K'], a: 2 },
    { q: 'What gas makes up roughly 78% of Earth’s atmosphere?', c: ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Argon'], a: 1 },
    { q: 'Which famous scientist formulated the three laws of motion?', c: ['Albert Einstein', 'Isaac Newton', 'Galileo Galilei', 'Nikola Tesla'], a: 1 },
    { q: 'What is a group of flamingos famously called?', c: ['A parliament', 'A flamboyance', 'A murder', 'A pride'], a: 1 },
    { q: 'Which desert is the largest hot desert in the world?', c: ['Gobi', 'Sahara', 'Arabian', 'Kalahari'], a: 1 },
    { q: 'How many sides does a dodecagon have?', c: ['10', '12', '14', '20'], a: 1 },
    { q: 'Which fruit is technically a berry, while strawberries are not?', c: ['Raspberry', 'Banana', 'Blackberry', 'Cherry'], a: 1 },
  ],
};

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default {
  id: 'party-trivia',
  title: 'Holiday Trivia Blitz',
  genre: 'Quiz',
  icon: '🧠',
  colors: ['#10b981', '#eab308'],
  tagline: 'Fast 4-button party quiz right on everyone’s phone — speed earns bonus points!',
  description: 'Great for every guest! Phones switch to upright A/B/C/D answer cards with the choices printed right on the buttons. Faster correct answers earn up to 1000 points + streak bonuses.',
  controlHint: 'Phone Portrait A / B / C / D',
  phoneTip: 'Tap A, B, C, or D fast for speed bonus points!',
  supportsBots: false,
  options: [
    { value: 'mixed', label: '🎉 Mixed Party (10 Qs)' },
    { value: 'holiday', label: '🎄 Christmas & Winter' },
    { value: 'movies', label: '🎬 Movies & Games' },
    { value: 'general', label: '🌍 General Trivia' },
  ],
  layout: {
    stick: 'none',
    orientation: 'portrait',
    arrangement: 'grid',
    buttons: [
      { id: 'a', label: 'A', color: '#ef4444', size: 'large' },
      { id: 'b', label: 'B', color: '#3b82f6', size: 'large' },
      { id: 'c', label: 'C', color: '#10b981', size: 'large' },
      { id: 'd', label: 'D', color: '#f59e0b', size: 'large' },
    ],
  },

  create(api) {
    const pack = api.option || 'mixed';
    const rawPool = pack === 'mixed'
      ? [...QUESTION_BANK.holiday, ...QUESTION_BANK.movies, ...QUESTION_BANK.general]
      : (QUESTION_BANK[pack] || QUESTION_BANK.holiday);
    const questions = shuffle(rawPool).slice(0, 10);

    const players = api.participants.map((p) => ({
      ...p,
      score: 0,
      streak: 0,
      correctCount: 0,
      pick: null,
      pickTime: 0,
    }));

    const QUESTION_TIME = 15;
    const REVEAL_TIME = 4.2;
    let qIdx = 0;
    let phase = 'question'; // 'question' | 'reveal'
    let timer = QUESTION_TIME;
    let finished = false;
    let overlayMounted = false;

    const overlay = api.overlay;
    overlay.hidden = false;

    function currentQ() {
      return questions[qIdx];
    }

    function sendQuestionToPhones() {
      const q = currentQ();
      const choices = q.c.map((text, i) => ({
        id: KEYS[i],
        key: KEYS[i].toUpperCase(),
        text,
        color: CHOICE_COLORS[i],
      }));
      for (const p of players) {
        p.pick = null;
        p.pickTime = 0;
        api.sendPhone(p.slot, {
          banner: `🧠 QUESTION ${qIdx + 1} / ${questions.length}`,
          subtext: `Score: ${p.score} pts${p.streak >= 2 ? ` · 🔥 ${p.streak} streak` : ''}`,
          question: q.q,
          choices,
          locked: null,
          correct: null,
          status: 'Tap your answer!',
        });
      }
    }

    function sendRevealToPhones() {
      const q = currentQ();
      const correctId = KEYS[q.a];
      const choices = q.c.map((text, i) => ({
        id: KEYS[i],
        key: KEYS[i].toUpperCase(),
        text,
        color: CHOICE_COLORS[i],
      }));
      for (const p of players) {
        const right = p.pick === q.a;
        api.pad(p.slot, { vibrate: right ? 120 : 40 });
        api.sendPhone(p.slot, {
          banner: right ? `✅ CORRECT! (${p.score} pts)` : p.pick === null ? '⏰ TIME UP!' : `❌ NOT QUITE (${p.score} pts)`,
          subtext: `Answer: ${KEYS[q.a].toUpperCase()} — ${q.c[q.a]}`,
          question: q.q,
          choices,
          locked: p.pick !== null ? KEYS[p.pick] : null,
          correct: correctId,
          status: right ? (p.streak >= 2 ? `🔥 ${p.streak} in a row!` : 'Nice speed!') : 'Next question coming up…',
        });
      }
    }

    function renderOverlay() {
      const q = currentQ();
      const lockedCount = players.filter((p) => p.pick !== null).length;
      overlay.innerHTML = `
        <div class="trivia-wrap">
          <div class="trivia-meta">
            <span>QUESTION ${qIdx + 1} OF ${questions.length}</span>
            <span>${phase === 'question' ? `${lockedCount} / ${players.length} Answered` : 'ANSWER REVEAL'}</span>
          </div>
          <div class="trivia-question-card">${escapeHtml(q.q)}</div>
          <div class="trivia-grid">
            ${q.c.map((text, i) => {
              const cls = phase === 'reveal'
                ? (i === q.a ? 'trivia-choice correct' : 'trivia-choice dim')
                : 'trivia-choice';
              const voters = phase === 'reveal'
                ? players.filter((p) => p.pick === i).map((p) => `<span class="trivia-voter-dot" style="background:${p.color}">P${p.slot}</span>`).join('')
                : '';
              return `
                <div class="${cls}" style="--tc:${CHOICE_COLORS[i]}">
                  <span class="trivia-key">${KEYS[i].toUpperCase()}</span>
                  <span>${escapeHtml(text)}</span>
                  <span class="trivia-voters">${voters}</span>
                </div>
              `;
            }).join('')}
          </div>
          <div class="trivia-status-bar">
            ${phase === 'question'
              ? '📱 Tap A, B, C, or D on your phone! (Laptop P1: keys 1–4)'
              : `✅ Correct Answer: ${KEYS[q.a].toUpperCase()} — ${escapeHtml(q.c[q.a])}`}
          </div>
        </div>
      `;
      overlayMounted = true;
    }

    function updateScores() {
      const sorted = [...players].sort((a, b) => b.score - a.score);
      api.setScores(sorted.map((p) => ({
        slot: p.slot,
        name: p.name,
        color: p.color,
        value: `${p.score}${p.streak >= 2 ? ` 🔥${p.streak}` : ''}`,
      })));
    }

    function enterReveal() {
      phase = 'reveal';
      timer = REVEAL_TIME;
      const q = currentQ();
      let anyCorrect = false;
      for (const p of players) {
        if (p.pick === q.a) {
          anyCorrect = true;
          p.streak += 1;
          p.correctCount += 1;
          const speedBonus = Math.round((p.pickTime / QUESTION_TIME) * 500);
          const streakBonus = p.streak >= 2 ? Math.min(300, (p.streak - 1) * 100) : 0;
          p.score += 500 + speedBonus + streakBonus;
        } else {
          p.streak = 0;
        }
      }
      if (anyCorrect) api.sfx.correct();
      else api.sfx.wrong();
      sendRevealToPhones();
      renderOverlay();
      updateScores();
    }

    sendQuestionToPhones();
    renderOverlay();
    updateScores();

    return {
      onJoin(slot) {
        if (players.some((p) => p.slot === slot)) return;
        const rp = api.roster.get(slot);
        if (!rp) return;
        const np = { slot, name: api.roster.displayName(slot), color: rp.color, dark: rp.dark, emoji: rp.emoji, isBot: false, score: 0, streak: 0, correctCount: 0, pick: null, pickTime: 0 };
        players.push(np);
        if (phase === 'question') {
          const q = currentQ();
          api.sendPhone(slot, {
            banner: `🧠 QUESTION ${qIdx + 1} / ${questions.length}`,
            subtext: 'Score: 0 pts',
            question: q.q,
            choices: q.c.map((text, i) => ({ id: KEYS[i], key: KEYS[i].toUpperCase(), text, color: CHOICE_COLORS[i] })),
            status: 'Tap your answer!',
          });
        }
        renderOverlay();
        updateScores();
      },
      onRename(slot, name) {
        const p = players.find((x) => x.slot === slot);
        if (p) { p.name = name; updateScores(); }
      },
      update(dt) {
        if (finished) return;
        timer -= dt;

        if (phase === 'question') {
          api.setTimer(`Q${qIdx + 1}/${questions.length} · ${Math.max(0, Math.ceil(timer))}s`, timer <= 4);
          let newlyAnswered = false;
          for (const p of players) {
            const inp = api.readInput(p.slot);
            if (p.pick !== null) continue;
            for (let i = 0; i < KEYS.length; i++) {
              if (inp.pressed[KEYS[i]]) {
                p.pick = i;
                p.pickTime = Math.max(0, timer);
                newlyAnswered = true;
                api.sfx.tick();
                break;
              }
            }
          }
          if (newlyAnswered) renderOverlay();
          if (timer <= 0 || players.every((p) => p.pick !== null)) {
            enterReveal();
          }
        } else {
          // Drain inputs during reveal so taps don't carry over to next question
          for (const p of players) api.readInput(p.slot);
          api.setTimer(qIdx + 1 < questions.length ? `NEXT IN ${Math.max(1, Math.ceil(timer))}s` : 'FINAL SCORES…');
          if (timer <= 0) {
            qIdx += 1;
            if (qIdx >= questions.length) {
              finished = true;
              api.broadcastPhones({ choices: null });
              const ranked = [...players]
                .sort((a, b) => b.score - a.score)
                .map((p) => ({
                  slot: p.slot,
                  name: p.name,
                  color: p.color,
                  emoji: p.emoji,
                  isBot: false,
                  scoreLabel: `${p.score} pts (${p.correctCount}/${questions.length})`,
                }));
              api.finish(ranked, `🧠 ${ranked[0]?.name} Is the Trivia Champ!`);
            } else {
              phase = 'question';
              timer = QUESTION_TIME;
              sendQuestionToPhones();
              renderOverlay();
            }
          }
        }
      },
      render(ctx, w, h) {
        // Subtle celebratory studio backdrop behind the crisp HTML trivia cards
        const grad = ctx.createRadialGradient(w * 0.5, h * 0.25, 60, w * 0.5, h * 0.5, w * 0.7);
        grad.addColorStop(0, '#172554');
        grad.addColorStop(1, '#090e1d');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Progress bar at very top
        const frac = phase === 'question' ? Math.max(0, timer / QUESTION_TIME) : 0;
        ctx.fillStyle = timer <= 4 ? '#ef4444' : '#fbbf24';
        ctx.fillRect(0, 0, w * frac, 8);
      },
      destroy() {
        if (overlayMounted) {
          overlay.hidden = true;
          overlay.replaceChildren();
        }
        api.broadcastPhones({ choices: null });
      },
    };
  },
};

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
