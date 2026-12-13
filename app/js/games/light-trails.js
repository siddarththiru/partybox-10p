// Neon Light Trails — 1-10 player Tron / Curve Fever survival arcade with periodic gaps, Boost & Phase pickups.

const W = 1920;
const H = 1080;
const CELL = 4;
const GW = W / CELL;
const GH = H / CELL;
const MARGIN_X = 64;
const MARGIN_TOP = 84;
const MARGIN_BOT = 74;

export default {
  id: 'light-trails',
  title: 'Neon Light Trails',
  genre: 'Survival',
  icon: '⚡',
  colors: ['#a855f7', '#ec4899'],
  tagline: 'Leave glowing trails, dodge rivals & grab phase pickups — last alive wins!',
  description: 'Classic high-speed light-cycle survival for up to 10 players. Steer left/right on the D-pad, hit BOOST to cut off rivals, and use PHASE to slip through trails.',
  controlHint: 'D-Pad Left/Right + BOOST + PHASE',
  phoneTip: 'Steer Left/Right · BOOST to cut rivals off · PHASE passes through trails!',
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
      { id: 'boost', label: 'BOOST', color: '#f59e0b', size: 'large' },
      { id: 'phase', label: 'PHASE', color: '#06b6d4' },
    ],
  },

  create(api) {
    const totalRounds = Number(api.option) || 3;
    const points = new Map(api.participants.map((p) => [p.slot, 0]));
    const trailCanvas = document.createElement('canvas');
    trailCanvas.width = W;
    trailCanvas.height = H;
    const tctx = trailCanvas.getContext('2d');
    const grid = new Uint8Array(GW * GH);

    let roundNum = 1;
    let countdown = 2.4;
    let lastBeep = 4;
    let roundTime = 0;
    let intermission = 0;
    let roundWinner = null;
    let finished = false;
    let shrink = 0;
    let riders = [];
    let pickups = [];
    let particles = [];
    let elimOrder = [];
    let pickupTimer = 2.5;

    function bounds() {
      return {
        l: MARGIN_X + shrink,
        r: W - MARGIN_X - shrink,
        t: MARGIN_TOP + shrink * 0.55,
        b: H - MARGIN_BOT - shrink * 0.55,
      };
    }

    function markCell(x, y, val) {
      const gx = Math.floor(x / CELL);
      const gy = Math.floor(y / CELL);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = gx + dx, ny = gy + dy;
          if (nx >= 0 && nx < GW && ny >= 0 && ny < GH) grid[ny * GW + nx] = val;
        }
      }
    }

    function checkHit(x, y) {
      const bd = bounds();
      if (x < bd.l + 6 || x > bd.r - 6 || y < bd.t + 6 || y > bd.b - 6) return true;
      const gx = Math.floor(x / CELL);
      const gy = Math.floor(y / CELL);
      if (gx < 0 || gx >= GW || gy < 0 || gy >= GH) return true;
      return grid[gy * GW + gx] !== 0;
    }

    function spawnPickup() {
      const bd = bounds();
      const pad = 90;
      if (bd.r - bd.l < pad * 2.5 || bd.b - bd.t < pad * 2.5) return;
      pickups.push({
        x: bd.l + pad + Math.random() * (bd.r - bd.l - pad * 2),
        y: bd.t + pad + Math.random() * (bd.b - bd.t - pad * 2),
        kind: Math.random() < 0.55 ? 'phase' : 'boost',
        life: 14,
      });
    }

    function burst(x, y, color) {
      for (let i = 0; i < 20; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 140 + Math.random() * 400;
        particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 4 + Math.random() * 6, color, life: 0.55, max: 0.55 });
      }
    }

    function initRound() {
      grid.fill(0);
      tctx.clearRect(0, 0, W, H);
      shrink = 0;
      roundTime = 0;
      countdown = 2.4;
      lastBeep = 4;
      intermission = 0;
      roundWinner = null;
      pickups = [];
      elimOrder = [];
      pickupTimer = 2.2;

      const total = api.participants.length;
      riders = api.participants.map((p, idx) => {
        const ang = (idx / Math.max(1, total)) * Math.PI * 2;
        const rx = 560, ry = 290;
        const x = W / 2 + Math.cos(ang) * rx;
        const y = H / 2 + Math.sin(ang) * ry;
        const dir = ang + Math.PI + (Math.random() - 0.5) * 0.45;
        if (!p.isBot) {
          api.pad(p.slot, { disabled: [], highlight: [] });
          api.sendPhone(p.slot, {
            banner: `⚡ ROUND ${roundNum}/${totalRounds}`,
            subtext: 'Steer Left/Right · Don’t touch any trail or wall!',
          });
        }
        return {
          ...p,
          x, y,
          px: x, py: y,
          ang: dir,
          alive: true,
          boostTimer: 0,
          boostCd: 0,
          phaseTimer: 0,
          phaseCharges: 1,
          gapCycle: 2.2 + Math.random() * 2.0,
          gapActive: 0,
          grace: 0.45,
          lastUi: '',
        };
      });
      updateScores();
    }

    function updateScores() {
      const sorted = [...riders].sort((a, b) => (points.get(b.slot) || 0) - (points.get(a.slot) || 0));
      api.setScores(sorted.map((r) => ({
        slot: r.slot,
        name: r.name,
        color: r.color,
        value: `${points.get(r.slot) || 0} pts`,
        out: !r.alive,
      })));
    }

    function botSteer(r) {
      // Raycast 3 feelers ahead (left, straight, right)
      const feel = (offsetAng) => {
        const a = r.ang + offsetAng;
        for (let d = 18; d <= 220; d += 12) {
          if (checkHit(r.x + Math.cos(a) * d, r.y + Math.sin(a) * d)) return d;
        }
        return 230;
      };
      const ahead = feel(0);
      const left = feel(-0.55);
      const right = feel(0.55);
      let x = 0;
      if (ahead < 120) x = left > right ? -1 : 1;
      else if (left < 55) x = 1;
      else if (right < 55) x = -1;
      return {
        x,
        pressed: {
          phase: ahead < 32 && r.phaseCharges > 0 && r.phaseTimer <= 0,
          boost: ahead > 200 && r.boostCd <= 0 && Math.random() < 0.015,
        },
      };
    }

    function endRound() {
      const alive = riders.filter((r) => r.alive);
      const ordered = [...alive, ...[...elimOrder].reverse()];
      ordered.forEach((r, idx) => {
        points.set(r.slot, (points.get(r.slot) || 0) + Math.max(0, ordered.length - idx));
      });
      roundWinner = alive[0] || ordered[0];
      intermission = 2.4;
      api.sfx.correct();
      updateScores();
    }

    initRound();

    return {
      onRename(slot, name) {
        const r = riders.find((x) => x.slot === slot && !x.isBot);
        if (r) r.name = name;
      },
      update(dt) {
        if (finished) return;
        const humanInputs = new Map();
        for (const r of riders) {
          if (!r.isBot) humanInputs.set(r.slot, api.readInput(r.slot));
        }

        if (intermission > 0) {
          intermission -= dt;
          api.setTimer(`R${roundNum} WINNER: ${roundWinner?.name || ''}`);
          if (intermission <= 0) {
            if (roundNum >= totalRounds) {
              finished = true;
              const ranked = [...riders]
                .sort((a, b) => (points.get(b.slot) || 0) - (points.get(a.slot) || 0))
                .map((r) => ({
                  slot: r.slot,
                  name: r.name,
                  color: r.color,
                  emoji: r.emoji,
                  isBot: r.isBot,
                  scoreLabel: `${points.get(r.slot) || 0} pts`,
                }));
              api.finish(ranked, `⚡ ${ranked[0]?.name} Owns the Grid!`);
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
        if (roundTime > 12) shrink = Math.min(260, (roundTime - 12) * 7.5);
        pickupTimer -= dt;
        if (pickupTimer <= 0 && pickups.length < 4) {
          spawnPickup();
          pickupTimer = 4.2;
        }
        for (let i = pickups.length - 1; i >= 0; i--) {
          pickups[i].life -= dt;
          if (pickups[i].life <= 0) pickups.splice(i, 1);
        }

        const aliveCount = riders.filter((r) => r.alive).length;
        api.setTimer(`R${roundNum}/${totalRounds} · ${aliveCount} ALIVE`, aliveCount <= 2);

        for (const r of riders) {
          if (!r.alive) continue;
          const inp = r.isBot ? botSteer(r) : humanInputs.get(r.slot);
          r.boostTimer = Math.max(0, r.boostTimer - dt);
          r.boostCd = Math.max(0, r.boostCd - dt);
          r.phaseTimer = Math.max(0, r.phaseTimer - dt);
          r.grace = Math.max(0, r.grace - dt);

          // Automatic periodic trail gaps so enclosed traps stay escapable
          r.gapCycle -= dt;
          if (r.gapCycle <= 0) {
            r.gapActive = 0.34;
            r.gapCycle = 3.2 + Math.random() * 1.4;
          }
          r.gapActive = Math.max(0, r.gapActive - dt);

          if (inp.pressed?.boost && r.boostCd <= 0) {
            r.boostTimer = 1.4;
            r.boostCd = 4.0;
            api.sfx.dash();
          }
          if (inp.pressed?.phase && r.phaseCharges > 0 && r.phaseTimer <= 0) {
            r.phaseCharges -= 1;
            r.phaseTimer = 1.5;
            api.sfx.pickup();
            if (!r.isBot) api.pad(r.slot, { vibrate: 60 });
          }

          const steer = inp.x || 0;
          r.ang += steer * 3.1 * dt;
          const spd = r.boostTimer > 0 ? 335 : 225;
          r.px = r.x;
          r.py = r.y;
          r.x += Math.cos(r.ang) * spd * dt;
          r.y += Math.sin(r.ang) * spd * dt;

          // Check pickups
          for (let i = pickups.length - 1; i >= 0; i--) {
            const pk = pickups[i];
            if (Math.hypot(r.x - pk.x, r.y - pk.y) < 30) {
              if (pk.kind === 'phase') r.phaseCharges = Math.min(3, r.phaseCharges + 1);
              else { r.boostTimer = 2.0; r.boostCd = 0; }
              api.sfx.pickup();
              if (!r.isBot) api.pad(r.slot, { vibrate: 50 });
              pickups.splice(i, 1);
            }
          }

          // Check collision (wall always kills; trails kill unless phasing or in initial grace)
          const bd = bounds();
          const hitWall = r.x < bd.l + 6 || r.x > bd.r - 6 || r.y < bd.t + 6 || r.y > bd.b - 6;
          const probeX = r.x + Math.cos(r.ang) * 9;
          const probeY = r.y + Math.sin(r.ang) * 9;
          const hitTrail = r.grace <= 0 && r.phaseTimer <= 0 && checkHit(probeX, probeY);

          if (hitWall || hitTrail) {
            r.alive = false;
            elimOrder.push(r);
            burst(r.x, r.y, r.color);
            api.sfx.boom();
            if (!r.isBot) {
              api.pad(r.slot, { vibrate: 200, disabled: ['boost', 'phase'] });
              api.sendPhone(r.slot, { banner: '💥 CRASHED!', subtext: 'Watch the final survivors!' });
            }
            updateScores();
            continue;
          }

          // Draw trail segment if not in gap / phase / initial grace
          if (r.grace <= 0 && r.gapActive <= 0 && r.phaseTimer <= 0) {
            tctx.strokeStyle = r.color;
            tctx.lineWidth = 10;
            tctx.lineCap = 'round';
            tctx.beginPath();
            tctx.moveTo(r.px, r.py);
            tctx.lineTo(r.x, r.y);
            tctx.stroke();

            // Deposit trail cells slightly behind nose so rider doesn't collide with itself
            const bx = r.px - Math.cos(r.ang) * 6;
            const by = r.py - Math.sin(r.ang) * 6;
            markCell(bx, by, r.slot);
          }

          if (!r.isBot) {
            const dis = [];
            if (r.boostCd > 0) dis.push('boost');
            if (r.phaseCharges <= 0) dis.push('phase');
            const key = dis.join(',') + ':' + r.phaseCharges;
            if (key !== r.lastUi) {
              r.lastUi = key;
              api.pad(r.slot, { disabled: dis, highlight: r.phaseCharges > 0 ? ['phase'] : [] });
            }
          }
        }

        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
          if (pt.life <= 0) particles.splice(i, 1);
        }

        const remaining = riders.filter((r) => r.alive);
        if ((riders.length > 1 && remaining.length <= 1) || (riders.length === 1 && remaining.length === 0) || roundTime > 48) {
          endRound();
        }
      },

      render(ctx) {
        // Dark neon grid
        ctx.fillStyle = '#070b18';
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = 'rgba(99, 102, 241, 0.14)';
        ctx.lineWidth = 1.5;
        for (let x = 0; x < W; x += 64) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
        }
        for (let y = 0; y < H; y += 64) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        }

        // Shrinking neon arena walls
        const bd = bounds();
        ctx.fillStyle = 'rgba(239, 68, 68, 0.12)';
        ctx.fillRect(0, 0, W, bd.t);
        ctx.fillRect(0, bd.b, W, H - bd.b);
        ctx.fillRect(0, bd.t, bd.l, bd.b - bd.t);
        ctx.fillRect(bd.r, bd.t, W - bd.r, bd.b - bd.t);

        ctx.strokeStyle = shrink > 1 ? '#f43f5e' : '#38bdf8';
        ctx.lineWidth = 5;
        ctx.strokeRect(bd.l, bd.t, bd.r - bd.l, bd.b - bd.t);

        // Trails layer
        ctx.drawImage(trailCanvas, 0, 0);

        // Pickups
        for (const pk of pickups) {
          const col = pk.kind === 'phase' ? '#06b6d4' : '#fbbf24';
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(pk.x, pk.y, 18, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.font = '18px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(pk.kind === 'phase' ? '👻' : '⚡', pk.x, pk.y + 1);
        }

        // Particles
        for (const pt of particles) {
          ctx.globalAlpha = Math.max(0, pt.life / pt.max);
          ctx.fillStyle = pt.color;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Riders
        for (const r of riders) {
          if (!r.alive) continue;
          ctx.save();
          ctx.translate(r.x, r.y);
          ctx.rotate(r.ang);

          // Gap imminent or phase aura
          if (r.phaseTimer > 0) {
            ctx.strokeStyle = '#06b6d4';
            ctx.lineWidth = 4;
            ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
          } else if (r.gapCycle < 0.45) {
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.stroke();
          }

          // Glowing cycle arrow
          ctx.fillStyle = r.phaseTimer > 0 ? '#67e8f9' : r.color;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(18, 0);
          ctx.lineTo(-12, -11);
          ctx.lineTo(-7, 0);
          ctx.lineTo(-12, 11);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // Name tag
          ctx.font = '800 14px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.fillStyle = '#fff';
          ctx.fillText(r.name, r.x, r.y - 22);
        }

        if (countdown > 0) {
          ctx.fillStyle = 'rgba(7, 11, 24, 0.48)';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#38bdf8';
          ctx.font = '900 150px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(Math.max(1, Math.ceil(countdown))), W / 2, H / 2);
        } else if (intermission > 0 && roundWinner) {
          ctx.fillStyle = 'rgba(7, 11, 24, 0.6)';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#fde047';
          ctx.font = '900 72px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`⚡ ${roundWinner.name} Survived Round ${roundNum}!`, W / 2, H / 2);
        }
      },
    };
  },
};
