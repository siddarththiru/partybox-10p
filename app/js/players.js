// 10-player palette, avatars, default names, and persistent session trophy tracker.

export const MAX_PLAYERS = 10;

export const PLAYER_DEFS = [
  { slot: 1,  color: '#ef4444', dark: '#991b1b', emoji: '🦊', defaultName: 'Crimson Fox' },
  { slot: 2,  color: '#3b82f6', dark: '#1e40af', emoji: '🐼', defaultName: 'Cobalt Panda' },
  { slot: 3,  color: '#10b981', dark: '#065f46', emoji: '🐸', defaultName: 'Emerald Frog' },
  { slot: 4,  color: '#f59e0b', dark: '#92400e', emoji: '🦁', defaultName: 'Golden Lion' },
  { slot: 5,  color: '#a855f7', dark: '#581c87', emoji: '🦉', defaultName: 'Violet Owl' },
  { slot: 6,  color: '#ec4899', dark: '#831843', emoji: '🐰', defaultName: 'Berry Bunny' },
  { slot: 7,  color: '#06b6d4', dark: '#155e75', emoji: '🐧', defaultName: 'Frost Penguin' },
  { slot: 8,  color: '#f97316', dark: '#9a3412', emoji: '🐯', defaultName: 'Tangerine Tiger' },
  { slot: 9,  color: '#84cc16', dark: '#3f6212', emoji: '🦖', defaultName: 'Lime Dino' },
  { slot: 10, color: '#eab308', dark: '#854d0e', emoji: '🐻', defaultName: 'Starlight Bear' },
];

export const BOT_NAMES = [
  'Robo Elf', 'Jingle Bot', 'Frost Byte', 'Tinsel AI', 'Snow Bot',
  'Cocoa CPU', 'Mitten AI', 'Sleigh Bot', 'Comet AI', 'Bells Bot',
];

export function hexToRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

export function inkFor(hex) {
  const [r, g, b] = hexToRgb(hex);
  return r * 0.299 + g * 0.587 + b * 0.114 > 165 ? '#0f172a' : '#ffffff';
}

export class Roster {
  constructor() {
    this.slots = PLAYER_DEFS.map((d) => ({
      ...d,
      connected: false,
      name: '',
      trophies: 0,
      wins: 0,
    }));
  }

  get(slot) {
    return this.slots[slot - 1];
  }

  displayName(slot) {
    const p = this.get(slot);
    return p?.name || p?.defaultName || `Player ${slot}`;
  }

  connectedSlots() {
    return this.slots.filter((s) => s.connected);
  }

  setConnected(slot, connected, name) {
    const p = this.get(slot);
    if (!p) return;
    p.connected = connected;
    if (name !== undefined && name !== '') p.name = name;
  }

  setName(slot, name) {
    const p = this.get(slot);
    if (!p) return;
    p.name = (name || '').trim().slice(0, 16);
  }

  awardTrophies(rankedResults) {
    // rankedResults: [{ slot, isBot, ... }] ordered 1st..Nth
    const humanResults = rankedResults.filter((r) => !r.isBot && r.slot >= 1 && r.slot <= MAX_PLAYERS);
    const awards = [3, 2, 1];
    humanResults.forEach((r, idx) => {
      const pts = awards[idx] ?? 0;
      const p = this.get(r.slot);
      if (p && pts > 0) {
        p.trophies += pts;
        if (idx === 0) p.wins += 1;
      }
      r.trophyAward = pts;
    });
  }

  resetTrophies() {
    for (const s of this.slots) {
      s.trophies = 0;
      s.wins = 0;
    }
  }

  standings() {
    return [...this.slots]
      .filter((s) => s.connected || s.trophies > 0)
      .sort((a, b) => b.trophies - a.trophies || b.wins - a.wins || a.slot - b.slot);
  }
}
