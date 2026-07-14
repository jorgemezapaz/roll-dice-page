/**
 * Mesa de Dados — lógica de partida, física de dados y confeti.
 */

const PIP_MASK = {
  1: [0, 0, 0, 0, 1, 0, 0, 0, 0],
  2: [1, 0, 0, 0, 0, 0, 0, 0, 1],
  3: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  4: [1, 0, 1, 0, 0, 0, 1, 0, 1],
  5: [1, 0, 1, 0, 1, 0, 1, 0, 1],
  6: [1, 0, 1, 1, 0, 1, 1, 0, 1],
};

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const rand = (min, max) => Math.random() * (max - min) + min;
const randInt = (min, max) => Math.floor(rand(min, max + 1));
const sum = (arr) => arr.reduce((a, b) => a + b, 0);

const el = {
  setup: document.getElementById("setup"),
  table: document.getElementById("table"),
  diceCount: document.getElementById("dice-count"),
  diceMinus: document.getElementById("dice-minus"),
  dicePlus: document.getElementById("dice-plus"),
  startBtn: document.getElementById("start-btn"),
  configBtn: document.getElementById("config-btn"),
  verdict: document.getElementById("verdict"),
  tieOverlay: document.getElementById("tie-overlay"),
  tieDetail: document.getElementById("tie-detail"),
  rerollBtn: document.getElementById("reroll-btn"),
};

/** @type {{ diceCount: number, winMode: 'high' | 'low' }} */
let config = { diceCount: 2, winMode: "high" };

/** @type {{ a: number[] | null, b: number[] | null }} */
const state = { a: null, b: null };

/** @type {{ a: boolean, b: boolean }} */
const busy = { a: false, b: false };

/** @type {Record<'a'|'b', number | null>} */
const animFrames = { a: null, b: null };

/** @type {Record<'a'|'b', { stop: () => void } | null>} */
const confettiCtrls = { a: null, b: null };

function clampDice(n) {
  return Math.min(10, Math.max(1, Math.round(Number(n)) || 1));
}

function syncStepper() {
  const n = clampDice(el.diceCount.value);
  el.diceCount.value = String(n);
  el.diceMinus.disabled = n <= 1;
  el.dicePlus.disabled = n >= 10;
}

function getWinMode() {
  const checked = document.querySelector('input[name="win-mode"]:checked');
  return checked?.value === "low" ? "low" : "high";
}

function modeLabel() {
  return config.winMode === "high" ? "mayor" : "menor";
}

function playerName(side) {
  return side === "a" ? "Jugador 1" : "Jugador 2";
}

function statusEl(side) {
  return document.querySelector(`[data-status="${side}"]`);
}

function totalEl(side) {
  return document.querySelector(`[data-total="${side}"]`);
}

function pitEl(side) {
  return document.querySelector(`[data-pit="${side}"]`);
}

function rollBtn(side) {
  return document.querySelector(`[data-roll="${side}"]`);
}

function winBanner(side) {
  return document.querySelector(`[data-win="${side}"]`);
}

function confettiCanvas(side) {
  return document.querySelector(`[data-confetti="${side}"]`);
}

function setStatus(side, text, kind = "") {
  const node = statusEl(side);
  node.textContent = text;
  node.classList.remove("is-win", "is-lose");
  if (kind) node.classList.add(kind);
}

function setTotal(side, value, { pop = false } = {}) {
  const node = totalEl(side);
  node.textContent = value == null ? "—" : String(value);
  node.classList.remove("is-pop");

  if (pop && value != null) {
    // Retrigger CSS animation even if class was already present
    void node.offsetWidth;
    node.classList.add("is-pop");
    node.addEventListener(
      "animationend",
      () => node.classList.remove("is-pop"),
      { once: true },
    );
  }
}

function setVerdict(text, kind = "wait") {
  el.verdict.textContent = text;
  el.verdict.classList.remove("is-win", "is-tie", "is-wait");
  el.verdict.classList.add(`is-${kind}`);
}

function createDieElement(value, sizePx) {
  const die = document.createElement("div");
  die.className = "die";
  die.style.setProperty("--die-size", `${sizePx}px`);
  die.style.width = `${sizePx}px`;
  die.style.height = `${sizePx}px`;

  const face = document.createElement("div");
  face.className = "die__face";
  face.dataset.value = String(value);

  for (let i = 0; i < 9; i++) {
    const pip = document.createElement("span");
    pip.className = "pip";
    if (PIP_MASK[value][i]) pip.classList.add("is-on");
    face.appendChild(pip);
  }

  die.appendChild(face);
  return die;
}

function setDieFace(die, value) {
  const face = die.querySelector(".die__face");
  face.dataset.value = String(value);
  const pips = face.querySelectorAll(".pip");
  const mask = PIP_MASK[value];
  pips.forEach((pip, i) => {
    pip.classList.toggle("is-on", Boolean(mask[i]));
  });
}

function dieSizeFor(count, pit) {
  const { width, height } = pit.getBoundingClientRect();
  const area = Math.max(width * height, 1);
  const ideal = Math.sqrt(area / (count * 2.2));
  return Math.max(28, Math.min(52, Math.floor(ideal)));
}

function clearPit(side) {
  const pit = pitEl(side);
  pit.classList.remove("is-settled");
  pit.replaceChildren();
}

function stopAnim(side) {
  if (animFrames[side] != null) {
    cancelAnimationFrame(animFrames[side]);
    animFrames[side] = null;
  }
}

function stopConfetti(side) {
  if (confettiCtrls[side]) {
    confettiCtrls[side].stop();
    confettiCtrls[side] = null;
  }
  const canvas = confettiCanvas(side);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function clearVictory() {
  for (const side of ["a", "b"]) {
    winBanner(side).hidden = true;
    stopConfetti(side);
  }
}

function hideTie() {
  el.tieOverlay.hidden = true;
}

function clearSide(side) {
  stopAnim(side);
  busy[side] = false;
  state[side] = null;
  clearPit(side);
  setTotal(side, null);
  setStatus(side, "Listo para lanzar");
  rollBtn(side).disabled = false;
}

function clearTable() {
  clearVictory();
  hideTie();
  clearSide("a");
  clearSide("b");
  setVerdict("Esperando tiradas…", "wait");
}

function settleDice(side, values) {
  const pit = pitEl(side);
  const size = dieSizeFor(values.length, pit);
  pit.classList.add("is-settled");
  pit.replaceChildren();
  for (const v of values) {
    pit.appendChild(createDieElement(v, size));
  }
}

/**
 * Física ligera: rebote en bordes de la bandeja.
 */
function startRoll(side) {
  if (busy[side]) return;

  clearVictory();
  hideTie();

  // Nueva tirada invalida el resultado previo de este lado
  state[side] = null;
  setTotal(side, null);
  setStatus(side, "Rodando…");
  rollBtn(side).disabled = true;
  busy[side] = true;

  // Si el otro ya tenía resultado, volver a esperar
  updateMidWhileWaiting();

  const pit = pitEl(side);
  pit.classList.remove("is-settled");
  pit.replaceChildren();

  const count = config.diceCount;
  const size = dieSizeFor(count, pit);
  const rect = pit.getBoundingClientRect();
  const W = rect.width;
  const H = rect.height;
  const pad = 2;

  /** @type {Array<{ el: HTMLElement, x: number, y: number, vx: number, vy: number, rot: number, vr: number, value: number, flipAt: number }>} */
  const dice = [];

  for (let i = 0; i < count; i++) {
    const value = randInt(1, 6);
    const node = createDieElement(value, size);
    const x = rand(pad, Math.max(pad, W - size - pad));
    const y = rand(pad, Math.max(pad, H - size - pad));
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
    node.style.transform = `rotate(0deg)`;
    pit.appendChild(node);

    dice.push({
      el: node,
      x,
      y,
      vx: rand(-220, 220) || 120,
      vy: rand(-220, 220) || -120,
      rot: rand(0, 360),
      vr: rand(-420, 420),
      value,
      flipAt: performance.now() + rand(60, 140),
    });
  }

  const duration = prefersReducedMotion()
    ? 400
    : rand(2000, 4000);
  const start = performance.now();
  let last = start;

  const finals = Array.from({ length: count }, () => randInt(1, 6));

  function frame(now) {
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    const t = now - start;

    for (const d of dice) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vr * dt;

      if (d.x <= pad) {
        d.x = pad;
        d.vx = Math.abs(d.vx) * rand(0.85, 1.05);
      } else if (d.x + size >= W - pad) {
        d.x = W - pad - size;
        d.vx = -Math.abs(d.vx) * rand(0.85, 1.05);
      }

      if (d.y <= pad) {
        d.y = pad;
        d.vy = Math.abs(d.vy) * rand(0.85, 1.05);
      } else if (d.y + size >= H - pad) {
        d.y = H - pad - size;
        d.vy = -Math.abs(d.vy) * rand(0.85, 1.05);
      }

      // Fricción suave hacia el final
      const progress = Math.min(1, t / duration);
      const damp = 1 - progress * 0.35;
      d.vx *= 1 - (1 - damp) * dt * 2;
      d.vy *= 1 - (1 - damp) * dt * 2;

      if (now >= d.flipAt && progress < 0.92) {
        d.value = randInt(1, 6);
        setDieFace(d.el, d.value);
        d.flipAt = now + rand(50, 130);
      }

      d.el.style.left = `${d.x}px`;
      d.el.style.top = `${d.y}px`;
      d.el.style.transform = `rotate(${d.rot}deg)`;
    }

    if (t < duration) {
      animFrames[side] = requestAnimationFrame(frame);
      return;
    }

    animFrames[side] = null;
    finishRoll(side, finals);
  }

  animFrames[side] = requestAnimationFrame(frame);
}

function finishRoll(side, values) {
  state[side] = values;
  busy[side] = false;
  settleDice(side, values);
  setTotal(side, sum(values), { pop: true });
  rollBtn(side).disabled = false;
  resolveDuel();
}

function updateMidWhileWaiting() {
  const aReady = state.a != null;
  const bReady = state.b != null;

  if (!aReady && !bReady) {
    setVerdict("Esperando tiradas…", "wait");
    if (!busy.a) setStatus("a", "Listo para lanzar");
    if (!busy.b) setStatus("b", "Listo para lanzar");
    return;
  }

  setVerdict("Esperando al otro…", "wait");
  if (busy.a) setStatus("a", "Rodando…");
  else if (aReady) setStatus("a", "Esperando al otro…");
  else setStatus("a", "Listo para lanzar");

  if (busy.b) setStatus("b", "Rodando…");
  else if (bReady) setStatus("b", "Esperando al otro…");
  else setStatus("b", "Listo para lanzar");
}

function resolveDuel() {
  const aReady = state.a != null;
  const bReady = state.b != null;

  if (!aReady || !bReady) {
    updateMidWhileWaiting();
    return;
  }

  const totalA = sum(state.a);
  const totalB = sum(state.b);

  if (totalA === totalB) {
    showTie(totalA);
    return;
  }

  let winner;
  if (config.winMode === "high") {
    winner = totalA > totalB ? "a" : "b";
  } else {
    winner = totalA < totalB ? "a" : "b";
  }
  const loser = winner === "a" ? "b" : "a";

  setVerdict(`Gana ${playerName(winner)} (${modeLabel()})`, "win");
  setStatus(winner, "¡Ganaste!", "is-win");
  setStatus(loser, "Perdiste", "is-lose");
  showVictory(winner);
}

function showTie(total) {
  clearVictory();
  setVerdict("Empate", "tie");
  setStatus("a", "Empate");
  setStatus("b", "Empate");
  el.tieDetail.textContent = `Ambos sacaron ${total}`;
  el.tieOverlay.hidden = false;
}

function showVictory(side) {
  winBanner(side).hidden = false;
  if (!prefersReducedMotion()) {
    confettiCtrls[side] = runConfetti(confettiCanvas(side));
  }
}

function runConfetti(canvas) {
  const wrap = canvas.parentElement;
  const resize = () => {
    const r = wrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(r.width * dpr));
    canvas.height = Math.max(1, Math.floor(r.height * dpr));
    canvas.style.width = `${r.width}px`;
    canvas.style.height = `${r.height}px`;
    return dpr;
  };

  let dpr = resize();
  const ctx = canvas.getContext("2d");
  const colors = ["#e4c65a", "#7ddea3", "#f0d878", "#f3f0e6", "#c9a227", "#5ecf9a"];

  const particles = Array.from({ length: 55 }, () => ({
    x: rand(0, canvas.width / dpr),
    y: rand(-40, -5),
    w: rand(4, 9),
    h: rand(6, 12),
    vx: rand(-40, 40),
    vy: rand(60, 160),
    rot: rand(0, Math.PI * 2),
    vr: rand(-4, 4),
    color: colors[randInt(0, colors.length - 1)],
  }));

  let raf = 0;
  let running = true;
  let last = performance.now();
  const endAt = last + 3200;

  function tick(now) {
    if (!running) return;
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    ctx.clearRect(0, 0, w, h);

    for (const p of particles) {
      p.vy += 180 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;

      if (p.y > h + 20) {
        p.y = rand(-30, -5);
        p.x = rand(0, w);
        p.vy = rand(60, 140);
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }

    if (now < endAt) {
      raf = requestAnimationFrame(tick);
    } else {
      ctx.clearRect(0, 0, w, h);
      running = false;
    }
  }

  raf = requestAnimationFrame(tick);

  return {
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}

function startGame() {
  config = {
    diceCount: clampDice(el.diceCount.value),
    winMode: getWinMode(),
  };
  el.diceCount.value = String(config.diceCount);
  clearTable();
  el.setup.hidden = true;
  el.table.hidden = false;
}

function backToSetup() {
  stopAnim("a");
  stopAnim("b");
  clearTable();
  el.table.hidden = true;
  el.setup.hidden = false;
}

function rerollBoth() {
  clearTable();
}

/* —— Eventos setup —— */

el.diceMinus.addEventListener("click", () => {
  el.diceCount.value = String(clampDice(Number(el.diceCount.value) - 1));
  syncStepper();
});

el.dicePlus.addEventListener("click", () => {
  el.diceCount.value = String(clampDice(Number(el.diceCount.value) + 1));
  syncStepper();
});

el.diceCount.addEventListener("change", syncStepper);
el.diceCount.addEventListener("input", syncStepper);

el.startBtn.addEventListener("click", startGame);
el.configBtn.addEventListener("click", backToSetup);
el.rerollBtn.addEventListener("click", rerollBoth);

rollBtn("a").addEventListener("click", () => startRoll("a"));
rollBtn("b").addEventListener("click", () => startRoll("b"));

syncStepper();
