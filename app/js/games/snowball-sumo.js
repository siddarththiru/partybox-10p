// Snowball Sumo — 1-10 player shrinking icy arena knock-off brawler with mischievous Ghost Meteors!

const W = 1920;
const H = 1080;
const CX = W / 2;
const CY = H / 2 + 12;
const START_R = 450;
const MIN_R = 135;
const BODY = 30;

export default {
  id: 'snowball-sumo',
  title: 'Snowball Sumo',
  genre: 'Arena',
  icon: '⛄',
  colors: ['#06b6d4', '#3b82f6'],
  tagline: 'Knock rivals off the shrinking ice! Eliminated? Drop ghost meteors!',
  description: 'Ram with DASH and blast rivals with SNOWBALLS as the icy platform shrinks. Knocked-out players become Ghosts who can drop meteors on the survivors!',
  controlHint: 'D-Pad + DASH + SNOW',
  phoneTip: 'DASH to ram · SNOW to blast rivals off the ice!',
  botFillTarget: 5,
  options: [
    { value: 3, label: '3 Rounds' },
    { value: 1, label: 'Quick 1 Round' },
    { value: 5, label: '5-Round Cup' },
  ],
  layout: {
    stick: 'dpad',
    orientation: 'landscape',
    arrangement: 'arc',
    buttons: [
      { id: 'dash', label: 'DASH', color: '#f59e0b', size: 'large' },
      { id: 'snow', label: 'SNOW', color: '#38bdf8' },
    ],
  },

  create(api) {
    const totalRounds = Number(api.option) || 3;
    const matchPoints = new Map(api.participants.map((p) => [p.slot, 0]));
    let roundNum = 1;
    let arenaR = START_R;
    let roundTime = 0;
    let countdown = 2.6;
    let intermission = 0;
    let roundWinner = null;
    let shake = 0;
    let finished = false;
    let lastBeep = 4;

    let fighters = [];
    let snowballs = [];
    let meteors = [];
    let particles = [];
    let elimOrder = [];

    function initRound() {
      arenaR = START_R;
      roundTime = 0;
      countdown = 2.5;
      lastBeep = 4;
      intermission = 0;
      roundWinner = null;
      snowballs = [];
      meteors = [];
      elimOrder = [];

      fighters = api.participants.map((p, idx) => {
        const ang = (idx / Math.max(1, api.participants.length)) * Math.PI * 2;
        const dist = Math.min(START_R * 0.68, 280);
        if (!p.isBot) {
          api.sendPhone(p.slot, {
            banner: `⛄ ROUND ${roundNum}/${totalRounds} — FIGHT!`,
            subtext: 'Stay on the ice! DASH to ram · SNOW to shoot!',
          });
          api.pad(p.slot, { disabled: [], highlight: [] });
        }
        return {
          ...p,
          x: CX + Math.cos(ang) * dist,
          y: CY + Math.sin(ang) * dist,
          vx: 0,
          vy: 0,
          fx: -Math.cos(ang),
          fy: -Math.sin(ang),
          alive: true,
          dashCd: 0,
          snowCd: 0,
          ghostCd: 0,
          dashActive: 0,
        };
      });
      updateScores();
    }

    function updateScores() {
      const sorted = [...fighters].sort((a, b) => (matchPoints.get(b.slot) || 0) - (matchPoints.get(a.slot) || 0));
      api.setScores(sorted.map((f) => ({
        slot: f.slot,
        name: f.name,
        color: f.color,
        value: `${matchPoints.get(f.slot) || 0} pts`,
        out: !f.alive,
      })));
    }

    function burst(x, y, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 120 + Math.random() * 340;
        particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 6 + Math.random() * 8, color, life: 0.45, max: 0.45 });
      }
    }

    function botThink(f) {
      const living = fighters.filter((o) => o.alive && o.slot !== f.slot);
      const distCenter = Math.hypot(f.x - CX, f.y - CY);
      if (!f.alive) {
        const target = living[0];
        if (!target) return { x: 0, y: 0, pressed: {} };
        const dx = target.x - f.x, dy = target.y - f.y;
        const d = Math.hypot(dx, dy) || 1;
        return { x: dx / d, y: dy / d, pressed: { snow: d < 90 && f.ghostCd <= 0 } };
      }
      if (distCenter > arenaR - 95) {
        const dx = CX - f.x, dy = CY - f.y;
        const d = Math.hypot(dx, dy) || 1;
        return { x: dx / d, y: dy / d, pressed: { dash: distCenter > arenaR - 45 && f.dashCd <= 0 } };
      }
      let nearest = null, bestD = Infinity;
      for (const o of living) {
        const d = Math.hypot(o.x - f.x, o.y - f.y);
        if (d < bestD) { bestD = d; nearest = o; }
      }
      if (!nearest) return { x: 0, y: 0, pressed: {} };
      const dx = nearest.x - f.x, dy = nearest.y - f.y;
      const d = Math.hypot(dx, dy) || 1;
      return {
        x: dx / d,
        y: dy / d,
        pressed: {
          dash: d < 160 && f.dashCd <= 0 && Math.random() < 0.08,
          snow: d < 380 && f.snowCd <= 0 && Math.random() < 0.04,
        },
      };
    }

    function endRound() {
      const survivors = fighters.filter((f) => f.alive);
      const ordered = [...survivors, ...[...elimOrder].reverse()];
      ordered.forEach((f, idx) => {
        const pts = Math.max(0, ordered.length - idx);
        matchPoints.set(f.slot, (matchPoints.get(f.slot) || 0) + pts);
      });
      roundWinner = survivors[0] || ordered[0];
      intermission = 2.6;
      api.sfx.correct();
      updateScores();
    }

    initRound();

    return {
      onRename(slot, name) {
        const f = fighters.find((x) => x.slot === slot && !x.isBot);
        if (f) f.name = name;
      },
      update(dt) {
        if (finished) return;
        const humanInputs = new Map();
        for (const f of fighters) {
          if (!f.isBot) humanInputs.set(f.slot, api.readInput(f.slot));
        }

        shake = Math.max(0, shake - dt);

        if (intermission > 0) {
          intermission -= dt;
          api.setTimer(`ROUND ${roundNum} WINNER: ${roundWinner?.name || ''}`);
          if (intermission <= 0) {
            if (roundNum >= totalRounds) {
              finished = true;
              const ranked = [...fighters]
                .sort((a, b) => (matchPoints.get(b.slot) || 0) - (matchPoints.get(a.slot) || 0))
                .map((f) => ({
                  slot: f.slot,
                  name: f.name,
                  color: f.color,
                  emoji: f.emoji,
                  isBot: f.isBot,
                  scoreLabel: `${matchPoints.get(f.slot) || 0} pts`,
                }));
              api.finish(ranked, `⛄ ${ranked[0]?.name} Rules the Ice!`);
            } else {
              roundNum += 1;
              initRound();
            }
          }
          return;
        }

        if (countdown > 0) {
          countdown -= dt;
          const sec = Math.ceil(countdown);
          if (sec < lastBeep && sec >= 1) { lastBeep = sec; api.sfx.tick(); }
          api.setTimer(`ROUND ${roundNum}/${totalRounds} · ${Math.max(1, Math.ceil(countdown))}`);
          if (countdown <= 0) api.sfx.go();
          return;
        }

        roundTime += dt;
        // Shrink ice smoothly from START_R down to MIN_R over 40s
        arenaR = Math.max(MIN_R, START_R - roundTime * 8.2);
        const aliveList = fighters.filter((f) => f.alive);
        api.setTimer(`R${roundNum}/${totalRounds} · ${aliveList.length} LEFT`, arenaR < 220);

        for (const f of fighters) {
          const inp = f.isBot ? botThink(f) : humanInputs.get(f.slot);
          f.dashCd = Math.max(0, f.dashCd - dt);
          f.snowCd = Math.max(0, f.snowCd - dt);
          f.ghostCd = Math.max(0, f.ghostCd - dt);
          f.dashActive = Math.max(0, f.dashActive - dt);

          const mag = Math.hypot(inp.x || 0, inp.y || 0);
          if (mag > 0.1) {
            f.fx = inp.x / mag;
            f.fy = inp.y / mag;
          }

          if (f.alive) {
            // Icy momentum movement
            const accel = 980;
            if (mag > 0.1) {
              f.vx += f.fx * accel * dt;
              f.vy += f.fy * accel * dt;
            }
            const drag = Math.pow(0.11, dt);
            f.vx *= drag;
            f.vy *= drag;

            if (inp.pressed?.dash && f.dashCd <= 0) {
              f.dashCd = 1.6;
              f.dashActive = 0.25;
              f.vx += f.fx * 640;
              f.vy += f.fy * 640;
              api.sfx.dash();
              burst(f.x, f.y, '#e0f2fe', 6);
            }
            if (inp.pressed?.snow && f.snowCd <= 0) {
              f.snowCd = 1.4;
              snowballs.push({
                owner: f.slot,
                x: f.x + f.fx * (BODY + 12),
                y: f.y + f.fy * (BODY + 12),
                vx: f.fx * 720,
                vy: f.fy * 720,
                life: 1.4,
              });
              api.sfx.tick();
            }

            f.x += f.vx * dt;
            f.y += f.vy * dt;

            // Check ring-out!
            if (Math.hypot(f.x - CX, f.y - CY) > arenaR + 8) {
              f.alive = false;
              f.ghostCd = 1.2;
              elimOrder.push(f);
              burst(f.x, f.y, '#38bdf8', 22);
              shake = 0.28;
              api.sfx.boom();
              if (!f.isBot) {
                api.pad(f.slot, { vibrate: 220, disabled: ['dash'], highlight: ['snow'] });
                api.sendPhone(f.slot, {
                  banner: '👻 GHOST MODE!',
                  subtext: 'Move & tap SNOW to drop knockback meteors!',
                });
              }
              updateScores();
            }
          } else {
            // Ghost movement + meteor drop
            if (mag > 0.1) {
              f.x = Math.max(CX - START_R, Math.min(CX + START_R, f.x + f.fx * 380 * dt));
              f.y = Math.max(CY - START_R, Math.min(CY + START_R, f.y + f.fy * 380 * dt));
            }
            if (inp.pressed?.snow && f.ghostCd <= 0) {
              f.ghostCd = 3.0;
              meteors.push({ x: f.x, y: f.y, color: f.color, timer: 0.95, max: 0.95 });
              api.sfx.tick();
            }
          }
        }

        // Sumo collisions between living fighters
        const living = fighters.filter((f) => f.alive);
        for (let i = 0; i < living.length; i++) {
          for (let j = i + 1; j < living.length; j++) {
            const a = living[i], b = living[j];
            const dx = b.x - a.x, dy = b.y - a.y;
            const d = Math.hypot(dx, dy) || 0.01;
            if (d < BODY * 2) {
              const nx = dx / d, ny = dy / d;
              const overlap = BODY * 2 - d;
              a.x -= nx * overlap * 0.5; a.y -= ny * overlap * 0.5;
              b.x += nx * overlap * 0.5; b.y += ny * overlap * 0.5;

              const aPow = a.dashActive > 0 ? 520 : 210;
              const bPow = b.dashActive > 0 ? 520 : 210;
              b.vx += nx * aPow; b.vy += ny * aPow;
              a.vx -= nx * bPow; a.vy -= ny * bPow;
              api.sfx.bump();
              if (!a.isBot) api.pad(a.slot, { vibrate: 50 });
              if (!b.isBot) api.pad(b.slot, { vibrate: 50 });
              burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#ffffff', 6);
            }
          }
        }

        // Snowballs
        for (let i = snowballs.length - 1; i >= 0; i--) {
          const s = snowballs[i];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life -= dt;
          let dead = s.life <= 0;
          if (!dead) {
            for (const f of living) {
              if (f.slot === s.owner) continue;
              if (Math.hypot(f.x - s.x, f.y - s.y) < BODY + 12) {
                dead = true;
                const d = Math.hypot(s.vx, s.vy) || 1;
                f.vx += (s.vx / d) * 460;
                f.vy += (s.vy / d) * 460;
                burst(s.x, s.y, '#e0f2fe', 12);
                api.sfx.bump();
                if (!f.isBot) api.pad(f.slot, { vibrate: 90 });
                break;
              }
            }
          }
          if (dead) snowballs.splice(i, 1);
        }

        // Ghost meteors
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.timer -= dt;
          if (m.timer <= 0) {
            api.sfx.boom();
            shake = Math.max(shake, 0.2);
            burst(m.x, m.y, m.color, 18);
            for (const f of living) {
              const dx = f.x - m.x, dy = f.y - m.y;
              const d = Math.hypot(dx, dy) || 1;
              if (d < 135) {
                const force = (1 - d / 135) * 620 + 180;
                f.vx += (dx / d) * force;
                f.vy += (dy / d) * force;
                if (!f.isBot) api.pad(f.slot, { vibrate: 120 });
              }
            }
            meteors.splice(i, 1);
          }
        }

        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
          if (pt.life <= 0) particles.splice(i, 1);
        }

        // Check round end
        const remaining = fighters.filter((f) => f.alive);
        if ((fighters.length > 1 && remaining.length <= 1) || (fighters.length === 1 && remaining.length === 0) || roundTime > 48) {
          endRound();
        }
      },

      render(ctx) {
        ctx.save();
        if (shake > 0) ctx.translate((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16);

        // Deep arctic water background with animated concentric ripples
        const grad = ctx.createRadialGradient(CX, CY, arenaR * 0.6, CX, CY, 980);
        grad.addColorStop(0, '#0c4a6e');
        grad.addColorStop(1, '#082032');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        const t = performance.now() * 0.001;
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.14)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          const rr = arenaR + 30 + ((t * 40 + i * 70) % 280);
          ctx.beginPath(); ctx.arc(CX, CY, rr, 0, Math.PI * 2); ctx.stroke();
        }

        // Ice island shadow / thickness
        ctx.fillStyle = '#0369a1';
        ctx.beginPath(); ctx.arc(CX, CY + 16, arenaR + 4, 0, Math.PI * 2); ctx.fill();

        // Main ice platform
        const iceGrad = ctx.createRadialGradient(CX - 80, CY - 80, 40, CX, CY, arenaR);
        iceGrad.addColorStop(0, '#f0f9ff');
        iceGrad.addColorStop(0.75, '#bae6fd');
        iceGrad.addColorStop(1, '#7dd3fc');
        ctx.fillStyle = iceGrad;
        ctx.beginPath(); ctx.arc(CX, CY, arenaR, 0, Math.PI * 2); ctx.fill();

        // Red shrinking danger edge
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
        ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(CX, CY, Math.max(10, arenaR - 5), 0, Math.PI * 2); ctx.stroke();

        // Sumo inner ring emblem
        ctx.strokeStyle = 'rgba(14, 116, 144, 0.25)';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(CX, CY, arenaR * 0.48, 0, Math.PI * 2); ctx.stroke();

        // Ghost meteor warning zones
        for (const m of meteors) {
          const p = 1 - m.timer / m.max;
          ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(m.x, m.y, 105, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = m.color;
          ctx.beginPath(); ctx.arc(m.x, m.y, 105 * p, 0, Math.PI * 2); ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1;
        }

        // Snowballs
        for (const s of snowballs) {
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(s.x, s.y, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }

        // Particles
        for (const pt of particles) {
          ctx.globalAlpha = Math.max(0, pt.life / pt.max);
          ctx.fillStyle = pt.color;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Living fighters
        for (const f of fighters) {
          if (!f.alive) continue;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
          ctx.beginPath(); ctx.ellipse(f.x, f.y + BODY * 0.78, BODY * 0.9, BODY * 0.35, 0, 0, Math.PI * 2); ctx.fill();

          ctx.fillStyle = f.color;
          ctx.strokeStyle = f.dashActive > 0 ? '#fde047' : '#ffffff';
          ctx.lineWidth = f.dashActive > 0 ? 7 : 5;
          ctx.beginPath(); ctx.arc(f.x, f.y, BODY, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

          ctx.font = '26px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(f.emoji, f.x, f.y + 1);

          // Name pill
          ctx.font = '800 16px system-ui, sans-serif';
          ctx.textBaseline = 'alphabetic';
          const tw = ctx.measureText(f.name).width + 14;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
          ctx.beginPath(); ctx.roundRect(f.x - tw / 2, f.y - BODY - 28, tw, 22, 10); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.fillText(f.name, f.x, f.y - BODY - 12);
        }

        // Ghosts floating above
        for (const f of fighters) {
          if (f.alive) continue;
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = f.color;
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 6]);
          ctx.beginPath(); ctx.arc(f.x, f.y, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = '20px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('👻', f.x, f.y);
          ctx.globalAlpha = 1;
        }

        if (countdown > 0) {
          ctx.fillStyle = 'rgba(9, 14, 29, 0.42)';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 150px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(Math.max(1, Math.ceil(countdown))), W / 2, H / 2);
        } else if (intermission > 0 && roundWinner) {
          ctx.fillStyle = 'rgba(9, 14, 29, 0.58)';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#fde047';
          ctx.font = '900 72px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${roundWinner.emoji} ${roundWinner.name} Wins Round ${roundNum}!`, W / 2, H / 2);
        }

        ctx.restore();
      },
    };
  },
};
