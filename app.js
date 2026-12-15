"use strict";

const app = document.getElementById("app");
const STORAGE_KEY = "curlingappen_v2";

let state = loadState();
let setup = null;

// =====================================================
// LOKAL LAGRING
// =====================================================

function loadState() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(STORAGE_KEY)
    );

    if (saved && Array.isArray(saved.finished)) {
      return saved;
    }
  } catch (error) {
    console.warn("Kunde inte läsa sparade data.", error);
  }

  return {
    current: null,
    finished: []
  };
}

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(state)
    );
  } catch (error) {
    console.error(error);
    alert("Kunde inte spara data lokalt.");
  }
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function button(text, action, cssClass = "") {
  return `
    <button
      type="button"
      data-action="${action}"
      class="${cssClass}">
      ${text}
    </button>
  `;
}

// =====================================================
// STARTSIDA
// =====================================================

function showHome() {
  app.innerHTML = `
    <div class="card">
      <h2>Välkommen till Curlingappen!</h2>

      <p>Vad vill du göra?</p>

      ${button("Registrera match!", "match")}
      ${button("Registrera träning!", "training")}
      ${button("Statistik", "stats")}

      ${state.current
        ? `
          <p>Du har en pågående registrering.</p>
          ${button("Fortsätt registrering", "resume")}
        `
        : ""}
    </div>
  `;
}

// =====================================================
// REGISTRERING
// =====================================================

function startRegistration(kind) {
  if (state.current) {
    const replace = confirm(
      "Du har ett pågående spel. Vill du ersätta det?"
    );

    if (!replace) return;
  }

  setup = {
    kind,
    team: "",
    opponent: "",
    format: "team",
    ends: 8,
    players: ["", "", "", ""]
  };

  showSetup();
}

function readSetup() {
  const form = document.getElementById("setupForm");

  if (!form) return;

  setup.team = form.elements.team.value.trim();
  setup.opponent = form.elements.opponent.value.trim();
  setup.ends = Number(form.elements.ends.value);

  setup.players = [
    ...document.querySelectorAll(".player-name")
  ].map(input => input.value.trim());
}

function showSetup() {
  const s = setup;

  app.innerHTML = `
    <div class="card">

      <h2>
        ${s.kind === "match"
          ? "Registrera match"
          : "Registrera träning"}
      </h2>

      <form id="setupForm">

        <label>
          Eget lag
          <input
            name="team"
            maxlength="60"
            required
            value="${escapeHTML(s.team)}">
        </label>

        <label>
          Motståndarlag
          <input
            name="opponent"
            maxlength="60"
            required
            value="${escapeHTML(s.opponent)}">
        </label>

        <label>
          Spelform
          <select name="format">
            <option value="team"
              ${s.format === "team" ? "selected" : ""}>
              Team Curling
            </option>

            <option value="double"
              ${s.format === "double" ? "selected" : ""}>
              Double Curling
            </option>
          </select>
        </label>

        <label>
          Antal omgångar
          <select name="ends">
            ${[4, 6, 8, 10].map(n => `
              <option value="${n}"
                ${s.ends === n ? "selected" : ""}>
                ${n}
              </option>
            `).join("")}
          </select>
        </label>

        <h3>Egna spelare</h3>

        <p class="muted">
          Team Curling: högst fyra aktiva spelare
          och en eventuell reserv.
          Double Curling: exakt två spelare.
        </p>

        <div id="playerFields"></div>

        <div id="playerActions"></div>

        <p id="setupError" class="error"></p>

        <button type="submit">
          Starta registrering
        </button>

        ${button("Tillbaka", "home", "secondary")}

      </form>
    </div>
  `;

  renderPlayerFields();

  const form = document.getElementById("setupForm");

  form.elements.format.addEventListener(
    "change",
    event => {
      readSetup();

      setup.format = event.target.value;

      if (setup.format === "double") {
        setup.players = setup.players.slice(0, 2);

        while (setup.players.length < 2) {
          setup.players.push("");
        }
      } else {
        setup.players = ["", "", "", ""];
      }

      showSetup();
    }
  );

  form.addEventListener("submit", submitSetup);
}

function renderPlayerFields() {
  const s = setup;

  document.getElementById("playerFields").innerHTML =
    s.players.map((name, index) => `
      <label>
        ${s.format === "double"
          ? `Spelare ${index + 1}`
          : index === 4
            ? "Reserv"
            : `Position ${index + 1}`}

        <input
          class="player-name"
          maxlength="60"
          required
          value="${escapeHTML(name)}">
      </label>
    `).join("");

  document.getElementById("playerActions").innerHTML =
    s.format === "double"
      ? ""
      : `
        ${s.players.length < 5
          ? button(
              "+ Lägg till spelare",
              "addPlayer",
              "secondary"
            )
          : ""}

        ${s.players.length > 1
          ? button(
              "Ta bort sista spelaren",
              "removePlayer",
              "secondary"
            )
          : ""}
      `;
}

function submitSetup(event) {
  event.preventDefault();

  readSetup();

  const s = setup;
  const names = s.players;

  const unique = new Set(
    names.map(name => name.toLocaleLowerCase("sv"))
  );

  if (
    !s.team ||
    !s.opponent ||
    names.some(name => !name) ||
    unique.size !== names.length
  ) {
    document.getElementById("setupError").textContent =
      "Ange båda lagen och unika spelarnamn.";
    return;
  }

  if (![4, 6, 8, 10].includes(s.ends)) {
    document.getElementById("setupError").textContent =
      "Ogiltigt antal omgångar.";
    return;
  }

  const activeCount =
    s.format === "double"
      ? 2
      : Math.min(4, names.length);

  state.current = {
    id: createId(),
    kind: s.kind,
    team: s.team,
    opponent: s.opponent,
    format: s.format,
    ends: s.ends,
    players: [...names],
    activeCount,
    index: 0,
    rounds: [],
    createdAt: new Date().toISOString()
  };

  state.current.rounds.push(createRound());

  saveState();
  showGame();
}

function createId() {
  if (crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return Date.now().toString(36) +
    Math.random().toString(36).slice(2);
}

// =====================================================
// STENFÖRDELNING
// =====================================================

function createStoneOrder(game) {
  if (game.format === "double") {
    return [0, 1, 1, 1, 0];
  }

  // Standardfördelning för Team Curling.
  // Exakt åtta egna stenar per omgång.

  const distributions = {
    1: [8],
    2: [4, 4],
    3: [3, 3, 2],
    4: [2, 2, 2, 2]
  };

  const counts = distributions[game.activeCount];

  if (!counts) {
    throw new Error(
      "Team Curling kräver 1–4 aktiva spelare."
    );
  }

  const order = [];

  counts.forEach((count, playerIndex) => {
    for (let i = 0; i < count; i++) {
      order.push(playerIndex);
    }
  });

  return order;
}

function createRound() {
  const game = state.current;

  return {
    stones: createStoneOrder(game).map(playerIndex => ({
      playerIndex,
      rating: null
    })),
    ours: null,
    theirs: null
  };
}

// =====================================================
// SPELREGISTRERING
// =====================================================

function showGame() {
  const game = state.current;

  if (!game) {
    showHome();
    return;
  }

  const round = game.rounds[game.index];

  let html = `
    <div class="card">

      <h2>
        ${escapeHTML(game.team)}
        mot
        ${escapeHTML(game.opponent)}
      </h2>

      <p>
        <strong>
          Omgång ${game.index + 1} av ${game.ends}
        </strong>
      </p>

      <p class="muted">
        Lagen turas om att kasta.
        Endast det egna lagets stenar bedöms.
      </p>
  `;

  round.stones.forEach((stone, index) => {
    const player = game.players[stone.playerIndex];

    html += `
      <div class="stone">

        <strong>
          Sten ${index + 1}:
          ${escapeHTML(player)}
        </strong>

        <div class="stone-buttons">

          ${ratingButton(
            index, 100, "Bra sten", stone.rating
          )}

          ${ratingButton(
            index, 50, "Hyfsad sten", stone.rating
          )}

          ${ratingButton(
            index, 0, "Missad sten", stone.rating
          )}

        </div>
      </div>
    `;
  });

  html += `
    <h3>Omgångspoäng</h3>

    <div class="row">

      <label>
        ${escapeHTML(game.team)}
        <input
          id="ours"
          type="number"
          min="0"
          max="8"
          step="1"
          value="${round.ours ?? ""}">
      </label>

      <label>
        ${escapeHTML(game.opponent)}
        <input
          id="theirs"
          type="number"
          min="0"
          max="8"
          step="1"
          value="${round.theirs ?? ""}">
      </label>

    </div>

    <p id="gameError" class="error"></p>

    ${button(
      "← Föregående omgång",
      "previous",
      "secondary"
    )}

    ${button(
      game.index === game.ends - 1
        ? "Granska slutresultat"
        : "Nästa omgång →",
      "next"
    )}

    <div id="finishArea"></div>

    </div>
  `;

  app.innerHTML = html;

  document.querySelectorAll("[data-stone]").forEach(btn => {
    btn.addEventListener("click", () => {
      const stoneIndex = Number(btn.dataset.stone);
      const rating = Number(btn.dataset.rating);

      round.stones[stoneIndex].rating = rating;

      saveState();
      showGame();
    });
  });

  ["ours", "theirs"].forEach(key => {
    document.getElementById(key).addEventListener(
      "input",
      event => {
        round[key] =
          event.target.value === ""
            ? null
            : Number(event.target.value);

        saveState();
      }
    );
  });
}

function ratingButton(index, value, label, selected) {
  return `
    <button
      type="button"
      data-stone="${index}"
      data-rating="${value}"
      class="${selected === value
        ? "selected"
        : "secondary"}">

      ${label} · ${value} %

    </button>
  `;
}

function validRound(round) {
  const allStonesRated = round.stones.every(
    stone => [0, 50, 100].includes(stone.rating)
  );

  const validScores = [
    round.ours,
    round.theirs
  ].every(value =>
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 8
  );

  const onlyOneTeamScores =
    !(round.ours > 0 && round.theirs > 0);

  return (
    allStonesRated &&
    validScores &&
    onlyOneTeamScores
  );
}

function nextRound() {
  const game = state.current;
  const round = game.rounds[game.index];

  if (!validRound(round)) {
    document.getElementById("gameError").textContent =
      "Bedöm alla stenar och ange giltiga poäng. " +
      "Endast ett lag kan få poäng i samma omgång.";
    return;
  }

  if (game.index < game.ends - 1) {
    game.index++;

    if (!game.rounds[game.index]) {
      game.rounds.push(createRound());
    }

    saveState();
    showGame();
    return;
  }

  showFinish();
}

function previousRound() {
  const game = state.current;

  if (game.index > 0) {
    game.index--;

    saveState();
    showGame();
  }
}

// =====================================================
// AVSLUTA SPEL
// =====================================================

function totals(game) {
  return game.rounds.reduce(
    (result, round) => {
      result.ours += round.ours;
      result.theirs += round.theirs;
      return result;
    },
    { ours: 0, theirs: 0 }
  );
}

function showFinish() {
  const game = state.current;
  const result = totals(game);

  const outcome =
    result.ours > result.theirs
      ? "Vinst"
      : result.ours < result.theirs
        ? "Förlust"
        : "Oavgjort";

  document.getElementById("finishArea").innerHTML = `
    <div class="card">

      <h3>Slutresultat</h3>

      <h2>
        ${result.ours} – ${result.theirs}
      </h2>

      <p>${outcome}</p>

      ${button(
        game.kind === "match"
          ? "Avsluta match"
          : "Avsluta träning",
        "finish"
      )}

    </div>
  `;
}

function finishGame() {
  const game = state.current;

  if (!game) return;

  if (
    game.rounds.length !== game.ends ||
    !game.rounds.every(validRound)
  ) {
    alert(
      "Alla omgångar måste vara färdigregistrerade."
    );
    return;
  }

  game.finishedAt = new Date().toISOString();

  state.finished.push(
    JSON.parse(JSON.stringify(game))
  );

  state.current = null;

  saveState();
  showStatistics();
}

// =====================================================
// STATISTIK
// =====================================================

function showStatistics() {
  const statistics = new Map();

  state.finished.forEach(game => {
    const result = totals(game);

    for (let p = 0; p < game.activeCount; p++) {
      const name = game.players[p];
      const key = name.toLocaleLowerCase("sv");

      if (!statistics.has(key)) {
        statistics.set(key, {
          name,
          good: 0,
          fair: 0,
          missed: 0,
          roundWins: 0,
          matchWins: 0,
          trainingWins: 0,
          draws: 0,
          positions: [0, 0, 0, 0]
        });
      }

      const stat = statistics.get(key);

      if (game.format === "team") {
        stat.positions[p]++;
      }

      if (result.ours === result.theirs) {
        stat.draws++;
      }

      if (result.ours > result.theirs) {
        if (game.kind === "match") {
          stat.matchWins++;
        } else {
          stat.trainingWins++;
        }
      }

      game.rounds.forEach(round => {
        if (round.ours > round.theirs) {
          stat.roundWins++;
        }

        round.stones
          .filter(stone => stone.playerIndex === p)
          .forEach(stone => {
            if (stone.rating === 100) {
              stat.good++;
            }

            if (stone.rating === 50) {
              stat.fair++;
            }

            if (stone.rating === 0) {
              stat.missed++;
            }
          });
      });
    }
  });

  let html = `
    <div class="card">

      <h2>Statistik</h2>

      <p>
        Avslutade spel: ${state.finished.length}
      </p>

      <div class="table-wrap">
        <table>

          <thead>
            <tr>
              <th>Spelare</th>
              <th>Träff %</th>
              <th>Bra</th>
              <th>Hyfsad</th>
              <th>Missad</th>
              <th>Omgångsvinster</th>
              <th>Matchvinster</th>
              <th>Träningsvinster</th>
              <th>Oavgjorda</th>
              <th>Position 1–4</th>
            </tr>
          </thead>

          <tbody>
  `;

  statistics.forEach(stat => {
    const total =
      stat.good + stat.fair + stat.missed;

    const percentage =
      total === 0
        ? "–"
        : (
            (100 * stat.good + 50 * stat.fair) / total
          ).toFixed(1);

    html += `
      <tr>
        <td>${escapeHTML(stat.name)}</td>
        <td>${percentage}</td>
        <td>${stat.good}</td>
        <td>${stat.fair}</td>
        <td>${stat.missed}</td>
        <td>${stat.roundWins}</td>
        <td>${stat.matchWins}</td>
        <td>${stat.trainingWins}</td>
        <td>${stat.draws}</td>
        <td>${stat.positions.join(" / ")}</td>
      </tr>
    `;
  });

  html += `
          </tbody>
        </table>
      </div>

      ${button(
        "Tillbaka",
        "home",
        "secondary"
      )}

    </div>
  `;

  app.innerHTML = html;
}

// =====================================================
// HÄNDELSER
// =====================================================

app.addEventListener("click", event => {
  const btn = event.target.closest("[data-action]");

  if (!btn) return;

  const action = btn.dataset.action;

  switch (action) {
    case "home":
      showHome();
      break;

    case "match":
      startRegistration("match");
      break;

    case "training":
      startRegistration("training");
      break;

    case "stats":
      showStatistics();
      break;

    case "resume":
      showGame();
      break;

    case "addPlayer":
      readSetup();

      if (setup.players.length < 5) {
        setup.players.push("");
      }

      showSetup();
      break;

    case "removePlayer":
      readSetup();

      if (setup.players.length > 1) {
        setup.players.pop();
      }

      showSetup();
      break;

    case "previous":
      previousRound();
      break;

    case "next":
      nextRound();
      break;

    case "finish":
      finishGame();
      break;
  }
});

// =====================================================
// STARTA APPEN
// =====================================================

showHome();
