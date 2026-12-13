// Hot Present — 1-10 player festive Bomb Tag elimination! Pass the ticking gift before it blows!

const W = 1920;
const H = 1080;
const BODY = 32;
const SPEED = 320;
const BOMB_SPEED = 395;

// Cozy festive arena obstacles (x, y, w, h)
const OBSTACLES = [
  { x: 430, y: 270, w: 170, h: 110, label: '🎁' },
  { x: 1320, y: 270, w: 170, h: 110, label: '🎄' },
  { x: 430, y: 690, w: 170, h: 110, label: '🎄' },
  { x: 1320, y: 690, w: 170, h: 110, label: '🎁' },
  { x: 875, y: 475, w: 170, h: 130, label: '🔥' },
];

export default {
  id: 'hot-present',
  title: 'Hot Present',
  genre: 'Party Chaos',
  icon: '🎁',
  colors: ['#ef4444', '#f59e0b'],
  tagline: 'Tag someone to pass the ticking gift-bomb before it explodes!',
  description: 'One player holds the ticking Hot Present (with extra speed!). Tag anyone to pass it along — when the fuse hits zero, BOOM! Last survivor wins.',
  controlHint: 'D-Pad + DASH + DODGE',
  phoneTip: 'Run away! If your phone buzzes, TAG someone fast!',
  botFillTarget: 5,
  options: [
    { value: 11, label: 'Standard 11s Fuse' },
    { value: 7, label: 'Chaos 7s Fuse' },
  ],
  layout: {
    stick: 'dpad',
    orientation: 'landscape',
    arrangement: 'arc',
    buttons: [
      { id: 'dash', label: 'DASH', color: '#f59e0b', size: 'large' },
      { id: 'dodge', label: 'DODGE', color: '#10b981' },
    ],
  },

  create(api) {
    const baseFuse = Number(api.option) || 11;
    let countdown = 2.5;
    let lastBeep = 4;
    let bombSlot = null;
    let fuse = baseFuse;
    let passImmune = 0;
    let pulseTick = 0;
    let shake = 0;
    let finished = false;
    const elimOrder = [];
    const particles = [];

    const actors = api.participants.map((p, i) => {
      const ang = (i / Math.max(1, api.participants.length)) * Math.PI * 2;
      return {
        ...p,
        x: W / 2 + Math.cos(ang) * 520,
        y: H / 2 + Math.sin(ang) * 320,
        fx: 1,
        fy: 0,
        alive: true,
        dash: 0,
        dashCd: 0,
        dodge: 0,
        dodgeCd: 0,
        passes: 0,
      };
    });

    function assignBomb() {
      const alive = actors.filter((a) => a.alive);
      if (alive.length === 0) return;
      const pick = alive[Math.floor(Math.random() * alive.length)];
      bombSlot = pick.slot;
      fuse = Math.max(5.5, baseFuse - elimOrder.length * 0.45);
      passImmune = 0.6;
      syncPhoneBanners();
      if (!pick.isBot) api.pad(pick.slot, { vibrate: 180, highlight: ['dash'] });
    }

    function syncPhoneBanners() {
      for (const a of actors) {
        if (a.isBot) continue;
        if (!a.alive) {
          api.sendPhone(a.slot, { banner: '💥 ELIMINATED!', subtext: 'Cheer on the survivors!' });
          api.pad(a.slot, { disabled: ['dash', 'dodge'], highlight: [] });
        } else if (a.slot === bombSlot) {
          api.sendPhone(a.slot, { banner: '🎁 YOU HAVE THE BOMB!', subtext: 'TAG SOMEONE BEFORE IT BLOWS!' });
          api.pad(a.slot, { disabled: [], highlight: ['dash'] });
        } else {
          api.sendPhone(a.slot, { banner: '🏃 RUN!', subtext: 'Stay away from the glowing present!' });
          api.pad(a.slot, { disabled: [], highlight: [] });
        }
      }
    }

    function updateScores() {
      const sorted = [...actors].sort((a, b) => Number(b.alive) - Number(a.alive) || b.passes - a.passes);
      api.setScores(sorted.map((a) => ({
        slot: a.slot,
        name: a.name,
        color: a.color,
        value: !a.alive ? '💥' : a.slot === bombSlot ? '🎁' : '✓',
        out: !a.alive,
      })));
    }

    function pushOutObstacles(a) {
      a.x = Math.max(BODY + 24, Math.min(W - BODY - 24, a.x));
      a.y = Math.max(BODY + 80, Math.min(H - BODY - 70, a.y));
      for (const o of OBSTACLES) {
        const cx = Math.max(o.x, Math.min(o.x + o.w, a.x));
        const cy = Math.max(o.y, Math.min(o.y + o.h, a.y));
        const dx = a.x - cx, dy = a.y - cy;
        const d = Math.hypot(dx, dy);
        if (d < BODY) {
          if (d < 0.001) a.y = o.y - BODY;
          else {
            a.x += (dx / d) * (BODY - d);
            a.y += (dy / d) * (BODY - d);
          }
        }
      }
    }

    function burst(x, y, color) {
      for (let i = 0; i < 36; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 160 + Math.random() * 580;
        particles.push({
          x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          r: 6 + Math.random() * 10,
          color: i % 3 === 0 ? '#fbbf24' : i % 3 === 1 ? '#ef4444' : color,
          life: 0.75, max: 0.75,
        });
      }
    }

    function botThink(a) {
      const alive = actors.filter((x) => x.alive && x.slot !== a.slot);
      const holder = actors.find((x) => x.slot === bombSlot);
      if (a.slot === bombSlot) {
        // Chase nearest victim
        let best = null, bestD = Infinity;
        for (const o of alive) {
          const d = Math.hypot(o.x - a.x, o.y - a.y);
          if (d < bestD) { bestD = d; best = o; }
        }
        if (!best) return { x: 0, y: 0, pressed: {} };
        const dx = best.x - a.x, dy = best.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        return { x: dx / d, y: dy / d, pressed: { dash: d < 220 && a.dashCd <= 0 } };
      } else if (holder) {
        // Flee from bomb holder + bias gently away from corners
        let fx = a.x - holder.x;
        let fy = a.y - holder.y;
        const d = Math.hypot(fx, fy) || 1;
        fx /= d; fy /= d;
        if (a.x < 220) fx += 0.9;
        if (a.x > W - 220) fx -= 0.9;
        if (a.y < 220) fy += 0.9;
        if (a.y > H - 220) fy -= 0.9;
        const m = Math.hypot(fx, fy) || 1;
        return {
          x: fx / m,
          y: fy / m,
          pressed: {
            dash: d < 180 && a.dashCd <= 0,
            dodge: d < 95 && a.dodgeCd <= 0,
          },
        };
      }
      return { x: 0, y: 0, pressed: {} };
    }

    for (const a of actors) pushOutObstacles(a);
    assignBomb();
    updateScores();

    return {
      onRename(slot, name) {
        const a = actors.find((x) => x.slot === slot && !x.isBot);
        if (a) a.name = name;
      },
      update(dt) {
        if (finished) return;
        const humanInputs = new Map();
        for (const a of actors) {
          if (!a.isBot) humanInputs.set(a.slot, api.readInput(a.slot));
        }

        shake = Math.max(0, shake - dt);

        if (countdown > 0) {
          countdown -= dt;
          const sec = Math.ceil(countdown);
          if (sec < lastBeep && sec >= 1) { lastBeep = sec; api.sfx.tick(); }
          api.setTimer(`READY ${Math.max(1, Math.ceil(countdown))}`);
          if (countdown <= 0) api.sfx.go();
          return;
        }

        passImmune = Math.max(0, passImmune - dt);
        fuse -= dt;
        pulseTick -= dt;
        const urgent = fuse <= 3.5;
        api.setTimer(`🎁 ${Math.max(0, fuse).toFixed(1)}s`, urgent);

        if (pulseTick <= 0) {
          pulseTick = urgent ? 0.25 : 0.6;
          api.sfx.tick();
          const holder = actors.find((a) => a.slot === bombSlot);
          if (holder && !holder.isBot && urgent) api.pad(holder.slot, { vibrate: 45 });
        }

        for (const a of actors) {
          if (!a.alive) continue;
          const inp = a.isBot ? botThink(a) : humanInputs.get(a.slot);
          a.dash = Math.max(0, a.dash - dt);
          a.dashCd = Math.max(0, a.dashCd - dt);
          a.dodge = Math.max(0, a.dodge - dt);
          a.dodgeCd = Math.max(0, a.dodgeCd - dt);

          const mag = Math.hypot(inp.x || 0, inp.y || 0);
          if (mag > 0.1) { a.fx = inp.x / mag; a.fy = inp.y / mag; }

          if (inp.pressed?.dash && a.dashCd <= 0) {
            a.dash = 0.2;
            a.dashCd = 1.6;
            api.sfx.dash();
          }
          if (inp.pressed?.dodge && a.dodgeCd <= 0 && a.slot !== bombSlot) {
            a.dodge = 0.45;
            a.dodgeCd = 3.2;
            api.sfx.pickup();
          }

          const base = a.slot === bombSlot ? BOMB_SPEED : SPEED;
          const spd = a.dash > 0 ? base * 2.15 : mag > 0.1 ? base : 0;
          if (spd > 0) {
            a.x += a.fx * spd * dt;
            a.y += a.fy * spd * dt;
          }
          pushOutObstacles(a);
        }

        // Check bomb tag pass
        const holder = actors.find((a) => a.slot === bombSlot && a.alive);
        if (holder && passImmune <= 0) {
          for (const other of actors) {
            if (!other.alive || other.slot === holder.slot || other.dodge > 0) continue;
            if (Math.hypot(other.x - holder.x, other.y - holder.y) < BODY * 2.05) {
              holder.passes += 1;
              bombSlot = other.slot;
              passImmune = 0.55;
              api.sfx.bump();
              if (!other.isBot) api.pad(other.slot, { vibrate: 180 });
              syncPhoneBanners();
              updateScores();
              break;
            }
          }
        }

        // Explosion!
        if (fuse <= 0 && holder) {
          holder.alive = false;
          elimOrder.push(holder);
          burst(holder.x, holder.y, holder.color);
          shake = 0.45;
          api.sfx.boom();
          if (!holder.isBot) api.pad(holder.slot, { vibrate: 300 });

          const alive = actors.filter((a) => a.alive);
          if (alive.length <= 1) {
            finished = true;
            const ordered = [...alive, ...[...elimOrder].reverse()];
            const ranked = ordered.map((a, idx) => ({
              slot: a.slot,
              name: a.name,
              color: a.color,
              emoji: a.emoji,
              isBot: a.isBot,
              scoreLabel: idx === 0 ? `Survivor · ${a.passes} tags` : `#${idx + 1} · ${a.passes} tags`,
            }));
            api.finish(ranked, `🎁 ${ranked[0]?.name} Survived the Hot Present!`);
            return;
          }
          assignBomb();
          updateScores();
        }

        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.94; pt.vy *= 0.94; pt.life -= dt;
          if (pt.life <= 0) particles.splice(i, 1);
        }
      },

      render(ctx) {
        ctx.save();
        if (shake > 0) ctx.translate((Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20);

        // Warm cozy holiday wood floor
        ctx.fillStyle = '#291c18';
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.08)';
        ctx.lineWidth = 2;
        for (let y = 0; y < H; y += 54) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        }

        // Festive rug in the middle
        ctx.fillStyle = 'rgba(185, 28, 28, 0.22)';
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.roundRect(140, 120, W - 280, H - 240, 48);
        ctx.fill();
        ctx.stroke();

        // Obstacles
        for (const o of OBSTACLES) {
          ctx.fillStyle = '#3f2e28';
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.roundRect(o.x, o.y, o.w, o.h, 20); ctx.fill(); ctx.stroke();
          ctx.font = '44px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(o.label, o.x + o.w / 2, o.y + o.h / 2 + 2);
        }

        // Particles
        for (const pt of particles) {
          ctx.globalAlpha = Math.max(0, pt.life / pt.max);
          ctx.fillStyle = pt.color;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Players
        const now = performance.now() * 0.008;
        for (const a of actors) {
          if (!a.alive) continue;
          const isBomb = a.slot === bombSlot;
          if (isBomb) {
            const r = BODY + 16 + Math.sin(now * (fuse < 3.5 ? 3 : 1)) * 8;
            ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 5;
            ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }

          ctx.globalAlpha = a.dodge > 0 ? 0.55 : 1;
          ctx.fillStyle = a.color;
          ctx.strokeStyle = isBomb ? '#fde047' : '#ffffff';
          ctx.lineWidth = isBomb ? 6 : 4;
          ctx.beginPath(); ctx.arc(a.x, a.y, BODY, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

          ctx.font = '26px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(isBomb ? '🎁' : a.emoji, a.x, a.y + 1);
          ctx.globalAlpha = 1;

          // Name + bomb fuse badge
          ctx.font = '800 16px system-ui, sans-serif';
          ctx.textBaseline = 'alphabetic';
          const text = isBomb ? `🔥 ${a.name} (${Math.max(0, fuse).toFixed(1)}s)` : a.name;
          const tw = ctx.measureText(text).width + 16;
          ctx.fillStyle = isBomb ? 'rgba(220, 38, 38, 0.92)' : 'rgba(15, 23, 42, 0.8)';
          ctx.beginPath(); ctx.roundRect(a.x - tw / 2, a.y - BODY - 30, tw, 22, 11); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.fillText(text, a.x, a.y - BODY - 14);
        }

        if (countdown > 0) {
          ctx.fillStyle = 'rgba(9, 14, 29, 0.45)';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#fde047';
          ctx.font = '900 150px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(Math.max(1, Math.ceil(countdown))), W / 2, H / 2);
        }

        ctx.restore();
      },
    };
  },
};
