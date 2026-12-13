import { host } from '/joinstick/host.js';
import { BOT_NAMES, MAX_PLAYERS, PLAYER_DEFS, Roster } from './players.js';
import { sfx } from './sfx.js';

import paintParty from './games/paint-party.js';
import turboDrift from './games/turbo-drift.js';
import snowballSumo from './games/snowball-sumo.js';
import lightTrails from './games/light-trails.js';
import hotPresent from './games/hot-present.js';
import partyTrivia from './games/party-trivia.js';

const GAMES = [
  paintParty,
  turboDrift,
  snowballSumo,
  lightTrails,
  hotPresent,
  partyTrivia,
];

const LOBBY_LAYOUT = {
  stick: 'dpad',
  orientation: 'portrait',
  arrangement: 'grid',
  buttons: [
    { id: 'play', label: 'PLAY', color: '#10b981', size: 'large' },
    { id: 'opt', label: 'OPTION', color: '#f59e0b' },
  ],
};

const $ = (id) => document.getElementById(id);

const roster = new Roster();
let room = null;
let mode = 'lobby'; // 'lobby' | 'playing' | 'podium'
let selectedIdx = 0;
let activeGame = null;
let activeGameDef = null;
let botsEnabled = true;
let snowEnabled = true;
let qrVisibleInGame = true;
let navCooldown = 0;
const gameOptions = {};
for (const g of GAMES) {
  gameOptions[g.id] = g.options?.[0]?.value ?? null;
}

// Keyboard fallback for P1 (testing or solo/hybrid laptop play)
const keysDown = new Set();
const keysPressed = new Set();
window.addEventListener('keydown', (e) => {
  sfx.unlock();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    if (mode !== 'lobby' || document.activeElement?.tagName !== 'SELECT') e.preventDefault();
  }
  if (!keysDown.has(e.code)) keysPressed.add(e.code);
  keysDown.add(e.code);

  if (mode === 'lobby' && $('standings-modal').hidden) {
    if (e.code === 'ArrowRight') selectGame((selectedIdx + 1) % GAMES.length);
    else if (e.code === 'ArrowLeft') selectGame((selectedIdx - 1 + GAMES.length) % GAMES.length);
    else if (e.code === 'ArrowDown') selectGame((selectedIdx + 3) % GAMES.length);
    else if (e.code === 'ArrowUp') selectGame((selectedIdx - 3 + GAMES.length) % GAMES.length);
    else if (e.code === 'Enter') launchSelectedGame();
    else if (e.code === 'KeyB') toggleBots();
    else if (e.code === 'KeyM') toggleSound();
    else if (e.code === 'KeyF') toggleFullscreen();
  } else if (mode === 'playing') {
    if (e.code === 'Escape') returnToLobby();
    else if (e.code === 'KeyM') toggleSound();
  } else if (mode === 'podium') {
    if (e.code === 'Enter') launchGame(activeGameDef);
    else if (e.code === 'Escape') returnToLobby();
  }
});
window.addEventListener('keyup', (e) => keysDown.delete(e.code));
window.addEventListener('blur', () => { keysDown.clear(); keysPressed.clear(); });

function readKeyboardForP1(buttonIds) {
  const x = (keysDown.has('ArrowRight') || keysDown.has('KeyD') ? 1 : 0) - (keysDown.has('ArrowLeft') || keysDown.has('KeyA') ? 1 : 0);
  const y = (keysDown.has('ArrowDown') || keysDown.has('KeyS') ? 1 : 0) - (keysDown.has('ArrowUp') || keysDown.has('KeyW') ? 1 : 0);
  const buttons = {};
  const pressed = {};
  const mapKey = (id, codes) => {
    const down = codes.some((c) => keysDown.has(c));
    const press = codes.some((c) => keysPressed.has(c));
    if (down) buttons[id] = true;
    if (press) pressed[id] = true;
  };
  const nonSys = buttonIds.filter((id) => id !== 'menu');
  if (nonSys.includes('a') && nonSys.includes('b') && nonSys.includes('c') && nonSys.includes('d')) {
    mapKey('a', ['Digit1', 'KeyA']);
    mapKey('b', ['Digit2', 'KeyB']);
    mapKey('c', ['Digit3', 'KeyC']);
    mapKey('d', ['Digit4', 'KeyD']);
  } else if (nonSys.includes('left') && nonSys.includes('right')) {
    mapKey('left', ['ArrowLeft', 'KeyA']);
    mapKey('right', ['ArrowRight', 'KeyD']);
    if (nonSys[2]) mapKey(nonSys[2], ['Space', 'KeyW', 'ArrowUp']);
    if (nonSys[3]) mapKey(nonSys[3], ['ShiftLeft', 'ShiftRight', 'KeyE']);
  } else {
    if (nonSys[0]) mapKey(nonSys[0], ['Space', 'KeyZ']);
    if (nonSys[1]) mapKey(nonSys[1], ['ShiftLeft', 'ShiftRight', 'KeyE', 'KeyX']);
    if (nonSys[2]) mapKey(nonSys[2], ['KeyQ', 'KeyC']);
  }
  keysPressed.clear();
  return { x, y, buttons, pressed };
}

function mergeInput(padIn, kbIn) {
  const buttons = { ...padIn.buttons };
  const pressed = { ...padIn.pressed };
  for (const [k, v] of Object.entries(kbIn.buttons)) if (v) buttons[k] = true;
  for (const [k, v] of Object.entries(kbIn.pressed)) if (v) pressed[k] = true;
  return {
    x: padIn.x !== 0 ? padIn.x : kbIn.x,
    y: padIn.y !== 0 ? padIn.y : kbIn.y,
    buttons,
    pressed,
  };
}

// SNOW BACKGROUND
const snowCanvas = $('snow-canvas');
const snowCtx = snowCanvas.getContext('2d');
const flakes = Array.from({ length: 65 }, () => ({
  x: Math.random(),
  y: Math.random(),
  r: 1.5 + Math.random() * 3.2,
  vy: 0.02 + Math.random() * 0.045,
  vx: (Math.random() - 0.5) * 0.015,
  a: 0.25 + Math.random() * 0.5,
}));

function resizeSnow() {
  snowCanvas.width = innerWidth;
  snowCanvas.height = innerHeight;
}
window.addEventListener('resize', resizeSnow);
resizeSnow();

function drawSnow(dt) {
  snowCtx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);
  if (!snowEnabled || mode === 'playing') return;
  snowCtx.fillStyle = '#ffffff';
  for (const f of flakes) {
    f.y += f.vy * dt;
    f.x += f.vx * dt;
    if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
    if (f.x < -0.02) f.x = 1.02;
    if (f.x > 1.02) f.x = -0.02;
    snowCtx.globalAlpha = f.a;
    snowCtx.beginPath();
    snowCtx.arc(f.x * snowCanvas.width, f.y * snowCanvas.height, f.r, 0, Math.PI * 2);
    snowCtx.fill();
  }
  snowCtx.globalAlpha = 1;
}

// UI RENDERING
function renderGameGrid() {
  const grid = $('game-grid');
  grid.replaceChildren(
    ...GAMES.map((g, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `game-card${i === selectedIdx ? ' selected' : ''}`;
      btn.style.setProperty('--card-a', g.colors[0]);
      btn.style.setProperty('--card-b', g.colors[1]);
      btn.innerHTML = `
        <div class="card-top">
          <div class="card-icon">${g.icon}</div>
          <span class="card-tag">${g.genre}</span>
        </div>
        <div class="card-body">
          <h3>${g.title}</h3>
          <p>${g.tagline}</p>
        </div>
        <div class="card-ctrl">${g.controlHint}</div>
      `;
      btn.onclick = () => {
        sfx.unlock();
        if (selectedIdx === i) launchGame(g);
        else selectGame(i);
      };
      return btn;
    }),
  );
  updateSelectionPanel();
}

function selectGame(idx) {
  selectedIdx = (idx + GAMES.length) % GAMES.length;
  sfx.tick();
  const cards = $('game-grid').children;
  for (let i = 0; i < cards.length; i++) cards[i].classList.toggle('selected', i === selectedIdx);
  updateSelectionPanel();
  syncLobbyPhones();
}

function updateSelectionPanel() {
  const g = GAMES[selectedIdx];
  $('sel-title').textContent = `${g.icon} ${g.title}`;
  $('sel-meta').textContent = `${g.genre} · 1–10 Players`;
  $('sel-desc').textContent = g.description;
  const optsWrap = $('sel-options');
  if (g.options?.length) {
    optsWrap.replaceChildren(
      ...g.options.map((opt) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `opt-chip${gameOptions[g.id] === opt.value ? ' active' : ''}`;
        b.textContent = opt.label;
        b.onclick = () => {
          gameOptions[g.id] = opt.value;
          sfx.tick();
          updateSelectionPanel();
        };
        return b;
      }),
    );
  } else {
    optsWrap.replaceChildren();
  }
}

function renderRoster() {
  const wrap = $('roster-slots');
  const connectedCount = roster.connectedSlots().length;
  $('player-count-label').textContent = `${connectedCount} / ${MAX_PLAYERS} Phones Connected`;

  const top = roster.standings()[0];
  $('top-leader').textContent = top && top.trophies > 0
    ? `${top.emoji} ${roster.displayName(top.slot)} (${top.trophies}★)`
    : 'Standings';

  wrap.replaceChildren(
    ...roster.slots.map((p) => {
      const el = document.createElement('div');
      el.className = `slot-pill${p.connected ? ' connected' : ''}`;
      el.style.setProperty('--pc', p.color);
      el.innerHTML = `
        <div class="slot-head">
          <span class="slot-badge">P${p.slot}</span>
          <span>${p.connected ? p.emoji : '·'}</span>
        </div>
        <div class="slot-name">${p.connected ? escapeHtml(roster.displayName(p.slot)) : 'Open slot'}</div>
        ${p.trophies > 0 ? `<div class="slot-trophies">🏆 ${p.trophies}</div>` : ''}
      `;
      if (p.connected) {
        const kick = document.createElement('button');
        kick.type = 'button';
        kick.className = 'slot-kick';
        kick.textContent = '×';
        kick.title = `Disconnect P${p.slot}`;
        kick.onclick = () => room?.kick(p.slot);
        el.append(kick);
      }
      return el;
    }),
  );
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function syncPadIdentity(slot) {
  if (!room || !roster.get(slot)?.connected) return;
  const p = roster.get(slot);
  room.pad(slot, { title: roster.displayName(slot), color: p.color });
}

function syncLobbyPhones() {
  if (!room || mode !== 'lobby') return;
  const g = GAMES[selectedIdx];
  const firstConnected = roster.connectedSlots()[0]?.slot ?? 1;
  for (const p of roster.connectedSlots()) {
    const isVip = p.slot === firstConnected;
    room.pad(p.slot, {
      title: roster.displayName(p.slot),
      color: p.color,
      disabled: isVip ? [] : ['play', 'opt'],
      highlight: isVip ? ['play'] : [],
    });
    room.send(p.slot, {
      choices: null,
      banner: isVip ? `👑 VIP REMOTE · ${g.title}` : `🎄 LOBBY · ${g.title}`,
      subtext: isVip ? 'D-pad to pick a game · Tap PLAY to launch!' : 'Waiting for VIP or TV host to start…',
    });
  }
}

function refreshQr() {
  if (!room) return;
  const qrUrl = `${room.qr()}&_=${Date.now()}`;
  $('qr-img').src = qrUrl;
  $('mini-qr-img').src = qrUrl;
  $('room-code').textContent = room.code;
  $('mini-qr-code').textContent = room.code;
  $('join-url').textContent = room.joinUrl().replace(/^https?:\/\//, '');
}

async function setupLanPicker() {
  try {
    // Only show LAN adapter picker when running locally on loopback or a private IP.
    const h = location.hostname;
    const isLocal = h === 'localhost' || h === '127.0.0.1' || h === '::1' || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h);
    if (!isLocal) return;
    const res = await fetch('/joinstick/lan.json');
    if (!res.ok) return;
    const { addresses, port } = await res.json();
    if (!addresses || addresses.length <= 1) return;
    const wrap = $('ip-picker-wrap');
    const sel = $('ip-picker');
    wrap.hidden = false;
    sel.replaceChildren(
      ...addresses.map((a) => {
        const opt = document.createElement('option');
        opt.value = `http://${a.address}:${port}`;
        opt.textContent = `${a.address} (${a.name})`;
        if (room.joinUrl().startsWith(opt.value)) opt.selected = true;
        return opt;
      }),
    );
    sel.onchange = () => {
      room.setJoinBase(sel.value);
      refreshQr();
    };
  } catch {}
}

// BUILD ACTIVE PARTICIPANT LIST (connected phones + P1 keyboard fallback + optional bots)
function buildParticipants(gameDef) {
  const connected = roster.connectedSlots();
  const list = [];
  if (connected.length === 0) {
    // Allow instant solo keyboard play on Slot 1
    const p1 = roster.get(1);
    list.push({ slot: 1, name: roster.displayName(1), color: p1.color, dark: p1.dark, emoji: p1.emoji, isBot: false });
  } else {
    for (const p of connected) {
      list.push({ slot: p.slot, name: roster.displayName(p.slot), color: p.color, dark: p.dark, emoji: p.emoji, isBot: false });
    }
  }
  const targetWithBots = gameDef.botFillTarget ?? 4;
  if (botsEnabled && gameDef.supportsBots !== false && list.length < targetWithBots) {
    const taken = new Set(list.map((x) => x.slot));
    let botIdx = 0;
    for (let s = 1; s <= MAX_PLAYERS && list.length < targetWithBots; s++) {
      if (taken.has(s)) continue;
      const d = PLAYER_DEFS[s - 1];
      list.push({ slot: s, name: BOT_NAMES[botIdx++ % BOT_NAMES.length], color: d.color, dark: d.dark, emoji: '🤖', isBot: true });
    }
  }
  return list;
}

function launchSelectedGame() {
  launchGame(GAMES[selectedIdx]);
}

function launchGame(gameDef) {
  if (!room) return;
  sfx.unlock();
  sfx.go();
  if (activeGame?.destroy) activeGame.destroy();

  activeGameDef = gameDef;
  mode = 'playing';
  $('lobby-view').hidden = true;
  $('podium-modal').hidden = true;
  $('standings-modal').hidden = true;
  $('game-view').hidden = false;
  $('hud-game-title').textContent = `${gameDef.icon} ${gameDef.title}`;
  $('hud-center').textContent = '';
  $('hud-center').classList.remove('urgent');
  $('hud-scores').replaceChildren();
  $('game-overlay').hidden = true;
  $('game-overlay').replaceChildren();
  $('mini-qr').hidden = !qrVisibleInGame;

  // Include a MENU system button so VIP (or host) can pop back to lobby
  const gameLayout = {
    ...gameDef.layout,
    buttons: [
      ...(gameDef.layout.buttons ?? []),
      ...(gameDef.layout.buttons?.some((b) => b.id === 'menu') ? [] : [{ id: 'menu', label: 'LOBBY', system: true }]),
    ].slice(0, 8),
  };
  room.setLayout(gameLayout);

  const participants = buildParticipants(gameDef);
  const firstConnected = roster.connectedSlots()[0]?.slot ?? 1;
  for (const p of roster.connectedSlots()) {
    room.pad(p.slot, {
      title: roster.displayName(p.slot),
      color: p.color,
      highlight: [],
      disabled: p.slot === firstConnected ? [] : ['menu'],
    });
    room.send(p.slot, {
      choices: null,
      banner: `${gameDef.icon} ${gameDef.title.toUpperCase()}`,
      subtext: gameDef.phoneTip || gameDef.controlHint,
    });
  }

  const canvas = $('stage');
  const ctx2d = canvas.getContext('2d');
  const buttonIds = gameLayout.buttons.map((b) => b.id);

  const api = {
    canvas,
    ctx2d,
    overlay: $('game-overlay'),
    option: gameOptions[gameDef.id],
    participants,
    sfx,
    room,
    roster,
    readInput(slot) {
      const padIn = room.input(slot);
      if (slot === firstConnected && padIn.pressed.menu) {
        setTimeout(() => { if (mode === 'playing') returnToLobby(); }, 0);
      }
      if (slot === 1) return mergeInput(padIn, readKeyboardForP1(buttonIds));
      return padIn;
    },
    setTimer(text, urgent = false) {
      $('hud-center').textContent = text;
      $('hud-center').classList.toggle('urgent', urgent);
    },
    setScores(items) {
      // items: [{ slot, name, color, value, out? }]
      $('hud-scores').replaceChildren(
        ...items.map((it) => {
          const d = document.createElement('div');
          d.className = `score-chip${it.out ? ' out' : ''}`;
          d.style.setProperty('--pc', it.color);
          d.innerHTML = `<span class="score-dot"></span><span>${escapeHtml(it.name)}</span><strong>${escapeHtml(it.value)}</strong>`;
          return d;
        }),
      );
    },
    sendPhone(slot, payload) {
      if (roster.get(slot)?.connected) room.send(slot, payload);
    },
    broadcastPhones(payload) {
      for (const p of roster.connectedSlots()) room.send(p.slot, payload);
    },
    pad(slot, patch) {
      if (roster.get(slot)?.connected) room.pad(slot, patch);
    },
    finish(results, headline) {
      finishGame(results, headline);
    },
  };

  activeGame = gameDef.create(api);
}

function finishGame(results, headline) {
  if (mode !== 'playing') return;
  mode = 'podium';
  if (activeGame?.destroy) activeGame.destroy();
  activeGame = null;
  sfx.fanfare();

  roster.awardTrophies(results);
  renderRoster();

  // Switch phones to simple Podium control
  room.setLayout(LOBBY_LAYOUT);
  const firstConnected = roster.connectedSlots()[0]?.slot ?? 1;
  results.forEach((r, idx) => {
    if (!r.isBot && roster.get(r.slot)?.connected) {
      const rank = idx + 1;
      const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
      room.pad(r.slot, {
        highlight: r.slot === firstConnected ? ['play'] : [],
        disabled: r.slot === firstConnected ? [] : ['play', 'opt'],
        vibrate: rank === 1 ? 260 : 80,
      });
      room.send(r.slot, {
        choices: null,
        banner: `${medal} YOU FINISHED #${rank}! (${r.scoreLabel})`,
        subtext: r.slot === firstConnected ? 'Tap PLAY for rematch · OPTION for Lobby' : 'Look at the TV podium!',
      });
    }
  });

  $('podium-game-badge').textContent = `${activeGameDef.icon} ${activeGameDef.title.toUpperCase()}`;
  $('podium-headline').textContent = headline || (results[0] ? `${results[0].name} Wins!` : 'Match Over!');

  const medals = ['🥇', '🥈', '🥉'];
  const top3 = results.slice(0, 3);
  $('podium-top3').replaceChildren(
    ...top3.map((r, idx) => {
      const step = document.createElement('div');
      step.className = `podium-step rank-${idx + 1}`;
      step.style.setProperty('--pc', r.color);
      step.innerHTML = `
        <div class="podium-medal">${medals[idx]}</div>
        <div class="podium-name">${r.emoji || ''} ${escapeHtml(r.name)}</div>
        <div class="podium-score">${escapeHtml(r.scoreLabel)}</div>
        ${r.trophyAward ? `<div class="podium-award">+${r.trophyAward} 🏆</div>` : ''}
      `;
      return step;
    }),
  );

  const rest = results.slice(3);
  $('podium-rest').replaceChildren(
    ...rest.map((r, idx) => {
      const row = document.createElement('div');
      row.className = 'rank-row';
      row.style.setProperty('--pc', r.color);
      row.innerHTML = `<span>#${idx + 4} ${r.emoji || ''} ${escapeHtml(r.name)}</span><strong>${escapeHtml(r.scoreLabel)}</strong>`;
      return row;
    }),
  );

  $('podium-modal').hidden = false;
}

function returnToLobby() {
  if (activeGame?.destroy) activeGame.destroy();
  activeGame = null;
  mode = 'lobby';
  $('game-view').hidden = true;
  $('podium-modal').hidden = true;
  $('game-overlay').hidden = true;
  $('game-overlay').replaceChildren();
  $('lobby-view').hidden = false;
  room?.setLayout(LOBBY_LAYOUT);
  syncLobbyPhones();
  renderRoster();
}

function openStandings() {
  const list = roster.standings();
  const wrap = $('standings-list');
  if (list.length === 0) {
    wrap.innerHTML = '<p style="color:#94a3b8;width:100%">Play a game to start awarding Party Trophies!</p>';
  } else {
    wrap.replaceChildren(
      ...list.map((p, idx) => {
        const row = document.createElement('div');
        row.className = 'rank-row';
        row.style.setProperty('--pc', p.color);
        row.innerHTML = `<span>#${idx + 1} ${p.emoji} ${escapeHtml(roster.displayName(p.slot))}</span><strong>🏆 ${p.trophies} (${p.wins}W)</strong>`;
        return row;
      }),
    );
  }
  $('standings-modal').hidden = false;
}

function toggleBots() {
  botsEnabled = !botsEnabled;
  $('btn-bots').textContent = `🤖 Bots: ${botsEnabled ? 'ON' : 'OFF'}`;
  $('btn-bots').classList.toggle('active', botsEnabled);
}

function toggleSound() {
  sfx.enabled = !sfx.enabled;
  $('btn-sound').textContent = sfx.enabled ? '🔊 Sound' : '🔇 Muted';
  $('btn-sound').classList.toggle('active', sfx.enabled);
  $('btn-hud-sound').textContent = sfx.enabled ? '🔊' : '🔇';
}

function toggleSnow() {
  snowEnabled = !snowEnabled;
  $('btn-snow').classList.toggle('active', snowEnabled);
}

function toggleFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
}

// BUTTON WIRING
$('btn-play').onclick = launchSelectedGame;
$('btn-bots').onclick = toggleBots;
$('btn-sound').onclick = toggleSound;
$('btn-hud-sound').onclick = toggleSound;
$('btn-snow').onclick = toggleSnow;
$('btn-fs').onclick = toggleFullscreen;
$('btn-back-lobby').onclick = returnToLobby;
$('btn-hud-qr').onclick = () => {
  qrVisibleInGame = !qrVisibleInGame;
  $('mini-qr').hidden = !qrVisibleInGame;
};
$('btn-rematch').onclick = () => launchGame(activeGameDef);
$('btn-next-game').onclick = () => {
  selectGame((selectedIdx + 1) % GAMES.length);
  launchSelectedGame();
};
$('btn-podium-lobby').onclick = returnToLobby;
$('btn-standings').onclick = openStandings;
$('btn-close-standings').onclick = () => { $('standings-modal').hidden = true; };
$('btn-reset-standings').onclick = () => {
  roster.resetTrophies();
  renderRoster();
  openStandings();
};

// MAIN LOOP (60fps)
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  drawSnow(dt);

  if (room) {
    if (mode === 'lobby') {
      const vipSlot = roster.connectedSlots()[0]?.slot ?? null;
      navCooldown = Math.max(0, navCooldown - dt);
      for (let s = 1; s <= MAX_PLAYERS; s++) {
        const inp = room.input(s);
        if (s !== vipSlot) continue;
        if (navCooldown <= 0 && (inp.x !== 0 || inp.y !== 0)) {
          if (inp.x > 0) selectGame(selectedIdx + 1);
          else if (inp.x < 0) selectGame(selectedIdx - 1);
          else if (inp.y > 0) selectGame(selectedIdx + 3);
          else if (inp.y < 0) selectGame(selectedIdx - 3);
          navCooldown = 0.24;
        }
        if (inp.pressed.opt) {
          const g = GAMES[selectedIdx];
          if (g.options?.length) {
            const cur = g.options.findIndex((o) => o.value === gameOptions[g.id]);
            gameOptions[g.id] = g.options[(cur + 1) % g.options.length].value;
            sfx.tick();
            updateSelectionPanel();
          }
        }
        if (inp.pressed.play) {
          launchSelectedGame();
          break;
        }
      }
    } else if (mode === 'playing' && activeGame) {
      // Check if VIP pressed LOBBY system button
      const vipSlot = roster.connectedSlots()[0]?.slot ?? null;
      const stage = $('stage');
      const ctx2d = stage.getContext('2d');
      activeGame.update(dt);
      if (mode === 'playing' && activeGame) {
        activeGame.render(ctx2d, stage.width, stage.height);
        if (vipSlot && activeGame.lastVipMenuPressed) {
          returnToLobby();
        }
      }
    } else if (mode === 'podium') {
      const vipSlot = roster.connectedSlots()[0]?.slot ?? null;
      for (let s = 1; s <= MAX_PLAYERS; s++) {
        const inp = room.input(s);
        if (s !== vipSlot) continue;
        if (inp.pressed.play) { launchGame(activeGameDef); break; }
        if (inp.pressed.opt) { returnToLobby(); break; }
      }
    }
  }

  requestAnimationFrame(loop);
}

// BOOTSTRAP
async function init() {
  renderGameGrid();
  renderRoster();
  room = await host({ slots: MAX_PLAYERS, layout: LOBBY_LAYOUT });
  refreshQr();
  await setupLanPicker();

  room.on('status', () => refreshQr());
  room.on('join', ({ slot, name }) => {
    roster.setConnected(slot, true, name);
    sfx.join();
    syncPadIdentity(slot);
    renderRoster();
    if (mode === 'lobby') syncLobbyPhones();
    else if (mode === 'playing' && activeGame?.onJoin) activeGame.onJoin(slot);
  });
  room.on('leave', ({ slot }) => {
    roster.setConnected(slot, false);
    renderRoster();
    if (mode === 'lobby') syncLobbyPhones();
    else if (mode === 'playing' && activeGame?.onLeave) activeGame.onLeave(slot);
  });
  room.on('rename', ({ slot, name }) => {
    roster.setName(slot, name);
    syncPadIdentity(slot);
    renderRoster();
    if (mode === 'playing' && activeGame?.onRename) activeGame.onRename(slot, roster.displayName(slot));
  });
  room.on('error', ({ code }) => {
    if (code === 'replaced') {
      $('join-url').textContent = 'Opened in another tab — refresh to take over.';
    }
  });

  // Sync any slots already connected on reload
  for (let s = 1; s <= MAX_PLAYERS; s++) {
    if (room.connected(s)) roster.setConnected(s, true, room.name(s));
  }
  renderRoster();
  syncLobbyPhones();
  requestAnimationFrame(loop);
}

init().catch((err) => {
  console.error(err);
  $('join-url').textContent = `Server error: ${err.message}`;
});
