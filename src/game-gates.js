const DURATION = 36;
const gates = Array.from({ length: 20 }, (_, i) => 2.4 + i * 1.7);
const stars = Array.from({ length: 58 }, (_, i) => ({
  angle: i * 2.39996,
  radius: 1.5 + ((i * 17) % 13),
  depth: (i * 11.2) % 47,
}));

export function createGates(stage, hud, finish, seed, sound = () => {}) {
  let time = 0;
  let next = 0;
  let score = 0;
  let streak = 0;
  let lastPulse = -2;
  let feedbackUntil = 0;
  let feedback = "";
  let pulseColor = "#74edff";
  let lastBeat = -1;
  let thrust = 0;

  function judge(text, color) {
    feedback = text;
    feedbackUntil = time + 0.85;
    pulseColor = color;
  }
  function pulse() {
    if (next >= gates.length || time - lastPulse < 0.28) return;
    lastPulse = time;
    const offset = time - gates[next];
    if (offset < -0.33) {
      judge("Early · wait for the rings to meet", "#febb69");
      sound(180, .07, "sine");
      return;
    }
    if (offset > 0.33) return;
    const perfect = Math.abs(offset) <= 0.14;
    const points = perfect ? 100 : 50;
    streak++;
    score += points;
    next++;
    judge((perfect ? "Perfect" : "Clear") + " +" + points, perfect ? "#ffda79" : "#71ffdc");
    thrust = perfect ? 1 : .55;
    sound([392, 494, 587, 784][(streak-1)%4], .20, "triangle");
  }
  function update(dt) {
    time = Math.min(DURATION, time + dt);
    thrust = Math.max(0, thrust - dt * 1.5);
    if (next < gates.length && lastBeat !== next && time >= gates[next] - .40) {
      lastBeat = next;
      sound(196, .07, "sine");
    }
    while (next < gates.length && time > gates[next] + 0.33) {
      next++;
      streak = 0;
      judge("Gate missed", "#ff8c9d");
    }
    const status = time < feedbackUntil ? feedback : next >= gates.length ? "Course clear" : "Gate " + (next + 1) + "/20";
    hud(score, status + (streak > 1 ? " · " + streak + " streak" : "") + " · " + Math.ceil(DURATION - time) + "s");
    if (time >= DURATION) finish(score);
  }
  function render() {
    stage.sky?.("pulse-nebula");
    const s = stage.shape;
    const axisX = Math.sin(time * 0.47) * 0.85;
    const axisY = Math.cos(time * 0.35) * 0.35;
    const bank = Math.cos(time * 0.47) * 0.13;
    stage.view(axisX - .22 * Math.cos(time * .5), axisY + 1.25, 8.7, axisX, axisY, -3.5, 47 + thrust * 1.5, 1.15);
    for (const star of stars) {
      const z = 5 - ((star.depth - time * 6.4) % 47 + 47) % 47;
      s("box", "#adc8ff", Math.cos(star.angle) * star.radius, Math.sin(star.angle) * star.radius, z, 0.045, 0.045, 0.39, 0, 0, 0, true);
    }
    // The violet frames form the tunnel. Cyan rings are the approaching gates.
    for (let i = 0; i < 6; i++) {
      const z = 4 - ((i * 7 - time * 6.4) % 42 + 42) % 42;
      const twist = Math.sin(z * .09 + time * .17) * .2;
      if (stage.model?.("pulse-accelerator", axisX *.55, axisY *.45, z, 1, .93, 1.15, 0, 0, twist)) continue;
      s("hoop", i % 2 ? "#454b8a" : "#69619f", axisX * 0.6, axisY * 0.5, z, 11.7, 10.5, 1.5, 0, 0, i * 0.3 + time * 0.07);
      for (let j = 0; j < 6; j++) {
        const a = j * Math.PI / 3 + i * .12;
        const x = Math.cos(a) * 5.35 + axisX * .6;
        const y = Math.sin(a) * 4.8 + axisY * .5;
        s("box", "#373b68", x, y, z, .42, 1.35, 1.8, 0, 0, a);
        s("box", j % 3 ? "#9a8fcf" : "#ff9e8d", x * .977, y * .977, z + .9, .11, .81, .035, 0, 0, a, true);
      }
    }
    for (let i = Math.min(gates.length - 1, next + 3); i >= next; i--) {
      const z = -(gates[i] - time) * 9;
      if (z < -40) continue;
      const active = i === next;
      const aligned = active && Math.abs(gates[i] - time) <= 0.14;
      s("hoop", aligned ? "#fff3ac" : active ? "#56eaff" : "#4a76ae", axisX - z * 0.018, axisY, z, 4.85, 4.85, active ? 1.7 : 0.7, 0, 0, time * 0.3, true);
    }
    // Segments leave the fixed target readable while the moving ring crosses it.
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      s("box", "#ffab69", axisX + Math.cos(angle) * 2.23, axisY + Math.sin(angle) * 2.23, .10, 0.075, 0.31, 0.12, 0, 0, angle, true);
    }
    const age = time - lastPulse;
    if (age >= 0 && age < 0.42) {
      const size = 2.4 + age * 12;
      s("ring", pulseColor, axisX, axisY, 0.22, size, size, 0.32, 0, 0, 0, true);
    }
    const shipY = axisY - 1.02 + Math.sin(time * 4) * 0.04;
    if (stage.model?.("pulse-interceptor", axisX, shipY, 2.55, .88, .88, .88, -.028, bank*.18, bank)) {
      for (const side of [-1,1]) {
        s("crystal", thrust > .4 ? "#ffb397" : "#7ed5ff", axisX + side*.42, shipY+.04+bank*side*.42, 3.96, .16, .16, .36 + thrust*.89 + Math.sin(time*39)*.08, 0, 0, bank, true);
      }
      return;
    }
    s("crystal", "#d5dfef", axisX, shipY, 2.45, 0.82, 0.46, 2.7, 0, 0, bank);
    s("crystal", "#3fa3c8", axisX, shipY + 0.19, 2.34, 0.43, 0.36, 1.02, 0, 0, bank);
    for (const side of [-1,1]) {
      s("crystal", "#ff9366", axisX + side * 0.5, shipY - 0.04, 2.7, 1.38, 0.15, 0.68, 0, -side * 0.52, bank);
      s("box", "#b3c8dc", axisX + side * 0.32, shipY + 0.13, 2.99, .11, .36, .53, -.36, 0, side * .27 + bank);
      s("box", "#454b78", axisX + side * 0.25, shipY - .04, 3.1, .24, .2, .46, 0, 0, bank);
      s("crystal", "#6feaf9", axisX + side * 0.25, shipY - 0.04, 3.42, 0.12, 0.13, 0.7 + Math.sin(time * 24) * 0.12, 0, 0, 0, true);
    }
  }
  return { update, render, pointer: pulse, key(code) {
    if (code === "Space" || code === "Enter") pulse();
  } };
}
