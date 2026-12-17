import { avatarChoices, avatarColorFor, avatarMarkup, getAvatar } from "./avatars.js";
import { cleanWord, normalizeWord, validateWord } from "./word-rules.js";

const $ = (id) => document.getElementById(id);
const views = ["homeView", "lobbyView", "wordsView", "gameView", "resultsView"];
const avatarIds = avatarChoices.map((avatar) => avatar.id);
const roomPlayerKey = "kitter-room-player";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let invitationCode = new URLSearchParams(location.search).get("room")?.toUpperCase().slice(0, 6) || null;
if (invitationCode && !/^[A-Z0-9]{6}$/.test(invitationCode)) invitationCode = null;
try { localStorage.removeItem("kitter-profile"); } catch {}
function makePlayer(name = "", avatar = "rana") {
  return { id: crypto.randomUUID(), name, avatar, color: avatarColorFor(avatar) };
}
function validPlayer(value) {
  return value && uuidPattern.test(value.id || "") && String(value.name || "").trim()
    && avatarIds.includes(value.avatar);
}
let player = makePlayer();
if (invitationCode) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(roomPlayerKey) || "null");
    if (saved?.roomCode === invitationCode && validPlayer(saved.player)) player = { ...saved.player };
  } catch {}
}
function saveRoomPlayer(code) {
  if (!validPlayer(player)) return;
  try { sessionStorage.setItem(roomPlayerKey, JSON.stringify({ roomCode: code, player })); } catch {}
}
function clearRoomPlayer() {
  try { sessionStorage.removeItem(roomPlayerKey); } catch {}
  player = makePlayer();
}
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
let currentColor = "#263c2d";
let brushSize = 6;
let currentTool = "pencil";
let activeStrokeTool = "pencil";
let drawing = false;
let lastPoint = null;
let pendingPoint = null;
let drawFrame = null;
let avatarStatusCode = null;
let takenAvatars = new Set();
let avatarStatusPending = false;
let reactionTimer = null;
let reactionStarted = 0;
let reactionState = "idle";

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}
function avatarBadgeMarkup(id, color, className = "player-avatar") {
  const avatar = getAvatar(id);
  return '<span class="' + className + '" title="' + esc(avatar.name) + '" aria-label="' + esc(avatar.name) +
    '" style="--avatar-color:' + esc(color || avatar.color) + ';background:' + esc(color || avatar.color) + '26">' +
    avatarMarkup(id) + '</span>';
}
$("homeAvatars").innerHTML = ["rana", "gato", "ajolote"].map((id) =>
  '<i title="' + esc(getAvatar(id).name) + '">' + avatarMarkup(id) + '</i>'
).join("");
$("heroReactionAvatars").innerHTML = ["rana", "gato", "ajolote"].map((id) =>
  '<i style="--avatar-color:' + esc(avatarColorFor(id)) + '">' + avatarMarkup(id) + '</i>'
).join("");
function showView(id) {
  views.forEach((view) => $(view).classList.toggle("hidden", view !== id));
}
function toast(message) {
  const element = $("toast");
  element.textContent = message;
  element.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.add("hidden"), 2800);
}
function requestAvatarStatus(code) {
  avatarStatusCode = String(code || "").toUpperCase().slice(0, 6);
  takenAvatars = new Set();
  avatarStatusPending = Boolean(avatarStatusCode);
  renderAvatarOptions();
  if (avatarStatusPending && socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: "avatarStatus", code: avatarStatusCode, playerId: player.id }));
  }
}
function connect() {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  socket = new WebSocket(protocol + "//" + location.host + "/live");
  socket.addEventListener("open", () => {
    connectionAttempts = 0;
    $("connectionLabel").textContent = "Servidor conectado";
    document.querySelector(".connection-pill").classList.add("online");
    socket.send(JSON.stringify({ type: "heartbeat" }));
    if (pendingAction === "join" && avatarStatusCode) {
      socket.send(JSON.stringify({ type: "avatarStatus", code: avatarStatusCode, playerId: player.id }));
    }
    if (roomCode && room) {
      lastRoomAttempt = { type: "join", code: roomCode };
      socket.send(JSON.stringify({ type: "join", code: roomCode, player }));
    }
    else if (queuedRoomAction) {
      socket.send(JSON.stringify(queuedRoomAction));
      queuedRoomAction = null;
    }
    else if (invitationCode && player.name) {
      lastRoomAttempt = { type: "join", code: invitationCode };
      socket.send(JSON.stringify({ type: "join", code: invitationCode, player }));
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
    if (message.type === "avatarStatus") {
      if (message.code === avatarStatusCode) {
        takenAvatars = new Set(message.taken || []);
        avatarStatusPending = false;
        renderAvatarOptions();
        if (!message.found) $("avatarNote").textContent = "No encuentro esa sala; comprueba el código antes de entrar.";
      }
      return;
    }
    if (message.type === "created") {
      queuedRoomAction = null;
      roomCode = message.code;
      saveRoomPlayer(message.code);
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
      saveRoomPlayer(room.code);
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
      if (message.code === "AVATAR_TAKEN") {
        takenAvatars = new Set(message.takenAvatars || []);
        avatarStatusPending = false;
        pendingAction = "join";
        renderAvatarOptions();
        $("identityModal").classList.remove("hidden");
        toast("Ese personaje ya está ocupado. Elige otro.");
        return;
      }
      if (message.code === "PLAYER_ALREADY_CONNECTED" && lastRoomAttempt && duplicateRetryCount === 0) {
        duplicateRetryCount = 1;
        player.id = crypto.randomUUID();
        const retry = { ...lastRoomAttempt, player };
        queuedRoomAction = null;
        toast("Esta pestaña usará una identidad temporal distinta. Probando de nuevo…");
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
      clearRoomPlayer();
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
  return '<div class="player-row ' + (player.connected ? "" : "disconnected") + '">' + avatarBadgeMarkup(player.avatar, player.color) + '<span class="player-meta"><b>' + esc(player.name) + '</b><small>' + (player.host ? "Anfitrión de la sala" : player.connected ? "Listo para dibujar" : "Reconectando…") + '</small></span>' + (player.host ? '<span class="player-tag">HOST</span>' : "") + '</div>';
}
function renderLobby() {
  $("roomCodeLabel").textContent = room.code;
  const connectedCount = room.players.filter((player) => player.connected).length;
  $("playerCount").textContent = connectedCount + "/10";
  $("playerList").innerHTML = room.players.map(playerCard).join("");
  const isHost = room.hostId === player.id;
  $("waitingNote").textContent = connectedCount < 2
    ? "Falta alguien para poder empezar…"
    : isHost ? "Tu gente ya está aquí. Cuando quieras, dale a Play." : "El anfitrión puede empezar cuando quiera.";
  $("roundsValue").textContent = room.settings.rounds;
  $("drawSeconds").value = String(room.settings.drawSeconds);
  $("wordSeconds").value = String(room.settings.wordSeconds);
  document.querySelectorAll(".mode-card").forEach((button) => button.classList.toggle("selected", button.dataset.mode === room.settings.mode));
  $("hintsToggle").classList.toggle("active", room.settings.hints);
  $("skipWordsToggle").classList.toggle("active", room.settings.skipWordPhase);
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
    ? "¡Lista completa! La partida empieza ahora."
    : "Al acabar el reloj, el saco se completará con palabras sorpresa.";
  $("wordForm").querySelector("button").disabled = false;
}
function colorChannels(color) {
  const match = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(color || "");
  return match ? match.slice(1).map((part) => parseInt(part, 16)) : [38, 60, 45];
}
function floodFill(ctx, startX, startY, color, width, height) {
  const image = ctx.getImageData(0, 0, width, height);
  const pixels = image.data;
  const replacement = colorChannels(color);
  const x = Math.max(0, Math.min(width - 1, Math.floor(startX)));
  const y = Math.max(0, Math.min(height - 1, Math.floor(startY)));
  const start = y * width + x;
  const startOffset = start * 4;
  const target = [pixels[startOffset], pixels[startOffset + 1], pixels[startOffset + 2], pixels[startOffset + 3]];
  if (target[3] === 255 && target[0] === replacement[0] && target[1] === replacement[1] && target[2] === replacement[2]) return;

  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  const enqueue = (index) => {
    if (visited[index]) return;
    visited[index] = 1;
    queue[tail++] = index;
  };
  enqueue(start);
  const tolerance = 24;
  while (head < tail) {
    const index = queue[head++];
    const offset = index * 4;
    if (Math.abs(pixels[offset] - target[0]) > tolerance
      || Math.abs(pixels[offset + 1] - target[1]) > tolerance
      || Math.abs(pixels[offset + 2] - target[2]) > tolerance
      || Math.abs(pixels[offset + 3] - target[3]) > tolerance) continue;
    pixels[offset] = replacement[0];
    pixels[offset + 1] = replacement[1];
    pixels[offset + 2] = replacement[2];
    pixels[offset + 3] = 255;
    const px = index % width;
    if (px > 0) enqueue(index - 1);
    if (px + 1 < width) enqueue(index + 1);
    if (index >= width) enqueue(index - width);
    if (index + width < total) enqueue(index + width);
  }
  ctx.putImageData(image, 0, 0);
}
function drawStroke(ctx, stroke, width, height) {
  if (!stroke.points?.length) return;
  const tool = stroke.tool || (stroke.erase ? "eraser" : "pencil");
  const first = stroke.points[0];
  const last = stroke.points[stroke.points.length - 1];
  const x1 = first.x * width;
  const y1 = first.y * height;
  const x2 = last.x * width;
  const y2 = last.y * height;
  if (tool === "fill") {
    floodFill(ctx, x1, y1, stroke.color, width, height);
    return;
  }
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = tool === "eraser" ? "#fff" : stroke.color || "#263c2d";
  ctx.fillStyle = tool === "eraser" ? "#fff" : stroke.color || "#263c2d";
  ctx.lineWidth = Math.max(1, stroke.size || 4) * width / 1000;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (tool === "text") {
    const text = String(stroke.text || "").slice(0, 40);
    ctx.font = "700 " + Math.max(14, (stroke.size || 6) * 3) * width / 1000 + "px 'DM Sans', sans-serif";
    ctx.textBaseline = "top";
    ctx.fillText(text, x1, y1);
  } else if (tool === "line") {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  } else if (tool === "rectangle") {
    ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
  } else if (tool === "ellipse") {
    const rx = Math.abs(x2 - x1) / 2;
    const ry = Math.abs(y2 - y1) / 2;
    if (rx && ry) {
      ctx.beginPath();
      ctx.ellipse((x1 + x2) / 2, (y1 + y2) / 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x * width, stroke.points[i].y * height);
    }
    if (stroke.points.length === 1) {
      ctx.beginPath();
      ctx.arc(x1, y1, Math.max(1, ctx.lineWidth / 2), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.stroke();
    }
  }
  ctx.restore();
}
function paintCanvas(canvas, strokes) {
  const ctx = canvas.getContext("2d");
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  (strokes || []).forEach((stroke) => drawStroke(ctx, stroke, canvas.width, canvas.height));
}
function renderGame() {
  const isDrawer = room.drawerId === player.id;
  $("gamePhaseLabel").textContent = room.phase === "choose" ? "Tu turno · elige palabra" : "Ronda " + (room.recap?.round || room.round) + " / " + room.roundCount;
  $("roundLabel").textContent = "RONDA " + (room.recap?.round || room.round) + " / " + room.roundCount;
  const drawer = room.players.find((player) => player.id === room.drawerId);
  $("drawOrderLabel").textContent = "✏️ " + (drawer?.name || "—");
  $("wordDisplay").textContent = room.phase === "draw" ? (isDrawer ? room.hint : room.hint || "•••••") : "La palabra está a punto…";
  const seconds = room.endsAt ? Math.max(0, Math.ceil((room.endsAt - Date.now()) / 1000)) : 0;
  $("gameTimer").textContent = seconds;
  $("timerRing").classList.toggle("urgent", seconds <= 10 && room.phase === "draw");
  $("scoreList").innerHTML = room.players.slice().sort((a, b) => b.score - a.score).map((player) =>
    '<div class="score-item ' + (player.id === room.drawerId ? "active-drawer" : "") + '">' + avatarBadgeMarkup(player.avatar, player.color) + '<b>' + esc(player.name) + '</b><strong>' + player.score + '</strong></div>'
  ).join("");
  $("onlineCount").textContent = "● " + room.players.filter((player) => player.connected).length;
  $("canvasEmpty").classList.toggle("hidden", room.phase === "draw" || (room.strokes && room.strokes.length > 0));
  $("canvasEmpty").querySelector("b").textContent = room.phase === "choose" ? (isDrawer ? "Elige una palabra arriba" : (drawer?.name || "El dibujante") + " está eligiendo") : "El dibujante está preparando su obra";
  $("drawToolbar").classList.toggle("hidden", !isDrawer || room.phase !== "draw");
  const canGuess = room.phase === "draw" && !isDrawer && !(room.guessed || []).includes(player.id);
  $("chatInput").disabled = !canGuess;
  $("chatInput").placeholder = canGuess ? "Escribe tu respuesta…" : isDrawer ? "Estás dibujando, no puedes adivinar" : (room.guessed || []).includes(player.id) ? "¡Ya has acertado!" : "El chat se abre en el turno";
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
    return '<div class="podium-place ' + (isFirst ? "first" : "") + '"><div class="podium-person"><span class="podium-medal">' + (isFirst ? "👑" : labels[index]) + '</span>' + avatarBadgeMarkup(player.avatar, player.color, "podium-avatar") + '<b>' + esc(player.name) + '</b><small>' + player.score + ' pts</small></div><div class="podium-step">' + player.place + (player.place === 1 ? "º" : "º") + '</div></div>';
  }).join("");
  $("fullRanking").innerHTML = results.map((player) =>
    '<div class="ranking-row"><span class="ranking-rank">#' + player.place + '</span>' + avatarBadgeMarkup(player.avatar, player.color, "ranking-avatar") + '<span class="ranking-name">' + esc(player.name) + '</span><span class="ranking-score">' + player.score + ' pts</span></div>'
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
  const isHost = room.hostId === player.id;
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
let selectedAvatar = "rana";
function renderAvatarOptions() {
  const waiting = pendingAction === "join" && avatarStatusPending;
  const available = avatarChoices.filter((avatar) => !takenAvatars.has(avatar.id));
  if (!waiting && (!selectedAvatar || takenAvatars.has(selectedAvatar))) selectedAvatar = available[0]?.id || null;
  $("avatarOptions").innerHTML = avatarChoices.map((avatar) => {
    const unavailable = takenAvatars.has(avatar.id);
    const disabled = waiting || unavailable;
    const label = avatar.name + (unavailable ? ", ya elegido en esta sala" : "");
    return '<button class="avatar-option ' + (avatar.id === selectedAvatar ? "selected " : "") + (unavailable ? "unavailable" : "") + '" type="button" data-avatar="' +
      avatar.id + '" aria-label="' + esc(label) + '" aria-pressed="' + (avatar.id === selectedAvatar) + '" title="' + esc(label) +
      '"' + (disabled ? " disabled" : "") + '>' + avatarMarkup(avatar.id) + '<small>' + esc(avatar.name) + '</small></button>';
  }).join("");
  $("avatarNote").textContent = waiting
    ? "Comprobando qué personajes están libres…"
    : pendingAction === "join" ? "Los personajes tachados ya tienen dueño en esta sala." : "Cada personaje solo puede elegirse una vez por sala.";
  $("confirmIdentity").disabled = waiting || !selectedAvatar || takenAvatars.has(selectedAvatar);
  $("avatarOptions").querySelectorAll("button:not(:disabled)").forEach((button) => button.addEventListener("click", () => {
    selectedAvatar = button.dataset.avatar;
    renderAvatarOptions();
  }));
}
function identityModal(action) {
  pendingAction = action;
  selectedAvatar = "rana";
  $("identityTitle").textContent = action === "create" ? "Pon tu nombre y crea sala" : "Pon tu nombre para unirte";
  $("confirmIdentity").textContent = action === "create" ? "Crear sala" : "Unirme a la sala";
  $("playerName").value = "";
  if (action === "join") requestAvatarStatus(invitationCode || $("roomCodeInput").value);
  else {
    avatarStatusCode = null;
    avatarStatusPending = false;
    takenAvatars = new Set();
    renderAvatarOptions();
  }
  $("identityModal").classList.remove("hidden");
  requestAnimationFrame(() => $("playerName").focus());
}
function createRoom() {
  identityModal("create");
}
function joinRoom() {
  const code = $("roomCodeInput").value.trim().toUpperCase();
  if (code.length !== 6) return toast("El código tiene seis caracteres.");
  invitationCode = code;
  identityModal("join");
}
function submitIdentity(event) {
  event.preventDefault();
  const name = $("playerName").value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 20);
  if (!name) return toast("Escribe un nombre para esta sala.");
  const action = pendingAction;
  if (!action) return;
  const code = invitationCode || $("roomCodeInput").value.trim().toUpperCase();
  if (action === "join" && code.length !== 6) return toast("El código tiene seis caracteres.");
  if (avatarStatusPending || !selectedAvatar || (action === "join" && takenAvatars.has(selectedAvatar))) {
    return toast("Espera y elige un personaje que esté libre.");
  }
  player = makePlayer(name, selectedAvatar);
  $("identityModal").classList.add("hidden");
  pendingAction = null;
  duplicateRetryCount = 0;
  if (action === "create") {
    lastRoomAttempt = { type: "create" };
    emit("create", { player });
  } else {
    invitationCode = null;
    lastRoomAttempt = { type: "join", code };
    emit("join", { code, player });
  }
}
function saveSettings() {
  if (!room) return;
  emit("settings", { settings: {
    rounds: Number($("roundsValue").textContent),
    drawSeconds: Number($("drawSeconds").value),
    wordSeconds: Number($("wordSeconds").value),
    mode: document.querySelector(".mode-card.selected")?.dataset.mode || "progressive",
    hints: $("hintsToggle").classList.contains("active"),
    skipWordPhase: $("skipWordsToggle").classList.contains("active")
  } });
}
function canvasPoint(event) {
  const rect = $("drawingCanvas").getBoundingClientRect();
  return { x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) };
}
function setupCanvas() {
  const canvas = $("drawingCanvas");
  function isShapeTool(tool) {
    return ["line", "rectangle", "ellipse"].includes(tool);
  }
  function sendStroke(tool, points, text = "") {
    emit("stroke", { stroke: { tool, color: currentColor, size: brushSize, points, ...(text ? { text } : {}) } });
  }
  function flushPoint() {
    drawFrame = null;
    if (!drawing || !lastPoint || !pendingPoint) return;
    const next = pendingPoint;
    pendingPoint = null;
    sendStroke(activeStrokeTool, [lastPoint, next]);
    lastPoint = next;
  }
  canvas.addEventListener("pointerdown", (event) => {
    if (!room || room.phase !== "draw" || room.drawerId !== player.id) return;
    const point = canvasPoint(event);
    if (currentTool === "eyedropper") {
      const rect = canvas.getBoundingClientRect();
      const px = Math.max(0, Math.min(canvas.width - 1, Math.floor(point.x * canvas.width)));
      const py = Math.max(0, Math.min(canvas.height - 1, Math.floor(point.y * canvas.height)));
      const [red, green, blue] = canvas.getContext("2d").getImageData(px, py, 1, 1).data;
      currentColor = "#" + [red, green, blue].map((value) => value.toString(16).padStart(2, "0")).join("");
      document.querySelectorAll(".color-swatch").forEach((item) => item.classList.remove("active"));
      setActiveTool("pencil");
      event.preventDefault();
      return;
    }
    if (currentTool === "text") {
      const text = window.prompt("¿Qué quieres escribir en el dibujo?");
      if (text?.trim()) sendStroke("text", [point], text.trim().slice(0, 40));
      event.preventDefault();
      return;
    }
    if (currentTool === "fill") {
      sendStroke("fill", [point]);
      event.preventDefault();
      return;
    }
    drawing = true;
    activeStrokeTool = currentTool;
    canvas.setPointerCapture(event.pointerId);
    lastPoint = point;
    pendingPoint = point;
    if (!isShapeTool(activeStrokeTool)) sendStroke(activeStrokeTool, [point]);
    event.preventDefault();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drawing || !lastPoint) return;
    pendingPoint = canvasPoint(event);
    if (!drawFrame) drawFrame = requestAnimationFrame(() => {
      drawFrame = null;
      if (isShapeTool(activeStrokeTool)) {
        paintCanvas(canvas, room?.strokes || []);
        drawStroke(canvas.getContext("2d"), { tool: activeStrokeTool, color: currentColor, size: brushSize, points: [lastPoint, pendingPoint] }, canvas.width, canvas.height);
      } else {
        flushPoint();
      }
    });
  });
  const stop = (event) => {
    if (!drawing) return;
    const end = event?.type === "pointerup" ? canvasPoint(event) : pendingPoint || lastPoint;
    if (isShapeTool(activeStrokeTool)) {
      if (event?.type === "pointerup") sendStroke(activeStrokeTool, [lastPoint, end]);
      else paintCanvas(canvas, room?.strokes || []);
    } else if (pendingPoint) {
      pendingPoint = end;
      flushPoint();
    }
    drawing = false;
    lastPoint = null;
    pendingPoint = null;
    if (drawFrame) cancelAnimationFrame(drawFrame);
    drawFrame = null;
  };
  canvas.addEventListener("pointerup", stop);
  canvas.addEventListener("pointercancel", stop);
}
function setActiveTool(tool) {
  currentTool = tool;
  document.querySelectorAll("[data-tool]").forEach((button) => button.classList.toggle("active", button.dataset.tool === tool));
  const cursors = { fill: "cell", eyedropper: "copy", text: "text", eraser: "crosshair" };
  $("drawingCanvas").style.cursor = cursors[tool] || "crosshair";
}

$("createButton").addEventListener("click", createRoom);
$("joinButton").addEventListener("click", joinRoom);
$("roomCodeInput").addEventListener("input", (event) => { event.target.value = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6); });
$("roomCodeInput").addEventListener("keydown", (event) => { if (event.key === "Enter") joinRoom(); });
$("identityForm").addEventListener("submit", submitIdentity);
$("cancelIdentity").addEventListener("click", () => {
  pendingAction = null;
  $("identityModal").classList.add("hidden");
});
$("identityModal").addEventListener("click", (event) => {
  if (event.target === $("identityModal")) {
    pendingAction = null;
    $("identityModal").classList.add("hidden");
  }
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
["hintsToggle","skipWordsToggle"].forEach((id) => $(id).addEventListener("click", () => {
  $(id).classList.toggle("active");
  saveSettings();
}));
$("startButton").addEventListener("click", () => emit("start"));
$("leaveButton").addEventListener("click", () => {
  if (room && room.hostId === player.id && !confirm("Si sales, se cerrará la sala para todo el mundo. ¿Continuar?")) return;
  emit("leave");
  room = null;
  roomCode = null;
  invitationCode = null;
  clearRoomPlayer();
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
  const validation = validateWord($("wordInput").value);
  if (!validation.valid) return toast(validation.reason);
  const word = validation.word;
  ownWords.push(word);
  $("wordInput").value = "";
  $("myWordChips").innerHTML = ownWords.map((item) => '<span class="word-chip">' + esc(item) + '</span>').join("");
  emit("words", { words: [word] });
});
$("chatForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = $("chatInput").value.trim();
  if (!text) return;
  emit("guess", { text });
  $("chatInput").value = "";
});
document.querySelectorAll("[data-tool]").forEach((button) => button.addEventListener("click", () => setActiveTool(button.dataset.tool)));
document.querySelectorAll(".color-swatch").forEach((button) => button.addEventListener("click", () => {
  document.querySelectorAll(".color-swatch").forEach((item) => item.classList.remove("active"));
  button.classList.add("active");
  currentColor = button.dataset.color;
}));
$("brushSize").addEventListener("input", (event) => { brushSize = Number(event.target.value); });
$("clearButton").addEventListener("click", () => emit("clear"));
setActiveTool("pencil");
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
    button.className = "reaction-button done early";
  } else {
    const time = Math.round(performance.now() - reactionStarted);
    if (!bestReaction || time < bestReaction) bestReaction = time;
    $("miniBest").textContent = bestReaction + " ms";
    reactionState = "done";
    button.textContent = time + " ms · Otra vez";
    button.className = "reaction-button done result";
  }
});
let bestReaction = 0;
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
if (invitationCode) {
  $("roomCodeInput").value = invitationCode;
  if (!player.name) identityModal("join");
}
connect();
