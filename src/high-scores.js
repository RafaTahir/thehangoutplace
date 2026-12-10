export function arcadeScore(value) {
  return String(Math.max(0, Math.trunc(Number(value) || 0))).padStart(6, "0");
}

export function rankingTable(rows, expanded, escape) {
  const visible = expanded ? rows : rows.slice(0, 10);
  const body = visible
    .map((player) => {
      const classes = [
        player.isMe ? "me" : "",
        player.rank === 1 ? "champion" : "",
      ]
        .filter(Boolean)
        .join(" ");
      return `<tr class="${classes}">
      <td><span class="rank">${String(player.rank).padStart(2, "0")}</span></td>
      <td><span class="initials-tag" aria-label="Arcade tag ${escape(player.initials || "unset")}">${escape(player.initials || "···")}</span></td>
      <td>${escape(player.handle)} ${player.isMe ? '<small class="you">YOU</small>' : ""}</td>
      <td class="points">${arcadeScore(player.score)}</td>
    </tr>`;
    })
    .join("");
  return `<table class="high-scores"><thead><tr><th scope="col">Rank</th><th scope="col">Tag</th><th scope="col">Player</th><th scope="col">Score</th></tr></thead><tbody>${body}</tbody></table>
    ${rows.length > 10 ? `<button class="expand-ranks" data-act="expand-board">${expanded ? "Show top ten" : "Show up to 50 scores"} </button>` : ""}`;
}

export function personalStanding(standing) {
  if (!standing || standing.rank == null) return "";
  return `<div class="standing"><span>Your rank <b>#${standing.rank}</b> of ${standing.players}</span><span>Personal best <b>${arcadeScore(standing.best)}</b></span></div>`;
}
