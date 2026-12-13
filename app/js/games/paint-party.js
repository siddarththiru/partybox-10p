// Paint Party — 1-10 player territory turf war (adapted from open-source joinstick/examples/paint-party).
import { hexToRgb, inkFor } from '../players.js';

const W = 1920;
const H = 1080;
const CELL = 6;
const GW = W / CELL;
const GH = H / CELL;
const SPEED = 300;
const DASH_SPEED = 940;
const DASH_TIME = 0.18;
const DASH_CD = 1.0;
const BOMB_CD = 4.2;
const BODY = 38;
const BRUSH = 28;
const BOMB_R = 135;

export default {
  id: 'paint-party',
  title: 'Paint Party',
  genre: 'Territory',
  icon: '🎨',
  colors: ['#f97316', '#ec4899'],
  tagline: 'Cover the floor in your color — dash & drop paint bombs!',
  description: 'Adapted from open-source Joinstick Paint Party for up to 10 players. Move, dash across enemy turf, and detonate paint bombs to claim the biggest share.',
  controlHint: 'D-Pad + DASH + BOMB',
  phoneTip: 'Move to paint · DASH to burst · BOMB for huge splat!',
  botFillTarget: 4,
  options: [
    { value: 60, label: '60s Standard' },
    { value: 45, label: '45s Blitz' },
    { value: 90, label: '90s Marathon' },
  ],
  layout: {
    stick: 'dpad',
    orientation: 'landscape',
    arrangement: 'arc',
    buttons: [
      { id: 'dash', label: 'DASH', color: '#f59e0b', size: 'large' },
      { id: 'bomb', label: 'BOMB', color: '#ef4444', haptic: 0 },
    ],
  },

  create(api) {
    const duration = Number(api.option) || 60;
    const paintCanvas = document.createElement('canvas');
    paintCanvas.width = GW;
    paintCanvas.height = GH;
    const pctx = paintCanvas.getContext('2d');
    const grid = new Uint8Array(GW * GH);
    const imgData = pctx.createImageData(GW, GH);
    const counts = new Int32Array(12);
    counts[0] = grid.length;

    const rgbaBySlot = new Map();
    const actors = new Map();
    const particles = [];
    let shake = 0;
    let countdown = 3.0;
    let timeLeft = duration;
    let finished = false;
    let scoreTick = 0;
    let lastBeep = 4;

    function spawnActor(p, idx, total) {
      const rgb = hexToRgb(p.color);
      rgbaBySlot.set(p.slot, [...rgb, 255]);
      const angle = (idx / Math.max(1, total)) * Math.PI * 2;
      const rx = W * 0.34;
      const ry = H * 0.3;
      const actor = {
        ...p,
        x: W / 2 + Math.cos(angle) * rx,
        y: H / 2 + Math.sin(angle) * ry,
        fx: -Math.cos(angle),
        fy: -Math.sin(angle),
        dash: 0,
        dashCd: 0,
        bombCd: 0,
        bumpCd: 0,
        boomAnim: 0,
        aiAngle: Math.random() * Math.PI * 2,
        aiTimer: 0.4 + Math.random() * 0.8,
        lastDisabled: '',
      };
      actors.set(p.slot, actor);
      stamp(actor.x, actor.y, BRUSH * 1.4, p.slot);
    }

    api.participants.forEach((p, idx) => spawnActor(p, idx, api.participants.length));
    pctx.putImageData(imgData, 0, 0);

    function stamp(px, py, pr, slot) {
      const rgba = rgbaBySlot.get(slot);
      if (!rgba) return;
      const cx = px / CELL;
      const cy = py / CELL;
      const r = pr / CELL;
      const r2 = r * r;
      const y0 = Math.max(0, Math.floor(cy - r));
      const y1 = Math.min(GH - 1, Math.ceil(cy + r));
      const x0 = Math.max(0, Math.floor(cx - r));
      const x1 = Math.min(GW - 1, Math.ceil(cx + r));
      for (let y = y0; y <= y1; y++) {
        const dy2 = (y - cy) * (y - cy);
        for (let x = x0; x <= x1; x++) {
          const dx = x - cx;
          if (dx * dx + dy2 > r2) continue;
          const i = y * GW + x;
          const prev = grid[i];
          if (prev === slot) continue;
          counts[prev]--;
          counts[slot]++;
          grid[i] = slot;
          const o = i * 4;
          imgData.data[o] = rgba[0];
          imgData.data[o + 1] = rgba[1];
          imgData.data[o + 2] = rgba[2];
          imgData.data[o + 3] = 255;
        }
      }
    }

    function splat(x, y, r, slot) {
      stamp(x, y, r, slot);
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = r + Math.random() * r * 0.45;
        stamp(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.14 + Math.random() * 0.16), slot);
      }
    }

    function burst(x, y, color) {
      for (let i = 0; i < 16; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 280 + Math.random() * 580;
        particles.push({
          x, y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 7 + Math.random() * 11,
          color,
          life: 0.42,
          max: 0.42,
        });
      }
    }

    function pct(slot) {
      return Math.round((counts[slot] / grid.length) * 1000) / 10;
    }

    function botInput(a, dt) {
      a.aiTimer -= dt;
      if (a.aiTimer <= 0 || a.x < 120 || a.x > W - 120 || a.y < 120 || a.y > H - 120) {
        // Sample 6 candidate directions and bias toward tiles not owned by this bot
        let bestAngle = Math.random() * Math.PI * 2;
        let bestScore = -1;
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + Math.random() * 0.5;
          const sx = Math.max(80, Math.min(W - 80, a.x + Math.cos(ang) * 180));
          const sy = Math.max(80, Math.min(H - 80, a.y + Math.sin(ang) * 180));
          const cell = grid[Math.floor(sy / CELL) * GW + Math.floor(sx / CELL)];
          const sc = (cell === a.slot ? 0.2 : cell === 0 ? 1.0 : 1.3) + Math.random() * 0.3;
          if (sc > bestScore) { bestScore = sc; bestAngle = ang; }
        }
        a.aiAngle = bestAngle;
        a.aiTimer = 0.45 + Math.random() * 0.65;
      }
      return {
        x: Math.cos(a.aiAngle),
        y: Math.sin(a.aiAngle),
        pressed: {
          dash: a.dashCd <= 0 && Math.random() < 0.03,
          bomb: a.bombCd <= 0 && Math.random() < 0.04,
        },
      };
    }

    function updateScores() {
      const list = [...actors.values()]
        .map((a) => ({ slot: a.slot, name: a.name, color: a.color, value: `${pct(a.slot).toFixed(1)}%`, raw: counts[a.slot] }))
        .sort((a, b) => b.raw - a.raw);
      api.setScores(list);
    }

    return {
      onJoin(slot) {
        if (!actors.has(slot)) {
          const p = api.roster.get(slot);
          if (p) spawnActor({ slot, name: api.roster.displayName(slot), color: p.color, dark: p.dark, emoji: p.emoji, isBot: false }, slot, 10);
        }
      },
      onRename(slot, name) {
        const a = actors.get(slot);
        if (a && !a.isBot) a.name = name;
      },
      update(dt) {
        if (finished) return;

        // Always drain inputs so presses during countdown never fire on GO
        const inputs = new Map();
        for (const a of actors.values()) {
          if (!a.isBot) inputs.set(a.slot, api.readInput(a.slot));
        }

        if (countdown > 0) {
          countdown -= dt;
          const sec = Math.ceil(countdown);
          if (sec < lastBeep && sec >= 1) {
            lastBeep = sec;
            api.sfx.tick();
          }
          api.setTimer(countdown > 0 ? `READY ${Math.max(1, Math.ceil(countdown))}` : 'GO!');
          if (countdown <= 0) api.sfx.go();
          return;
        }

        timeLeft = Math.max(0, timeLeft - dt);
        api.setTimer(`${Math.ceil(timeLeft)}s`, timeLeft <= 10);
        shake = Math.max(0, shake - dt);

        let painted = false;
        for (const a of actors.values()) {
          const inp = a.isBot ? botInput(a, dt) : inputs.get(a.slot);
          a.dash = Math.max(0, a.dash - dt);
          a.dashCd = Math.max(0, a.dashCd - dt);
          a.bombCd = Math.max(0, a.bombCd - dt);
          a.bumpCd = Math.max(0, a.bumpCd - dt);
          a.boomAnim = Math.max(0, a.boomAnim - dt);

          const mag = Math.hypot(inp.x, inp.y);
          if (mag > 0.1) {
            a.fx = inp.x / mag;
            a.fy = inp.y / mag;
          }

          if (inp.pressed.dash && a.dashCd <= 0) {
            a.dash = DASH_TIME;
            a.dashCd = DASH_CD;
            api.sfx.dash();
          }
          if (inp.pressed.bomb && a.bombCd <= 0) {
            a.bombCd = BOMB_CD;
            a.boomAnim = 0.35;
            splat(a.x, a.y, BOMB_R, a.slot);
            burst(a.x, a.y, a.color);
            shake = Math.max(shake, 0.22);
            api.sfx.splat();
            if (!a.isBot) api.pad(a.slot, { vibrate: 140 });
            painted = true;
          }

          const spd = a.dash > 0 ? DASH_SPEED : mag > 0.1 ? SPEED : 0;
          if (spd > 0) {
            a.x = Math.max(BODY + 16, Math.min(W - BODY - 16, a.x + a.fx * spd * dt));
            a.y = Math.max(BODY + 76, Math.min(H - BODY - 68, a.y + a.fy * spd * dt));
            stamp(a.x, a.y, a.dash > 0 ? BRUSH * 1.35 : BRUSH, a.slot);
            painted = true;
          }

          if (!a.isBot) {
            const dis = [];
            if (a.dashCd > 0) dis.push('dash');
            if (a.bombCd > 0) dis.push('bomb');
            const key = dis.join(',');
            if (key !== a.lastDisabled) {
              a.lastDisabled = key;
              api.pad(a.slot, { disabled: dis });
            }
          }
        }

        // Player-to-player bump physics
        const list = [...actors.values()];
        for (let i = 0; i < list.length; i++) {
          for (let j = i + 1; j < list.length; j++) {
            const a = list[i], b = list[j];
            const dx = b.x - a.x, dy = b.y - a.y;
            const d = Math.hypot(dx, dy) || 0.01;
            if (d < BODY * 2) {
              const push = (BODY * 2 - d) * 0.55;
              const nx = dx / d, ny = dy / d;
              a.x = Math.max(BODY + 16, Math.min(W - BODY - 16, a.x - nx * push));
              a.y = Math.max(BODY + 76, Math.min(H - BODY - 68, a.y - ny * push));
              b.x = Math.max(BODY + 16, Math.min(W - BODY - 16, b.x + nx * push));
              b.y = Math.max(BODY + 76, Math.min(H - BODY - 68, b.y + ny * push));
              if (a.bumpCd <= 0 && b.bumpCd <= 0) {
                api.sfx.bump();
                if (!a.isBot) api.pad(a.slot, { vibrate: 45 });
                if (!b.isBot) api.pad(b.slot, { vibrate: 45 });
                a.bumpCd = b.bumpCd = 0.45;
              }
            }
          }
        }

        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vx *= 0.92;
          pt.vy *= 0.92;
          pt.life -= dt;
          if (pt.life <= 0) particles.splice(i, 1);
        }

        if (painted) pctx.putImageData(imgData, 0, 0);

        scoreTick += dt;
        if (scoreTick >= 0.2) {
          scoreTick = 0;
          updateScores();
        }

        if (timeLeft <= 0) {
          finished = true;
          const ranked = [...actors.values()]
            .sort((a, b) => counts[b.slot] - counts[a.slot])
            .map((a) => ({
              slot: a.slot,
              name: a.name,
              color: a.color,
              emoji: a.emoji,
              isBot: a.isBot,
              scoreLabel: `${pct(a.slot).toFixed(1)}% floor`,
            }));
          api.finish(ranked, `${ranked[0]?.name} Painted the Town!`);
        }
      },

      render(ctx) {
        ctx.save();
        if (shake > 0) {
          ctx.translate((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
        }

        // Warm party studio floor with subtle tile grid
        ctx.fillStyle = '#f3eee4';
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = 'rgba(130, 108, 76, 0.14)';
        ctx.lineWidth = 2;
        for (let x = 0; x < W; x += 80) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
        }
        for (let y = 0; y < H; y += 80) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        }

        // Paint layer
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(paintCanvas, 0, 0, W, H);

        // Droplet particles
        for (const pt of particles) {
          ctx.globalAlpha = Math.max(0, pt.life / pt.max);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r * (pt.life / pt.max), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Blobs
        for (const a of actors.values()) {
          if (a.boomAnim > 0) {
            const t = 1 - a.boomAnim / 0.35;
            ctx.strokeStyle = a.color;
            ctx.globalAlpha = 1 - t;
            ctx.lineWidth = 10 * (1 - t);
            ctx.beginPath();
            ctx.arc(a.x, a.y, BODY + t * BOMB_R, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }

          // Shadow
          ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
          ctx.beginPath();
          ctx.ellipse(a.x, a.y + BODY * 0.72, BODY * 0.9, BODY * 0.35, 0, 0, Math.PI * 2);
          ctx.fill();

          // Body
          const scale = a.dash > 0 ? 1.14 : 1;
          ctx.fillStyle = a.color;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(a.x, a.y, BODY * scale, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Eyes looking in facing direction
          const ex = a.fx * 9, ey = a.fy * 9;
          for (const side of [-1, 1]) {
            const px = a.x + ex - a.fy * side * 11;
            const py = a.y + ey + a.fx * side * 11;
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#0f172a';
            ctx.beginPath(); ctx.arc(px + a.fx * 3, py + a.fy * 3, 4, 0, Math.PI * 2); ctx.fill();
          }

          // Name badge
          ctx.font = '800 18px system-ui, sans-serif';
          ctx.textAlign = 'center';
          const label = a.name;
          const tw = ctx.measureText(label).width + 18;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
          roundRect(ctx, a.x - tw / 2, a.y - BODY - 32, tw, 24, 12);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.fillText(label, a.x, a.y - BODY - 14);
        }

        // Countdown overlay
        if (countdown > 0) {
          ctx.fillStyle = 'rgba(9, 14, 29, 0.42)';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 160px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(Math.max(1, Math.ceil(countdown))), W / 2, H / 2);
        }

        ctx.restore();
      },
    };
  },
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
