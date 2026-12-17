import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocket, WebSocketServer } from "ws";
import { randomUUID } from "node:crypto";
import { getProfile, leaderboard, playerHistory, recordMatch, saveProfile } from "./server/storage.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 3000);
const rooms = new Map();
const words = [
  "gato","perro","tortuga","jirafa","elefante","pingüino","mariposa","delfín","canguro","pulpo",
  "manzana","plátano","pizza","helado","chocolate","sandía","zanahoria","tortilla","limón","palomitas",
  "bicicleta","avión","cohete","tren","barco","patinete","submarino","helicóptero","autobús","tractor",
  "casa","castillo","iglesia","faro","puente","hospital","escuela","tienda","estadio","rascacielos",
  "sombrero","guitarra","reloj","paraguas","mochila","teléfono","cámara","gafas","cepillo","lámpara",
  "montaña","volcán","isla","playa","bosque","desierto","cascada","cueva","arcoíris","nube",
  "astronauta","pirata","payaso","mago","bombero","detective","robot","vampiro","fantasma","superhéroe",
  "fútbol","baloncesto","tenis","surf","esquí","patinaje","ajedrez","baile","carrera","escalada",
  "corona","espada","tesoro","cofre","cohete espacial","casa del árbol","montaña rusa","gafas de sol","caja sorpresa","máquina del tiempo",
  "taza","silla","sofá","cama","mesa","ventana","puerta","escalera","refrigerador","lavadora",
  "gallina","caballo","vaca","oveja","cerdo","ratón","ardilla","murciélago","serpiente","rana",
  "estrella","luna","sol","planeta","cometa","telescopio","satélite","nave espacial","alienígena","meteorito",
  "cuchara","tenedor","cuchillo","plato","sartén","olla","horno","nevera","botella","jarrón",
  "calcetín","zapato","bota","camiseta","pantalón","vestido","falda","guante","bufanda","corbata",
  "anillo","collar","pendiente","pulsera","correa","maleta","cartera","monedero","llave","candado",
  "martillo","destornillador","llave inglesa","tijeras","serrucho","escalera de mano","cubo","escoba","rastrillo","pala",
  "pincel","lápiz","goma","cuaderno","libro","periódico","sobre","carta","regla","pegamento",
  "naranja","pera","fresa","cereza","uva","piña","melocotón","aguacate","coco","kiwi",
  "pan","queso","huevo","hamburguesa","perrito caliente","donut","galleta","pastel","sopa","ensalada",
  "arroz","pasta","bocadillo","café","leche","zumo","limonada","paleta","caramelo","cereales",
  "león","tigre","cebra","mono","gorila","oso","zorro","lobo","ciervo","erizo",
  "koala","camello","cocodrilo","lagarto","dinosaurio","tiburón","ballena","foca","pingüino emperador","loro",
  "águila","búho","pato","cisne","pavo","pavo real","abeja","hormiga","araña","caracol",
  "flor","árbol","palmera","cactus","seta","hoja","bellota","piña de pino","trébol","bambú",
  "río","lago","océano","glaciar","cima","acantilado","volcán en erupción","charco","fuente","pozo",
  "nieve","lluvia","trueno","rayo","viento","tornado","huracán","granizo","charco","ola",
  "tren de vapor","tranvía","camión","furgoneta","taxi","moto","coche de carreras","ambulancia","grúa","caravana",
  "semáforo","rotonda","carretera","túnel","estación","aeropuerto","puerto","garaje","gasolinera","parada de autobús",
  "panadero","cocinero","médico","dentista","veterinario","profesor","científico","pintor","fotógrafo","músico",
  "cantante","bailarina","arquitecto","jardinero","cartero","astrónomo","mecánico","peluquero","policía","astronauta",
  "corazón","cerebro","ojo","nariz","oreja","mano","pie","diente","bigote","pelo",
  "fantasma con sábana","monstruo","dragón","sirena","hada","duende","bruja","ogro","esqueleto","zombi",
  "cetro","varita mágica","alfombra voladora","poción","caldero","trono","armadura","escudo","casco","antorcha",
  "tambor","piano","violín","flauta","trompeta","acordeón","maracas","micrófono","altavoz","disco",
  "balón","pelota de playa","raqueta","red","patines","monopatín","casco de bicicleta","trofeo","medalla","silbato",
  "tienda de campaña","saco de dormir","brújula","mapa","binoculares","linterna","cantimplora","cuerda","ancla","remo",
  "reina","rey","princesa","caballero","robot gigante","marciano","payaso triste","genio","detective privado","capitán",
  "caja fuerte","reloj de arena","globo terráqueo","máquina expendedora","paracaídas","tiovivo","montaña nevada","casa encantada","nido","colmena",
  "faro encendido","pirámide","igloo","molino","carpa de circo","tobogán","columpio","cama elástica","tienda de campaña","barca",
  "molinillo de viento","muñeco de nieve","piñata","tarta de cumpleaños","bola de nieve","máquina de escribir","sello","campana","puerta giratoria","ascensor",
  "papelera","contenedor","cajero automático","banco","taquilla","pista de aterrizaje","carrito de bebé","silla de ruedas","grúa de construcción","excavadora",
  "cosechadora","tractor rojo","barredora","monopatín eléctrico","globo aerostático","teleférico","trineo","canoa","tabla de surf","velero",
  "gaviota","flamenco","camaleón","ornitorrinco","medusa","estrella de mar","cangrejo","langosta","caballito de mar","luciérnaga",
  "sandalia","zapatilla","sombrilla","chaqueta","impermeable","delantal","pijama","corona de flores","máscara","disfraz",
  "batería","guitarra eléctrica","saxofón","arpa","violonchelo","xilófono","partitura","metrónomo","cascabel","pandereta",
  "quesadilla","churro","croqueta","taco","paella","sushi","tostada","tarta de manzana","batido","flan",
  "bufanda larga","par de botas","caja de herramientas","radio antigua","videoconsola","mando a distancia","teclado","ratón de ordenador","auriculares","impresora"
];
const profileAvatars = new Set(["🐱","🐸","🦊","🐼","🐙","🦄","🐵","🐧","🐰","🐻","🦋","👾","🐯","🐨","🦝","🐲"]);
const profileColors = new Set(["#9b7bff","#ff8b79","#ffbd59","#4fc6a3","#4f9dff","#ef79ad","#6a687e"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function code() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let value = "";
  for (let i = 0; i < 6; i++) value += alphabet[Math.floor(Math.random() * alphabet.length)];
  return value;
}

function send(ws, type, data = {}) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type, ...data }));
}

function safePlayer(player, hostId = player.hostId) {
  return {
    id: player.id, name: player.name, avatar: player.avatar, color: player.color,
    score: player.score, host: player.id === hostId, connected: Boolean(player.connected && player.ws)
  };
}

function broadcast(room, includeStrokes = true) {
  for (const player of room.players) {
    send(player.ws, "state", {
      room: {
        code: room.code, hostId: room.hostId, phase: room.phase,
        settings: room.settings, players: room.players.map((player) => safePlayer(player, room.hostId)),
        round: room.round, roundCount: room.settings.rounds, drawerId: room.drawerId,
        endsAt: room.endsAt, options: player.id === room.drawerId ? room.options : null,
        hint: player.id === room.drawerId ? room.secret : room.hint,
        strokes: includeStrokes ? room.strokes : undefined, chat: room.chat, guessed: room.guessed.map((entry) => entry.id), wordCount: room.pool.length,
        targetWords: room.players.length * room.settings.rounds * 3,
        results: room.results, drawings: room.drawings, recap: room.recap
      }
    });
  }
}

function normalize(text) {
  return String(text || "").toLocaleLowerCase("es").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").trim().replace(/\s+/g, " ");
}

function sampleThree(pool) {
  const picked = [];
  while (picked.length < 3 && pool.length) {
    const index = Math.floor(Math.random() * pool.length);
    picked.push(pool.splice(index, 1)[0]);
  }
  return picked;
}

function fillWords(room, count) {
  const seen = new Set([...room.used, ...room.pool.map(normalize)]);
  const candidates = [...words].sort(() => Math.random() - 0.5);
  while (room.pool.length < count) {
    let word = candidates.find((candidate) => !seen.has(normalize(candidate)));
    if (!word) {
      const base = words[Math.floor(Math.random() * words.length)];
      word = base + " " + (room.pool.length + 1);
    }
    seen.add(normalize(word));
    room.pool.push(word);
  }
}

function roomSummary(room, player) {
  if (!room) return;
  return {
    id: player.id, name: player.name, avatar: player.avatar,
    color: player.color, score: player.score, bestStreak: player.bestStreak || 0
  };
}

function clearTimer(room) {
  if (room.timer) clearTimeout(room.timer);
  if (room.hintTimer) clearInterval(room.hintTimer);
  room.timer = null;
  room.hintTimer = null;
}

function closeRoom(room) {
  clearTimer(room);
  rooms.delete(room.code);
  for (const member of room.players) {
    send(member.ws, "closed");
    if (member.ws?.readyState === WebSocket.OPEN) member.ws.close(1000, "room closed");
  }
}

function pruneDisconnectedLobbyPlayers(room) {
  if (room.phase !== "lobby") return;
  room.players = room.players.filter((player) => player.connected || !player.disconnectedAt || Date.now() - player.disconnectedAt < 120000);
}

function startTurn(room) {
  clearTimer(room);
  const total = room.players.length;
  const roundIndex = Math.floor(room.turnIndex / total);
  const position = room.turnIndex % total;
  if (position === 0) room.roundStartScores = Object.fromEntries(room.players.map((player) => [player.id, player.score]));
  const order = room.players.map((player) => player.id);
  const rotated = order.slice(roundIndex % total).concat(order.slice(0, roundIndex % total));
  room.drawerId = rotated[position];
  room.options = sampleThree(room.pool);
  if (room.options.length < 3) {
    fillWords(room, 3 - room.options.length);
    room.options.push(...sampleThree(room.pool));
  }
  room.options.forEach((word) => room.used.add(normalize(word)));
  room.phase = "choose";
  room.strokes = [];
  room.strokePoints = 0;
  room.chat = [];
  room.guessed = [];
  room.hint = "";
  room.secret = "";
  room.endsAt = Date.now() + 18000;
  const drawer = room.players.find((player) => player.id === room.drawerId);
  if (!drawer?.connected) {
    room.secret = room.options[0] || "";
    endTurn(room);
    return;
  }
  broadcast(room);
  room.timer = setTimeout(() => {
    room.secret = room.options[0];
    beginDrawing(room);
  }, 18000);
}

function beginDrawing(room) {
  clearTimer(room);
  room.phase = "draw";
  room.guessed = [];
  room.strokes = [];
  room.strokePoints = 0;
  room.chat = [];
  room.endsAt = Date.now() + room.settings.drawSeconds * 1000;
  room.hint = room.secret.replace(/[^\s-]/g, "•");
  broadcast(room);
  room.timer = setTimeout(() => endTurn(room), room.settings.drawSeconds * 1000);
  if (room.settings.hints) {
    room.hintTimer = setInterval(() => {
      const chars = [...room.secret];
      const hidden = chars.map((char, index) => char !== " " && room.hint[index] === "•" ? index : -1).filter((index) => index >= 0);
      if (!hidden.length) return;
      const index = hidden[Math.floor(Math.random() * hidden.length)];
      const next = [...room.hint];
      next[index] = chars[index];
      room.hint = next.join("");
      broadcast(room, false);
    }, Math.max(8000, Math.floor(room.settings.drawSeconds * 1000 / 4)));
  }
}

function endTurn(room) {
  clearTimer(room);
  const drawer = room.players.find((player) => player.id === room.drawerId);
  const eligible = room.players.filter((player) => player.connected && player.id !== room.drawerId);
  const correct = room.guessed.slice().sort((a, b) => a.order - b.order);
  const correctIds = new Set(correct.map((entry) => entry.id));
  for (const player of eligible) {
    if (!correctIds.has(player.id)) player.streak = 0;
  }
  const missed = eligible.length - correct.length;
  const base = 100;
  let drawerPoints = 0;
  if (room.settings.mode === "progressive") {
    if (correct.length) drawerPoints = Math.max(0, base - missed * 20);
  } else if (room.settings.mode === "onechance") {
    if (correct[0]) {
      drawerPoints = Math.floor(base * 0.75);
    }
  } else {
    if (correct.length >= Math.ceil(room.players.length / 2)) drawerPoints = 60;
  }
  if (drawer) drawer.score += drawerPoints;
  const drawing = {
    round: room.round, drawerId: drawer?.id, drawer: drawer?.name || "Jugador",
    avatar: drawer?.avatar || "🎨", word: room.secret,
    guessedBy: correct.map((entry) => room.players.find((player) => player.id === entry.id)?.name).filter(Boolean),
    points: drawerPoints, strokes: room.strokes
  };
  room.drawings.push(drawing);
  room.turnIndex += 1;
  if (drawer) {
    const roundStart = Math.floor((room.turnIndex - 1) / room.players.length) * room.players.length;
    const roundPlayers = room.players.map((player) => player.id);
    const endOfRound = room.turnIndex - roundStart >= roundPlayers.length;
    if (endOfRound) {
      room.phase = "recap";
      const byRoundPoints = room.players.map((player) => ({
        ...roomSummary(room, player),
        score: player.score - (room.roundStartScores?.[player.id] || 0)
      })).sort((a, b) => b.score - a.score);
      const roundDrawings = room.drawings.filter((entry) => entry.round === room.round);
      const hardest = roundDrawings.slice().sort((a, b) => a.guessedBy.length - b.guessedBy.length)[0] || drawing;
      room.recap = {
        round: room.round,
        leader: byRoundPoints[0],
        trailing: byRoundPoints[byRoundPoints.length - 1],
        toughDrawing: { drawer: hardest.drawer, word: hardest.word, guessed: hardest.guessedBy.length }
      };
      room.round += 1;
      broadcast(room);
      room.timer = setTimeout(() => {
        if (room.turnIndex >= room.settings.rounds * room.players.length) finishGame(room);
        else startTurn(room);
      }, 5000);
      return;
    }
  }
  if (room.turnIndex >= room.settings.rounds * room.players.length) {
    finishGame(room);
    return;
  }
  room.phase = "between";
  broadcast(room);
  room.timer = setTimeout(() => startTurn(room), 1800);
}

function endTurnIfNoGuessers(room) {
  if (room.phase !== "draw") return false;
  const activeGuessers = room.players.filter((player) => player.connected && player.id !== room.drawerId).length;
  if (activeGuessers > 0 && room.guessed.length < activeGuessers) return false;
  endTurn(room);
  return true;
}

function finishGame(room) {
  clearTimer(room);
  room.phase = "results";
  room.results = room.players.slice().sort((a, b) => b.score - a.score).map((player, index) => ({
    id: player.id, name: player.name, avatar: player.avatar, score: player.score,
    color: player.color, bestStreak: player.bestStreak || 0, place: index + 1
  }));
  const match = {
    id: randomUUID(), roomCode: room.code, startedAt: room.startedAt || new Date().toISOString(),
    endedAt: new Date().toISOString(), mode: room.settings.mode, rounds: room.settings.rounds,
    players: room.players.map((player) => ({
      id: player.id, name: player.name, avatar: player.avatar, color: player.color,
      score: player.score, bestStreak: player.bestStreak || 0
    })),
    results: room.results, drawings: room.drawings
  };
  recordMatch(match).catch((error) => console.error("No se pudo guardar la partida:", error.message));
  broadcast(room);
}

function createRoom(ws, player) {
  let roomCode = code();
  while (rooms.has(roomCode)) roomCode = code();
  const hostId = player.id;
  const room = {
    code: roomCode, hostId, players: [{ ...player, score: 0, streak: 0, bestStreak: 0, ws, hostId, connected: true }],
    settings: { rounds: 3, drawSeconds: 80, wordSeconds: 45, mode: "progressive", hints: true, autoWords: true },
    phase: "lobby", round: 1, turnIndex: 0, pool: [], used: new Set(), options: [],
    strokes: [], strokePoints: 0, chat: [], guessed: [], drawings: [], results: [], recap: null, timer: null, hintTimer: null
  };
  rooms.set(roomCode, room);
  saveProfile(player).catch((error) => console.error("No se pudo guardar el perfil:", error.message));
  ws.roomCode = roomCode;
  ws.playerId = player.id;
  send(ws, "created", { code: roomCode });
  broadcast(room);
}

function parsePlayer(input) {
  const id = String(input?.id || "");
  const name = String(input?.name || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 20);
  if (!uuidPattern.test(id) || !name) return null;
  return {
    id, name,
    avatar: profileAvatars.has(input.avatar) ? input.avatar : "🐱",
    color: profileColors.has(input.color) ? input.color : "#9b7bff"
  };
}

function handle(ws, message) {
  const data = message || {};
  if (data.type === "heartbeat") return send(ws, "heartbeat", { at: Date.now() });
  if (data.type === "create") {
    const player = parsePlayer(data.player);
    if (!player) return send(ws, "error", { message: "El perfil no es válido. Elige un nombre para continuar." });
    if (ws.roomCode && rooms.has(ws.roomCode)) return send(ws, "error", { message: "Ya estás dentro de una sala." });
    const alreadyActive = [...rooms.values()].some((room) => room.players.some((member) => member.id === player.id && member.connected));
    if (alreadyActive) return send(ws, "error", { code: "PLAYER_ALREADY_CONNECTED", message: "Ese perfil ya está conectado en otra pestaña." });
    createRoom(ws, player);
    return;
  }
  if (data.type === "join") {
    const room = rooms.get(String(data.code || "").toUpperCase());
    const player = parsePlayer(data.player);
    if (!room) return send(ws, "error", { message: "No encuentro esa sala. Revisa el código." });
    if (!player) return send(ws, "error", { message: "El perfil no es válido. Elige un nombre para continuar." });
    if (ws.roomCode && rooms.has(ws.roomCode) && ws.roomCode !== room.code) return send(ws, "error", { message: "Ya estás dentro de otra sala." });
    const activeElsewhere = [...rooms.values()].some((other) => other.code !== room.code && other.players.some((member) => member.id === player.id && member.connected));
    if (activeElsewhere) return send(ws, "error", { code: "PLAYER_ALREADY_CONNECTED", message: "Ese perfil ya está conectado en otra pestaña." });
    pruneDisconnectedLobbyPlayers(room);
    const returning = room.players.find((item) => item.id === player.id);
    if (returning) {
      if (returning.connected && returning.ws !== ws) return send(ws, "error", { code: "PLAYER_ALREADY_CONNECTED", message: "Ese perfil ya está conectado en otra pestaña." });
      returning.ws = ws;
      returning.connected = true;
      returning.disconnectedAt = null;
      returning.name = String(player.name).slice(0, 20);
      returning.avatar = player.avatar || returning.avatar;
      returning.color = player.color || returning.color;
      ws.roomCode = room.code;
      ws.playerId = player.id;
      broadcast(room);
      return;
    }
    if (room.phase !== "lobby") return send(ws, "error", { message: "La partida ya está en marcha. Espera a que vuelva a la sala." });
    if (room.players.filter((item) => item.connected).length >= 10) return send(ws, "error", { message: "La sala está llena (máximo 10)." });
    room.players.push({ id: String(player.id), name: String(player.name).slice(0, 20), avatar: player.avatar || "🐱", color: player.color || "#9b7bff", score: 0, streak: 0, bestStreak: 0, ws, hostId: room.hostId, connected: true });
    saveProfile(player).catch((error) => console.error("No se pudo guardar el perfil:", error.message));
    ws.roomCode = room.code;
    ws.playerId = player.id;
    broadcast(room);
    return;
  }
  const room = rooms.get(ws.roomCode);
  if (!room) return;
  const player = room.players.find((item) => item.id === ws.playerId);
  if (!player || !player.connected) return;
  const isHost = player.id === room.hostId;
  if (data.type === "settings" && isHost && room.phase === "lobby") {
    room.settings.rounds = Math.max(1, Math.min(10, Number(data.settings?.rounds) || 3));
    room.settings.drawSeconds = Math.max(30, Math.min(180, Number(data.settings?.drawSeconds) || 80));
    room.settings.wordSeconds = Math.max(15, Math.min(180, Number(data.settings?.wordSeconds) || 45));
    room.settings.mode = ["progressive", "onechance", "equal"].includes(data.settings?.mode) ? data.settings.mode : "progressive";
    room.settings.hints = Boolean(data.settings?.hints);
    room.settings.autoWords = Boolean(data.settings?.autoWords);
    broadcast(room);
  }
  if (data.type === "close" && isHost) {
    closeRoom(room);
  }
  if (data.type === "leave") {
    if (isHost) {
      closeRoom(room);
    } else if (["countdown", "words", "choose", "draw", "between", "recap"].includes(room.phase)) {
      player.connected = false;
      player.disconnectedAt = Date.now();
      player.ws = null;
      if (ws.readyState === WebSocket.OPEN) ws.close(1000, "player left");
      if (player.id === room.drawerId && ["choose", "draw"].includes(room.phase)) {
        if (room.phase === "choose") room.secret = room.options[0] || "";
        endTurn(room);
      } else if (endTurnIfNoGuessers(room)) {
        return;
      } else {
        broadcast(room);
      }
    } else {
      room.players = room.players.filter((item) => item.id !== player.id);
      broadcast(room);
    }
  }
  if (data.type === "words" && room.phase === "words") {
    const incoming = Array.isArray(data.words) ? data.words : [];
    for (const item of incoming.slice(0, 100)) {
      const word = String(item).trim().replace(/\s+/g, " ").slice(0, 42);
      const key = normalize(word);
      if (key.length >= 2 && !room.pool.some((existing) => normalize(existing) === key)) room.pool.push(word);
    }
    if (room.pool.length >= room.players.length * room.settings.rounds * 3 || (Date.now() >= room.endsAt && room.pool.length >= 3)) beginGame(room);
    else broadcast(room);
  }
  if (data.type === "randomWords" && room.phase === "words") {
    const target = room.players.length * room.settings.rounds * 3;
    const wanted = Math.max(3, Math.min(50, Number(data.count) || 10));
    fillWords(room, Math.min(target, room.pool.length + wanted));
    if (room.pool.length >= target || (Date.now() >= room.endsAt && room.pool.length >= 3)) beginGame(room);
    else broadcast(room);
  }
  if (data.type === "start" && isHost && room.phase === "lobby" && room.players.filter((item) => item.connected).length >= 2) {
    room.players = room.players.filter((item) => item.connected);
    room.players.forEach((item) => { item.hostId = room.hostId; });
    room.players.forEach((item) => { item.score = 0; item.streak = 0; item.bestStreak = 0; });
    room.startedAt = new Date().toISOString();
    room.phase = "countdown";
    room.endsAt = Date.now() + 3000;
    broadcast(room);
    room.timer = setTimeout(() => {
      room.phase = "words";
      room.pool = [];
      room.used = new Set();
      room.drawings = [];
      room.round = 1;
      room.turnIndex = 0;
      room.endsAt = Date.now() + room.settings.wordSeconds * 1000;
      broadcast(room);
      room.timer = setTimeout(() => {
        if (room.settings.autoWords) fillWords(room, room.players.length * room.settings.rounds * 3);
        if (room.pool.length >= 3) beginGame(room);
        else {
          room.phase = "words";
          broadcast(room);
        }
      }, room.settings.wordSeconds * 1000);
    }, 3000);
  }
  if (data.type === "choose" && room.phase === "choose" && player.id === room.drawerId && room.options.includes(data.word)) {
    room.secret = data.word;
    beginDrawing(room);
  }
  if (data.type === "guess" && room.phase === "draw" && player.id !== room.drawerId && !room.guessed.some((entry) => entry.id === player.id)) {
    const now = Date.now();
    if (now - (player.lastGuessAt || 0) < 250) return;
    player.lastGuessAt = now;
    const text = String(data.text || "").trim().slice(0, 100);
    if (!text) return;
    const correct = normalize(text) === normalize(room.secret);
    if (correct) {
      if (!room.guessed.some((entry) => entry.id === player.id)) {
        player.streak = (player.streak || 0) + 1;
        player.bestStreak = Math.max(player.bestStreak || 0, player.streak);
        const order = room.guessed.length + 1;
        const points = room.settings.mode === "progressive"
          ? Math.max(20, 100 - (order - 1) * 20)
          : room.settings.mode === "onechance" ? 100 : 60;
        player.score += points;
        room.guessed.push({ id: player.id, order, points });
        room.chat.push({ name: player.name, color: player.color, text: "¡Ha acertado!", system: true });
        send(ws, "correct");
      }
    } else {
      player.streak = 0;
      room.chat.push({ name: player.name, color: player.color, text, system: false });
    }
    if (room.chat.length > 100) room.chat.shift();
    broadcast(room, false);
    if (room.settings.mode === "onechance" && correct) endTurn(room);
    else {
      endTurnIfNoGuessers(room);
    }
  }
  if (data.type === "stroke" && room.phase === "draw" && player.id === room.drawerId) {
    const stroke = data.stroke;
    if (!stroke || !Array.isArray(stroke.points) || stroke.points.length < 1 || stroke.points.length > 200 || room.strokes.length >= 6000 || room.strokePoints >= 12000) return;
    const points = stroke.points.slice(0, Math.min(200, 12000 - room.strokePoints)).map((point) => ({
      x: Math.max(0, Math.min(1, Number(point.x) || 0)),
      y: Math.max(0, Math.min(1, Number(point.y) || 0))
    }));
    if (!points.length) return;
    room.strokes.push({
      color: String(stroke.color || "#29253a").slice(0, 16),
      size: Math.max(1, Math.min(34, Number(stroke.size) || 4)),
      erase: Boolean(stroke.erase),
      points
    });
    room.strokePoints += points.length;
    for (const member of room.players) send(member.ws, "stroke", { stroke: room.strokes[room.strokes.length - 1] });
  }
  if (data.type === "clear" && room.phase === "draw" && player.id === room.drawerId) {
    room.strokes = [];
    room.strokePoints = 0;
    broadcast(room);
  }
  if (data.type === "lobby" && isHost && room.phase === "results") {
    clearTimer(room);
    room.phase = "lobby";
    pruneDisconnectedLobbyPlayers(room);
    room.players.forEach((item) => { item.score = 0; item.streak = 0; });
    room.results = [];
    room.drawings = [];
    room.recap = null;
    broadcast(room);
  }
}

function beginGame(room) {
  clearTimer(room);
  if (room.pool.length < 3) fillWords(room, 3);
  startTurn(room);
}

const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, "http://localhost").pathname;
  if (pathname.startsWith("/api/")) {
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    try {
      if (pathname === "/api/leaderboard" && request.method === "GET") {
        response.end(JSON.stringify(await leaderboard()));
        return;
      }
      if (pathname === "/api/profile" && request.method === "GET") {
        const id = new URL(request.url, "http://localhost").searchParams.get("id") || "";
        response.end(JSON.stringify(await getProfile(id)));
        return;
      }
      if (pathname === "/api/history" && request.method === "GET") {
        const id = new URL(request.url, "http://localhost").searchParams.get("id") || "";
        response.end(JSON.stringify(await playerHistory(id)));
        return;
      }
      if (pathname === "/api/profile" && request.method === "PUT") {
        let body = "";
        for await (const chunk of request) body += chunk;
        const profile = parsePlayer(JSON.parse(body));
        if (!profile) {
          response.writeHead(400).end(JSON.stringify({ error: "Perfil no válido" }));
          return;
        }
        const saved = await saveProfile({
          id: profile.id, name: profile.name, avatar: profile.avatar, color: profile.color
        });
        response.end(JSON.stringify(saved));
        return;
      }
      response.writeHead(404).end(JSON.stringify({ error: "Ruta API no encontrada" }));
    } catch (error) {
      console.error("Error en API:", error.message);
      response.writeHead(503).end(JSON.stringify({ error: "No se pudo consultar la base de datos." }));
    }
    return;
  }
  const publicRoot = path.resolve(root, "public");
  const rel = pathname === "/" ? "index.html" : pathname.slice(1);
  const target = path.resolve(publicRoot, rel);
  const fromPublic = path.relative(publicRoot, target);
  if (fromPublic.startsWith("..") || path.isAbsolute(fromPublic)) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  try {
    const body = await readFile(target);
    const type = target.endsWith(".css") ? "text/css" : target.endsWith(".js") ? "text/javascript" : "text/html";
    response.writeHead(200, { "Content-Type": type + "; charset=utf-8", "Cache-Control": "no-store" });
    response.end(body);
  } catch {
    response.writeHead(404).end("No encontrado");
  }
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 128 * 1024 });
server.on("upgrade", (request, socket, head) => {
  if (new URL(request.url, "http://localhost").pathname !== "/live") return socket.destroy();
  wss.handleUpgrade(request, socket, head, (ws) => wss.emit("connection", ws, request));
});
wss.on("connection", (ws) => {
  ws.on("message", (raw) => {
    try { handle(ws, JSON.parse(raw.toString())); }
    catch { send(ws, "error", { message: "No he podido procesar esa acción." }); }
  });
  ws.on("close", () => {
    const room = rooms.get(ws.roomCode);
    if (!room) return;
    const player = room.players.find((item) => item.id === ws.playerId);
    if (!player || !player.connected) return;
    player.connected = false;
    player.disconnectedAt = Date.now();
    player.ws = null;
    if (player.id === room.hostId) {
      const replacement = room.players.find((item) => item.connected);
      if (replacement) {
        room.hostId = replacement.id;
        room.players.forEach((item) => { item.hostId = room.hostId; });
      }
    }
    if (!room.players.some((item) => item.connected)) {
      clearTimer(room);
      rooms.delete(room.code);
    } else if (room.phase === "lobby") {
      broadcast(room);
    } else if (player.id === room.drawerId && ["choose", "draw"].includes(room.phase)) {
      if (room.phase === "choose") room.secret = room.options[0] || "";
      endTurn(room);
    } else if (endTurnIfNoGuessers(room)) {
      return;
    } else {
      broadcast(room);
    }
  });
});

server.listen(port, "0.0.0.0", () => console.log("Kitter.io listo en el puerto " + port));
