import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import WebSocket from "ws";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let port;
let baseUrl;
let serverProcess;

function getFreePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const selected = probe.address().port;
      probe.close((error) => error ? reject(error) : resolve(selected));
    });
  });
}

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const response = await fetch(baseUrl + "/");
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("El servidor no respondió a tiempo.");
}

function makeClient() {
  const ws = new WebSocket(baseUrl.replace("http", "ws") + "/live");
  const client = { ws, events: [], waiters: [] };
  ws.on("message", (raw) => {
    const event = JSON.parse(raw.toString());
    const index = client.events.push(event) - 1;
    for (const waiter of client.waiters.slice()) {
      if (index >= waiter.after && waiter.predicate(event)) {
        clearTimeout(waiter.timer);
        client.waiters.splice(client.waiters.indexOf(waiter), 1);
        waiter.resolve(event);
      }
    }
  });
  client.open = () => new Promise((resolve, reject) => {
    ws.once("open", resolve);
    ws.once("error", reject);
  });
  client.send = (message) => ws.send(JSON.stringify(message));
  client.waitFor = (predicate, after = 0, timeout = 10000) => {
    const index = client.events.findIndex((event, position) => position >= after && predicate(event));
    if (index >= 0) return Promise.resolve(client.events[index]);
    return new Promise((resolve, reject) => {
      const waiter = { predicate, after, resolve, reject, timer: null };
      waiter.timer = setTimeout(() => {
        client.waiters.splice(client.waiters.indexOf(waiter), 1);
        reject(new Error("Tiempo agotado esperando un mensaje del servidor."));
      }, timeout);
      client.waiters.push(waiter);
    });
  };
  client.close = () => new Promise((resolve) => {
    if (ws.readyState === WebSocket.CLOSED) return resolve();
    ws.once("close", resolve);
    ws.close();
  });
  return client;
}

const isState = (predicate) => (event) => event.type === "state" && predicate(event.room);

test("flujo multijugador, identidad temporal, marcador por partida y reconexión", { timeout: 70000 }, async (t) => {
  port = await getFreePort();
  baseUrl = "http://127.0.0.1:" + port;
  serverProcess = spawn(process.execPath, ["server.js"], {
    cwd: projectRoot,
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let serverOutput = "";
  serverProcess.stdout.on("data", (chunk) => { serverOutput += chunk.toString(); });
  serverProcess.stderr.on("data", (chunk) => { serverOutput += chunk.toString(); });
  t.after(async () => {
    serverProcess?.kill();
    await new Promise((resolve) => {
      if (!serverProcess || serverProcess.exitCode !== null) return resolve();
      serverProcess.once("exit", resolve);
      setTimeout(resolve, 2500);
    });
  });

  await waitForServer().catch((error) => { throw new Error(error.message + "\n" + serverOutput); });
  const page = await fetch(baseUrl + "/");
  assert.equal(page.status, 200);
  const pageText = await page.text();
  assert.match(pageText, /Kitter\.io/);
  assert.match(pageText, /identityModal/);
  assert.match(pageText, /data-tool="fill"/);
  assert.match(pageText, /skipWordsToggle/);
  assert.doesNotMatch(pageText, /Ranking global|TU PERFIL DE JUEGO/);
  assert.equal((await fetch(baseUrl + "/avatars.js")).status, 200);
  assert.equal((await fetch(baseUrl + "/word-rules.js")).status, 200);

  const host = makeClient();
  let guest = makeClient();
  await Promise.all([host.open(), guest.open()]);
  let mark = host.events.length;
  host.send({ type: "heartbeat" });
  await host.waitFor((event) => event.type === "heartbeat", mark);
  const hostPlayer = { id: randomUUID(), name: "Dibu", avatar: "rana" };
  const guestPlayer = { id: randomUUID(), name: "Adivina", avatar: "gato" };

  const createMark = host.events.length;
  host.send({ type: "create", player: hostPlayer });
  const created = await host.waitFor((event) => event.type === "created", createMark);
  const roomCode = created.code;
  mark = host.events.length;
  host.send({ type: "avatarStatus", code: roomCode, playerId: hostPlayer.id });
  assert.deepEqual((await host.waitFor((event) => event.type === "avatarStatus", mark)).taken, []);
  mark = host.events.length;
  host.send({ type: "start" });
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.equal(host.events.slice(mark).some((event) => event.type === "state" && event.room.phase !== "lobby"), false, "una persona no puede iniciar la partida");
  const joinMark = host.events.length;
  mark = guest.events.length;
  guest.send({ type: "avatarStatus", code: roomCode, playerId: guestPlayer.id });
  assert.deepEqual((await guest.waitFor((event) => event.type === "avatarStatus", mark)).taken, ["rana"]);
  mark = guest.events.length;
  guest.send({ type: "join", code: roomCode, player: { ...guestPlayer, id: randomUUID(), avatar: "rana" } });
  assert.equal((await guest.waitFor((event) => event.type === "error", mark)).code, "AVATAR_TAKEN");
  mark = host.events.length;
  guest.send({ type: "join", code: roomCode, player: guestPlayer });
  const lobby = await host.waitFor(isState((room) => room.phase === "lobby" && room.players.length === 2), joinMark);
  assert.equal(lobby.room.players.filter((player) => player.connected).length, 2);

  const duplicateTab = makeClient();
  await duplicateTab.open();
  let duplicateMark = duplicateTab.events.length;
  duplicateTab.send({ type: "join", code: roomCode, player: hostPlayer });
  assert.equal((await duplicateTab.waitFor((event) => event.type === "error", duplicateMark)).code, "PLAYER_ALREADY_CONNECTED");
  duplicateMark = duplicateTab.events.length;
  duplicateTab.send({ type: "create", player: hostPlayer });
  assert.equal((await duplicateTab.waitFor((event) => event.type === "error", duplicateMark)).code, "PLAYER_ALREADY_CONNECTED");
  await duplicateTab.close();

  const disconnectMark = host.events.length;
  await guest.close();
  await host.waitFor(isState((room) => room.phase === "lobby" && room.players.length === 2 && !room.players.find((player) => player.id === guestPlayer.id).connected), disconnectMark, 3000);
  guest = makeClient();
  await guest.open();
  mark = host.events.length;
  guest.send({ type: "join", code: roomCode, player: guestPlayer });
  await host.waitFor(isState((room) => room.phase === "lobby" && room.players.length === 2 && room.players.find((player) => player.id === guestPlayer.id).connected), mark);

  mark = host.events.length;
  host.send({ type: "settings", settings: { rounds: 1, drawSeconds: 30, wordSeconds: 30, mode: "onechance", hints: false, skipWordPhase: false } });
  const configured = await host.waitFor(isState((room) => room.settings.mode === "onechance" && room.settings.rounds === 1), mark);
  assert.equal(configured.room.settings.skipWordPhase, false);

  mark = host.events.length;
  host.send({ type: "start" });
  await host.waitFor(isState((room) => room.phase === "countdown"), mark);
  mark = host.events.length;
  await host.waitFor(isState((room) => room.phase === "words"), mark, 7000);
  const guestDuringWords = guest.events.length;
  const lateJoiner = makeClient();
  await lateJoiner.open();
  lateJoiner.send({ type: "join", code: roomCode, player: { id: randomUUID(), name: "Tardío", avatar: "ajolote" } });
  await lateJoiner.waitFor((event) => event.type === "error", 0);
  await lateJoiner.close();
  await guest.waitFor(isState((room) => room.phase === "words"), guestDuringWords);
  mark = host.events.length;
  host.send({ type: "words", words: ["x"] });
  assert.equal((await host.waitFor((event) => event.type === "error", mark)).code, "INVALID_WORD");
  mark = host.events.length;
  host.send({ type: "words", words: ["todo el mundo va muerto"] });
  assert.equal((await host.waitFor((event) => event.type === "error", mark)).code, "INVALID_WORD");
  mark = host.events.length;
  host.send({ type: "words", words: ["Sí", "SÍ", "NO", "no", "skibidi", "tortilla de patata", "casa del árbol", "sida con lefa"] });
  let current = await host.waitFor(isState((room) => room.phase === "choose"), mark);
  assert.equal(current.room.wordCount, 3, "deduplica sin distinguir mayúsculas ni tildes y conserva tres palabras en el saco tras repartir opciones");
  const seenOptions = new Set();

  for (let turn = 0; turn < 2; turn++) {
    if (current.room.phase !== "choose") {
      current = await host.waitFor(isState((room) => room.phase === "choose"), host.events.length, 8000);
    }
    const drawer = current.room.drawerId === hostPlayer.id ? host : guest;
    const guesser = drawer === host ? guest : host;
    const drawerState = drawer === host
      ? current.room
      : (await drawer.waitFor(isState((room) => room.phase === "choose" && room.drawerId === guestPlayer.id), 0)).room;
    assert.equal(drawerState.options.length, 3);
    drawerState.options.forEach((word) => seenOptions.add(word));
    const guesserState = drawer === host
      ? (await guest.waitFor(isState((room) => room.phase === "choose" && room.drawerId === hostPlayer.id), 0)).room
      : current.room;
    assert.equal(guesserState.options, null, "las opciones secretas solo se envían al dibujante");
    const word = drawerState.options[0];
    mark = host.events.length;
    drawer.send({ type: "choose", word });
    const drawingState = await host.waitFor(isState((room) => room.phase === "draw" && room.drawerId === drawerState.drawerId), mark);
    const guesserDrawingState = drawer === host
      ? (await guest.waitFor(isState((room) => room.phase === "draw" && room.drawerId === hostPlayer.id), 0)).room
      : drawingState.room;
    assert.notEqual(guesserDrawingState.hint, word, "la palabra secreta no se filtra al adivinador");
    for (const tool of ["line", "rectangle", "ellipse", "fill", "text", "eraser"]) {
      const points = tool === "fill" || tool === "text"
        ? [{ x: 0.3, y: 0.3 }]
        : [{ x: 0.1, y: 0.1 }, { x: 0.8, y: 0.8 }];
      const toolMark = guesser.events.length;
      drawer.send({ type: "stroke", stroke: { tool, text: tool === "text" ? "Hola" : undefined, color: "#ff0000", size: 6, points } });
      assert.equal((await guesser.waitFor((event) => event.type === "stroke" && event.stroke.tool === tool, toolMark)).stroke.tool, tool);
    }
    let strokeMark = guesser.events.length;
    drawer.send({ type: "stroke", stroke: { color: "#ff0000", size: 6, erase: false, points: [{ x: 0.1, y: 0.1 }, { x: 0.8, y: 0.8 }] } });
    const liveStroke = await guesser.waitFor((event) => event.type === "stroke", strokeMark);
    assert.equal(liveStroke.stroke.points.length, 2);
    const clearMark = host.events.length;
    drawer.send({ type: "clear" });
    const cleared = await host.waitFor(isState((room) => room.phase === "draw" && room.strokes.length === 0), clearMark);
    assert.equal(cleared.room.strokes.length, 0, "borrar limpia el tablero compartido");
    strokeMark = guesser.events.length;
    drawer.send({ type: "stroke", stroke: { color: "#ff0000", size: 6, erase: false, points: [{ x: 0.1, y: 0.1 }, { x: 0.8, y: 0.8 }] } });
    await guesser.waitFor((event) => event.type === "stroke", strokeMark);
    mark = host.events.length;
    guesser.send({ type: "guess", text: word.toLocaleUpperCase("es") });
    const afterGuess = await host.waitFor(isState((room) => room.phase === "between" || room.phase === "recap"), mark);
    if (turn === 0) {
      assert.equal(afterGuess.room.phase, "between");
      current = await host.waitFor(isState((room) => room.phase === "choose"), host.events.length, 8000);
    } else {
      assert.equal(afterGuess.room.phase, "recap");
      current = await host.waitFor(isState((room) => room.phase === "results"), host.events.length, 8000);
    }
  }

  assert.equal(current.room.drawings.length, 2);
  assert.equal(current.room.results.length, 2);
  assert.deepEqual(current.room.results.map((player) => player.score).sort((a, b) => a - b), [175, 175]);
  assert.equal(current.room.drawings[0].strokes.length, 1);
  assert.equal(seenOptions.size, 6, "las opciones se retiran del saco incluso cuando no se eligen");
  assert.equal((await fetch(baseUrl + "/api/leaderboard")).status, 404, "no hay clasificación guardada entre partidas");
  assert.equal((await fetch(baseUrl + "/api/profile")).status, 404, "no hay perfiles persistentes");

  mark = host.events.length;
  host.send({ type: "lobby" });
  const lobbyAgain = await host.waitFor(isState((room) => room.phase === "lobby"), mark);
  assert.equal(lobbyAgain.room.settings.mode, "onechance");
  assert.equal(lobbyAgain.room.results.length, 0, "el marcador anterior se borra al preparar otra partida");
  assert.equal(lobbyAgain.room.drawings.length, 0, "la galería anterior se borra al preparar otra partida");
  assert.ok(lobbyAgain.room.players.every((player) => player.score === 0));

  async function quickRematch(mode, expectedScores) {
    mark = host.events.length;
    host.send({ type: "settings", settings: { rounds: 1, drawSeconds: 30, wordSeconds: 30, mode, hints: false, skipWordPhase: true } });
    await host.waitFor(isState((room) => room.phase === "lobby" && room.settings.mode === mode), mark);
    mark = host.events.length;
    host.send({ type: "start" });
    await host.waitFor(isState((room) => room.phase === "countdown"), mark);
    let guestCursor = guest.events.length;
    mark = host.events.length;
    let state = await host.waitFor(isState((room) => room.phase === "choose"), mark, 7000);
    for (let turn = 0; turn < 2; turn++) {
      const drawer = state.room.drawerId === hostPlayer.id ? host : guest;
      const guesser = drawer === host ? guest : host;
      const drawerState = drawer === host
        ? state.room
        : (await guest.waitFor(isState((room) => room.phase === "choose" && room.drawerId === guestPlayer.id), guestCursor)).room;
      const word = drawerState.options[0];
      const nextHostCursor = host.events.length;
      const nextGuestCursor = guest.events.length;
      drawer.send({ type: "choose", word });
      await host.waitFor(isState((room) => room.phase === "draw" && room.drawerId === drawerState.drawerId), nextHostCursor);
      guesser.send({ type: "guess", text: word });
      const between = await host.waitFor(isState((room) => room.phase === "between" || room.phase === "recap"), nextHostCursor);
      if (turn === 0) {
        state = await host.waitFor(isState((room) => room.phase === "choose"), host.events.length, 8000);
        guestCursor = nextGuestCursor;
      } else {
        assert.equal(between.room.phase, "recap");
        state = await host.waitFor(isState((room) => room.phase === "results"), host.events.length, 8000);
      }
    }
    assert.deepEqual(state.room.results.map((player) => player.score).sort((a, b) => a - b), expectedScores);
  }

  await quickRematch("equal", [120, 120]);
  mark = host.events.length;
  host.send({ type: "lobby" });
  await host.waitFor(isState((room) => room.phase === "lobby"), mark);
  await quickRematch("progressive", [200, 200]);
  mark = host.events.length;
  host.send({ type: "close" });
  await host.waitFor((event) => event.type === "closed", mark);
  await Promise.all([host.close(), guest.close()]);
});
