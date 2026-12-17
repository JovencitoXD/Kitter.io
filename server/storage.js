import { mkdir } from "node:fs/promises";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const remoteUrl = process.env.SUPABASE_URL?.replace(/\/+$/, "");
const remoteKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const remote = Boolean(remoteUrl && remoteKey);
const dbPath = path.resolve(process.env.DB_PATH || "data/kitter.sqlite");
await mkdir(path.dirname(dbPath), { recursive: true });
const db = remote ? null : new DatabaseSync(dbPath);

if (db) {
  db.exec([
    "PRAGMA journal_mode = WAL;",
    "CREATE TABLE IF NOT EXISTS profiles (id TEXT PRIMARY KEY, name TEXT NOT NULL, avatar TEXT NOT NULL, color TEXT NOT NULL, total_score INTEGER NOT NULL DEFAULT 0, games_played INTEGER NOT NULL DEFAULT 0, games_won INTEGER NOT NULL DEFAULT 0, best_streak INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL);",
    "CREATE TABLE IF NOT EXISTS matches (id TEXT PRIMARY KEY, room_code TEXT NOT NULL, started_at TEXT NOT NULL, ended_at TEXT NOT NULL, mode TEXT NOT NULL, rounds INTEGER NOT NULL, player_ids TEXT NOT NULL, results TEXT NOT NULL, drawings TEXT NOT NULL);",
    "CREATE INDEX IF NOT EXISTS matches_ended_idx ON matches (ended_at DESC);"
  ].join("\n"));
}

async function request(table, query, options = {}) {
  const response = await fetch(remoteUrl + "/rest/v1/" + table + (query ? "?" + query : ""), {
    ...options,
    headers: {
      apikey: remoteKey,
      Authorization: "Bearer " + remoteKey,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...options.headers
    }
  });
  if (!response.ok) throw new Error("Supabase " + response.status + ": " + (await response.text()).slice(0, 180));
  const body = await response.text();
  return body ? JSON.parse(body) : [];
}
function profileFrom(row) {
  if (!row) return null;
  return {
    id: row.id, name: row.name, avatar: row.avatar, color: row.color,
    totalScore: Number(row.total_score || 0), gamesPlayed: Number(row.games_played || 0),
    gamesWon: Number(row.games_won || 0), bestStreak: Number(row.best_streak || 0)
  };
}
function profileRow(profile, totals = {}) {
  return {
    id: profile.id, name: profile.name, avatar: profile.avatar, color: profile.color,
    total_score: totals.totalScore || 0, games_played: totals.gamesPlayed || 0,
    games_won: totals.gamesWon || 0, best_streak: totals.bestStreak || 0,
    updated_at: new Date().toISOString()
  };
}
export async function saveProfile(profile) {
  const existing = await getProfile(profile.id);
  const row = profileRow(profile, existing || {});
  if (remote) {
    const data = await request("profiles", "on_conflict=id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify(row)
    });
    return profileFrom(data[0] || row);
  }
  db.prepare("INSERT INTO profiles (id,name,avatar,color,updated_at) VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,avatar=excluded.avatar,color=excluded.color,updated_at=excluded.updated_at")
    .run(row.id, row.name, row.avatar, row.color, row.updated_at);
  return getProfile(profile.id);
}
export async function getProfile(id) {
  if (remote) {
    const query = new URLSearchParams({ select: "*", id: "eq." + id, limit: "1" });
    return profileFrom((await request("profiles", query.toString()))[0]);
  }
  const row = db.prepare("SELECT * FROM profiles WHERE id=?").get(id);
  return profileFrom(row && {
    ...row, total_score: row.total_score, games_played: row.games_played,
    games_won: row.games_won, best_streak: row.best_streak
  });
}
export async function leaderboard() {
  if (remote) {
    const query = new URLSearchParams({ select: "*", order: "total_score.desc,games_won.desc", limit: "30" });
    return (await request("profiles", query.toString())).map(profileFrom);
  }
  return db.prepare("SELECT * FROM profiles ORDER BY total_score DESC,games_won DESC,games_played ASC LIMIT 30").all().map(profileFrom);
}
export async function recordMatch(match) {
  const row = {
    id: match.id, room_code: match.roomCode, started_at: match.startedAt, ended_at: match.endedAt,
    mode: match.mode, rounds: match.rounds, player_ids: match.players.map((player) => player.id),
    results: match.results, drawings: match.drawings
  };
  if (remote) {
    await request("matches", "", { method: "POST", body: JSON.stringify(row) });
  } else {
    db.prepare("INSERT OR REPLACE INTO matches (id,room_code,started_at,ended_at,mode,rounds,player_ids,results,drawings) VALUES (?,?,?,?,?,?,?,?,?)")
      .run(row.id, row.room_code, row.started_at, row.ended_at, row.mode, row.rounds, JSON.stringify(row.player_ids), JSON.stringify(row.results), JSON.stringify(row.drawings));
  }
  const winner = match.results[0]?.id;
  for (const player of match.players) {
    const old = await getProfile(player.id) || {};
    const updated = profileRow(player, {
      totalScore: (old.totalScore || 0) + player.score,
      gamesPlayed: (old.gamesPlayed || 0) + 1,
      gamesWon: (old.gamesWon || 0) + (winner === player.id ? 1 : 0),
      bestStreak: Math.max(old.bestStreak || 0, player.bestStreak || 0)
    });
    if (remote) {
      await request("profiles", "on_conflict=id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=representation" },
        body: JSON.stringify(updated)
      });
    } else {
      db.prepare("INSERT INTO profiles (id,name,avatar,color,total_score,games_played,games_won,best_streak,updated_at) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,avatar=excluded.avatar,color=excluded.color,total_score=excluded.total_score,games_played=excluded.games_played,games_won=excluded.games_won,best_streak=excluded.best_streak,updated_at=excluded.updated_at")
        .run(updated.id, updated.name, updated.avatar, updated.color, updated.total_score, updated.games_played, updated.games_won, updated.best_streak, updated.updated_at);
    }
  }
}
export async function playerHistory(id) {
  if (remote) {
    const query = new URLSearchParams({ select: "*", player_ids: "cs.{" + id + "}", order: "ended_at.desc", limit: "20" });
    return request("matches", query.toString());
  }
  return db.prepare("SELECT * FROM matches ORDER BY ended_at DESC LIMIT 100").all()
    .filter((match) => JSON.parse(match.player_ids).includes(id)).slice(0, 20)
    .map((match) => ({
      id: match.id, roomCode: match.room_code, startedAt: match.started_at, endedAt: match.ended_at,
      mode: match.mode, rounds: match.rounds, playerIds: JSON.parse(match.player_ids),
      results: JSON.parse(match.results), drawings: JSON.parse(match.drawings)
    }));
}
