import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800.css";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/space-mono/400.css";
import "./style.css";
import { cabinets, byId } from "./cabinets.js";
import { icon } from "./icons.js";
import { mountArcadeArt } from "./arcade-art.js";
import * as club from "./club.js";
import { makeChallengeLink, readChallenge } from "./challenges.js";
import { arcadeScore, personalStanding, rankingTable } from "./high-scores.js";
import { showHomeVideo } from "./home-video.js";

const app = document.querySelector("#app");
const portal = document.querySelector("#portal");
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const num = (v) => Number(v).toLocaleString();
let profile,
  profileError = "",
  room = null,
  page = "floor",
  boardGame = "drive";
let disposers = [],
  endGame,
  modalVersion = 0,
  boardVersion = 0,
  triggerElement;
let boardTimer,
  modalType = "",
  audioCtx,
  audioEnabled = false;
try {
  audioEnabled = localStorage.getItem("hop-sound") === "on";
} catch {}
let stopBoard, stopFloor, activeChallenge, shareableRun;
let expandedBoard = false;
let stopInitials;
let stopRace, playingRace;
const landingParams = new URLSearchParams(location.search);
let pendingInviteOrCabinet = landingParams.has("club") || landingParams.has("play");
function syncHomeVideo() {
  showHomeVideo(page === "floor" && !room && !modalType && !pendingInviteOrCabinet);
}
const cleanArt = () => {
  disposers.forEach((stop) => stop?.());
  disposers = [];
};
function drawArt(root = app) {
  root
    .querySelectorAll("[data-art]")
    .forEach((el) =>
      disposers.push(mountArcadeArt(el, { kind: el.dataset.art })),
    );
}
function avatar() {
  return '<span class="avatar" aria-hidden="true"><svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path d="M4 3h8v2h2v7h-2v2H4v-2H2V5h2z" fill="#a693ef"/><path d="M3 6h10v2h-1v2H9V8H7v2H4V8H3zM6 12h4v1H6z" fill="#292434"/><path d="M4 3h2v2H4z" fill="#eee2ff"/></svg></span>';
}
function header() {
  return `<header class="top"><div class="header-inner"><a class="brand" href="#floor" aria-label="The Hang Out Place home"><img src="/mark.svg" alt=""><span>HANG OUT<span class="brand-small">PLACE</span></span></a>
<nav aria-label="Arcade navigation">${[
    ["floor", "arcade", "Arcade floor"],
    ["boards", "cup", "Leaderboards"],
    ["clubs", "group", "Private clubs"],
  ]
    .map(
      ([id, ic, label]) =>
        `<a href="#${id}" class="nav-item ${page === id ? "active" : ""}" ${page === id ? 'aria-current="page"' : ""}>${icon(ic, 17)}<span>${label}</span></a>`,
    )
    .join("")}</nav>
<button class="profile-btn" data-act="profile" aria-label="Edit player pass">${avatar()}<span class="profile-copy"><small>PLAYER PASS</small><b data-handle>${esc(profile?.handle || "Guest player")}</b></span>${icon("chevron", 14)}</button></div></header>`;
}
function btn(act, label, ico = "arrow", cls = "primary") {
  return `<button class="button ${cls}" data-act="${act}">${icon(ico, 17)}${label}</button>`;
}
function scopePill() {
  return room
    ? `<div class="room-bar"><span>${icon("lock", 15)} Playing in <b>${esc(room.name)}</b></span><div class="room-actions"><button data-act="race">${icon("play", 15)} Race a friend</button><button data-act="club-qr">${icon("group", 15)} Invite friends</button><button data-act="leave">Public arcade ${icon("arrow", 14)}</button></div></div>`
    : "";
}
function cabinetCard(g, i) {
  return `<button class="cab-card" data-act="play:${g.id}" style="--accent:${g.accent}" aria-label="Play ${g.title}">
<div class="card-art" data-art="${g.id}"></div><div class="card-info"><div><small class="genre"><i></i>${g.genre}</small><h3>${g.title}</h3></div><span class="circle-action">${icon("diagonal", 19)}</span></div></button>`;
}
function floor() {
  return `<main class="wrap">${scopePill()}<section class="hero"><div class="hero-art" data-art="hero"></div><div class="hero-shade"></div><div class="hero-copy"><div class="eyebrow hero-kicker"><span class="beam"></span> AFTER-HOURS ARCADE</div><h1>THE HANG<br><em>OUT PLACE.</em></h1><p>Play six 3D cabinets, chase high scores, and challenge friends in your own private club.</p><div class="actions">${btn("play:drive", "Play Night Drive", "play")}${btn("walk", "Explore in 3D", "arcade", "secondary")}</div></div><div class="hero-caption"><i></i> FEATURED CABINET <b>NIGHT DRIVE</b></div></section>
<section class="floor-section"><div class="section-head"><div><div class="eyebrow"><span class="beam"></span> THE LINEUP</div><h2>ARCADE FLOOR<span>.</span></h2></div><span class="count-label"><i></i> ${String(cabinets.length).padStart(2, "0")} CABINETS</span></div><div class="cab-grid">${cabinets.map(cabinetCard).join("")}</div></section></main>`;
}
function boardView() {
  return `<main class="wrap subpage">${scopePill()}<div class="eyebrow"><span class="beam"></span> ${room ? "PRIVATE CLUB" : "PUBLIC ARCADE"}</div>
    <div class="section-head"><div><h1>HIGH SCORES<span>.</span></h1><p>The top ten personal bests on each cabinet. Equal scores share a rank.</p></div></div>
    <div class="board-panel"><div class="tabs" role="group" aria-label="Choose leaderboard">${cabinets.map((g) => `<button class="tab ${g.id === boardGame ? "on" : ""}" data-act="board:${g.id}" aria-pressed="${g.id === boardGame}">${icon(g.icon)}${g.title}</button>`).join("")}</div>
    <div class="score-screen"><div class="board-label"><div><small class="screen-kicker">${esc(room?.name || "Worldwide")} · High scores</small><b>${esc(byId[boardGame].title)}</b></div><span>${icon(room ? "lock" : "globe", 15)} ${room ? "INVITE ONLY" : "GLOBAL"}</span></div>
    <div id="scores" aria-live="polite"><div class="empty">Loading scores…</div></div></div></div></main>`;
}
async function refreshBoard(quiet = false) {
  const target = document.querySelector("#scores");
  if (!target) return;
  const version = ++boardVersion;
  try {
    const [rows, standing] = await Promise.all([
      club.getBoard(boardGame, room?.code ?? null),
      club.getStanding(boardGame, room?.code ?? null),
    ]);
    if (version !== boardVersion || !target.isConnected) return;
    target.innerHTML = rows.length
      ? rankingTable(rows, expandedBoard, esc) + personalStanding(standing)
      : `<div class="empty">${icon("cup", 32)}<h3>First score is yours to set.</h3><p>Finish a run of ${byId[boardGame].title} to put your name here.</p>${btn("play:" + boardGame, "Play " + byId[boardGame].title, "play")}</div>`;
  } catch (err) {
    if (
      version === boardVersion &&
      target.isConnected &&
      (!quiet || !target.querySelector("table"))
    )
      target.innerHTML = `<div class="empty"><h3>Scores couldn’t load.</h3><p>${esc(err.message)}</p>${btn("retry-board", "Try again", "return", "secondary")}</div>`;
  }
}
function clubsView() {
  return `<main class="wrap subpage">${scopePill()}<div class="eyebrow"><span class="beam"></span> FRIENDS ONLY</div><h1>PRIVATE CLUBS<span>.</span></h1><p>Create an invite-only arcade for your friends. Every cabinet gets its own club leaderboard.</p><div class="club-grid"><form class="panel" id="create-club"><div class="panel-icon">${icon("lock", 24)}</div><h2>Start a club</h2><label for="club-name">Club name</label><input id="club-name" name="name" maxlength="32" required placeholder="Friday night crew"><button class="button primary" type="submit">${icon("plus", 16)}Create private club</button><output></output></form>
<form class="panel" id="join-club"><div class="panel-icon alt">${icon("ticket", 24)}</div><h2>Join your friends</h2><label for="join-code">Invite code or link</label><input id="join-code" name="code" autocomplete="off" required placeholder="Paste an invite"><button class="button secondary" type="submit">${icon("arrow", 16)}Join club</button><output></output></form></div>
<div class="my-clubs"><h2>Your clubs</h2>${(profile?.rooms || []).length ? profile.rooms.map((r) => `<div class="club-row"><div>${icon("lock", 16)} <b>${esc(r.name)}</b></div><div><button class="link-btn" data-act="invite:${esc(r.code)}">${icon("copy", 14)} Copy invite</button><button class="button secondary" data-act="enter:${esc(r.code)}">Enter club ${icon("arrow", 14)}</button></div></div>`).join("") : `<p>${esc(profileError || "Clubs you create or join will appear here.")}</p>`}</div></main>`;
}
function render() {
  cleanArt();
  stopBoard?.();
  stopBoard = null;
  clearInterval(boardTimer);
  boardVersion++;
  app.innerHTML =
    header() +
    (page === "boards"
      ? boardView()
      : page === "clubs"
        ? clubsView()
        : floor()) +
    `<footer class="wrap"><span><img src="/mark.svg" alt=""> THE HANG OUT PLACE</span><button class="footer-share" data-act="public-qr">${icon("ticket", 15)} Share arcade</button></footer>`;
  drawArt();
  syncHomeVideo();
  if (page === "boards") {
    refreshBoard();
    const boardElement = document.querySelector("#scores");
    import("./live-board.js")
      .then(({ subscribeBoard }) => {
        if (!boardElement.isConnected) return;
        stopBoard = subscribeBoard(boardGame, room?.code ?? null, () => {
          if (!modalType && !document.hidden) refreshBoard(true);
        });
      })
      .catch(() => {
        /* The periodic refresh also works on networks without WebSockets. */
      });
    boardTimer = setInterval(() => {
      if (!document.hidden && !modalType) refreshBoard(true);
    }, 12000);
  }
}
function navigate(p) {
  if (!["floor", "boards", "clubs"].includes(p)) p = "floor";
  if (location.hash !== "#" + p) {
    location.hash = p;
  } else {
    page = p;
    render();
    window.scrollTo(0, 0);
  }
}
function toast(s) {
  let t = document.querySelector(".toast");
  if (!t) {
    t = document.createElement("div");
    t.className = "toast";
    t.setAttribute("role", "status");
    document.body.append(t);
  }
  t.textContent = s;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.remove(), 3200);
}
function dialog(html, type) {
  stopRace?.();
  stopRace = null;
  stopInitials?.();
  stopInitials = null;
  if (!modalType) triggerElement = document.activeElement;
  modalType = type;
  syncHomeVideo();
  const label = {
    game: "Arcade cabinet",
    walk: "Walkable arcade",
    invite: "Share link",
    profile: "Player settings",
    race: "Private Night Drive race",
  }[type];
  portal.innerHTML = `<div class="overlay"><section class="dialog ${type === "game" ? "game-dialog" : type === "walk" ? "walk-dialog" : ""}" role="dialog" aria-modal="true" aria-label="${label}">${type === "walk" ? "" : `<button class="x-btn" aria-label="Close" data-act="close">${icon("close", 20)}</button>`}${html}</section></div>`;
  document.body.classList.add("modal-open");
  portal.querySelector(".dialog").tabIndex = -1;
  portal.querySelector(".dialog").focus({ preventScroll: true });
}
function closeDialog() {
  stopRace?.();
  stopRace = null;
  if (playingRace) {
    const { code, raceId } = playingRace;
    playingRace = null;
    import("./race-api.js")
      .then(({ leaveRace }) => leaveRace(code, raceId))
      .catch((error) => toast(error.message));
  }
  stopInitials?.();
  stopInitials = null;
  modalVersion++;
  stopFloor?.();
  stopFloor = null;
  endGame?.();
  endGame = null;
  modalType = "";
  portal.innerHTML = "";
  document.body.classList.remove("modal-open");
  syncHomeVideo();
  if (triggerElement?.isConnected)
    triggerElement.focus({ preventScroll: true });
  if (page === "boards") refreshBoard(true);
}
async function openRace(raceId = null) {
  if (!room) return;
  const version = ++modalVersion;
  const raceRoom = room;
  dialog(
    '<div class="race-host"><div class="empty">Opening race…</div></div>',
    "race",
  );
  const container = portal.querySelector(".race-host");
  void import("./games.js").then(engine => engine.prepareCabinet("drive")).catch(() => {});
  try {
    const { startRaceView } = await import("./race-view.js");
    if (version !== modalVersion) return;
    stopRace = startRaceView({
      container,
      room: raceRoom,
      raceId,
      onClose: closeDialog,
      onReady: (id) => {
        if (version !== modalVersion) return;
        const url = new URL(location.pathname, location.origin);
        url.searchParams.set("club", raceRoom.code);
        url.searchParams.set("race", id);
        url.hash = page;
        history.replaceState({}, "", url);
      },
      onPlay: (session) => {
        if (version !== modalVersion) return;
        startRun("drive", false, { ...session, code: raceRoom.code });
      },
    });
  } catch (error) {
    if (version === modalVersion)
      container.innerHTML = `<div class="empty">${esc(error.message)} ${btn("close", "Back to club")}</div>`;
  }
}
async function startFriendRace() {
  if (room) return openRace();
  const version = ++modalVersion;
  dialog(
    '<div class="empty" role="status">Opening your private race room…</div>',
    "race",
  );
  try {
    const player = profile ?? (await club.getProfile());
    if (version !== modalVersion) return;
    const savedCode = localStorage.getItem("hop.hosted-race-room");
    let hosted = player.rooms.find((entry) => entry.code === savedCode);
    if (!hosted) {
      hosted = await club.createRoom(
        (player.handle + "’s race room").slice(0, 32),
      );
      localStorage.setItem("hop.hosted-race-room", hosted.code);
    }
    if (version !== modalVersion) return;
    profile = player;
    rememberRoom(hosted);
    render();
    openRace();
  } catch (error) {
    if (version === modalVersion)
      dialog(
        `<div class="empty"><h3>Couldn’t open the room.</h3><p>${esc(error.message)}</p>${btn("race", "Try again")}</div>`,
        "race",
      );
  }
}
async function openFloor() {
  const version = ++modalVersion;
  dialog(
    '<div class="floor-host"><div class="empty">Opening the 3D floor…</div></div>',
    "walk",
  );
  const container = portal.querySelector(".floor-host");
  try {
    const { startFloor } = await import("./floor3d.js");
    if (version !== modalVersion) return;
    container.replaceChildren();
    const stop = await startFloor({
      container,
      roomCode: room?.code ?? null,
      onClose: closeDialog,
      onPlay: (id) => {
        closeDialog();
        openGame(id);
      },
    });
    if (version === modalVersion) stopFloor = stop;
    else stop();
  } catch (err) {
    if (version === modalVersion)
      container.innerHTML = `<div class="empty"><h3>Couldn’t open the 3D floor.</h3><p>${esc(err.message)}</p>${btn("close", "Back to cabinets", "arrow")}</div>`;
  }
}
function cue(note = 320, duration = .13, wave = "triangle") {
  if (!audioEnabled) return;
  try {
    audioCtx ??= new AudioContext();
    audioCtx.resume();
    const osc = audioCtx.createOscillator(),
      gain = audioCtx.createGain();
    osc.type = wave;
    osc.frequency.value = note;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.start();
    osc.stop(audioCtx.currentTime + duration + .01);
  } catch {}
}
function openGame(id) {
  if (!byId[id]) return;
  void import("./games.js").then(engine => engine.prepareCabinet(id)).catch(() => {});
  modalVersion++;
  endGame?.();
  endGame = null;
  const g = byId[id];
  const challenge =
    activeChallenge?.game === id && activeChallenge.code === room?.code
      ? activeChallenge
      : null;
  dialog(
    `<div class="cabinet-preview" aria-hidden="true"></div>
    <div class="game-intro" style="--accent:${g.accent}">
      <div class="eyebrow">${esc(room?.name || "Public arcade")} / ${g.genre}</div>
      <h2>${g.title}</h2><p>${g.desc}</p>
      ${challenge ? `<div class="challenge-strip">${icon("cup")} Beat ${esc(challenge.handle)}’s <b>${num(challenge.score)}</b></div>` : ""}
      <div class="controls-note"><b>CONTROLS</b>${g.controls}</div>
      <div class="intro-actions">${btn("start:" + id, "Start run", "play")}${id === "drive" ? btn("race", "Race a friend", "group", "secondary") : ""}<span class="cabinet-record"></span></div>
      <p class="inline-status" role="status"></p>
    </div>`,
    "game",
  );
  mountArcadeArt(portal.querySelector(".cabinet-preview"), { kind: id });
  const record = portal.querySelector(".cabinet-record");
  club
    .getBoard(id, room?.code ?? null)
    .then((rows) => {
      if (!record.isConnected) return;
      record.innerHTML = rows.length
        ? `${icon("cup", 15)} Record <b>${num(rows[0].score)}</b> · ${esc(rows[0].handle)}`
        : "First high score is up for grabs.";
    })
    .catch(() => {});
}
async function startRun(id, practice = false, race = null) {
  const version = ++modalVersion;
  const g = byId[id],
    button = portal.querySelector(".game-intro .button"),
    status = portal.querySelector(".inline-status");
  if (button) button.disabled = true;
  if (status) status.textContent = "Opening cabinet…";
  let run, engine;
  try {
    engine = await import("./games.js");
    if (!race) {
      if (status) status.textContent = "Preparing 3D artwork…";
      await Promise.race([engine.prepareCabinet(id), new Promise(resolve => setTimeout(resolve, 4500))]);
    }
  } catch (e) {
    if (version !== modalVersion) return;
    const feedback = `The game files couldn’t load. Check your connection and refresh the arcade. <button class="link-btn" data-act="reload:${id}">Refresh arcade</button>`;
    if (race) {
      dialog(`<div class="empty" role="alert">${feedback}</div>`, "race");
    } else if (status) {
      status.innerHTML = feedback;
    }
    return;
  }
  if (version !== modalVersion) return;
  try {
    run = race ? race.run : practice ? null : await club.beginRun(id, room?.code ?? null);
  } catch (e) {
    if (version !== modalVersion) return;
    if (button) button.disabled = false;
    if (status)
      status.innerHTML = `${esc(e.message)} <button class="link-btn" data-act="practice:${id}">Play an unranked practice run</button>`;
    return;
  }
  if (version !== modalVersion) return;
  playingRace = race;
  cue(400);
  dialog(
    `<div class="game-top"><div class="eyebrow">${race ? "HEAD-TO-HEAD / " : ""}${practice ? "PRACTICE" : esc(room?.name || "PUBLIC ARCADE")}</div><h2>${g.title}</h2></div><div class="game-hud"><span>SCORE <b id="hud-score">0</b></span><span id="hud-detail"></span><button data-act="sound" id="sound" aria-label="${audioEnabled ? "Mute" : "Enable sound"}">${icon(audioEnabled ? "sound" : "muted", 16)}</button></div><div class="canvas-frame"><canvas tabindex="0" aria-label="${g.title} playfield. ${g.controls}"></canvas></div><div class="game-hint">${g.controls}${race ? " · Leaving forfeits this race." : ""}</div>`,
    "game",
  );
  const canvas = portal.querySelector("canvas");
  canvas.focus({ preventScroll: true });
  let ended = false;
  let previousScore = 0;
  try {
    endGame = engine.startGame({
      id,
      canvas,
      seed: race?.seed,
      raceStartTime: race?.raceStartTime,
      onCue: cue,
      onHud: ({ score, detail }) => {
        if (version !== modalVersion) return;
        if (
          id !== "gates" && id !== "pinball" && score > previousScore &&
          (id !== "drive" || score - previousScore >= 45)
        ) {
          cue(id === "orbit" ? 760 : id === "stack" ? 500 : 620);
        }
        previousScore = score;
        document.querySelector("#hud-score").textContent = num(score);
        document.querySelector("#hud-detail").textContent = detail || "";
      },
      onFinish: ({ score }) => {
        if (ended || version !== modalVersion) return;
        ended = true;
        playingRace = null;
        queueMicrotask(() => finish(id, run, score, version, race));
      },
    });
  } catch (e) {
    if (race) {
      closeDialog();
      toast("Could not open the race. " + e.message);
      openRace(race.raceId);
      return;
    }
    openGame(id);
    portal.querySelector(".inline-status").textContent =
      "Could not open cabinet. " + e.message;
  }
}
async function finish(id, run, score, version, race = null) {
  if (version !== modalVersion) return;
  endGame?.();
  endGame = null;
  cue(660);
  const g = byId[id];
  dialog(
    `<div class="result"><div class="eyebrow">${esc(g.title)} / RUN COMPLETE</div><h2>FINAL SCORE</h2><strong class="final-score">${arcadeScore(score)}</strong><p id="save-msg" role="status">${run ? "Saving to the leaderboard…" : "Practice run · unranked"}</p><div class="result-standing"></div><div class="initials-slot"></div><div class="actions">${race ? btn("race:" + race.raceId, "View race result", "group") : btn("replay:" + id, "Play again", "return")}${btn("results:" + id, "Leaderboard", "cup", "secondary")}</div></div>`,
    "game",
  );
  if (!run) return;
  const save = async () => {
    const msg = portal.querySelector("#save-msg");
    if (!msg) return;
    msg.textContent = "Saving to the leaderboard…";
    try {
      const res = await club.finishRun(run, score);
      if (version === modalVersion) {
        msg.textContent =
          (res.improved ? "New personal best! " : "Score saved. ") +
          "Best: " +
          num(res.best);
        const rankSlot = portal.querySelector(".result-standing");
        club
          .getStanding(id, run.code)
          .then((standing) => {
            if (!rankSlot.isConnected) return;
            rankSlot.innerHTML = personalStanding(standing);
            if (res.improved && standing.rank === 1)
              portal.querySelector(".result h2").textContent = "HIGH SCORE!";
          })
          .catch(() => {});
        if (res.improved)
          initialsEditor(portal.querySelector(".initials-slot"));
        if (run.code) {
          shareableRun = run;
          if (
            activeChallenge?.game === id &&
            activeChallenge.code === run.code
          ) {
            const difference = score - activeChallenge.score;
            const rival = activeChallenge.handle;
            msg.textContent +=
              difference > 0
                ? ` · You beat ${rival} by ${num(difference)}.`
                : difference === 0
                  ? ` · You tied ${rival}.`
                  : ` · ${rival} leads by ${num(-difference)}.`;
          }
          portal
            .querySelector(".result .actions")
            .insertAdjacentHTML(
              "beforeend",
              btn("challenge", "Challenge a friend", "copy", "secondary"),
            );
        }
      }
    } catch (e) {
      if (version === modalVersion) {
        msg.innerHTML = `Score pending. ${esc(e.message)} <button class="link-btn" id="resave">Retry save</button>`;
        msg.querySelector("button").onclick = save;
      }
    }
  };
  await save();
}
async function initialsEditor(container) {
  if (!container) return;
  try {
    const { mountInitials } = await import("./initials.js");
    if (!container.isConnected) return;
    stopInitials = mountInitials(container, {
      initials: profile?.initials,
      onSave: async (value) => {
        profile = await club.setInitials(value);
        if (page === "boards") refreshBoard(true);
      },
    });
  } catch {
    /* The score is already saved. The player pass can be reopened later. */
  }
}
function profileDialog() {
  dialog(
    `<form class="profile-form" id="profile-form"><div class="eyebrow"><span class="beam"></span> PLAYER PASS</div><h2>Your callsign</h2><p>This is the name shown beside your scores.</p><label for="handle">Player name</label><input id="handle" name="handle" value="${esc(profile?.handle || "")}" required minlength="2" maxlength="24" autocomplete="nickname"><button class="button primary">Save callsign ${icon("arrow", 16)}</button><output></output></form><div class="initials-slot"></div>`,
    "profile",
  );
  initialsEditor(portal.querySelector(".initials-slot"));
}
function inviteUrl(code) {
  const u = new URL(location.pathname, location.origin);
  u.searchParams.set("club", code);
  return u.href;
}
function parseCode(s) {
  try {
    const u = new URL(s);
    return u.searchParams.get("club") || s.trim();
  } catch {
    return s.trim();
  }
}
async function copyInvite(code) {
  return copyLink(inviteUrl(code), "Club invite");
}
async function showQR(url, title, description) {
  dialog(
    `<div class="join-poster"><div class="eyebrow">${icon("ticket", 16)} ARCADE PASS</div><h2>${esc(title)}</h2><p>${esc(description)}</p><div class="qr-paper"><canvas role="img" aria-label="Scannable arcade link"></canvas></div><label for="share-url">Share link</label><input id="share-url" readonly value="${esc(url)}">${btn("copy-poster", "Copy link", "copy")}</div>`,
    "invite",
  );
  const paper = portal.querySelector(".qr-paper");
  try {
    const { toCanvas } = await import("qrcode");
    if (paper.isConnected)
      await toCanvas(paper.querySelector("canvas"), url, {
        width: 220,
        margin: 4,
        color: { dark: "#191815", light: "#fbf7ed" },
      });
  } catch {
    paper.hidden = true;
  }
}
async function copyLink(url, title) {
  try {
    await navigator.clipboard.writeText(url);
    toast(title + " link copied");
  } catch {
    dialog(
      `<h2>${esc(title)}</h2><p>Share this link with your friends.</p><input readonly value="${esc(url)}" aria-label="Invite link">`,
      "invite",
    );
    portal.querySelector("input").select();
  }
}
function rememberRoom(r) {
  if (activeChallenge?.code !== r.code) activeChallenge = null;
  room = r;
  sessionStorage.setItem("hop-room", r.code);
  if (profile && !profile.rooms.some((x) => x.code === r.code))
    profile.rooms.unshift(r);
}
function enterRaceInvite(code, id) {
  if (
    room?.code !== code ||
    !id ||
    !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id)
  )
    return false;
  page = "floor";
  history.replaceState({}, "", location.pathname + "#floor");
  render();
  openRace(id);
  return true;
}
async function enterChallenge(code, id) {
  if (!id) return false;
  try {
    const details = await readChallenge(code, id);
    if (room?.code !== code) return false;
    activeChallenge = { ...details, code };
    page = "floor";
    history.replaceState({}, "", makeChallengeLink(code, id) + "#floor");
    render();
    openGame(details.game);
    return true;
  } catch (error) {
    toast(error.message);
    return false;
  }
}
document.addEventListener("click", async (ev) => {
  if (ev.target.classList.contains("overlay") && modalType !== "game") {
    closeDialog();
    return;
  }
  const el = ev.target.closest("[data-act]");
  if (!el) return;
  const [act, arg] = el.dataset.act.split(":");
  if (act === "go") navigate(arg);
  else if (act === "reload") {
    if (byId[arg] && !new URLSearchParams(location.search).has("race")) {
      try { sessionStorage.setItem("hop.reopen-cabinet", arg); } catch {}
    }
    location.reload();
  }
  else if (act === "walk") openFloor();
  else if (act === "race" && room && arg) openRace(arg);
  else if (act === "race") startFriendRace();
  else if (act === "public-qr")
    showQR(
      new URL(location.pathname, location.origin).href,
      "Play the arcade",
      "Scan with your phone to enter the public floor.",
    );
  else if (act === "club-qr" && room)
    showQR(
      inviteUrl(room.code),
      "Invite friends",
      "Scan to join " + room.name + ". Anyone with this invite can enter.",
    );
  else if (act === "copy-poster") {
    const input = portal.querySelector("#share-url");
    try {
      await navigator.clipboard.writeText(input.value);
      toast("Link copied");
    } catch {
      input.select();
      toast("Link selected for copying");
    }
  } else if (act === "challenge" && shareableRun)
    copyLink(
      makeChallengeLink(shareableRun.code, shareableRun.id),
      "Score challenge",
    );
  else if (act === "play") openGame(arg);
  else if (act === "replay") {
    openGame(arg);
    startRun(arg);
  } else if (act === "start" || act === "practice")
    startRun(arg, act === "practice");
  else if (act === "close") closeDialog();
  else if (act === "profile") profileDialog();
  else if (act === "results") {
    closeDialog();
    boardGame = arg;
    navigate("boards");
  } else if (act === "board") {
    boardGame = arg;
    expandedBoard = false;
    render();
  } else if (act === "expand-board") {
    expandedBoard = !expandedBoard;
    refreshBoard(true);
  } else if (act === "retry-board") refreshBoard();
  else if (act === "invite") copyInvite(arg);
  else if (act === "enter") {
    const r = profile?.rooms.find((r) => r.code === arg);
    if (r) {
      rememberRoom(r);
      navigate("floor");
    }
  } else if (act === "leave") {
    room = null;
    activeChallenge = null;
    history.replaceState({}, "", location.pathname + location.hash);
    sessionStorage.removeItem("hop-room");
    render();
    toast("Back on the public floor");
  } else if (act === "sound") {
    audioEnabled = !audioEnabled;
    try {
      localStorage.setItem("hop-sound", audioEnabled ? "on" : "off");
    } catch {}
    el.innerHTML = icon(audioEnabled ? "sound" : "muted", 16);
    el.setAttribute("aria-label", audioEnabled ? "Mute" : "Enable sound");
    cue();
  }
});
document.addEventListener("submit", async (e) => {
  const f = e.target;
  if (!["profile-form", "create-club", "join-club"].includes(f.id)) return;
  e.preventDefault();
  const output = f.querySelector("output"),
    button =
      f.querySelector('button[type="submit"]') || f.querySelector(".button");
  button.disabled = true;
  output.textContent = "Saving…";
  try {
    const data = new FormData(f);
    if (f.id === "profile-form") {
      profile = await club.setHandle(String(data.get("handle")).trim());
      profileError = "";
      closeDialog();
      render();
      toast("Player pass updated");
    } else {
      const created = f.id === "create-club";
      const r = created
        ? await club.createRoom(String(data.get("name")).trim())
        : await club.joinRoom(parseCode(String(data.get("code"))));
      profile = await club.getProfile();
      rememberRoom(r);
      if (!created) {
        let invitation = new URLSearchParams(location.search);
        try {
          invitation = new URL(String(data.get("code"))).searchParams;
        } catch {}
        if (
          invitation.get("club")?.toUpperCase() === r.code &&
          enterRaceInvite(r.code, invitation.get("race"))
        )
          return;
        const requestedChallenge = invitation.get("challenge");
        if (
          requestedChallenge &&
          (await enterChallenge(r.code, requestedChallenge))
        )
          return;
      }
      if (location.search)
        history.replaceState({}, "", location.pathname + "#clubs");
      render();
      toast(
        created
          ? "Club created. Copy the invite below."
          : "Welcome to " + r.name,
      );
    }
  } catch (err) {
    output.textContent = err.message;
  } finally {
    button.disabled = false;
  }
});
document.addEventListener("keydown", (e) => {
  if (!modalType) return;
  if (e.key === "Escape") {
    e.preventDefault();
    closeDialog();
  }
  if (e.key === "Tab") {
    const targets = [
      ...portal.querySelectorAll(
        "button:not(:disabled), input, canvas[tabindex]",
      ),
    ];
    if (!targets.length) return;
    const first = targets[0],
      last = targets.at(-1);
    if (
      e.shiftKey &&
      (document.activeElement === first ||
        document.activeElement.classList.contains("dialog"))
    ) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});
function route() {
  page = ["clubs", "boards"].includes(location.hash.slice(1))
    ? location.hash.slice(1)
    : "floor";
  if (modalType) closeDialog();
  render();
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
route();
(async () => {
  try {
    profile = await club.getProfile();
    const stored = sessionStorage.getItem("hop-room");
    room = profile.rooms.find((r) => r.code === stored) || null;
  } catch (e) {
    profileError = e.message;
  }
  const invite = new URLSearchParams(location.search).get("club");
  if (invite) {
    const existing = profile?.rooms.find(
      (r) => r.code === invite.toUpperCase(),
    );
    if (existing) {
      rememberRoom(existing);
      if (
        enterRaceInvite(
          existing.code,
          new URLSearchParams(location.search).get("race"),
        )
      )
        return;
      if (
        await enterChallenge(
          existing.code,
          new URLSearchParams(location.search).get("challenge"),
        )
      )
        return;
      page = "floor";
      history.replaceState({}, "", location.pathname + "#floor");
      render();
      return;
    }
    page = "clubs";
    history.replaceState(
      {},
      "",
      location.pathname + location.search + "#clubs",
    );
    render();
    const input = document.querySelector("#join-code");
    if (input) input.value = invite;
    toast("You have a club invite. Choose Join club to enter.");
  } else if (!modalType) {
    if (page === "clubs" || room) render();
    else {
      const h = document.querySelector("[data-handle]");
      if (h) h.textContent = profile?.handle || "Guest player";
    }
  }
  try {
    const reopen = sessionStorage.getItem("hop.reopen-cabinet");
    sessionStorage.removeItem("hop.reopen-cabinet");
    const requested = reopen || (!invite && new URLSearchParams(location.search).get("play"));
    if (!modalType && Object.hasOwn(byId, requested)) openGame(requested);
  } catch {}
})().finally(() => {
  pendingInviteOrCabinet = false;
  syncHomeVideo();
});
