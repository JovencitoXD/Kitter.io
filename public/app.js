const $ = (id) => document.getElementById(id);
const views = ["homeView", "lobbyView", "wordsView", "gameView", "resultsView"];
const avatarChoices = ["🐱","🐸","🦊","🐼","🐙","🦄","🐵","🐧","🐰","🐻","🦋","👾","🐯","🐨","🦝","🐲"];
const profileColors = ["#9b7bff","#ff8b79","#ffbd59","#4fc6a3","#4f9dff","#ef79ad","#6a687e"];
const tabProfileKey = "kitter-tab-player-id";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let profile;
try {
  profile = JSON.parse(localStorage.getItem("kitter-profile") || "null");
} catch {
  profile = null;
}
let tabProfileId;
try {
  tabProfileId = sessionStorage.getItem(tabProfileKey);
  if (!uuidPattern.test(tabProfileId || "")) {
    tabProfileId = crypto.randomUUID();
    sessionStorage.setItem(tabProfileKey, tabProfileId);
  }
} catch {
  tabProfileId = crypto.randomUUID();
}
if (!profile || typeof profile !== "object") profile = { name: "", avatar: "🐱", color: "#9b7bff" };
profile.id = tabProfileId;
profile.name = String(profile.name || "").slice(0, 20);
if (!avatarChoices.includes(profile.avatar)) profile.avatar = "🐱";
if (!profileColors.includes(profile.color)) profile.color = "#9b7bff";
let invitationCode = new URLSearchParams(location.search).get("room")?.toUpperCase().slice(0, 6) || null;
if (invitationCode && !/^[A-Z0-9]{6}$/.test(invitationCode)) invitationCode = null;
let room = null;
let roomCode = null;
let queuedRoomAction = null;
let lastRoomAttempt = null;
let duplicateRetryCount = 0;
let pendingAction = null;
let socket;
let connectionAttempts = 0;
let toastTimer;
let ownWords = [];
let currentColor = "#29253a";
let brushSize = 6;
let erasing = false;
let drawing = false;
let lastPoint = null;
let pendingPoint = null;
let drawFrame = null;
let reactionTimer = null;
let reactionStarted = 0;
let reactionState = "idle";

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}
function showView(id) {
  views.forEach((view) => $(view).classList.toggle("hidden", view !== id));
}
function saveProfile() {
  try { sessionStorage.setItem(tabProfileKey, profile.id); } catch {}
  try { localStorage.setItem("kitter-profile", JSON.stringify(profile)); } catch {}
  $("topAvatar").textContent = profile.avatar;
  $("topAvatar").style.background = profile.color + "30";
  $("topName").textContent = profile.name || "Tu perfil";
}
function toast(message) {
  const element = $("toast");
  element.textContent = message;
  element.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.add("hidden"), 2800);
}
async function api(url, options = {}) {
  const response = await fetch(url, { headers: { "Content-Type": "application/json" }, ...options });
  if (!response.ok) throw new Error("No se pudo consultar el servidor.");
  return response.json();
}
function connect() {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  socket = new WebSocket(protocol + "//" + location.host + "/live");
  socket.addEventListener("open", () => {
    connectionAttempts = 0;
    $("connectionLabel").textContent = "Servidor conectado";
    document.querySelector(".connection-pill").classList.add("online");
    socket.send(JSON.stringify({ type: "heartbeat" }));
    if (roomCode && room) {
      lastRoomAttempt = { type: "join", code: roomCode };
      socket.send(JSON.stringify({ type: "join", code: roomCode, player: profile }));
    }
    else if (queuedRoomAction) {
      socket.send(JSON.stringify(queuedRoomAction));
      queuedRoomAction = null;
    }
    else if (invitationCode && profile.name) {
      lastRoomAttempt = { type: "join", code: invitationCode };
      socket.send(JSON.stringify({ type: "join", code: invitationCode, player: profile }));
    }
  });
  socket.addEventListener("close", () => {
    connectionAttempts += 1;
    $("connectionLabel").textContent = "Reconectando";
    document.querySelector(".connection-pill").classList.remove("online");
    if (connectionAttempts === 5 && queuedRoomAction) {
      toast("No encuentro el servidor. Abre Iniciar Kitter.io.bat y espera a que arranque.");
    }
    setTimeout(connect, 1700);
  });
  socket.addEventListener("error", () => {
    $("connectionLabel").textContent = "Sin conexión";
  });
  socket.addEventListener("message", (event) => {
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    if (message.type === "created") {
      queuedRoomAction = null;
      roomCode = message.code;
      history.replaceState({}, "", "?room=" + message.code);
      toast("Sala creada. Pasa el código a tu gente.");
    }
    if (message.type === "state") {
      queuedRoomAction = null;
      lastRoomAttempt = null;
      duplicateRetryCount = 0;
      if (!Object.hasOwn(message.room, "strokes") && room?.code === message.room.code) {
        message.room.strokes = room.strokes || [];
      }
      if (room?.phase === "countdown" && message.room.phase === "words") ownWords = [];
      room = message.room;
      roomCode = room.code;
      if (new URLSearchParams(location.search).get("room") !== room.code) {
        history.replaceState({}, "", "?room=" + room.code);
      }
      renderRoom();
    }
    if (message.type === "stroke" && room && message.stroke) {
      room.strokes = room.strokes || [];
      room.strokes.push(message.stroke);
      $("canvasEmpty").classList.add("hidden");
      drawStroke($("drawingCanvas").getContext("2d"), message.stroke, $("drawingCanvas").width, $("drawingCanvas").height);
    }
    if (message.type === "error") {
      if (message.code === "PLAYER_ALREADY_CONNECTED" && lastRoomAttempt && duplicateRetryCount === 0) {
        duplicateRetryCount = 1;
        profile.id = crypto.randomUUID();
        try { sessionStorage.setItem(tabProfileKey, profile.id); } catch {}
        saveProfile();
        const retry = { ...lastRoomAttempt, player: profile };
        queuedRoomAction = null;
        toast("Esta pestaña ya tiene un perfil propio. Probando de nuevo…");
        emit(retry.type, retry.type === "join" ? { code: retry.code, player: retry.player } : { player: retry.player });
        return;
      }
      queuedRoomAction = null;
      lastRoomAttempt = null;
      toast(message.message);
      if (invitationCode && !room) invitationCode = null;
    }
    if (message.type === "correct") toast("¡Has acertado! 🔥");
    if (message.type === "closed") {
      room = null;
      roomCode = null;
      invitationCode = null;
      ownWords = [];
      history.replaceState({}, "", location.pathname);
      showView("homeView");
      toast("La sala se ha cerrado.");
    }
  });
}
function emit(type, data = {}) {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    if (type === "create" || type === "join") {
      queuedRoomAction = { type, ...data };
      toast("Conectando con el servidor… En cuanto responda, entro a la sala.");
    } else {
      toast("El servidor aún se está conectando…");
    }
    return;
  }
  socket.send(JSON.stringify({ type, ...data }));
}
function playerCard(player) {
  return '<div class="player-row ' + (player.connected ? "" : "disconnected") + '"><span class="player-avatar" style="background:' + esc(player.color) + '2a">' + esc(player.avatar) + '</span><span class="player-meta"><b>' + esc(player.name) + '</b><small>' + (player.host ? "Anfitrión de la sala" : player.connected ? "Listo para dibujar" : "Reconectando…") + '</small></span>' + (player.host ? '<span class="player-tag">HOST</span>' : "") + '</div>';
}
function renderLobby() {
  $("roomCodeLabel").textContent = room.code;
  const connectedCount = room.players.filter((player) => player.connected).length;
  $("playerCount").textContent = connectedCount + "/10";
  $("playerList").innerHTML = room.players.map(playerCard).join("");
  const isHost = room.hostId === profile.id;
  $("waitingNote").textContent = connectedCount < 2
    ? "Falta alguien para poder empezar…"
    : isHost ? "Tu gente ya está aquí. Cuando quieras, dale a Play." : "El anfitrión puede empezar cuando quiera.";
  $("roundsValue").textContent = room.settings.rounds;
  $("drawSeconds").value = String(room.settings.drawSeconds);
  $("wordSeconds").value = String(room.settings.wordSeconds);
  document.querySelectorAll(".mode-card").forEach((button) => button.classList.toggle("selected", button.dataset.mode === room.settings.mode));
  $("hintsToggle").classList.toggle("active", room.settings.hints);
  $("autoWordsToggle").classList.toggle("active", room.settings.autoWords);
  $("startButton").disabled = !isHost || connectedCount < 2;
  $("startHint").textContent = connectedCount < 2 ? "Hace falta otra persona" : isHost ? "Se unirán todos al mismo tiempo" : "Esperando al anfitrión";
  $("hostOnlyNote").textContent = isHost ? "Los ajustes se guardan mientras la sala siga abierta." : "Solo el anfitrión puede cambiar ajustes y empezar.";
  document.querySelectorAll(".settings-panel input,.settings-panel select,.settings-panel .mode-card,.settings-panel .toggle,.settings-panel .stepper button").forEach((element) => { element.disabled = !isHost; });
  $("startButton").classList.toggle("button-primary", isHost && room.players.length >= 2);
}
function renderWordStage() {
  const target = room.targetWords || 0;
  $("wordTargetLabel").textContent = target;
  $("wordProgressLabel").textContent = "Palabras aportadas: " + room.wordCount;
  $("wordProgressBar").style.width = target ? Math.min(100, room.wordCount / target * 100) + "%" : "0%";
  $("wordsTimer").textContent = room.endsAt ? Math.max(0, Math.ceil((room.endsAt - Date.now()) / 1000)) + " s" : "…";
  $("myWordChips").innerHTML = ownWords.map((word) => '<span class="word-chip">' + esc(word) + '</span>').join("");
  $("wordStatus").textContent = room.wordCount >= target
    ? "¡Saco completo! La partida empieza ahora."
    : "Cada dibujante recibirá tres opciones que no se repetirán.";
  $("wordForm").querySelector("button").disabled = false;
  $("randomWordButton").disabled = false;
}
function drawStroke(ctx, stroke, width, height) {
  if (!stroke.points?.length) return;
  ctx.save();
  ctx.globalCompositeOperation = stroke.erase ? "destination-out" : "source-over";
  ctx.strokeStyle = stroke.color || "#29253a";
  ctx.lineWidth = Math.max(1, stroke.size || 4) * width / 1000;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(stroke.points[0].x * width, stroke.points[0].y * height);
  for (let i = 1; i < stroke.points.length; i++) ctx.lineTo(stroke.points[i].x * width, stroke.points[i].y * height);
  if (stroke.points.length === 1) ctx.lineTo(stroke.points[0].x * width + .1, stroke.points[0].y * height + .1);
  ctx.stroke();
  ctx.restore();
}
function paintCanvas(canvas, strokes) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  (strokes || []).forEach((stroke) => drawStroke(ctx, stroke, canvas.width, canvas.height));
}
function renderGame() {
  const isDrawer = room.drawerId === profile.id;
  $("gamePhaseLabel").textContent = room.phase === "choose" ? "Tu turno · elige palabra" : "Ronda " + (room.recap?.round || room.round) + " / " + room.roundCount;
  $("roundLabel").textContent = "RONDA " + (room.recap?.round || room.round) + " / " + room.roundCount;
  const drawer = room.players.find((player) => player.id === room.drawerId);
  $("drawOrderLabel").textContent = "✏️ " + (drawer?.name || "—");
  $("wordDisplay").textContent = room.phase === "draw" ? (isDrawer ? room.hint : room.hint || "•••••") : "La palabra está a punto…";
  const seconds = room.endsAt ? Math.max(0, Math.ceil((room.endsAt - Date.now()) / 1000)) : 0;
  $("gameTimer").textContent = seconds;
  $("timerRing").classList.toggle("urgent", seconds <= 10 && room.phase === "draw");
  $("scoreList").innerHTML = room.players.slice().sort((a, b) => b.score - a.score).map((player) =>
    '<div class="score-item ' + (player.id === room.drawerId ? "active-drawer" : "") + '"><span class="player-avatar" style="background:' + esc(player.color) + '2a">' + esc(player.avatar) + '</span><b>' + esc(player.name) + '</b><strong>' + player.score + '</strong></div>'
  ).join("");
  $("onlineCount").textContent = "● " + room.players.filter((player) => player.connected).length;
  $("canvasEmpty").classList.toggle("hidden", room.phase === "draw" || (room.strokes && room.strokes.length > 0));
  $("canvasEmpty").querySelector("b").textContent = room.phase === "choose" ? (isDrawer ? "Elige una palabra arriba" : (drawer?.name || "El dibujante") + " está eligiendo") : "El dibujante está preparando su obra";
  $("drawToolbar").classList.toggle("hidden", !isDrawer || room.phase !== "draw");
  const canGuess = room.phase === "draw" && !isDrawer && !(room.guessed || []).includes(profile.id);
  $("chatInput").disabled = !canGuess;
  $("chatInput").placeholder = canGuess ? "Escribe tu respuesta…" : isDrawer ? "Estás dibujando, no puedes adivinar" : (room.guessed || []).includes(profile.id) ? "¡Ya has acertado!" : "El chat se abre en el turno";
  $("chatForm").querySelector("button").disabled = !canGuess;
  $("chatMessages").innerHTML = (room.chat || []).slice(-70).map((line) => line.system
    ? '<div class="chat-line system">' + esc(line.name) + " " + esc(line.text) + '</div>'
    : '<div class="chat-line"><b style="color:' + esc(line.color) + '">' + esc(line.name) + ':</b> ' + esc(line.text) + '</div>'
  ).join("");
  $("chatMessages").scrollTop = $("chatMessages").scrollHeight;
  $("choiceOverlay").classList.toggle("hidden", room.phase !== "choose" || !room.options);
  if (room.phase === "choose" && room.options) {
    $("choiceOptions").innerHTML = room.options.map((word) => '<button class="choice-option" data-word="' + esc(word) + '">' + esc(word) + '</button>').join("");
    $("choiceOptions").querySelectorAll("button").forEach((button) => button.addEventListener("click", () => emit("choose", { word: button.dataset.word })));
  }
  $("recapOverlay").classList.toggle("hidden", room.phase !== "recap");
  if (room.phase === "recap" && room.recap) {
    $("recapTitle").textContent = "Ronda " + room.recap.round + " completada";
    $("recapLeader").textContent = room.recap.leader?.name || "Empate";
    $("recapTrailing").textContent = room.recap.trailing?.name || "—";
    const tough = room.recap.toughDrawing;
    $("recapDraw").textContent = tough ? tough.drawer + " · " + tough.guessed + " aciertos" : "—";
  }
  paintCanvas($("drawingCanvas"), room.strokes);
}
function renderResults() {
  const results = room.results || [];
  const order = [results[1], results[0], results[2]].filter(Boolean);
  const labels = ["🥈", "🥇", "🥉"];
  $("podium").innerHTML = order.map((player, index) => {
    const isFirst = player.place === 1;
    return '<div class="podium-place ' + (isFirst ? "first" : "") + '"><div class="podium-person"><span class="podium-medal">' + (isFirst ? "👑" : labels[index]) + '</span><span class="podium-avatar" style="background:' + esc(player.color || "#eee8ff") + '35">' + esc(player.avatar) + '</span><b>' + esc(player.name) + '</b><small>' + player.score + ' pts</small></div><div class="podium-step">' + player.place + (player.place === 1 ? "º" : "º") + '</div></div>';
  }).join("");
  $("fullRanking").innerHTML = results.map((player) =>
    '<div class="ranking-row"><span class="ranking-rank">#' + player.place + '</span><span class="ranking-avatar" style="background:' + esc(player.color || "#eee8ff") + '35">' + esc(player.avatar) + '</span><span class="ranking-name">' + esc(player.name) + '</span><span class="ranking-score">' + player.score + ' pts</span></div>'
  ).join("");
  const mostGuessed = (room.drawings || []).slice().sort((a, b) => b.guessedBy.length - a.guessedBy.length)[0];
  const streak = results.slice().sort((a, b) => b.bestStreak - a.bestStreak)[0];
  const guessCounts = {};
  (room.drawings || []).forEach((drawing) => drawing.guessedBy.forEach((name) => { guessCounts[name] = (guessCounts[name] || 0) + 1; }));
  const bestGuesser = Object.entries(guessCounts).sort((a, b) => b[1] - a[1])[0];
  $("resultStats").innerHTML =
    '<div class="result-stat"><span>🔥</span><b>Mejor racha</b><small>' + (streak ? esc(streak.name) + " · " + streak.bestStreak + " seguidos" : "Sin rachas") + '</small></div>' +
    '<div class="result-stat"><span>🧠</span><b>Más aciertos</b><small>' + (bestGuesser ? esc(bestGuesser[0]) + " · " + bestGuesser[1] + " palabras" : "Nadie acertó") + '</small></div>' +
    '<div class="result-stat"><span>🎨</span><b>Mejor dibujo</b><small>' + (mostGuessed ? esc(mostGuessed.drawer) + " · " + mostGuessed.guessedBy.length + " acertaron" : "—") + '</small></div>';
  $("galleryCount").textContent = (room.drawings || []).length + " dibujos";
  $("galleryGrid").innerHTML = (room.drawings || []).map((drawing, index) =>
    '<article class="drawing-card"><canvas width="600" height="360" data-drawing="' + index + '"></canvas><div class="drawing-caption"><span><b>' + esc(drawing.word) + '</b><small>' + esc(drawing.drawer) + ' · ronda ' + drawing.round + '</small></span><span class="drawing-guesses">' + drawing.guessedBy.length + ' acertaron</span></div></article>'
  ).join("");
  $("galleryGrid").querySelectorAll("canvas").forEach((canvas) => paintCanvas(canvas, room.drawings[Number(canvas.dataset.drawing)].strokes));
  const isHost = room.hostId === profile.id;
  $("againButton").disabled = !isHost;
  $("againButton").title = isHost ? "" : "El anfitrión inicia la siguiente partida";
  $("closeRoomButton").disabled = !isHost;
}
function renderRoom() {
  if (!room) return showView("homeView");
  if (room.phase === "lobby") {
    showView("lobbyView");
    renderLobby();
  } else if (room.phase === "countdown" || room.phase === "words") {
    showView("wordsView");
    $("countdownCover").classList.toggle("hidden", room.phase !== "countdown");
    if (room.phase === "countdown") $("countdownNumber").textContent = Math.max(1, Math.ceil((room.endsAt - Date.now()) / 1000));
    else renderWordStage();
  } else if (room.phase === "results") {
    showView("resultsView");
    renderResults();
  } else {
    showView("gameView");
    renderGame();
  }
}
function profileModal() {
  $("profileName").value = profile.name;
  $("avatarOptions").innerHTML = avatarChoices.map((avatar) => '<button class="avatar-option ' + (avatar === profile.avatar ? "selected" : "") + '" data-avatar="' + avatar + '">' + avatar + '</button>').join("");
  $("profileColors").innerHTML = profileColors.map((color) => '<button class="profile-color ' + (color === profile.color ? "selected" : "") + '" data-color="' + color + '" style="--color:' + color + '"></button>').join("");
  $("avatarOptions").querySelectorAll("button").forEach((button) => button.addEventListener("click", () => {
    profile.avatar = button.dataset.avatar;
    profileModal();
  }));
  $("profileColors").querySelectorAll("button").forEach((button) => button.addEventListener("click", () => {
    profile.color = button.dataset.color;
    profileModal();
  }));
  $("profileModal").classList.remove("hidden");
  api("/api/profile?id=" + encodeURIComponent(profile.id)).then((stats) => {
    $("profileStats").innerHTML = stats
      ? "<span>🏆 " + stats.gamesWon + " victorias</span><span>✏️ " + stats.gamesPlayed + " partidas</span><span>🔥 racha " + stats.bestStreak + "</span>"
      : "<span>Aún no hay estadísticas guardadas</span>";
  }).catch(() => { $("profileStats").innerHTML = "<span>Estadísticas no disponibles ahora.</span>"; });
}
function ensureName() {
  if (!profile.name) {
    profileModal();
    $("profileName").focus();
    return false;
  }
  return true;
}
function createRoom() {
  if (!ensureName()) { pendingAction = "create"; return; }
  pendingAction = null;
  lastRoomAttempt = { type: "create" };
  duplicateRetryCount = 0;
  emit("create", { player: profile });
}
function joinRoom() {
  if (!ensureName()) { pendingAction = "join"; return; }
  const code = $("roomCodeInput").value.trim().toUpperCase();
  if (code.length !== 6) return toast("El código tiene seis caracteres.");
  pendingAction = null;
  invitationCode = null;
  lastRoomAttempt = { type: "join", code };
  duplicateRetryCount = 0;
  emit("join", { code, player: profile });
}
function saveSettings() {
  if (!room) return;
  emit("settings", { settings: {
    rounds: Number($("roundsValue").textContent),
    drawSeconds: Number($("drawSeconds").value),
    wordSeconds: Number($("wordSeconds").value),
    mode: document.querySelector(".mode-card.selected")?.dataset.mode || "progressive",
    hints: $("hintsToggle").classList.contains("active"),
    autoWords: $("autoWordsToggle").classList.contains("active")
  } });
}
function canvasPoint(event) {
  const rect = $("drawingCanvas").getBoundingClientRect();
  return { x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) };
}
function setupCanvas() {
  const canvas = $("drawingCanvas");
  function flushPoint() {
    drawFrame = null;
    if (!drawing || !lastPoint || !pendingPoint) return;
    const next = pendingPoint;
    pendingPoint = null;
    emit("stroke", { stroke: { color: currentColor, size: brushSize, erase: erasing, points: [lastPoint, next] } });
    lastPoint = next;
  }
  canvas.addEventListener("pointerdown", (event) => {
    if (!room || room.phase !== "draw" || room.drawerId !== profile.id) return;
    drawing = true;
    canvas.setPointerCapture(event.pointerId);
    lastPoint = canvasPoint(event);
    pendingPoint = null;
    emit("stroke", { stroke: { color: currentColor, size: brushSize, erase: erasing, points: [lastPoint, lastPoint] } });
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drawing || !lastPoint) return;
    pendingPoint = canvasPoint(event);
    if (!drawFrame) drawFrame = requestAnimationFrame(flushPoint);
  });
  const stop = () => {
    if (pendingPoint && drawing) flushPoint();
    drawing = false;
    lastPoint = null;
    pendingPoint = null;
    if (drawFrame) cancelAnimationFrame(drawFrame);
    drawFrame = null;
  };
  canvas.addEventListener("pointerup", stop);
  canvas.addEventListener("pointercancel", stop);
}

$("createButton").addEventListener("click", createRoom);
$("joinButton").addEventListener("click", joinRoom);
$("roomCodeInput").addEventListener("input", (event) => { event.target.value = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6); });
$("roomCodeInput").addEventListener("keydown", (event) => { if (event.key === "Enter") joinRoom(); });
$("profileButton").addEventListener("click", profileModal);
$("closeProfile").addEventListener("click", () => $("profileModal").classList.add("hidden"));
$("profileModal").addEventListener("click", (event) => { if (event.target === $("profileModal")) $("profileModal").classList.add("hidden"); });
$("globalButton").addEventListener("click", async () => {
  $("leaderboardModal").classList.remove("hidden");
  $("globalRankList").innerHTML = '<div class="global-rank-empty">Cargando clasificación…</div>';
  try {
    const rows = await api("/api/leaderboard");
    $("globalRankList").innerHTML = rows.length ? rows.map((row, index) =>
      '<div class="ranking-row"><span class="ranking-rank">#' + (index + 1) + '</span><span class="ranking-avatar" style="background:' + esc(row.color) + '35">' + esc(row.avatar) + '</span><span class="ranking-name">' + esc(row.name) + '</span><span class="ranking-score">' + row.totalScore + ' pts</span></div>'
    ).join("") : '<div class="global-rank-empty">Aún no hay partidas guardadas. ¡Estrena el ranking!</div>';
  } catch {
    $("globalRankList").innerHTML = '<div class="global-rank-empty">No se pudo cargar el ranking.</div>';
  }
});
$("closeLeaderboard").addEventListener("click", () => $("leaderboardModal").classList.add("hidden"));
$("leaderboardModal").addEventListener("click", (event) => { if (event.target === $("leaderboardModal")) $("leaderboardModal").classList.add("hidden"); });
$("saveProfile").addEventListener("click", () => {
  profile.name = $("profileName").value.trim().slice(0, 20);
  if (!profile.name) return toast("Pon un nombre para jugar.");
  saveProfile();
  $("profileModal").classList.add("hidden");
  const action = pendingAction;
  pendingAction = null;
  if (action === "create") createRoom();
  if (action === "join") joinRoom();
  api("/api/profile", { method: "PUT", body: JSON.stringify(profile) })
    .then(() => toast("Perfil guardado."))
    .catch(() => toast("Perfil guardado en este navegador."));
});
$("roundsValue").parentElement.querySelectorAll("button").forEach((button) => button.addEventListener("click", () => {
  const next = Math.max(1, Math.min(10, Number($("roundsValue").textContent) + Number(button.dataset.delta)));
  $("roundsValue").textContent = next;
  saveSettings();
}));
$("drawSeconds").addEventListener("change", saveSettings);
$("wordSeconds").addEventListener("change", saveSettings);
document.querySelectorAll(".mode-card").forEach((button) => button.addEventListener("click", () => {
  document.querySelectorAll(".mode-card").forEach((item) => item.classList.remove("selected"));
  button.classList.add("selected");
  saveSettings();
}));
["hintsToggle","autoWordsToggle"].forEach((id) => $(id).addEventListener("click", () => {
  $(id).classList.toggle("active");
  saveSettings();
}));
$("startButton").addEventListener("click", () => emit("start"));
$("leaveButton").addEventListener("click", () => {
  if (room && room.hostId === profile.id && !confirm("Si sales, se cerrará la sala para todo el mundo. ¿Continuar?")) return;
  emit("leave");
  room = null;
  roomCode = null;
  invitationCode = null;
  history.replaceState({}, "", location.pathname);
  showView("homeView");
});
$("closeRoomButton").addEventListener("click", () => emit("close"));
$("againButton").addEventListener("click", () => emit("lobby"));
$("copyLinkButton").addEventListener("click", async () => {
  const invite = location.origin + "/?room=" + room.code;
  try { await navigator.clipboard.writeText(invite); toast("Enlace copiado."); }
  catch { toast("Código de sala: " + room.code); }
});
$("wordForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const word = $("wordInput").value.trim().replace(/\s+/g, " ");
  if (word.length < 2) return;
  ownWords.push(word);
  $("wordInput").value = "";
  $("myWordChips").innerHTML = ownWords.map((item) => '<span class="word-chip">' + esc(item) + '</span>').join("");
  emit("words", { words: [word] });
});
$("randomWordButton").addEventListener("click", () => emit("randomWords", { count: 10 }));
$("chatForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = $("chatInput").value.trim();
  if (!text) return;
  emit("guess", { text });
  $("chatInput").value = "";
});
document.querySelectorAll(".color-swatch").forEach((button) => button.addEventListener("click", () => {
  document.querySelectorAll(".color-swatch").forEach((item) => item.classList.remove("active"));
  button.classList.add("active");
  currentColor = button.dataset.color;
  erasing = false;
  $("eraserButton").classList.remove("active");
}));
$("brushSize").addEventListener("input", (event) => { brushSize = Number(event.target.value); });
$("eraserButton").addEventListener("click", () => { erasing = !erasing; $("eraserButton").classList.toggle("active", erasing); });
$("clearButton").addEventListener("click", () => emit("clear"));
setupCanvas();

$("reactionButton").addEventListener("click", () => {
  const button = $("reactionButton");
  if (reactionState === "idle" || reactionState === "done") {
    reactionState = "waiting";
    button.textContent = "Espera al verde…";
    button.className = "reaction-button waiting";
    reactionTimer = setTimeout(() => {
      reactionState = "go";
      reactionStarted = performance.now();
      button.textContent = "¡YA! Pulsa";
      button.className = "reaction-button go";
    }, 1400 + Math.random() * 2600);
  } else if (reactionState === "waiting") {
    clearTimeout(reactionTimer);
    reactionState = "done";
    button.textContent = "¡Demasiado pronto! Otra vez";
    button.className = "reaction-button done";
  } else {
    const time = Math.round(performance.now() - reactionStarted);
    let best = 0;
    try { best = Number(localStorage.getItem("kitter-reaction-best") || 0); } catch {}
    const next = !best || time < best ? time : best;
    try { localStorage.setItem("kitter-reaction-best", String(next)); } catch {}
    $("miniBest").textContent = next + " ms mejor";
    reactionState = "done";
    button.textContent = time + " ms · Otra vez";
    button.className = "reaction-button done";
  }
});
let savedBest = 0;
try { savedBest = Number(localStorage.getItem("kitter-reaction-best") || 0); } catch {}
if (savedBest) $("miniBest").textContent = savedBest + " ms mejor";
$("downloadGalleryButton").addEventListener("click", () => {
  if (!room?.drawings?.length) return;
  const columns = 3;
  const cardW = 380, cardH = 270, gap = 22, pad = 30;
  const rows = Math.ceil(room.drawings.length / columns);
  const canvas = document.createElement("canvas");
  canvas.width = pad * 2 + columns * cardW + (columns - 1) * gap;
  canvas.height = pad * 2 + rows * cardH + (rows - 1) * gap;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f7f5fc"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  room.drawings.forEach((drawing, index) => {
    const x = pad + (index % columns) * (cardW + gap);
    const y = pad + Math.floor(index / columns) * (cardH + gap);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(x, y, cardW, cardH);
    ctx.strokeStyle = "#e8e3f0"; ctx.strokeRect(x, y, cardW, cardH);
    ctx.save(); ctx.translate(x + 10, y + 10); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cardW - 20, 200);
    (drawing.strokes || []).forEach((stroke) => drawStroke(ctx, stroke, cardW - 20, 200));
    ctx.restore();
    ctx.fillStyle = "#29253a"; ctx.font = "700 14px sans-serif"; ctx.fillText(drawing.word, x + 12, y + 231);
    ctx.fillStyle = "#817b91"; ctx.font = "11px sans-serif"; ctx.fillText(drawing.drawer + " · ronda " + drawing.round + " · " + drawing.guessedBy.length + " aciertos", x + 12, y + 250);
  });
  const link = document.createElement("a");
  link.download = "Kitter.io-galeria.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
});
setInterval(() => {
  if (room?.phase === "words") $("wordsTimer").textContent = room.endsAt ? Math.max(0, Math.ceil((room.endsAt - Date.now()) / 1000)) + " s" : "…";
  if (room?.phase === "countdown") $("countdownNumber").textContent = Math.max(1, Math.ceil((room.endsAt - Date.now()) / 1000));
  if (room?.phase === "draw" || room?.phase === "choose") {
    const seconds = room.endsAt ? Math.max(0, Math.ceil((room.endsAt - Date.now()) / 1000)) : 0;
    $("gameTimer").textContent = seconds;
    $("timerRing").classList.toggle("urgent", seconds <= 10 && room.phase === "draw");
  }
}, 250);
setInterval(() => {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "heartbeat" }));
}, 5 * 60 * 1000);
saveProfile();
if (invitationCode) {
  $("roomCodeInput").value = invitationCode;
  if (!profile.name) {
    pendingAction = "join";
    profileModal();
    $("profileName").focus();
  }
}
connect();
