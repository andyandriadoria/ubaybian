// backend/src/http.js
var HttpError = class extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
  }
};
function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extraHeaders }
  });
}
async function readJson(request) {
  const type2 = request.headers.get("content-type") || "";
  if (!type2.toLowerCase().includes("application/json")) throw new HttpError(415, "JSON_REQUIRED", "Gunakan Content-Type application/json.");
  try {
    return await request.json();
  } catch {
    throw new HttpError(400, "INVALID_JSON", "JSON tidak valid.");
  }
}
function corsHeaders(request, env) {
  const origin = request.headers.get("Origin");
  const allowed = String(env.FRONTEND_ORIGIN || "").trim();
  if (!origin) return {};
  if (!allowed || origin !== allowed) throw new HttpError(403, "ORIGIN_NOT_ALLOWED", "Origin tidak diizinkan.");
  return {
    "Access-Control-Allow-Origin": origin,
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, Idempotency-Key, X-Setup-Token, X-Parent-Token",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Max-Age": "86400"
  };
}
function withCors(response, headers) {
  const next = new Headers(response.headers);
  for (const [key, value] of Object.entries(headers)) next.set(key, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: next });
}
function bearerToken(request) {
  const header = request.headers.get("Authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match?.[1]?.trim() || "";
}
function routeMatch(pathname, pattern) {
  const actual = pathname.split("/").filter(Boolean);
  const expected = pattern.split("/").filter(Boolean);
  if (actual.length !== expected.length) return null;
  const params = {};
  for (let i = 0; i < expected.length; i += 1) {
    const key = expected[i];
    if (key.startsWith(":")) params[key.slice(1)] = decodeURIComponent(actual[i]);
    else if (key !== actual[i]) return null;
  }
  return params;
}

// backend/src/security.js
var encoder = new TextEncoder();
var PASSWORD_ITERATIONS = 1e5;
function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function base64UrlToBytes(value) {
  const normalized = String(value).replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
function randomToken(byteLength = 32) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}
async function sha256Base64Url(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(String(value)));
  return bytesToBase64Url(new Uint8Array(digest));
}
async function hashPassword(password, salt = randomToken(16), iterations = PASSWORD_ITERATIONS) {
  const input = String(password);
  if (input.length < 10) throw new Error("Password minimal 10 karakter.");
  if (input.length > 200) throw new Error("Password terlalu panjang.");
  const safeIterations = Math.min(1e5, Math.max(1, Number(iterations) || PASSWORD_ITERATIONS));
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(input),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: base64UrlToBytes(salt),
      iterations: safeIterations
    },
    material,
    256
  );
  return {
    salt,
    iterations: safeIterations,
    hash: bytesToBase64Url(new Uint8Array(bits))
  };
}
async function verifyPassword(password, record) {
  const candidate = await hashPassword(password, record.password_salt, Number(record.password_iterations));
  const a = base64UrlToBytes(candidate.hash);
  const b = base64UrlToBytes(record.password_hash);
  if (a.length !== b.length) return false;
  if (typeof crypto.subtle.timingSafeEqual === "function") return crypto.subtle.timingSafeEqual(a, b);
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}
function sessionExpiry(ttlDays = 30) {
  const days = Math.min(90, Math.max(1, Number(ttlDays) || 30));
  return Date.now() + days * 24 * 60 * 60 * 1e3;
}

// backend/src/auth.js
function normalizeUsername(value) {
  const username = String(value ?? "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw new HttpError(422, "INVALID_USERNAME", "Username 3\u201340 karakter: huruf kecil, angka, titik, garis bawah, atau tanda minus.");
  return username;
}
function validatePassword(value) {
  const password = String(value ?? "");
  if (password.length < 10) throw new HttpError(422, "PASSWORD_TOO_SHORT", "Password minimal 10 karakter.");
  if (password.length > 200) throw new HttpError(422, "PASSWORD_TOO_LONG", "Password terlalu panjang.");
  return password;
}
function requireDb(env) {
  if (!env.DB || typeof env.DB.prepare !== "function") {
    throw new HttpError(503, "DB_BINDING_MISSING", "Binding database DB belum tersedia pada deployment Worker aktif.");
  }
  return env.DB;
}
function mapDbError(error, fallbackCode = "DB_UNAVAILABLE") {
  const message = String(error?.message || "");
  if (/no such table/i.test(message)) return new HttpError(503, "DB_SCHEMA_MISSING", "Struktur database belum lengkap.");
  if (/unique constraint/i.test(message)) return new HttpError(409, "ACCOUNT_EXISTS", "Akun keluarga sudah ada.");
  console.error(fallbackCode, error);
  return new HttpError(503, fallbackCode, "Database UbayBian belum dapat diakses oleh Worker.");
}
async function ensureDefaultProfiles(env, familyId) {
  const db = requireDb(env);
  await db.batch([
    db.prepare(`INSERT OR IGNORE INTO profiles (family_id, slug, display_name, grade, level)
                VALUES (?, 'ubay', 'Ubay', 7, 'Junior High')`).bind(familyId),
    db.prepare(`INSERT OR IGNORE INTO profiles (family_id, slug, display_name, grade, level)
                VALUES (?, 'bian', 'Bian', 2, 'Primary')`).bind(familyId)
  ]);
}
async function setupFamily(env, body, setupToken) {
  if (!env.SETUP_TOKEN || setupToken !== env.SETUP_TOKEN) throw new HttpError(403, "SETUP_FORBIDDEN", "Setup token tidak valid.");
  const username = normalizeUsername(body?.username);
  const displayName = String(body?.displayName ?? "Keluarga UbayBian").trim().slice(0, 80) || "Keluarga UbayBian";
  const password = validatePassword(body?.password);
  let passwordData;
  try {
    passwordData = await hashPassword(password);
  } catch (error) {
    console.error("PASSWORD_HASH_FAILED", error);
    throw new HttpError(500, "PASSWORD_HASH_FAILED", "Password belum dapat diproses oleh Worker.");
  }
  const now = Date.now();
  const db = requireDb(env);
  let accounts;
  try {
    accounts = await db.prepare("SELECT id, username FROM family_accounts ORDER BY id").all();
  } catch (error) {
    throw mapDbError(error, "SETUP_DB_READ_FAILED");
  }
  const existing = Array.isArray(accounts.results) ? accounts.results : [];
  if (existing.length > 1) throw new HttpError(409, "ALREADY_SETUP", "Akun keluarga sudah dibuat.");
  if (existing.length === 1) {
    const account = existing[0];
    if (String(account.username).toLowerCase() !== username) throw new HttpError(409, "ALREADY_SETUP", "Akun keluarga sudah dibuat.");
    let profileCount;
    try {
      profileCount = await db.prepare("SELECT COUNT(*) AS count FROM profiles WHERE family_id = ?").bind(account.id).first();
    } catch (error) {
      throw mapDbError(error, "SETUP_PROFILE_READ_FAILED");
    }
    if (Number(profileCount?.count || 0) >= 2) throw new HttpError(409, "ALREADY_SETUP", "Akun keluarga sudah dibuat.");
    try {
      await db.prepare(`UPDATE family_accounts
                        SET display_name = ?, password_salt = ?, password_hash = ?, password_iterations = ?
                        WHERE id = ?`).bind(displayName, passwordData.salt, passwordData.hash, passwordData.iterations, account.id).run();
      await ensureDefaultProfiles(env, Number(account.id));
      return { familyId: Number(account.id), username, displayName, repaired: true };
    } catch (error) {
      throw mapDbError(error, "SETUP_REPAIR_FAILED");
    }
  }
  try {
    await db.prepare(`
      INSERT INTO family_accounts (username, display_name, password_salt, password_hash, password_iterations, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(username, displayName, passwordData.salt, passwordData.hash, passwordData.iterations, now).run();
    const account = await db.prepare("SELECT id FROM family_accounts WHERE username = ? COLLATE NOCASE").bind(username).first();
    const familyId = Number(account?.id || 0);
    if (!familyId) throw new Error("Family account ID tidak ditemukan setelah insert.");
    await ensureDefaultProfiles(env, familyId);
    return { familyId, username, displayName, repaired: false };
  } catch (error) {
    try {
      await db.prepare("DELETE FROM family_accounts WHERE username = ? COLLATE NOCASE").bind(username).run();
    } catch (cleanupError) {
      console.error("SETUP_CLEANUP_FAILED", cleanupError);
    }
    throw mapDbError(error, "SETUP_DB_FAILED");
  }
}
async function login(env, body) {
  const db = requireDb(env);
  const username = normalizeUsername(body?.username);
  const account = await db.prepare("SELECT * FROM family_accounts WHERE username = ? COLLATE NOCASE").bind(username).first();
  if (!account || !await verifyPassword(body?.password ?? "", account)) throw new HttpError(401, "INVALID_LOGIN", "Username atau password tidak cocok.");
  const token = randomToken(32);
  const tokenHash = await sha256Base64Url(token);
  const expiresAt = sessionExpiry(env.SESSION_TTL_DAYS);
  await db.prepare("INSERT INTO sessions (token_hash, family_id, created_at, expires_at) VALUES (?, ?, ?, ?)").bind(tokenHash, account.id, Date.now(), expiresAt).run();
  return { token, expiresAt, family: { id: account.id, username: account.username, displayName: account.display_name } };
}
async function requireSession(request, env) {
  const db = requireDb(env);
  const token = bearerToken(request);
  if (!token) throw new HttpError(401, "LOGIN_REQUIRED", "Silakan login terlebih dahulu.");
  const tokenHash = await sha256Base64Url(token);
  const session = await db.prepare(`
    SELECT s.token_hash, s.family_id, s.expires_at, f.username, f.display_name
    FROM sessions s JOIN family_accounts f ON f.id = s.family_id
    WHERE s.token_hash = ?
  `).bind(tokenHash).first();
  if (!session || Number(session.expires_at) <= Date.now()) {
    if (session) await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
    throw new HttpError(401, "SESSION_EXPIRED", "Sesi login sudah berakhir.");
  }
  return { tokenHash, familyId: Number(session.family_id), family: { username: session.username, displayName: session.display_name } };
}
async function logout(request, env) {
  const db = requireDb(env);
  const token = bearerToken(request);
  if (!token) return;
  const tokenHash = await sha256Base64Url(token);
  await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
}
async function familyProfiles(env, familyId) {
  const db = requireDb(env);
  const rows = await db.prepare("SELECT slug, display_name, grade, level FROM profiles WHERE family_id = ? ORDER BY id").bind(familyId).all();
  return (rows.results || []).map((row) => ({ id: row.slug, name: row.display_name, grade: row.grade, level: row.level }));
}
async function requireProfile(env, familyId, slug) {
  const db = requireDb(env);
  const profile = await db.prepare("SELECT id, slug, display_name, grade, level FROM profiles WHERE family_id = ? AND slug = ?").bind(familyId, slug).first();
  if (!profile) throw new HttpError(403, "PROFILE_FORBIDDEN", "Profil tidak tersedia untuk keluarga ini.");
  return profile;
}

// backend/src/exam-rewards.js
var EXAM_REWARD_POLICY_START_AT = Date.parse("2026-09-12T11:00:00Z");
var EXAM_REWARD_V2_START_AT = Date.parse("2026-09-14T23:30:00Z");
var LEGACY_EXAM_REWARD_RULES = Object.freeze({
  correctXp: 5,
  correctCoins: 20,
  completionXp: 50,
  completionAnswerRatio: 0.8
});
var EXAM_REWARD_RULES = Object.freeze({
  effortXpMax: 50,
  effortCoinsMax: 100,
  completionXpQualified: 25,
  completionCoinsQualified: 50,
  completionXpFull: 50,
  completionCoinsFull: 100,
  accuracyXpMax: 100,
  accuracyCoinsMax: 400,
  completionAnswerRatio: 0.8
});
function safeCount(value) {
  return Math.max(0, Math.floor(Number(value) || 0));
}
function scaledReward(maximum, numerator, denominator) {
  if (!denominator || !maximum) return 0;
  return Math.max(0, Math.round(maximum * numerator / denominator));
}
function legacyRewardFromExamStats(stats, eligible = true) {
  const total = safeCount(stats?.total);
  const answered = Math.min(total, safeCount(stats?.answered));
  const correct = Math.min(answered, safeCount(stats?.correct));
  const completionThreshold = total ? Math.ceil(total * LEGACY_EXAM_REWARD_RULES.completionAnswerRatio) : 0;
  const completionQualified = total > 0 && answered >= completionThreshold;
  const awardable = Boolean(eligible) && completionQualified;
  const potentialCorrectXp = correct * LEGACY_EXAM_REWARD_RULES.correctXp;
  const potentialCompletionXp = completionQualified ? LEGACY_EXAM_REWARD_RULES.completionXp : 0;
  const potentialCoins = correct * LEGACY_EXAM_REWARD_RULES.correctCoins;
  return {
    policyId: "assessment-reward-v1",
    policyVersion: 1,
    eligible: awardable,
    firstAttempt: Boolean(eligible),
    xpEarned: awardable ? potentialCorrectXp + potentialCompletionXp : 0,
    coinsEarned: awardable ? potentialCoins : 0,
    correctXp: awardable ? potentialCorrectXp : 0,
    completionXp: awardable ? potentialCompletionXp : 0,
    correctCoins: awardable ? potentialCoins : 0,
    completionCoins: 0,
    effortXp: 0,
    effortCoins: 0,
    accuracyXp: awardable ? potentialCorrectXp : 0,
    accuracyCoins: awardable ? potentialCoins : 0,
    completionQualified,
    completionThreshold,
    answered,
    correct,
    autoTotal: total,
    total,
    rule: { ...LEGACY_EXAM_REWARD_RULES }
  };
}
function rewardFromExamStats(stats, eligible = true) {
  const total = safeCount(stats?.total);
  const answered = Math.min(total, safeCount(stats?.answered));
  const autoTotal = Math.min(total, safeCount(stats?.autoTotal ?? total));
  const correct = Math.min(autoTotal, safeCount(stats?.correct));
  const completionThreshold = total ? Math.ceil(total * EXAM_REWARD_RULES.completionAnswerRatio) : 0;
  const completionQualified = total > 0 && answered >= completionThreshold;
  const fullCompletion = total > 0 && answered === total;
  const awardable = Boolean(eligible) && completionQualified;
  const potentialEffortXp = scaledReward(EXAM_REWARD_RULES.effortXpMax, answered, total);
  const potentialEffortCoins = scaledReward(EXAM_REWARD_RULES.effortCoinsMax, answered, total);
  const potentialCompletionXp = completionQualified ? fullCompletion ? EXAM_REWARD_RULES.completionXpFull : EXAM_REWARD_RULES.completionXpQualified : 0;
  const potentialCompletionCoins = completionQualified ? fullCompletion ? EXAM_REWARD_RULES.completionCoinsFull : EXAM_REWARD_RULES.completionCoinsQualified : 0;
  const potentialAccuracyXp = scaledReward(EXAM_REWARD_RULES.accuracyXpMax, correct, autoTotal);
  const potentialAccuracyCoins = scaledReward(EXAM_REWARD_RULES.accuracyCoinsMax, correct, autoTotal);
  const effortXp = awardable ? potentialEffortXp : 0;
  const effortCoins = awardable ? potentialEffortCoins : 0;
  const completionXp = awardable ? potentialCompletionXp : 0;
  const completionCoins = awardable ? potentialCompletionCoins : 0;
  const accuracyXp = awardable ? potentialAccuracyXp : 0;
  const accuracyCoins = awardable ? potentialAccuracyCoins : 0;
  return {
    policyId: "assessment-reward-v2-effort-completion-accuracy",
    policyVersion: 2,
    eligible: awardable,
    firstAttempt: Boolean(eligible),
    xpEarned: effortXp + completionXp + accuracyXp,
    coinsEarned: effortCoins + completionCoins + accuracyCoins,
    effortXp,
    effortCoins,
    completionXp,
    completionCoins,
    accuracyXp,
    accuracyCoins,
    // Compatibility aliases for older clients. In v2 these represent the accuracy component.
    correctXp: accuracyXp,
    correctCoins: accuracyCoins,
    completionQualified,
    completionThreshold,
    fullCompletion,
    answered,
    correct,
    autoTotal,
    total,
    rule: { ...EXAM_REWARD_RULES }
  };
}
function rewardForCompletedAt(stats, eligible, completedAt) {
  return Number(completedAt || 0) >= EXAM_REWARD_V2_START_AT ? rewardFromExamStats(stats, eligible) : legacyRewardFromExamStats(stats, eligible);
}
function rewardKey(row) {
  return `${String(row.subject_id || "")}::${String(row.blueprint_id || "")}`;
}
async function firstQualifiedAttempt(env, session) {
  return env.DB.prepare(`SELECT es.id
    FROM exam_sessions es
    WHERE es.family_id = ? AND es.profile_id = ? AND es.subject_id = ? AND es.blueprint_id = ?
      AND es.completed_at IS NOT NULL AND es.completed_at >= ?
      AND ((SELECT COUNT(*) FROM exam_answers ea WHERE ea.session_id = es.id) * 5) >= (es.total_questions * 4)
    ORDER BY es.completed_at ASC, es.created_at ASC, es.id ASC
    LIMIT 1`).bind(
    session.family_id,
    session.profile_id,
    session.subject_id,
    session.blueprint_id,
    EXAM_REWARD_POLICY_START_AT
  ).first();
}
async function autoTotalForSession(env, sessionId) {
  const row = await env.DB.prepare(`SELECT COUNT(*) AS count
    FROM exam_session_questions
    WHERE session_id = ? AND question_type <> 'open-response'`).bind(sessionId).first();
  return safeCount(row?.count);
}
async function examRewardForSession(env, session, stats) {
  const completedAt = Number(session.completed_at || 0);
  if (completedAt < EXAM_REWARD_POLICY_START_AT) {
    return { ...legacyRewardFromExamStats(stats, false), status: "legacy" };
  }
  const enrichedStats = completedAt >= EXAM_REWARD_V2_START_AT ? { ...stats, autoTotal: stats?.autoTotal ?? await autoTotalForSession(env, session.id) } : stats;
  const preview = rewardForCompletedAt(enrichedStats, false, completedAt);
  if (!preview.completionQualified) return { ...preview, status: "incomplete" };
  const first = await firstQualifiedAttempt(env, session);
  const eligible = Boolean(first?.id && String(first.id) === String(session.id));
  return {
    ...rewardForCompletedAt(enrichedStats, eligible, completedAt),
    status: eligible ? "earned" : "retake"
  };
}
async function examRewardTotals(env, familyId, profileId) {
  const result = await env.DB.prepare(`SELECT es.id, es.subject_id, es.blueprint_id, es.total_questions,
      es.correct_count, es.created_at, es.completed_at,
      (SELECT COUNT(*) FROM exam_answers ea WHERE ea.session_id = es.id) AS answered_count,
      (SELECT COUNT(*) FROM exam_session_questions eq
        WHERE eq.session_id = es.id AND eq.question_type <> 'open-response') AS auto_total
    FROM exam_sessions es
    WHERE es.family_id = ? AND es.profile_id = ? AND es.completed_at IS NOT NULL AND es.completed_at >= ?
    ORDER BY es.completed_at ASC, es.created_at ASC, es.id ASC`).bind(familyId, profileId, EXAM_REWARD_POLICY_START_AT).all();
  const seen = /* @__PURE__ */ new Set();
  const rewarded = [];
  let xp = 0;
  let coins = 0;
  for (const row of result.results || []) {
    const reward = rewardForCompletedAt({
      correct: row.correct_count,
      answered: row.answered_count,
      autoTotal: row.auto_total,
      total: row.total_questions
    }, true, row.completed_at);
    if (!reward.completionQualified) continue;
    const key = rewardKey(row);
    if (seen.has(key)) continue;
    seen.add(key);
    xp += reward.xpEarned;
    coins += reward.coinsEarned;
    rewarded.push({
      sessionId: String(row.id),
      subjectId: String(row.subject_id || ""),
      blueprintId: String(row.blueprint_id || ""),
      completedAt: Number(row.completed_at || 0),
      ...reward
    });
  }
  return {
    xp,
    coins,
    rewardedExams: rewarded.length,
    sessions: rewarded
  };
}

// backend/src/engagement.js
var GAME_DAILY_XP_CAP = 50;
var GAME_RULES = Object.freeze({
  "speed-math": Object.freeze({ maxScore: 60, xpFromScore: (score2) => score2 }),
  "memory-grid": Object.freeze({ maxScore: 5, xpFromScore: (score2) => score2 }),
  "memory-matrix": Object.freeze({ maxScore: 5, xpFromScore: (score2) => score2 })
});
function gameRewardForScore(gameId, scoreValue) {
  const rule = Object.hasOwn(GAME_RULES, gameId) ? GAME_RULES[gameId] : null;
  if (!rule) return null;
  const score2 = Math.max(0, Math.min(rule.maxScore, Math.floor(Number(scoreValue) || 0)));
  const rawXp = Math.max(0, Math.floor(Number(rule.xpFromScore(score2)) || 0));
  return { score: score2, rawXp };
}
var REWARDS = Object.freeze([
  { id: "snack", name: "Snack Spesial & Uang Rp 5.000", cost: 5e3, desc: "Boleh pilih 1 snack favorit di toko dan mendapat uang Rp 5.000." },
  { id: "book", name: "Buku Baru & Uang Rp 10.000", cost: 1e4, desc: "1 buku baru yang dipilih bersama dan mendapat uang Rp 10.000." },
  { id: "toy", name: "Mainan Baru & Uang Rp 50.000", cost: 5e4, desc: "1 mainan baru yang dipilih bersama dan mendapat uang Rp 50.000." }
]);
async function ensureEngagementSchema(env) {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS game_sessions (
      id TEXT PRIMARY KEY,
      family_id INTEGER NOT NULL REFERENCES family_accounts(id) ON DELETE CASCADE,
      profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      game_id TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      completed_at INTEGER,
      score INTEGER NOT NULL DEFAULT 0,
      xp_earned INTEGER NOT NULL DEFAULT 0
    )`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_game_sessions_profile ON game_sessions(family_id, profile_id, game_id, completed_at)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS reward_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      family_id INTEGER NOT NULL REFERENCES family_accounts(id) ON DELETE CASCADE,
      profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      reward_id TEXT NOT NULL,
      reward_name TEXT NOT NULL,
      cost INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
      requested_at INTEGER NOT NULL,
      resolved_at INTEGER
    )`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_reward_requests_profile ON reward_requests(family_id, profile_id, status, requested_at)`)
  ]);
}
function jakartaDayBounds(now = Date.now()) {
  const shifted = new Date(now + 7 * 60 * 60 * 1e3);
  const localMidnightAsUtc = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate());
  const start = localMidnightAsUtc - 7 * 60 * 60 * 1e3;
  return { start, end: start + 864e5 };
}
async function gameXpToday(env, familyId, profileId, now = Date.now()) {
  const { start, end } = jakartaDayBounds(now);
  const row = await env.DB.prepare(`SELECT COALESCE(SUM(xp_earned),0) AS xp
    FROM game_sessions WHERE family_id = ? AND profile_id = ? AND completed_at >= ? AND completed_at < ?`).bind(familyId, profileId, start, end).first();
  return Number(row?.xp || 0);
}
async function quizCoinsEarned(env, familyId, profileId) {
  const correctRow = await env.DB.prepare(`SELECT COUNT(*) AS count
    FROM quiz_answers qa JOIN quiz_sessions qs ON qs.id = qa.session_id
    WHERE qs.family_id = ? AND qs.profile_id = ? AND qa.correct = 1`).bind(familyId, profileId).first();
  const perfectRow = await env.DB.prepare(`SELECT COUNT(*) AS count
    FROM quiz_sessions WHERE family_id = ? AND profile_id = ? AND completed_at IS NOT NULL
      AND total_questions > 0 AND correct_count = total_questions`).bind(familyId, profileId).first();
  return Number(correctRow?.count || 0) * 50 + Number(perfectRow?.count || 0) * 100;
}
async function rewardTotals(env, familyId, profileId) {
  const result = await env.DB.prepare(`SELECT status, COALESCE(SUM(cost),0) AS total
    FROM reward_requests WHERE family_id = ? AND profile_id = ? GROUP BY status`).bind(familyId, profileId).all();
  const totals = { approved: 0, pending: 0, rejected: 0 };
  for (const row of result.results || []) totals[row.status] = Number(row.total || 0);
  return totals;
}
async function engagementTotals(env, familyId, profileId) {
  await ensureEngagementSchema(env);
  const [gameRow, reward] = await Promise.all([
    env.DB.prepare(`SELECT COALESCE(SUM(xp_earned),0) AS xp FROM game_sessions
      WHERE family_id = ? AND profile_id = ? AND completed_at IS NOT NULL`).bind(familyId, profileId).first(),
    rewardTotals(env, familyId, profileId)
  ]);
  return {
    gameXp: Number(gameRow?.xp || 0),
    rewardSpent: reward.approved,
    rewardReserved: reward.pending
  };
}
async function gameStatus(env, familyId, profile) {
  await ensureEngagementSchema(env);
  const [rows, dailyXp] = await Promise.all([
    env.DB.prepare(`SELECT game_id, MAX(score) AS best, COUNT(*) AS plays, COALESCE(SUM(score),0) AS totalScore
      FROM game_sessions WHERE family_id = ? AND profile_id = ? AND completed_at IS NOT NULL GROUP BY game_id`).bind(familyId, profile.id).all(),
    gameXpToday(env, familyId, profile.id)
  ]);
  const games = {
    "speed-math": { best: 0, plays: 0, totalScore: 0 },
    "memory-grid": { best: 0, plays: 0, totalScore: 0 },
    "memory-matrix": { best: 0, plays: 0, totalScore: 0 }
  };
  for (const row of rows.results || []) {
    if (!(row.game_id in GAME_RULES)) continue;
    games[row.game_id] = {
      best: Number(row.best || 0),
      plays: Number(row.plays || 0),
      totalScore: Number(row.totalScore || 0)
    };
  }
  return { games, dailyXp, dailyXpCap: GAME_DAILY_XP_CAP, remainingDailyXp: Math.max(0, GAME_DAILY_XP_CAP - dailyXp) };
}
async function startGame(env, familyId, profile, gameId) {
  await ensureEngagementSchema(env);
  if (!Object.hasOwn(GAME_RULES, gameId)) throw new HttpError(422, "GAME_INVALID", "Game tidak tersedia.");
  const id = randomToken(24);
  const now = Date.now();
  await env.DB.prepare(`INSERT INTO game_sessions (id, family_id, profile_id, game_id, started_at)
    VALUES (?, ?, ?, ?, ?)`).bind(id, familyId, profile.id, gameId, now).run();
  const dailyXp = await gameXpToday(env, familyId, profile.id, now);
  return { sessionId: id, gameId, startedAt: now, remainingDailyXp: Math.max(0, GAME_DAILY_XP_CAP - dailyXp) };
}
var GAME_FINISH_SQL = `UPDATE game_sessions
  SET completed_at = ?, score = ?, xp_earned = MIN(?, MAX(0, ? - (
    SELECT COALESCE(SUM(xp_earned),0) FROM game_sessions
    WHERE family_id = ? AND profile_id = ? AND completed_at >= ? AND completed_at < ?
  )))
  WHERE id = ? AND family_id = ? AND profile_id = ? AND completed_at IS NULL`;
async function finishGame(env, familyId, profile, sessionId, scoreValue) {
  await ensureEngagementSchema(env);
  const row = await env.DB.prepare(`SELECT * FROM game_sessions WHERE id = ? AND family_id = ? AND profile_id = ?`).bind(sessionId, familyId, profile.id).first();
  if (!row) throw new HttpError(404, "GAME_SESSION_NOT_FOUND", "Sesi game tidak ditemukan.");
  if (row.completed_at) return { gameId: row.game_id, score: Number(row.score), xpEarned: Number(row.xp_earned), alreadySaved: true };
  const reward = gameRewardForScore(row.game_id, scoreValue);
  if (!reward) throw new HttpError(422, "GAME_INVALID", "Game tidak tersedia.");
  const { score: score2, rawXp } = reward;
  const now = Date.now();
  const { start, end } = jakartaDayBounds(now);
  await env.DB.prepare(GAME_FINISH_SQL).bind(now, score2, rawXp, GAME_DAILY_XP_CAP, familyId, profile.id, start, end, sessionId, familyId, profile.id).run();
  const saved = await env.DB.prepare(`SELECT * FROM game_sessions WHERE id = ? AND family_id = ? AND profile_id = ?`).bind(sessionId, familyId, profile.id).first();
  if (!saved || saved.completed_at == null) throw new HttpError(409, "GAME_SAVE_PENDING", "Hasil game belum tersimpan.");
  const status = await gameStatus(env, familyId, profile);
  return { gameId: saved.game_id, score: Number(saved.score), xpEarned: Number(saved.xp_earned), ...status };
}
async function rewardShop(env, familyId, profile) {
  await ensureEngagementSchema(env);
  const [quizEarned, examRewards, totals, history] = await Promise.all([
    quizCoinsEarned(env, familyId, profile.id),
    examRewardTotals(env, familyId, profile.id),
    rewardTotals(env, familyId, profile.id),
    env.DB.prepare(`SELECT id, reward_id AS rewardId, reward_name AS rewardName, cost, status,
      requested_at AS requestedAt, resolved_at AS resolvedAt
      FROM reward_requests WHERE family_id = ? AND profile_id = ? ORDER BY requested_at DESC LIMIT 20`).bind(familyId, profile.id).all()
  ]);
  const earned = quizEarned + examRewards.coins;
  const balance = Math.max(0, earned - totals.approved);
  const available = Math.max(0, balance - totals.pending);
  return {
    earnedCoins: earned,
    quizCoins: quizEarned,
    examCoins: examRewards.coins,
    balance,
    reserved: totals.pending,
    available,
    rewards: REWARDS.map((reward) => ({ ...reward, canRequest: available >= reward.cost })),
    requests: (history.results || []).map((row) => ({ ...row, cost: Number(row.cost), requestedAt: Number(row.requestedAt), resolvedAt: row.resolvedAt ? Number(row.resolvedAt) : null }))
  };
}
async function requestReward(env, familyId, profile, rewardId) {
  await ensureEngagementSchema(env);
  const reward = REWARDS.find((item) => item.id === rewardId);
  if (!reward) throw new HttpError(422, "REWARD_INVALID", "Reward tidak tersedia.");
  const shop = await rewardShop(env, familyId, profile);
  if (shop.available < reward.cost) throw new HttpError(422, "COINS_NOT_ENOUGH", "Coins yang tersedia belum cukup untuk reward ini.");
  const now = Date.now();
  const result = await env.DB.prepare(`INSERT INTO reward_requests
    (family_id, profile_id, reward_id, reward_name, cost, status, requested_at)
    VALUES (?, ?, ?, ?, ?, 'pending', ?)`).bind(familyId, profile.id, reward.id, reward.name, reward.cost, now).run();
  return { ok: true, requestId: Number(result.meta?.last_row_id || 0), status: "pending", reward, shop: await rewardShop(env, familyId, profile) };
}
async function resolveReward(env, familyId, profile, requestId, decision) {
  await ensureEngagementSchema(env);
  if (!["approved", "rejected"].includes(decision)) throw new HttpError(422, "REWARD_DECISION_INVALID", "Keputusan reward tidak valid.");
  const row = await env.DB.prepare(`SELECT * FROM reward_requests WHERE id = ? AND family_id = ? AND profile_id = ?`).bind(Number(requestId), familyId, profile.id).first();
  if (!row) throw new HttpError(404, "REWARD_REQUEST_NOT_FOUND", "Permintaan reward tidak ditemukan.");
  if (row.status !== "pending") throw new HttpError(409, "REWARD_ALREADY_RESOLVED", "Permintaan reward ini sudah diproses.");
  if (decision === "approved") {
    const shop = await rewardShop(env, familyId, profile);
    const otherReserved = Math.max(0, shop.reserved - Number(row.cost));
    if (shop.balance - otherReserved < Number(row.cost)) throw new HttpError(409, "COINS_CHANGED", "Saldo coins berubah dan tidak lagi cukup untuk menyetujui reward ini.");
  }
  const now = Date.now();
  await env.DB.prepare(`UPDATE reward_requests SET status = ?, resolved_at = ? WHERE id = ? AND status = 'pending'`).bind(decision, now, Number(requestId)).run();
  return { ok: true, status: decision, shop: await rewardShop(env, familyId, profile) };
}

// backend/src/google.js
var GATEWAY_ATTEMPTS = 3;
var GATEWAY_TIMEOUT_MS = 1e4;
var RETRY_DELAYS_MS = Object.freeze([250, 700]);
var CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1e3;
var cacheSchemaReady = false;
function gatewayUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) throw new HttpError(503, "GATEWAY_NOT_CONFIGURED", "Gateway bank soal belum dikonfigurasi.");
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new HttpError(503, "GATEWAY_URL_INVALID", "URL gateway bank soal tidak valid.");
  }
  if (url.protocol !== "https:") throw new HttpError(503, "GATEWAY_URL_INVALID", "Gateway bank soal harus menggunakan HTTPS.");
  return url.toString();
}
function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function retryableGatewayFailure(status, code) {
  const normalized = String(code || "").toUpperCase();
  if (status === 429 || status >= 500) return true;
  return [
    "GATEWAY_READ_FAILED",
    "TEMPORARY_UNAVAILABLE",
    "SERVICE_UNAVAILABLE",
    "INTERNAL_ERROR",
    "TIMEOUT"
  ].includes(normalized);
}
async function ensureQuestionBankCacheSchema(env) {
  if (cacheSchemaReady || !env.DB?.prepare) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS question_bank_cache (
    profile_slug TEXT NOT NULL,
    sheet_name TEXT NOT NULL,
    values_json TEXT NOT NULL,
    fetched_at INTEGER NOT NULL,
    PRIMARY KEY(profile_slug, sheet_name)
  )`).run();
  cacheSchemaReady = true;
}
async function cacheSuccessfulRead(env, profileSlug, sheetName, values) {
  try {
    await ensureQuestionBankCacheSchema(env);
    if (!env.DB?.prepare) return;
    await env.DB.prepare(`INSERT INTO question_bank_cache (profile_slug, sheet_name, values_json, fetched_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(profile_slug, sheet_name) DO UPDATE SET
        values_json = excluded.values_json,
        fetched_at = excluded.fetched_at`).bind(profileSlug, sheetName, JSON.stringify(values), Date.now()).run();
  } catch (error) {
    console.error("QUESTION_BANK_CACHE_WRITE_FAILED", {
      profileSlug,
      sheetName,
      message: error?.message || String(error)
    });
  }
}
async function cachedSheetValues(env, profileSlug, sheetName) {
  try {
    await ensureQuestionBankCacheSchema(env);
    if (!env.DB?.prepare) return null;
    const row = await env.DB.prepare(`SELECT values_json, fetched_at
      FROM question_bank_cache WHERE profile_slug = ? AND sheet_name = ?`).bind(profileSlug, sheetName).first();
    if (!row) return null;
    const fetchedAt = Number(row.fetched_at || 0);
    const ageMs = Date.now() - fetchedAt;
    if (!fetchedAt || ageMs < 0 || ageMs > CACHE_MAX_AGE_MS) return null;
    const values = JSON.parse(String(row.values_json || "[]"));
    if (!Array.isArray(values)) return null;
    return { values, fetchedAt, ageMs };
  } catch (error) {
    console.error("QUESTION_BANK_CACHE_READ_FAILED", {
      profileSlug,
      sheetName,
      message: error?.message || String(error)
    });
    return null;
  }
}
async function gatewayAttempt(url, env, profileSlug, sheetName) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GATEWAY_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        action: "readSheet",
        secret: env.APPS_SCRIPT_SECRET,
        profileSlug,
        sheetName
      }),
      redirect: "follow",
      signal: controller.signal
    });
    const data = await response.json().catch(() => null);
    if (response.ok && data?.ok) {
      return { ok: true, values: Array.isArray(data.values) ? data.values : [] };
    }
    const code = typeof data?.code === "string" ? data.code : "GATEWAY_READ_FAILED";
    const detail = typeof data?.detail === "string" ? data.detail : "";
    return {
      ok: false,
      status: response.status,
      code,
      detail,
      retryable: retryableGatewayFailure(response.status, code)
    };
  } catch (error) {
    const timedOut = error?.name === "AbortError";
    return {
      ok: false,
      status: 0,
      code: timedOut ? "TIMEOUT" : "GATEWAY_READ_FAILED",
      detail: error?.message || String(error),
      retryable: true
    };
  } finally {
    clearTimeout(timer);
  }
}
async function readSheetValues(env, profileSlug, sheetName) {
  if (!env.APPS_SCRIPT_SECRET) throw new HttpError(503, "GATEWAY_NOT_CONFIGURED", "Secret gateway bank soal belum dikonfigurasi.");
  const url = gatewayUrl(env.APPS_SCRIPT_URL);
  let failure = null;
  for (let attempt = 1; attempt <= GATEWAY_ATTEMPTS; attempt += 1) {
    const result = await gatewayAttempt(url, env, profileSlug, sheetName);
    if (result.ok) {
      await cacheSuccessfulRead(env, profileSlug, sheetName, result.values);
      return result.values;
    }
    failure = result;
    console.error("SHEETS_GATEWAY_READ_ATTEMPT_FAILED", {
      profileSlug,
      sheetName,
      attempt,
      attempts: GATEWAY_ATTEMPTS,
      status: result.status,
      code: result.code,
      detail: result.detail
    });
    if (!result.retryable || attempt === GATEWAY_ATTEMPTS) break;
    await wait(RETRY_DELAYS_MS[Math.min(attempt - 1, RETRY_DELAYS_MS.length - 1)] || 250);
  }
  if (failure?.retryable) {
    const cached = await cachedSheetValues(env, profileSlug, sheetName);
    if (cached) {
      console.warn("QUESTION_BANK_CACHE_FALLBACK", {
        profileSlug,
        sheetName,
        fetchedAt: cached.fetchedAt,
        ageMs: cached.ageMs,
        gatewayCode: failure.code
      });
      return cached.values;
    }
  }
  const code = failure?.code || "GATEWAY_READ_FAILED";
  throw new HttpError(503, code, "Bank soal sedang terhubung ulang. Coba lagi beberapa detik.");
}

// backend/src/questions.js
var SUBJECT_TABS = Object.freeze({
  ubay: Object.freeze({
    "bahasa-indonesia": "BAHASA INDONESIA",
    math: "MATH",
    pancasila: "PANCASILA",
    english: "ENGLISH",
    science: "SCIENCE",
    informatika: "INFORMATIKA",
    "global-citizenship": "GLOBAL CITIZENSHIP",
    pai: "PAI"
  }),
  bian: Object.freeze({
    "bahasa-indonesia": "BAHASA INDONESIA",
    paibp: "PAIBP",
    english: "ENGLISH",
    science: "SCIENCE",
    math: "MATH",
    pancasila: "PANCASILA"
  })
});
var typeMap = /* @__PURE__ */ new Map([
  ["pilihan ganda", "multiple-choice"],
  ["isian", "text"],
  ["isian singkat", "text"],
  ["pilihan gambar", "image-choice"],
  ["open response", "open-response"],
  ["open-response", "open-response"],
  ["writing", "open-response"]
]);
var liveStatuses = /* @__PURE__ */ new Set(["published", "aktif"]);
function cell(row, index) {
  return String(row?.[index] ?? "").trim();
}
function safeHttpsUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}
function normalizeText(value) {
  return String(value ?? "").normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("id-ID");
}
function isLive(value) {
  return liveStatuses.has(String(value || "").trim().toLowerCase());
}
function parseSemester(value) {
  const match = String(value ?? "").trim().match(/^([12])(?:\s*-\s*(mid|final))?$/i);
  if (!match) throw new Error("Semester harus 1 - Mid, 1 - Final, 2 - Mid, atau 2 - Final (format lama 1/2 masih didukung)");
  const semester = match[1], period = match[2]?.toLowerCase() || "";
  return { semester, semesterPeriod: period, semesterLabel: period ? semester + " - " + (period === "mid" ? "Mid" : "Final") : semester };
}
function sheetConfig(profileSlug, subjectId) {
  const sheetName = SUBJECT_TABS[profileSlug]?.[subjectId];
  if (!sheetName) throw new HttpError(403, "SUBJECT_FORBIDDEN", "Pelajaran tidak tersedia untuk profil ini.");
  return { profileSlug, sheetName };
}
function parsePublishedQuestions(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return [];
  const published = [];
  const errors = [];
  const ids = /* @__PURE__ */ new Set();
  rows.slice(1).forEach((row, offset) => {
    const rowNumber = offset + 2;
    if (!isLive(cell(row, 17))) return;
    try {
      const id = cell(row, 0);
      const semester = parseSemester(cell(row, 2));
      const rawType = cell(row, 3).toLowerCase();
      const prompt = cell(row, 4);
      const type2 = typeMap.get(rawType);
      const difficulty = cell(row, 16);
      const stimulusId = cell(row, 19);
      const rawStimulusOrder = cell(row, 20);
      if (!id) throw new Error("ID Soal kosong");
      if (ids.has(id)) throw new Error(`ID Soal duplikat: ${id}`);
      if (!prompt) throw new Error("Pertanyaan kosong");
      if (!type2) throw new Error(`Jenis Soal tidak dikenali: ${cell(row, 3)}`);
      if (!["mudah", "sedang", "sulit"].includes(difficulty.toLowerCase())) throw new Error("Kesulitan harus Mudah, Sedang, atau Sulit");
      let stimulusOrder = 0;
      if (stimulusId) {
        stimulusOrder = Number(rawStimulusOrder);
        if (!Number.isInteger(stimulusOrder) || stimulusOrder < 1) throw new Error("Urutan Dalam Set harus bilangan bulat mulai 1");
      } else if (rawStimulusOrder) {
        throw new Error("Urutan Dalam Set hanya boleh diisi jika Stimulus ID diisi");
      }
      const answerKey = cell(row, 14);
      if (type2 !== "open-response" && !answerKey) throw new Error("Kunci Jawaban kosong");
      const question = {
        id,
        topic: cell(row, 1),
        ...semester,
        type: type2,
        prompt,
        imageUrl: safeHttpsUrl(cell(row, 5)),
        difficulty,
        explanation: cell(row, 15),
        answerKey,
        choices: [],
        stimulusId,
        stimulusOrder
      };
      if (type2 === "multiple-choice" || type2 === "image-choice") {
        const choices = [];
        for (let i = 0; i < 4; i += 1) {
          const choiceText = cell(row, 6 + i);
          const imageUrl = safeHttpsUrl(cell(row, 10 + i));
          if (choiceText || imageUrl) choices.push({ id: String.fromCharCode(65 + i), text: choiceText, imageUrl });
          else if (choices.length) break;
        }
        if (choices.length < 2) throw new Error("Pilihan jawaban minimal 2");
        if (choices.some((choice, index) => choice.id !== String.fromCharCode(65 + index))) throw new Error("Pilihan harus berurutan mulai A");
        if (!choices.some((choice) => choice.id === answerKey.toUpperCase())) throw new Error("Kunci Jawaban tidak menunjuk pilihan yang tersedia");
        if (type2 === "image-choice" && choices.some((choice) => !choice.imageUrl)) throw new Error("Pilihan Gambar wajib memiliki URL gambar HTTPS");
        question.choices = choices;
      } else if (type2 === "text") {
        const variants = answerKey.split("||").map((value) => value.trim()).filter(Boolean);
        if (!variants.length) throw new Error("Kunci isian kosong");
      }
      ids.add(id);
      published.push(question);
    } catch (error) {
      errors.push(`Baris ${rowNumber}: ${error.message}`);
    }
  });
  if (errors.length) throw new HttpError(422, "INVALID_PUBLISHED_BANK", `Bank soal Aktif/Published belum valid: ${errors.slice(0, 5).join("; ")}`);
  return published;
}
function parsePublishedStimuli(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return [];
  const stimuli = [];
  const errors = [];
  const ids = /* @__PURE__ */ new Set();
  rows.slice(1).forEach((row, offset) => {
    const rowNumber = offset + 2;
    if (!isLive(cell(row, 6))) return;
    try {
      const id = cell(row, 0);
      const subject = cell(row, 1);
      const semester = parseSemester(cell(row, 2));
      const title = cell(row, 3);
      const body = cell(row, 4);
      const imageUrl = safeHttpsUrl(cell(row, 5));
      if (!id) throw new Error("Stimulus ID kosong");
      if (ids.has(id)) throw new Error(`Stimulus ID duplikat: ${id}`);
      if (!subject) throw new Error("Mapel stimulus kosong");
      if (!body && !imageUrl) throw new Error("Stimulus harus memiliki teks/passage atau gambar HTTPS");
      ids.add(id);
      stimuli.push({ id, subject, ...semester, title, text: body, imageUrl, source: cell(row, 7) });
    } catch (error) {
      errors.push(`STIMULUS baris ${rowNumber}: ${error.message}`);
    }
  });
  if (errors.length) throw new HttpError(422, "INVALID_STIMULUS_BANK", `Bank stimulus Aktif/Published belum valid: ${errors.slice(0, 5).join("; ")}`);
  return stimuli;
}
function attachStimuli(questions, stimuli, sheetName, { allowPartial = false } = {}) {
  const stimulusMap = new Map(stimuli.map((stimulus) => [stimulus.id, stimulus]));
  const groups = /* @__PURE__ */ new Map();
  const attached = questions.map((question) => {
    if (!question.stimulusId) return { ...question, stimulus: null };
    const stimulus = stimulusMap.get(question.stimulusId);
    if (!stimulus) throw new HttpError(422, "STIMULUS_NOT_FOUND", `Stimulus ${question.stimulusId} untuk soal ${question.id} tidak ditemukan atau belum Aktif.`);
    if (stimulus.subject !== sheetName) throw new HttpError(422, "STIMULUS_SUBJECT_MISMATCH", `Stimulus ${stimulus.id} tidak cocok dengan mapel ${sheetName}.`);
    if (stimulus.semester !== question.semester || stimulus.semesterPeriod && question.semesterPeriod && stimulus.semesterPeriod !== question.semesterPeriod) throw new HttpError(422, "STIMULUS_SEMESTER_MISMATCH", `Semester stimulus ${stimulus.id} tidak cocok dengan soal ${question.id}.`);
    const next = { ...question, stimulus: { ...stimulus, order: question.stimulusOrder, total: 0 } };
    if (!groups.has(stimulus.id)) groups.set(stimulus.id, []);
    groups.get(stimulus.id).push(next);
    return next;
  });
  for (const [stimulusId, group] of groups) {
    const periods = new Set(group.map((q) => q.semesterPeriod).filter(Boolean));
    if (periods.size > 1) throw new HttpError(422, "STIMULUS_SEMESTER_MISMATCH", `Soal satu Stimulus ID ${stimulusId} tidak boleh mencampur Mid dan Final.`);
    const ordered = [...group].sort((a, b) => a.stimulusOrder - b.stimulusOrder);
    ordered.forEach((question, index) => {
      if (allowPartial ? question.stimulusOrder === ordered[index - 1]?.stimulusOrder : question.stimulusOrder !== index + 1) throw new HttpError(422, "STIMULUS_ORDER_INVALID", `Urutan soal untuk stimulus ${stimulusId} harus lengkap mulai 1 tanpa duplikat/lompatan.`);
      question.stimulus.order = index + 1;
    });
    const total = ordered.length;
    for (const question of group) question.stimulus.total = total;
  }
  return attached;
}
function randomizedChoiceQuestion(question, targetIndex) {
  if (!["multiple-choice", "image-choice"].includes(question?.type) || !Array.isArray(question.choices) || question.choices.length < 2) return { ...question };
  const correctId = String(question.answerKey || "").trim().toUpperCase();
  const correctChoice = question.choices.find((choice) => choice.id === correctId);
  if (!correctChoice) return { ...question, choices: question.choices.map((choice) => ({ ...choice })) };
  const distractors = shuffleQuestions(question.choices.filter((choice) => choice.id !== correctId));
  const count = question.choices.length;
  const safeTarget = Math.max(0, Math.min(count - 1, Number(targetIndex) || 0));
  const ordered = [];
  let distractorIndex = 0;
  for (let index = 0; index < count; index += 1) {
    ordered.push(index === safeTarget ? correctChoice : distractors[distractorIndex++]);
  }
  return {
    ...question,
    answerKey: String.fromCharCode(65 + safeTarget),
    choices: ordered.map((choice, index) => ({ ...choice, id: String.fromCharCode(65 + index) }))
  };
}
function randomizeChoicePositions(questions) {
  const result = questions.map((question) => ({
    ...question,
    choices: Array.isArray(question.choices) ? question.choices.map((choice) => ({ ...choice })) : []
  }));
  const groups = /* @__PURE__ */ new Map();
  result.forEach((question, index) => {
    if (!["multiple-choice", "image-choice"].includes(question.type) || question.choices.length < 2) return;
    const count = question.choices.length;
    if (!groups.has(count)) groups.set(count, []);
    groups.get(count).push(index);
  });
  for (const [choiceCount, indexes] of groups) {
    const targets = shuffleQuestions(indexes.map((_, index) => index % choiceCount));
    indexes.forEach((questionIndex, position) => {
      result[questionIndex] = randomizedChoiceQuestion(result[questionIndex], targets[position]);
    });
  }
  return result;
}
function questionForSnapshot(question) {
  if (!question?.stimulus) return question;
  const stimulus = question.stimulus;
  const parts = [];
  parts.push(stimulus.title ? `\u{1F4D6} ${stimulus.title}` : "\u{1F4D6} Read the text");
  if (stimulus.text) parts.push(stimulus.text);
  if (stimulus.total > 1) parts.push(`Question ${stimulus.order} of ${stimulus.total}`);
  parts.push(question.prompt);
  return {
    ...question,
    prompt: parts.join("\n\n"),
    imageUrl: question.imageUrl || stimulus.imageUrl || "",
    readingContext: {
      id: stimulus.id,
      title: stimulus.title || "",
      text: stimulus.text || "",
      imageUrl: stimulus.imageUrl || "",
      order: stimulus.order,
      total: stimulus.total,
      questionPrompt: question.prompt,
      questionImageUrl: question.imageUrl || ""
    }
  };
}
function readReadingContext(raw) {
  try {
    const c = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!c || typeof c.id !== "string" || !c.id || typeof c.questionPrompt !== "string" || !c.questionPrompt) return null;
    const order = Number(c.order), total = Number(c.total);
    if (!Number.isInteger(order) || !Number.isInteger(total) || order < 1 || total < order) return null;
    const text = String(c.text || ""), imageUrl = safeHttpsUrl(c.imageUrl);
    if (!text && !imageUrl) return null;
    return {
      id: c.id,
      title: String(c.title || ""),
      text,
      imageUrl,
      order,
      total,
      questionPrompt: c.questionPrompt,
      questionImageUrl: safeHttpsUrl(c.questionImageUrl)
    };
  } catch {
    return null;
  }
}
function publicQuestion(question) {
  const readingContext = readReadingContext(question.readingContext);
  return {
    id: question.id,
    type: question.type,
    prompt: question.prompt,
    imageUrl: question.imageUrl || "",
    difficulty: question.difficulty,
    choices: question.choices.map(({ id, text, imageUrl }) => ({ id, text, imageUrl: imageUrl || "" })),
    ...readingContext ? { readingContext } : {}
  };
}
function isCorrectAnswer(question, answer) {
  if (question.type === "open-response") return null;
  if (question.type === "text") {
    const candidate = normalizeText(answer);
    return question.answerKey.split("||").some((variant) => normalizeText(variant) === candidate);
  }
  return String(answer ?? "").trim().toUpperCase() === String(question.answerKey).trim().toUpperCase();
}
function shuffleQuestions(questions) {
  const copy = [...questions];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const random = new Uint32Array(1);
    crypto.getRandomValues(random);
    const j = random[0] % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function difficultyRatios(profileSlug, mode) {
  if (mode === "challenge") return profileSlug === "bian" ? { mudah: 0.4, sedang: 0.45, sulit: 0.15 } : { mudah: 0.15, sedang: 0.45, sulit: 0.4 };
  return profileSlug === "bian" ? { mudah: 0.6, sedang: 0.35, sulit: 0.05 } : { mudah: 0.3, sedang: 0.5, sulit: 0.2 };
}
function groupedBlocks(questions) {
  const groups = /* @__PURE__ */ new Map();
  for (const question of questions) {
    const key = question.stimulusId ? `stimulus:${question.stimulusId}` : `question:${question.id}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(question);
  }
  return [...groups.values()].map((block) => block.sort((a, b) => (a.stimulusOrder || 0) - (b.stimulusOrder || 0)));
}
function selectionPenalty(items, target, ratios) {
  const counts = { mudah: 0, sedang: 0, sulit: 0 };
  for (const item of items) {
    const key = String(item.difficulty || "").toLowerCase();
    if (key in counts) counts[key] += 1;
  }
  const missing = Math.max(0, target - items.length);
  return missing * 100 + Object.keys(counts).reduce((sum, key) => sum + Math.abs(counts[key] - target * ratios[key]), 0);
}
function selectGroupedQuestions(questions, limit, profileSlug, mode = "normal") {
  const target = Math.min(Math.max(0, Number(limit) || 0), questions.length);
  if (!target) return [];
  if (mode === "review") return shuffleQuestions(questions).slice(0, target);
  const blocks = groupedBlocks(questions);
  const ratios = difficultyRatios(profileSlug, mode);
  let best = [];
  let bestScore = Number.POSITIVE_INFINITY;
  for (let attempt = 0; attempt < 240; attempt += 1) {
    const orderedBlocks = shuffleQuestions(blocks);
    const chosenBlocks = [];
    let size = 0;
    for (const block of orderedBlocks) {
      if (size + block.length > target) continue;
      chosenBlocks.push(block);
      size += block.length;
      if (size === target) break;
    }
    const flat = chosenBlocks.flat();
    const score2 = selectionPenalty(flat, target, ratios);
    if (score2 < bestScore) {
      best = chosenBlocks;
      bestScore = score2;
    }
    if (flat.length === target && score2 < 1) break;
  }
  if (!best.length && blocks.length) {
    const smallest = [...blocks].sort((a, b) => a.length - b.length)[0];
    return [...smallest];
  }
  return best.flat();
}

// backend/src/exam-blueprints-base.js
var BLUEPRINTS = Object.freeze({
  "bian-english-mid-s1-2026": Object.freeze({
    id: "bian-english-mid-s1-2026",
    profileSlug: "bian",
    subjectId: "english",
    semester: "1",
    title: "English Mid Exam S1",
    subtitle: "Grade 2 \xB7 Semester 1 \xB7 2026/2027",
    durationMinutes: 90,
    targetQuestions: 30,
    topicTargets: Object.freeze({
      "identifying-animals": 2,
      "colour-vocabulary": 2,
      "reading-place": 1,
      "main-idea": 1,
      "animal-behaviour": 1,
      feelings: 2,
      prediction: 1,
      punctuation: 2,
      sequence: 1,
      "vocabulary-context": 3,
      nouns: 1,
      "reading-counting": 1,
      "reading-detail": 1,
      "text-evidence": 2,
      "sentence-structure": 1,
      alphabet: 2,
      writing: 2,
      "character-identification": 1,
      verbs: 2,
      "reading-reasoning": 1
    })
  }),
  "bian-math-mid-s1-2026": Object.freeze({
    id: "bian-math-mid-s1-2026",
    profileSlug: "bian",
    subjectId: "math",
    semester: "1",
    title: "Math Mid Exam S1",
    subtitle: "Grade 2 \xB7 Semester 1 \xB7 2026/2027",
    durationMinutes: 90,
    targetQuestions: 30,
    topicTargets: Object.freeze({
      "math-mental-subtraction": 5,
      "math-number-words": 2,
      "math-add-three": 2,
      "math-number-line": 1,
      "math-compare-order": 4,
      "math-statements": 2,
      "math-place-value": 2,
      "math-mental-addition": 2,
      "math-rounding": 1,
      "math-number-bonds": 2,
      "math-ordinal": 2,
      "math-patterns": 2,
      "math-extension-mental-3digit": 1,
      "math-extension-algorithm-3digit": 1,
      "math-extension-number-words": 1
    }),
    topicDifficultyTargets: Object.freeze({
      "math-mental-subtraction": Object.freeze({ mudah: 3, sedang: 2 }),
      "math-number-words": Object.freeze({ mudah: 2 }),
      "math-add-three": Object.freeze({ mudah: 2 }),
      "math-number-line": Object.freeze({ mudah: 1 }),
      "math-compare-order": Object.freeze({ mudah: 1, sedang: 3 }),
      "math-statements": Object.freeze({ sedang: 2 }),
      "math-place-value": Object.freeze({ mudah: 1, sedang: 1 }),
      "math-mental-addition": Object.freeze({ mudah: 1, sedang: 1 }),
      "math-rounding": Object.freeze({ sedang: 1 }),
      "math-number-bonds": Object.freeze({ mudah: 2 }),
      "math-ordinal": Object.freeze({ sedang: 2 }),
      "math-patterns": Object.freeze({ mudah: 1, sedang: 1 }),
      "math-extension-mental-3digit": Object.freeze({ sulit: 1 }),
      "math-extension-algorithm-3digit": Object.freeze({ sulit: 1 }),
      "math-extension-number-words": Object.freeze({ sulit: 1 })
    })
  }),
  "ubay-english-mid-s1-2026": Object.freeze({
    id: "ubay-english-mid-s1-2026",
    profileSlug: "ubay",
    subjectId: "english",
    semester: "1",
    title: "English Mid Exam S1",
    subtitle: "Grade 7 \xB7 Semester 1 \xB7 2026/2027",
    durationMinutes: 120,
    targetQuestions: 30,
    topicTargets: Object.freeze({
      "ubay-english-reading-set": 6,
      "ubay-english-reading": 3,
      "ubay-english-vocab-grammar": 4,
      "ubay-english-figurative": 4,
      "ubay-english-tenses": 3,
      "ubay-english-productive-tenses": 2,
      "ubay-english-writing": 8
    }),
    topicDifficultyTargets: Object.freeze({
      "ubay-english-reading": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
      "ubay-english-vocab-grammar": Object.freeze({ mudah: 1, sedang: 2, sulit: 1 }),
      "ubay-english-figurative": Object.freeze({ mudah: 1, sedang: 1, sulit: 2 }),
      "ubay-english-tenses": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
      "ubay-english-productive-tenses": Object.freeze({ sedang: 1, sulit: 1 }),
      "ubay-english-writing": Object.freeze({ mudah: 2, sedang: 5, sulit: 1 })
    })
  }),
  "ubay-math-mid-s1-2026": Object.freeze({
    id: "ubay-math-mid-s1-2026",
    profileSlug: "ubay",
    subjectId: "math",
    semester: "1",
    title: "Math Mid Exam S1",
    subtitle: "Grade 7 \xB7 Semester 1 \xB7 2026/2027",
    durationMinutes: 120,
    targetQuestions: 30,
    topicTargets: Object.freeze({
      "ubay-math-divisibility-prime": 2,
      "ubay-math-hcf-lcm": 2,
      "ubay-math-integers": 3,
      "ubay-math-bidmas": 3,
      "ubay-math-powers-roots": 2,
      "ubay-math-fractions": 4,
      "ubay-math-decimals": 2,
      "ubay-math-fdp": 2,
      "ubay-math-percentage-change": 2,
      "ubay-math-simple-interest": 1,
      "ubay-math-ratio-sharing": 2,
      "ubay-math-direct-proportion": 2,
      "ubay-math-significant-figures": 1,
      "ubay-math-money-problems": 2
    }),
    topicDifficultyTargets: Object.freeze({
      "ubay-math-divisibility-prime": Object.freeze({ mudah: 1, sedang: 1 }),
      "ubay-math-hcf-lcm": Object.freeze({ mudah: 1, sedang: 1 }),
      "ubay-math-integers": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
      "ubay-math-bidmas": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
      "ubay-math-powers-roots": Object.freeze({ mudah: 1, sedang: 1 }),
      "ubay-math-fractions": Object.freeze({ mudah: 1, sedang: 2, sulit: 1 }),
      "ubay-math-decimals": Object.freeze({ mudah: 1, sedang: 1 }),
      "ubay-math-fdp": Object.freeze({ mudah: 1, sedang: 1 }),
      "ubay-math-percentage-change": Object.freeze({ sedang: 1, sulit: 1 }),
      "ubay-math-simple-interest": Object.freeze({ sedang: 1 }),
      "ubay-math-ratio-sharing": Object.freeze({ sedang: 1, sulit: 1 }),
      "ubay-math-direct-proportion": Object.freeze({ mudah: 1, sedang: 1 }),
      "ubay-math-significant-figures": Object.freeze({ sedang: 1 }),
      "ubay-math-money-problems": Object.freeze({ sedang: 1, sulit: 1 })
    })
  }),
  "ubay-pancasila-mid-s1-2026": Object.freeze({
    id: "ubay-pancasila-mid-s1-2026",
    profileSlug: "ubay",
    subjectId: "pancasila",
    semester: "1",
    title: "Pancasila Mid Exam S1",
    subtitle: "Grade 7 \xB7 Semester 1 \xB7 2026/2027",
    durationMinutes: 90,
    targetQuestions: 30,
    topicTargets: Object.freeze({
      "ubay-pancasila-bpupki": 4,
      "ubay-pancasila-panitia-sembilan": 4,
      "ubay-pancasila-ppki": 4,
      "ubay-pancasila-timeline": 3,
      "ubay-pancasila-foundation": 3,
      "ubay-pancasila-tolerance": 3,
      "ubay-pancasila-unity": 3,
      "ubay-pancasila-deliberation": 3,
      "ubay-pancasila-cyberbullying": 2,
      "ubay-pancasila-creative": 1
    }),
    topicDifficultyTargets: Object.freeze({
      "ubay-pancasila-bpupki": Object.freeze({ mudah: 1, sedang: 2, sulit: 1 }),
      "ubay-pancasila-panitia-sembilan": Object.freeze({ mudah: 1, sedang: 2, sulit: 1 }),
      "ubay-pancasila-ppki": Object.freeze({ mudah: 1, sedang: 2, sulit: 1 }),
      "ubay-pancasila-timeline": Object.freeze({ mudah: 2, sedang: 1 }),
      "ubay-pancasila-foundation": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
      "ubay-pancasila-tolerance": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
      "ubay-pancasila-unity": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
      "ubay-pancasila-deliberation": Object.freeze({ sedang: 2, sulit: 1 }),
      "ubay-pancasila-cyberbullying": Object.freeze({ sedang: 2 }),
      "ubay-pancasila-creative": Object.freeze({ sedang: 1 })
    })
  }),
  "ubay-bahasa-indonesia-mid-s1-2026": Object.freeze({
    id: "ubay-bahasa-indonesia-mid-s1-2026",
    profileSlug: "ubay",
    subjectId: "bahasa-indonesia",
    semester: "1",
    title: "Bahasa Indonesia Mid Exam S1",
    subtitle: "Grade 7 \xB7 Semester 1 \xB7 2026/2027",
    durationMinutes: 90,
    targetQuestions: 30,
    topicTargets: Object.freeze({
      "ubay-bi-desc-concept": 2,
      "ubay-bi-desc-info": 3,
      "ubay-bi-desc-concrete": 3,
      "ubay-bi-desc-detail": 3,
      "ubay-bi-desc-personification": 2,
      "ubay-bi-desc-address": 1,
      "ubay-bi-desc-morphology": 3,
      "ubay-bi-proc-structure": 4,
      "ubay-bi-proc-order": 3,
      "ubay-bi-proc-invitation": 2,
      "ubay-bi-proc-adverb": 2,
      "ubay-bi-integrative": 2
    }),
    topicDifficultyTargets: Object.freeze({
      "ubay-bi-desc-concept": Object.freeze({ sedang: 2 }),
      "ubay-bi-desc-info": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
      "ubay-bi-desc-concrete": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
      "ubay-bi-desc-detail": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
      "ubay-bi-desc-personification": Object.freeze({ sedang: 1, sulit: 1 }),
      "ubay-bi-desc-address": Object.freeze({ sedang: 1 }),
      "ubay-bi-desc-morphology": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
      "ubay-bi-proc-structure": Object.freeze({ mudah: 1, sedang: 2, sulit: 1 }),
      "ubay-bi-proc-order": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
      "ubay-bi-proc-invitation": Object.freeze({ mudah: 1, sedang: 1 }),
      "ubay-bi-proc-adverb": Object.freeze({ sedang: 2 }),
      "ubay-bi-integrative": Object.freeze({ mudah: 1, sedang: 1 })
    })
  })
});
var TOPIC_ALIASES = Object.freeze({
  "ubay-english-reading-set": ["reading set"],
  "ubay-english-reading": [
    "reading main idea",
    "reading inference",
    "reading evidence",
    "reading writer's purpose",
    "reading language effect",
    "reading character response",
    "reading detail",
    "reading sequence",
    "reading writer's choice",
    "reading cause and effect"
  ],
  "ubay-english-vocab-grammar": [
    "vocabulary & grammar vocabulary in context",
    "vocabulary & grammar synonym",
    "vocabulary & grammar punctuation",
    "vocabulary & grammar semicolon",
    "vocabulary & grammar standard english",
    "vocabulary & grammar sentence structure",
    "vocabulary & grammar independent clause",
    "vocabulary & grammar adverb",
    "vocabulary & grammar apostrophe",
    "vocabulary & grammar paraphrase",
    "vocabulary & grammar clause reasoning",
    "vocabulary & grammar editing"
  ],
  "ubay-english-figurative": [
    "figurative language metaphor",
    "figurative language simile",
    "figurative language personification",
    "figurative language hyperbole",
    "figurative language onomatopoeia",
    "figurative language alliteration",
    "figurative language idiom",
    "figurative language metaphor vs hyperbole",
    "figurative language effect",
    "figurative language interpretation",
    "figurative language distinguishing devices",
    "figurative language writer's choice"
  ],
  "ubay-english-productive-tenses": ["grammar controlled production", "grammar productive tense"],
  "ubay-english-tenses": [
    "grammar present simple",
    "grammar past simple",
    "grammar present vs past",
    "grammar error correction",
    "grammar verb form",
    "grammar meaning and tense",
    "grammar context",
    "grammar editing in context",
    "grammar tense consistency"
  ],
  "ubay-english-writing": [
    "writing task fulfilment",
    "writing topic sentence",
    "writing supporting detail",
    "writing linking words",
    "writing conclusion",
    "writing paragraph organisation",
    "writing relevance",
    "writing audience and tone",
    "writing cohesion",
    "writing supporting reasoning",
    "writing avoiding repetition",
    "writing logical development",
    "writing editing for clarity",
    "writing evidence and explanation"
  ],
  "ubay-math-divisibility-prime": ["number properties divisibility & prime factors"],
  "ubay-math-hcf-lcm": ["number properties hcf & lcm"],
  "ubay-math-integers": ["integers positive & negative integers"],
  "ubay-math-bidmas": ["arithmetic rules bidmas"],
  "ubay-math-powers-roots": ["powers & roots"],
  "ubay-math-fractions": ["fractions fraction operations"],
  "ubay-math-decimals": ["decimals decimal calculations"],
  "ubay-math-fdp": ["percentages fdp conversions"],
  "ubay-math-percentage-change": ["percentages percentage changes"],
  "ubay-math-simple-interest": ["percentages simple interest"],
  "ubay-math-ratio-sharing": ["ratio & proportion ratio sharing"],
  "ubay-math-direct-proportion": ["ratio & proportion direct proportion"],
  "ubay-math-significant-figures": ["rounding & estimation significant figures"],
  "ubay-math-money-problems": ["rounding & estimation money & real life problems"],
  "ubay-pancasila-bpupki": ["sejarah lahirnya pancasila bpupki & peran tokoh pendiri bangsa"],
  "ubay-pancasila-panitia-sembilan": ["sejarah lahirnya pancasila hari lahir pancasila & panitia sembilan"],
  "ubay-pancasila-ppki": ["sejarah lahirnya pancasila perubahan sila pertama & penetapan resmi ppki"],
  "ubay-pancasila-timeline": ["sejarah lahirnya pancasila timeline sejarah lahirnya pancasila"],
  "ubay-pancasila-foundation": ["dasar pancasila bunyi, lambang & fungsi"],
  "ubay-pancasila-tolerance": ["penerapan nilai nilai pancasila toleransi beragama & kemanusiaan"],
  "ubay-pancasila-unity": ["penerapan nilai nilai pancasila persatuan, gotong royong & keadilan sosial"],
  "ubay-pancasila-deliberation": ["penerapan nilai nilai pancasila musyawarah & demokrasi"],
  "ubay-pancasila-cyberbullying": ["studi kasus penyelesaian konflik & cyberbullying di media sosial"],
  "ubay-pancasila-creative": ["studi kasus menyajikan nilai pancasila secara kreatif & sikap toleransi"],
  "ubay-bi-desc-concept": ["teks deskripsi pengertian, tujuan & ciri"],
  "ubay-bi-desc-info": ["teks deskripsi informasi & objek"],
  "ubay-bi-desc-concrete": ["teks deskripsi kata konkret & pancaindra"],
  "ubay-bi-desc-detail": ["teks deskripsi kalimat perincian & kepaduan"],
  "ubay-bi-desc-personification": ["teks deskripsi majas personifikasi"],
  "ubay-bi-desc-address": ["teks deskripsi kata sapaan"],
  "ubay-bi-desc-morphology": ["teks deskripsi imbuhan men & peluluhan"],
  "ubay-bi-proc-structure": ["teks prosedur informasi, tujuan & struktur"],
  "ubay-bi-proc-order": ["teks prosedur urutan langkah & kejelasan"],
  "ubay-bi-proc-invitation": ["teks prosedur kalimat ajakan & larangan"],
  "ubay-bi-proc-adverb": ["teks prosedur inversi & adverbia"],
  "ubay-bi-integrative": ["integratif deskripsi vs prosedur"],
  "math-extension-mental-3digit": ["extension (s) 3-digit mental calculation", "extension s 3 digit mental calculation"],
  "math-extension-algorithm-3digit": ["extension (s) 3-digit algorithm", "extension s 3 digit algorithm"],
  "math-extension-number-words": ["extension (s) number words to 1000", "extension s number words to 1000"],
  "math-mental-subtraction": ["n2.2d mental subtraction", "mental subtraction"],
  "math-number-words": ["n2.1d number words", "number words"],
  "math-add-three": ["n2.2e add three 1-digit numbers", "add three 1-digit numbers", "add three 1 digit numbers"],
  "math-number-line": ["n2.1b number line and zero", "number line and zero", "number line"],
  "math-compare-order": ["n2.1f compare and order", "compare and order"],
  "math-statements": ["n2.2f mathematical statements", "mathematical statements"],
  "math-place-value": ["n2.1e place value and expanded form", "place value and expanded form"],
  "math-mental-addition": ["n2.2c mental addition", "mental addition"],
  "math-rounding": ["n2.1g rounding to nearest 10", "rounding to nearest 10"],
  "math-number-bonds": ["n2.2a number bonds to 20", "number bonds to 20"],
  "math-ordinal": ["n2.1h ordinal numbers", "ordinal numbers"],
  "math-patterns": ["n2.1c number patterns", "number patterns"],
  "identifying-animals": ["identifying animals", "animal identification"],
  "colour-vocabulary": ["colour vocabulary", "vocabulary colours", "vocabulary (colours)", "color vocabulary"],
  "reading-place": ["reading comprehension place", "reading comprehension (place)", "setting details", "setting"],
  "main-idea": ["reading comprehension main idea", "reading comprehension (main idea)", "main idea"],
  "animal-behaviour": ["animal behaviour", "animal behavior"],
  feelings: ["feelings", "character feelings"],
  prediction: ["prediction"],
  punctuation: ["punctuation", "full stops", "full stop"],
  sequence: ["sequence of events", "sequence"],
  "vocabulary-context": ["vocabulary meaning", "vocabulary naming", "vocabulary (naming)", "vocabulary in context"],
  nouns: ["grammar nouns", "grammar (nouns)", "nouns"],
  "reading-counting": ["reading comprehension counting", "reading comprehension (counting)", "counting"],
  "reading-detail": ["reading comprehension detail", "reading comprehension (detail)", "detail recognition"],
  "text-evidence": ["text evidence", "evidence from text"],
  "sentence-structure": ["grammar sentence structure", "grammar (sentence structure)", "sentence structure"],
  alphabet: ["alphabet", "uppercase lowercase", "lowercase letters"],
  writing: ["writing", "picture writing", "descriptive writing"],
  "character-identification": ["character identification", "main character"],
  verbs: ["grammar verbs", "grammar (verbs)", "grammar verbs in context", "grammar (verbs in context)", "verbs"],
  "reading-reasoning": ["reading comprehension reasoning", "reading comprehension (reasoning)", "reasoning"]
});
function getExamBlueprint(profileSlug, subjectId, requestedId = "") {
  const requested = String(requestedId || "").trim();
  const candidates = Object.values(BLUEPRINTS).filter((blueprint2) => blueprint2.profileSlug === profileSlug && blueprint2.subjectId === subjectId);
  const blueprint = requested ? BLUEPRINTS[requested] : candidates[0];
  if (!blueprint || blueprint.profileSlug !== profileSlug || blueprint.subjectId !== subjectId) {
    throw new HttpError(404, "EXAM_BLUEPRINT_NOT_FOUND", "Simulasi ujian belum tersedia untuk pelajaran ini.");
  }
  return blueprint;
}
function publicExamBlueprint(blueprint) {
  return {
    id: blueprint.id,
    title: blueprint.title,
    subtitle: blueprint.subtitle,
    semester: Number(blueprint.semester),
    durationMinutes: blueprint.durationMinutes,
    targetQuestions: blueprint.targetQuestions
  };
}

// backend/src/exam-blueprints.js
var GLOBAL_BLUEPRINT = Object.freeze({
  id: "ubay-global-citizenship-mid-s1-2026",
  profileSlug: "ubay",
  subjectId: "global-citizenship",
  semester: "1",
  title: "Global Citizenship Mid Exam S1",
  subtitle: "Grade 7 \xB7 Semester 1 \xB7 2026/2027",
  durationMinutes: 90,
  targetQuestions: 30,
  topicTargets: Object.freeze({
    "ubay-gc-social-justice": 2,
    "ubay-gc-types-justice": 2,
    "ubay-gc-case-analysis": 3,
    "ubay-gc-human-rights": 2,
    "ubay-gc-wealth-poverty": 2,
    "ubay-gc-types-poverty": 3,
    "ubay-gc-causes-effects": 4,
    "ubay-gc-poverty-cycle": 2,
    "ubay-gc-equal-opportunity": 3,
    "ubay-gc-equity": 3,
    "ubay-gc-barriers-support": 2,
    "ubay-gc-policy": 2
  }),
  topicDifficultyTargets: Object.freeze({
    "ubay-gc-social-justice": Object.freeze({ mudah: 1, sedang: 1 }),
    "ubay-gc-types-justice": Object.freeze({ mudah: 1, sedang: 1 }),
    "ubay-gc-case-analysis": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
    "ubay-gc-human-rights": Object.freeze({ sedang: 1, sulit: 1 }),
    "ubay-gc-wealth-poverty": Object.freeze({ sedang: 2 }),
    "ubay-gc-types-poverty": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
    "ubay-gc-causes-effects": Object.freeze({ mudah: 1, sedang: 2, sulit: 1 }),
    "ubay-gc-poverty-cycle": Object.freeze({ sedang: 1, sulit: 1 }),
    "ubay-gc-equal-opportunity": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
    "ubay-gc-equity": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
    "ubay-gc-barriers-support": Object.freeze({ mudah: 1, sedang: 1 }),
    "ubay-gc-policy": Object.freeze({ sedang: 2 })
  })
});
var SCIENCE_BLUEPRINT = Object.freeze({
  id: "ubay-science-mid-s1-2026",
  profileSlug: "ubay",
  subjectId: "science",
  semester: "1",
  title: "Science Mid Exam S1",
  subtitle: "Grade 7 \xB7 Semester 1 \xB7 2026/2027",
  durationMinutes: 120,
  targetQuestions: 30,
  visualTarget: 7,
  topicTargets: Object.freeze({
    "ubay-science-life-organisation": 2,
    "ubay-science-cells": 3,
    "ubay-science-microscope": 2,
    "ubay-science-organ-systems": 1,
    "ubay-science-plants": 3,
    "ubay-science-skeleton-muscles": 4,
    "ubay-science-ecology": 3,
    "ubay-science-particles": 3,
    "ubay-science-separation": 4,
    "ubay-science-hazards-acids": 2,
    "ubay-science-metals": 3
  }),
  topicDifficultyTargets: Object.freeze({
    "ubay-science-life-organisation": Object.freeze({ sedang: 2 }),
    "ubay-science-cells": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
    "ubay-science-microscope": Object.freeze({ mudah: 1, sedang: 1 }),
    "ubay-science-organ-systems": Object.freeze({ sedang: 1 }),
    "ubay-science-plants": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
    "ubay-science-skeleton-muscles": Object.freeze({ mudah: 1, sedang: 2, sulit: 1 }),
    "ubay-science-ecology": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
    "ubay-science-particles": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
    "ubay-science-separation": Object.freeze({ mudah: 1, sedang: 2, sulit: 1 }),
    "ubay-science-hazards-acids": Object.freeze({ mudah: 1, sedang: 1 }),
    "ubay-science-metals": Object.freeze({ sedang: 2, sulit: 1 })
  })
});
var INFORMATIKA_BLUEPRINT = Object.freeze({
  id: "ubay-informatika-mid-s1-2026",
  profileSlug: "ubay",
  subjectId: "informatika",
  semester: "1",
  title: "Informatika Mid Exam S1",
  subtitle: "Grade 7 \xB7 Semester 1 \xB7 2026/2027",
  durationMinutes: 90,
  targetQuestions: 30,
  topicTargets: Object.freeze({
    "ubay-inf-ct-concept": 2,
    "ubay-inf-ct-pillars": 3,
    "ubay-inf-ct-application": 2,
    "ubay-inf-algorithm": 3,
    "ubay-inf-gui": 2,
    "ubay-inf-system": 4,
    "ubay-inf-data-code": 2,
    "ubay-inf-file": 3,
    "ubay-inf-network": 3,
    "ubay-inf-security": 2,
    "ubay-inf-search": 2,
    "ubay-inf-email": 2
  }),
  topicDifficultyTargets: Object.freeze({
    "ubay-inf-ct-concept": Object.freeze({ mudah: 1, sedang: 1 }),
    "ubay-inf-ct-pillars": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
    "ubay-inf-ct-application": Object.freeze({ sedang: 1, sulit: 1 }),
    "ubay-inf-algorithm": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
    "ubay-inf-gui": Object.freeze({ mudah: 1, sedang: 1 }),
    "ubay-inf-system": Object.freeze({ mudah: 1, sedang: 2, sulit: 1 }),
    "ubay-inf-data-code": Object.freeze({ sedang: 1, sulit: 1 }),
    "ubay-inf-file": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
    "ubay-inf-network": Object.freeze({ mudah: 1, sedang: 2 }),
    "ubay-inf-security": Object.freeze({ sedang: 1, sulit: 1 }),
    "ubay-inf-search": Object.freeze({ sedang: 2 }),
    "ubay-inf-email": Object.freeze({ mudah: 1, sedang: 1 })
  })
});
var PAI_BLUEPRINT = Object.freeze({
  id: "ubay-pai-mid-s1-2026",
  profileSlug: "ubay",
  subjectId: "pai",
  semester: "1",
  title: "PAI Mid Exam S1",
  subtitle: "Grade 7 \xB7 Semester 1 \xB7 2026/2027",
  durationMinutes: 90,
  targetQuestions: 30,
  topicTargets: Object.freeze({
    "ubay-pai-quran-function": 3,
    "ubay-pai-sunnah-hadith": 3,
    "ubay-pai-hadith-function": 4,
    "ubay-pai-ulil-amri": 4,
    "ubay-pai-practice-faith": 3,
    "ubay-pai-qamariyyah": 4,
    "ubay-pai-syamsiyah": 4,
    "ubay-pai-qam-syam": 2,
    "ubay-pai-ra": 3
  }),
  topicDifficultyTargets: Object.freeze({
    "ubay-pai-quran-function": Object.freeze({ mudah: 1, sedang: 2 }),
    "ubay-pai-sunnah-hadith": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
    "ubay-pai-hadith-function": Object.freeze({ mudah: 1, sedang: 2, sulit: 1 }),
    "ubay-pai-ulil-amri": Object.freeze({ mudah: 1, sedang: 2, sulit: 1 }),
    "ubay-pai-practice-faith": Object.freeze({ mudah: 1, sedang: 1, sulit: 1 }),
    "ubay-pai-qamariyyah": Object.freeze({ mudah: 1, sedang: 2, sulit: 1 }),
    "ubay-pai-syamsiyah": Object.freeze({ mudah: 1, sedang: 2, sulit: 1 }),
    "ubay-pai-qam-syam": Object.freeze({ sedang: 1, sulit: 1 }),
    "ubay-pai-ra": Object.freeze({ mudah: 1, sedang: 2 })
  })
});
var CUSTOM_BLUEPRINTS = Object.freeze([GLOBAL_BLUEPRINT, SCIENCE_BLUEPRINT, INFORMATIKA_BLUEPRINT, PAI_BLUEPRINT]);
var TOPIC_ALIASES2 = Object.freeze({
  "ubay-gc-social-justice": ["social justice meaning & fair society"],
  "ubay-gc-types-justice": ["social justice types of justice"],
  "ubay-gc-case-analysis": ["justice & injustice case analysis"],
  "ubay-gc-human-rights": ["human rights discrimination & bias"],
  "ubay-gc-wealth-poverty": ["wealth & poverty core concepts"],
  "ubay-gc-types-poverty": ["wealth & poverty types of poverty"],
  "ubay-gc-causes-effects": ["wealth & poverty causes, effects & life chances"],
  "ubay-gc-poverty-cycle": ["wealth & poverty poverty cycle, marginalisation & stereotypes"],
  "ubay-gc-equal-opportunity": ["equality of opportunity meaning & importance"],
  "ubay-gc-equity": ["equality of opportunity equality, equity & formal/substantive"],
  "ubay-gc-barriers-support": ["equality of opportunity barriers & support"],
  "ubay-gc-policy": ["social justice policy & critical thinking"],
  "ubay-science-life-organisation": ["life processes & levels of organisation"],
  "ubay-science-cells": ["cells & organelles"],
  "ubay-science-microscope": ["microscope & scientific observation"],
  "ubay-science-organ-systems": ["human organ systems"],
  "ubay-science-plants": ["plant structure, function & grouping"],
  "ubay-science-skeleton-muscles": ["human skeleton & antagonistic muscles"],
  "ubay-science-ecology": ["habitats, food chains & biotic/abiotic factors"],
  "ubay-science-particles": ["particles, solutions & suspensions"],
  "ubay-science-separation": ["separation methods"],
  "ubay-science-hazards-acids": ["hazard symbols, acids & alkalis"],
  "ubay-science-metals": ["metals & non-metals"],
  "ubay-inf-ct-concept": ["Berpikir Komputasional \u2014 Konsep & Tujuan"],
  "ubay-inf-ct-pillars": ["Berpikir Komputasional \u2014 Empat Pilar"],
  "ubay-inf-ct-application": ["Berpikir Komputasional \u2014 Penerapan"],
  "ubay-inf-algorithm": ["Algoritma & Optimasi Penjadwalan"],
  "ubay-inf-gui": ["Antarmuka Grafis (GUI)"],
  "ubay-inf-system": ["Sistem Komputer \u2014 Hardware, Software & Cara Kerja"],
  "ubay-inf-data-code": ["Sistem Komputer \u2014 Kodifikasi Data"],
  "ubay-inf-file": ["Manajemen Folder, File & Ekstensi"],
  "ubay-inf-network": ["Jaringan Komputer \u2014 Internet, LAN, Wi-Fi & Bluetooth"],
  "ubay-inf-security": ["Keamanan Data & Enkripsi Dasar"],
  "ubay-inf-search": ["Browser & Search Engine"],
  "ubay-inf-email": ["Surel & Komunikasi Digital"],
  "ubay-pai-quran-function": ["Kedudukan Al-Qur'an \u2014 Fungsi Al-Qur'an"],
  "ubay-pai-sunnah-hadith": ["Sunnah & Hadis \u2014 Pengertian dan Kedudukan"],
  "ubay-pai-hadith-function": ["Hadis terhadap Al-Qur'an \u2014 Fungsi dan Penerapan"],
  "ubay-pai-ulil-amri": ["Ulil Amri & Q.S. An-Nisa' 4:59"],
  "ubay-pai-practice-faith": ["Pengamalan Al-Qur'an & Hadis \u2014 Bukti Keimanan"],
  "ubay-pai-qamariyyah": ["Tajwid \u2014 Alif Lam Qamariyyah"],
  "ubay-pai-syamsiyah": ["Tajwid \u2014 Alif Lam Syamsiyah"],
  "ubay-pai-qam-syam": ["Tajwid \u2014 Qamariyyah vs Syamsiyah"],
  "ubay-pai-ra": ["Tajwid \u2014 Hukum Bacaan Ra'"]
});
function getExamBlueprint2(profileSlug, subjectId, requestedId = "") {
  const requested = String(requestedId || "").trim();
  const custom = CUSTOM_BLUEPRINTS.find((blueprint) => profileSlug === blueprint.profileSlug && subjectId === blueprint.subjectId);
  if (custom) {
    if (requested && requested !== custom.id) {
      throw new HttpError(404, "EXAM_BLUEPRINT_NOT_FOUND", "Simulasi ujian belum tersedia untuk pelajaran ini.");
    }
    return custom;
  }
  return getExamBlueprint(profileSlug, subjectId, requestedId);
}
var publicExamBlueprint2 = publicExamBlueprint;

// backend/src/ubay-informatika-final-assessment.js
var slots = Object.freeze([
  {
    "topic": "Final S1 \u2014 Konsep Berpikir Komputasional",
    "difficulty": "mudah",
    "type": "text",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Konsep Berpikir Komputasional",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Dekomposisi",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Dekomposisi",
    "difficulty": "sedang",
    "type": "text",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Pengenalan Pola",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Pengenalan Pola",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Abstraksi",
    "difficulty": "sedang",
    "type": "text",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Abstraksi",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Algoritma",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Algoritma",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Algoritma",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Debugging",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": false,
    "count": 2
  },
  {
    "topic": "Final S1 \u2014 Debugging",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Scratch Interface",
    "difficulty": "mudah",
    "type": "text",
    "visual": true,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Scratch Interface",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": true,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Scratch Interface",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Scratch Coordinates",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Scratch Coordinates",
    "difficulty": "sedang",
    "type": "text",
    "visual": true,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Sequence",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": true,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Sequence",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "visual": true,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Looping",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "visual": true,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Looping",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Looping",
    "difficulty": "sedang",
    "type": "text",
    "visual": true,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Looping",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Looping",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Conditional",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Conditional",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": true,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Conditional",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "visual": false,
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Conditional",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "visual": true,
    "count": 1
  }
].map(Object.freeze));
var topicTargets = Object.freeze(slots.reduce((out, s) => {
  out[s.topic] = (out[s.topic] || 0) + s.count;
  return out;
}, {}));
var UBAY_INFORMATIKA_FINAL_BLUEPRINT = Object.freeze({
  id: "ubay-informatika-final-s1-2026",
  profileSlug: "ubay",
  subjectId: "informatika",
  semester: "1",
  title: "Informatika Final Exam S1",
  subtitle: "Grade 7 \xB7 Semester 1 \xB7 2026/2027",
  durationMinutes: 90,
  targetQuestions: 30,
  visualTarget: 9,
  topicTargets,
  slots,
  difficultyTargets: Object.freeze({ mudah: 8, sedang: 15, sulit: 7 }),
  typeTargets: Object.freeze({ "multiple-choice": 24, text: 6 })
});
function getUbayInformatikaFinalBlueprint(requestedId = "") {
  if (requestedId && requestedId !== UBAY_INFORMATIKA_FINAL_BLUEPRINT.id) {
    throw new HttpError(404, "EXAM_BLUEPRINT_NOT_FOUND", "Blueprint Informatika Final belum tersedia.");
  }
  return UBAY_INFORMATIKA_FINAL_BLUEPRINT;
}

// backend/src/ubay-pancasila-final-assessment.js
var slots2 = Object.freeze([
  {
    "topic": "Final S1 \u2014 BPUPK dan Perannya",
    "difficulty": "mudah",
    "type": "text",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 BPUPK dan Perannya",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 BPUPK dan Perannya",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Tokoh dan Usulan Dasar Negara",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Tokoh dan Usulan Dasar Negara",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Tokoh dan Usulan Dasar Negara",
    "difficulty": "sedang",
    "type": "text",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Nilai dan Sila Pancasila",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Nilai dan Sila Pancasila",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 2
  },
  {
    "topic": "Final S1 \u2014 Nilai dan Sila Pancasila",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Pengertian, Jenis dan Fungsi Norma",
    "difficulty": "mudah",
    "type": "text",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Pengertian, Jenis dan Fungsi Norma",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Pengertian, Jenis dan Fungsi Norma",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Penerapan dan Pelanggaran Norma",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 2
  },
  {
    "topic": "Final S1 \u2014 Penerapan dan Pelanggaran Norma",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Bhinneka Tunggal Ika",
    "difficulty": "mudah",
    "type": "text",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Bhinneka Tunggal Ika",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Suku, Budaya dan Faktor Keberagaman",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Suku, Budaya dan Faktor Keberagaman",
    "difficulty": "sedang",
    "type": "text",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Suku, Budaya dan Faktor Keberagaman",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Toleransi dan Persatuan",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Toleransi dan Persatuan",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Unsur Negara",
    "difficulty": "mudah",
    "type": "text",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Unsur Negara",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 2
  },
  {
    "topic": "Final S1 \u2014 Wilayah dan Bentuk NKRI",
    "difficulty": "mudah",
    "type": "multiple-choice",
    "count": 1
  },
  {
    "topic": "Final S1 \u2014 Wilayah dan Bentuk NKRI",
    "difficulty": "sedang",
    "type": "multiple-choice",
    "count": 2
  },
  {
    "topic": "Final S1 \u2014 Wilayah dan Bentuk NKRI",
    "difficulty": "sulit",
    "type": "multiple-choice",
    "count": 1
  }
].map(Object.freeze));
var topicTargets2 = Object.freeze(slots2.reduce((out, s) => {
  out[s.topic] = (out[s.topic] || 0) + s.count;
  return out;
}, {}));
var UBAY_PANCASILA_FINAL_BLUEPRINT = Object.freeze({
  id: "ubay-pancasila-final-s1-2026",
  profileSlug: "ubay",
  subjectId: "pancasila",
  semester: "1",
  title: "Pancasila Final Exam S1",
  subtitle: "Grade 7 \xB7 Semester 1 \xB7 2026/2027",
  durationMinutes: 90,
  targetQuestions: 30,
  topicTargets: topicTargets2,
  slots: slots2,
  difficultyTargets: Object.freeze({ mudah: 8, sedang: 15, sulit: 7 }),
  typeTargets: Object.freeze({ "multiple-choice": 24, text: 6 })
});
function getUbayPancasilaFinalBlueprint(requestedId = "") {
  if (requestedId && requestedId !== UBAY_PANCASILA_FINAL_BLUEPRINT.id) {
    throw new HttpError(404, "EXAM_BLUEPRINT_NOT_FOUND", "Blueprint Pancasila Final belum tersedia.");
  }
  return UBAY_PANCASILA_FINAL_BLUEPRINT;
}

// backend/src/ubay-science-final-assessment.js
var quotas = Object.freeze({
  "Plant Adaptations": Object.freeze({ mudah: 2, sedang: 3, sulit: 1 }),
  "Muscles & Joints": Object.freeze({ mudah: 2, sedang: 3, sulit: 1 }),
  "Food Chains & Webs": Object.freeze({ mudah: 1, sedang: 3, sulit: 2 }),
  "Matter & Pressure": Object.freeze({ mudah: 2, sedang: 3, sulit: 2 }),
  "Energy": Object.freeze({ mudah: 1, sedang: 3, sulit: 1 })
});
var UBAY_SCIENCE_FINAL_BLUEPRINT = Object.freeze({
  id: "ubay-science-final-s1-2026",
  profileSlug: "ubay",
  subjectId: "science",
  semester: "1",
  title: "Science Final Exam S1",
  subtitle: "Grade 7 \xB7 Semester 1 \xB7 2026/2027",
  durationMinutes: 120,
  targetQuestions: 30,
  visualTarget: 7,
  topicTargets: Object.freeze(Object.fromEntries(Object.entries(quotas).map(([topic, mix]) => [topic, Object.values(mix).reduce((a, b) => a + b, 0)]))),
  topicDifficultyTargets: quotas
});
function getUbayScienceFinalBlueprint(requestedId = "") {
  if (requestedId && requestedId !== UBAY_SCIENCE_FINAL_BLUEPRINT.id) {
    throw new HttpError(404, "EXAM_BLUEPRINT_NOT_FOUND", "Science Final Assessment belum tersedia untuk blueprint ini.");
  }
  return UBAY_SCIENCE_FINAL_BLUEPRINT;
}

// backend/src/bian-math-assessment.js
var BIAN_MATH_BLUEPRINT = Object.freeze({
  id: "bian-math-mid-s1-2026",
  profileSlug: "bian",
  subjectId: "math",
  semester: "1",
  title: "Math Assessment S1",
  subtitle: "Grade 2 \xB7 Semester 1 \xB7 2026/2027",
  durationMinutes: 90,
  targetQuestions: 30,
  typeTargets: Object.freeze({
    "multiple-choice": 12,
    text: 18
  }),
  difficultyTargets: Object.freeze({
    mudah: 14,
    sedang: 13,
    sulit: 3
  }),
  visualTarget: 4,
  topicTargets: Object.freeze({
    "bian-math-number-sense-place-value": 7,
    "bian-math-patterns-number-line": 4,
    "bian-math-compare-order": 4,
    "bian-math-mental-operations-difference": 5,
    "bian-math-number-bonds-bar-model": 3,
    "bian-math-rounding-odd-even": 3,
    "bian-math-word-problems-money": 3,
    "bian-math-ordinal": 1
  })
});
var TOPIC_ALIASES3 = Object.freeze({
  "bian-math-number-sense-place-value": "Number Sense, Number Words & Place Value",
  "bian-math-patterns-number-line": "Number Patterns & Number Line",
  "bian-math-compare-order": "Compare & Order",
  "bian-math-mental-operations-difference": "Mental Addition, Subtraction & Difference",
  "bian-math-number-bonds-bar-model": "Number Bonds, Bar Model & Number Facts",
  "bian-math-rounding-odd-even": "Rounding, Odd & Even",
  "bian-math-word-problems-money": "Word Problems, Money & Application",
  "bian-math-ordinal": "Ordinal Numbers"
});
function getBianMathBlueprint(requestedId = "") {
  const requested = String(requestedId || "").trim();
  if (requested && requested !== BIAN_MATH_BLUEPRINT.id) {
    throw new HttpError(404, "EXAM_BLUEPRINT_NOT_FOUND", "Assessment Math belum tersedia untuk blueprint ini.");
  }
  return BIAN_MATH_BLUEPRINT;
}

// backend/src/bian-science-final-assessment.js
var BIAN_SCIENCE_FINAL_BLUEPRINT = Object.freeze({
  id: "bian-science-final-s1-2026",
  profileSlug: "bian",
  subjectId: "science",
  semester: "1",
  title: "Science Final Exam S1",
  subtitle: "Grade 2 \xB7 Semester 1 \xB7 2026/2027",
  durationMinutes: 60,
  targetQuestions: 44,
  topicTargets: Object.freeze({
    "Staying Alive, Health and Medicine": 4,
    "Food and Diet": 5,
    "Keeping Food Safe": 3,
    "Animals and Their Offspring": 2,
    "Food Chains": 5,
    "Materials and Their Properties": 12,
    "Habitats and Microhabitats": 5,
    "Adaptations": 5,
    "Plants and Their Needs": 2,
    "Recycling": 1
  }),
  difficultyTargets: Object.freeze({ mudah: 30, sedang: 14 }),
  typeTargets: Object.freeze({ "multiple-choice": 36, text: 8 }),
  visualTarget: 26
});
function getBianScienceFinalBlueprint(requestedId = "") {
  if (requestedId && requestedId !== BIAN_SCIENCE_FINAL_BLUEPRINT.id)
    throw new HttpError(404, "EXAM_BLUEPRINT_NOT_FOUND", "Final Assessment Science belum tersedia untuk blueprint ini.");
  return BIAN_SCIENCE_FINAL_BLUEPRINT;
}

// backend/src/bian-science-assessment.js
var BIAN_SCIENCE_BLUEPRINT = Object.freeze({
  id: "bian-science-mid-s1-2026",
  profileSlug: "bian",
  subjectId: "science",
  semester: "1",
  title: "Science Assessment S1",
  subtitle: "Grade 2 \xB7 Semester 1 \xB7 2026/2027",
  durationMinutes: 60,
  targetQuestions: 44,
  typeTargets: Object.freeze({
    "multiple-choice": 37,
    text: 6,
    "open-response": 1
  }),
  difficultyTargets: Object.freeze({
    mudah: 26,
    sedang: 13,
    sulit: 5
  }),
  visualTarget: 19,
  topicTargets: Object.freeze({
    "science-exercise-health": 3,
    "science-food-groups": 8,
    "science-different-diets": 2,
    "science-medicines-safety": 8,
    "science-hygiene": 5,
    "science-food-water-survival": 3,
    "science-parental-care": 6,
    "science-balanced-diet": 1,
    "science-habitat-features": 1,
    "science-habitats": 4,
    "science-microhabitats": 2,
    "science-habitat-integrated": 1
  })
});
var TOPIC_ALIASES4 = Object.freeze({
  "science-exercise-health": "B2.1E Exercise and Health",
  "science-food-groups": "B2.1D Food Groups and Classification",
  "science-different-diets": "B2.1B Different Diets",
  "science-medicines-safety": "B2.1H Medicines and Safety",
  "science-hygiene": "B2.1G Personal and Food Hygiene",
  "science-food-water-survival": "B2.1A Food and Water for Survival",
  "science-parental-care": "B2.1F Parental Care for Offspring",
  "science-balanced-diet": "B2.1C Balanced Diet",
  "science-habitat-features": "B2.2C Habitat Features",
  "science-habitats": "B2.2A Habitats",
  "science-microhabitats": "B2.2B Microhabitats",
  "science-habitat-integrated": "B2.2A+B2.2C Habitat and Survival Features"
});
function getBianScienceBlueprint(requestedId = "") {
  const requested = String(requestedId || "").trim();
  if (requested && requested !== BIAN_SCIENCE_BLUEPRINT.id) {
    throw new HttpError(404, "EXAM_BLUEPRINT_NOT_FOUND", "Assessment Science belum tersedia untuk blueprint ini.");
  }
  return BIAN_SCIENCE_BLUEPRINT;
}

// backend/src/bian-bahasa-indonesia-final-assessment.js
var BIAN_BAHASA_INDONESIA_FINAL_BLUEPRINT = Object.freeze({
  id: "bian-bahasa-indonesia-final-s1-2026",
  profileSlug: "bian",
  subjectId: "bahasa-indonesia",
  semester: "1",
  title: "Bahasa Indonesia Final Exam S1",
  subtitle: "Grade 2 \xB7 Semester 1 \xB7 2026/2027",
  durationMinutes: 60,
  targetQuestions: 30,
  topicTargets: Object.freeze({
    "Pemahaman Isi Teks": 3,
    "Makna Kosakata": 1,
    "Pesan Cerita": 1,
    "Kalimat Perintah": 3,
    "Kata Depan di dan Awalan di-": 4,
    "Kata Tanya": 4,
    "Huruf Kapital dan Tanda Baca": 3,
    "Kalimat Aktif dan Pasif": 3,
    "Antonim": 1,
    "Latar dan Judul Cerita": 3,
    "Menulis Kalimat Berdasarkan Gambar": 3,
    "Kalimat Berpola SPO": 1
  }),
  typeTargets: Object.freeze({ "multiple-choice": 20, text: 5, "open-response": 5 }),
  difficultyTargets: Object.freeze({ mudah: 18, sedang: 9, sulit: 3 })
});
function getBianBahasaIndonesiaFinalBlueprint(requestedId = "") {
  if (requestedId && requestedId !== BIAN_BAHASA_INDONESIA_FINAL_BLUEPRINT.id)
    throw new HttpError(404, "EXAM_BLUEPRINT_NOT_FOUND", "Final Bahasa Indonesia belum tersedia untuk blueprint ini.");
  return BIAN_BAHASA_INDONESIA_FINAL_BLUEPRINT;
}

// backend/src/bian-bahasa-indonesia-assessment.js
var BIAN_BAHASA_INDONESIA_BLUEPRINT = Object.freeze({
  id: "bian-bahasa-indonesia-mid-s1-2026",
  profileSlug: "bian",
  subjectId: "bahasa-indonesia",
  semester: "1",
  title: "Bahasa Indonesia Assessment S1",
  subtitle: "Grade 2 \xB7 Semester 1 \xB7 2026/2027",
  durationMinutes: 90,
  targetQuestions: 34,
  typeTargets: Object.freeze({
    "multiple-choice": 26,
    text: 6,
    "open-response": 2
  }),
  difficultyTargets: Object.freeze({
    mudah: 20,
    sedang: 11,
    sulit: 3
  }),
  topicTargets: Object.freeze({
    "bian-bi-feeling-situation": 1,
    "bian-bi-feeling-cause": 1,
    "bian-bi-info-who": 1,
    "bian-bi-info-what": 1,
    "bian-bi-info-where": 1,
    "bian-bi-info-when": 1,
    "bian-bi-sequence": 1,
    "bian-bi-story-cause": 1,
    "bian-bi-retell": 1,
    "bian-bi-vocab-context": 1,
    "bian-bi-vocab-meaning": 1,
    "bian-bi-vocab-use": 1,
    "bian-bi-capital-start": 1,
    "bian-bi-capital-name": 1,
    "bian-bi-period": 1,
    "bian-bi-question-mark": 1,
    "bian-bi-exclamation": 1,
    "bian-bi-comma-list": 1,
    "bian-bi-spacing": 1,
    "bian-bi-subject": 1,
    "bian-bi-predicate": 1,
    "bian-bi-object": 1,
    "bian-bi-adverbial": 1,
    "bian-bi-spo": 1,
    "bian-bi-spok": 1,
    "bian-bi-di-preposition": 1,
    "bian-bi-di-prefix": 1,
    "bian-bi-di-fix": 1,
    "bian-bi-imperative-identify": 1,
    "bian-bi-prohibition": 1,
    "bian-bi-imperative-complete": 1,
    "bian-bi-safety-situation": 1,
    "bian-bi-safety-application": 1,
    "bian-bi-imperative-write": 1
  })
});
var TOPIC_ALIASES5 = Object.freeze({
  "bian-bi-feeling-situation": "Mengenal Perasaan dari Situasi",
  "bian-bi-feeling-cause": "Penyebab Perasaan",
  "bian-bi-info-who": "Informasi Eksplisit: Siapa",
  "bian-bi-info-what": "Informasi Eksplisit: Apa",
  "bian-bi-info-where": "Informasi Eksplisit: Di Mana",
  "bian-bi-info-when": "Informasi Eksplisit: Kapan",
  "bian-bi-sequence": "Urutan Kejadian",
  "bian-bi-story-cause": "Sebab-Akibat dalam Cerita",
  "bian-bi-retell": "Menceritakan Kembali Singkat",
  "bian-bi-vocab-context": "Kosakata dari Konteks",
  "bian-bi-vocab-meaning": "Arti Kosakata",
  "bian-bi-vocab-use": "Menggunakan Kosakata",
  "bian-bi-capital-start": "Huruf Kapital Awal Kalimat",
  "bian-bi-capital-name": "Huruf Kapital Nama Orang",
  "bian-bi-period": "Tanda Titik",
  "bian-bi-question-mark": "Tanda Tanya",
  "bian-bi-exclamation": "Tanda Seru",
  "bian-bi-comma-list": "Tanda Koma dalam Pemerincian",
  "bian-bi-spacing": "Spasi Antar Kata",
  "bian-bi-subject": "Mengenal Subjek",
  "bian-bi-predicate": "Mengenal Predikat",
  "bian-bi-object": "Mengenal Objek",
  "bian-bi-adverbial": "Mengenal Keterangan",
  "bian-bi-spo": "Kalimat Berpola SPO",
  "bian-bi-spok": "Kalimat Berpola SPOK",
  "bian-bi-di-preposition": "di sebagai Kata Depan",
  "bian-bi-di-prefix": "di- sebagai Awalan",
  "bian-bi-di-fix": "Memperbaiki Penulisan di dan di-",
  "bian-bi-imperative-identify": "Mengidentifikasi Kalimat Perintah",
  "bian-bi-prohibition": "Mengenal Kalimat Larangan",
  "bian-bi-imperative-complete": "Melengkapi Kalimat Perintah",
  "bian-bi-safety-situation": "Keselamatan dalam Situasi Sehari-hari",
  "bian-bi-safety-application": "Menerapkan Aturan Keselamatan",
  "bian-bi-imperative-write": "Menulis Kalimat Perintah"
});
function getBianBahasaIndonesiaBlueprint(requestedId = "") {
  const requested = String(requestedId || "").trim();
  if (requested && requested !== BIAN_BAHASA_INDONESIA_BLUEPRINT.id) {
    throw new HttpError(404, "EXAM_BLUEPRINT_NOT_FOUND", "Assessment Bahasa Indonesia belum tersedia untuk blueprint ini.");
  }
  return BIAN_BAHASA_INDONESIA_BLUEPRINT;
}

// backend/src/bian-pancasila-final-assessment.js
var BIAN_PANCASILA_FINAL_BLUEPRINT = Object.freeze({
  id: "bian-pancasila-final-s1-2026",
  profileSlug: "bian",
  subjectId: "pancasila",
  semester: "1",
  title: "Pancasila Final Exam S1",
  subtitle: "Grade 2 \xB7 Semester 1 \xB7 2026/2027",
  durationMinutes: 60,
  targetQuestions: 30,
  topicTargets: Object.freeze({
    "Aturan di Lingkungan Keluarga": 4,
    "Lambang, Simbol, dan Bunyi Pancasila": 7,
    "Penerapan Nilai Pancasila": 4,
    "Tokoh Perumus Pancasila": 4,
    "Identitas Diri, Hobi, dan Ciri Fisik": 3,
    "Menghargai Keberagaman": 3,
    "Agama dan Tempat Ibadah": 5
  }),
  typeTargets: Object.freeze({ "multiple-choice": 20, text: 6, "open-response": 4 }),
  difficultyTargets: Object.freeze({ mudah: 18, sedang: 9, sulit: 3 })
});
function getBianPancasilaFinalBlueprint(requestedId = "") {
  if (requestedId && requestedId !== BIAN_PANCASILA_FINAL_BLUEPRINT.id)
    throw new HttpError(404, "EXAM_BLUEPRINT_NOT_FOUND", "Final Pancasila belum tersedia untuk blueprint ini.");
  return BIAN_PANCASILA_FINAL_BLUEPRINT;
}

// backend/src/bian-pancasila-assessment.js
var BIAN_PANCASILA_BLUEPRINT = Object.freeze({
  id: "bian-pancasila-mid-s1-2026",
  profileSlug: "bian",
  subjectId: "pancasila",
  semester: "1",
  title: "Pancasila Midterm Assessment S1",
  subtitle: "Grade 2 \xB7 Semester 1 \xB7 2026/2027",
  durationMinutes: 90,
  targetQuestions: 26,
  typeTargets: Object.freeze({
    "multiple-choice": 18,
    text: 4,
    "open-response": 4
  }),
  difficultyTargets: Object.freeze({
    mudah: 16,
    sedang: 10
  }),
  legacyDifficultyTargets: Object.freeze({
    mudah: 13,
    sedang: 10,
    sulit: 3
  }),
  topicTargets: Object.freeze({
    "bian-pan-rules-before-school": 1,
    "bian-pan-tidy-toys": 1,
    "bian-pan-personal-belongings": 1,
    "bian-pan-identify-symbol": 1,
    "bian-pan-order-principles": 1,
    "bian-pan-task-before-play": 1,
    "bian-pan-identity-hobby": 1,
    "bian-pan-duty-before-play": 1,
    "bian-pan-first-principle-practice": 1,
    "bian-pan-third-principle-practice": 1,
    "bian-pan-rule-in-text": 1,
    "bian-pan-symbol-principle": 1,
    "bian-pan-identity-info": 1,
    "bian-pan-number-principles": 1,
    "bian-pan-symbol-recall": 1,
    "bian-pan-founders": 1,
    "bian-pan-pancasila-figure": 1,
    "bian-pan-home-rules-duties": 1,
    "bian-pan-self-identity": 1,
    "bian-pan-principle-behaviour": 1,
    "bian-pan-identity-hobby-info": 1,
    "bian-pan-home-rule-examples": 1,
    "bian-pan-why-task-before-play": 1,
    "bian-pan-write-identity-from-text": 1,
    "bian-pan-name-founder": 1,
    "bian-pan-respect-difference-unity": 1
  })
});
var TOPIC_ALIASES6 = Object.freeze({
  "bian-pan-rules-before-school": "Aturan sebelum berangkat sekolah",
  "bian-pan-tidy-toys": "Merapikan mainan setelah bermain",
  "bian-pan-personal-belongings": "Tanggung jawab barang pribadi",
  "bian-pan-identify-symbol": "Mengidentifikasi lambang sila Pancasila",
  "bian-pan-order-principles": "Mengurutkan bunyi sila Pancasila",
  "bian-pan-task-before-play": "Menyelesaikan tugas sebelum bermain",
  "bian-pan-identity-hobby": "Identitas diri berdasarkan hobi",
  "bian-pan-duty-before-play": "Melaksanakan kewajiban sebelum bermain",
  "bian-pan-first-principle-practice": "Contoh pengamalan sila pertama",
  "bian-pan-third-principle-practice": "Contoh pengamalan sila ketiga",
  "bian-pan-rule-in-text": "Mengidentifikasi aturan dalam teks",
  "bian-pan-symbol-principle": "Mengidentifikasi simbol dan sila Pancasila",
  "bian-pan-identity-info": "Mengidentifikasi informasi identitas diri",
  "bian-pan-number-principles": "Jumlah sila Pancasila",
  "bian-pan-symbol-recall": Object.freeze(["Simbol sila ketiga", "Simbol sila kelima"]),
  "bian-pan-founders": "Tokoh perumus Pancasila",
  "bian-pan-pancasila-figure": Object.freeze(["Mengenal tokoh Pancasila", "Tokoh anggota BPUPKI dan perumus dasar negara"]),
  "bian-pan-home-rules-duties": "Aturan dan kewajiban di rumah",
  "bian-pan-self-identity": "Identitas diri",
  "bian-pan-principle-behaviour": "Perilaku sesuai dengan sila Pancasila",
  "bian-pan-identity-hobby-info": "Informasi identitas diri dan hobi",
  "bian-pan-home-rule-examples": "Menyebutkan contoh aturan di rumah",
  "bian-pan-why-task-before-play": "Alasan melaksanakan tugas sebelum bermain",
  "bian-pan-write-identity-from-text": "Menuliskan identitas diri berdasarkan teks",
  "bian-pan-name-founder": "Menyebutkan tokoh perumus Pancasila",
  "bian-pan-respect-difference-unity": "Sikap menghargai perbedaan dan persatuan"
});
function getBianPancasilaBlueprint(requestedId = "") {
  const requested = String(requestedId || "").trim();
  if (requested && requested !== BIAN_PANCASILA_BLUEPRINT.id) {
    throw new HttpError(404, "EXAM_BLUEPRINT_NOT_FOUND", "Assessment Pancasila belum tersedia untuk blueprint ini.");
  }
  return BIAN_PANCASILA_BLUEPRINT;
}

// backend/src/bian-paibp-final-assessment.js
var BIAN_PAIBP_FINAL_BLUEPRINT = Object.freeze({
  id: "bian-paibp-final-s1-2026",
  profileSlug: "bian",
  subjectId: "paibp",
  semester: "1",
  title: "PAIBP Final Exam S1",
  subtitle: "Grade 2 \xB7 Semester 1 \xB7 2026/2027",
  durationMinutes: 60,
  targetQuestions: 30,
  topicTargets: Object.freeze({
    "Identitas Surah Al-Falaq": 4,
    "Bacaan dan Urutan Ayat Al-Falaq": 4,
    "Makna dan Pesan Surah Al-Falaq": 5,
    "Identitas Surah Al-Kausar": 4,
    "Bacaan dan Urutan Ayat Al-Kausar": 4,
    "Makna dan Pesan Surah Al-Kausar": 5,
    "Adab Membaca Al-Qur'an": 4
  }),
  typeTargets: Object.freeze({ "multiple-choice": 20, text: 6, "open-response": 4 }),
  difficultyTargets: Object.freeze({ mudah: 18, sedang: 9, sulit: 3 })
});
function getBianPaibpFinalBlueprint(requestedId = "") {
  if (requestedId && requestedId !== BIAN_PAIBP_FINAL_BLUEPRINT.id)
    throw new HttpError(404, "EXAM_BLUEPRINT_NOT_FOUND", "Final PAIBP belum tersedia untuk blueprint ini.");
  return BIAN_PAIBP_FINAL_BLUEPRINT;
}

// backend/src/bian-paibp-assessment.js
var BIAN_PAIBP_BLUEPRINT = Object.freeze({
  id: "bian-paibp-mid-s1-2026",
  profileSlug: "bian",
  subjectId: "paibp",
  semester: "1",
  title: "PAIBP Midterm Assessment S1",
  subtitle: "Grade 2 \xB7 Semester 1 \xB7 2026/2027",
  // The pointer screenshots do not show an Assessment duration. We use the
  // 60-minute Unit Test duration operationally until an official duration is supplied.
  durationMinutes: 60,
  targetQuestions: 17,
  typeTargets: Object.freeze({
    "multiple-choice": 9,
    text: 3,
    "open-response": 5
  }),
  // Final calibration against the supplied MHIS pointer + classroom modules:
  // the first-verse writing task is the only hard item; conceptual explanations
  // remain medium for Grade 2.
  difficultyTargets: Object.freeze({
    mudah: 9,
    sedang: 7,
    sulit: 1
  }),
  topicTargets: Object.freeze({
    "bian-paibp-annas-verses": 1,
    "bian-paibp-annas-meaning": 1,
    "bian-paibp-hijaiyah-direction": 1,
    "bian-paibp-al-hafizh": 1,
    "bian-paibp-good-friend-behaviour": 1,
    "bian-paibp-basic-integrated": 1,
    "bian-paibp-annas-messages": 1,
    "bian-paibp-concept-meaning-example": 1,
    "bian-paibp-true-false-integrated": 1,
    "bian-paibp-basic-facts": 1,
    "bian-paibp-appropriate-choice": 1,
    "bian-paibp-annas-first-verse": 1,
    "bian-paibp-asmaul-husna-meaning": 1,
    "bian-paibp-good-character-examples": 1,
    "bian-paibp-write-hijaiyah": 1,
    "bian-paibp-who-is-allah": 1,
    "bian-paibp-akhlaq-tauhid-annas": 1
  })
});
var TOPIC_ALIASES7 = Object.freeze({
  "bian-paibp-annas-verses": "Surah An-N\u0101s \u2014 Jumlah ayat",
  "bian-paibp-annas-meaning": "Surah An-N\u0101s \u2014 Arti An-N\u0101s",
  "bian-paibp-hijaiyah-direction": "Huruf Hijaiyah \u2014 Arah membaca",
  "bian-paibp-al-hafizh": "Asmaul Husna \u2014 Al-Hafizh",
  "bian-paibp-good-friend-behaviour": "Akhlak Terpuji \u2014 Perilaku kepada teman",
  "bian-paibp-basic-integrated": "Konsep Dasar PAIBP \u2014 An-N\u0101s, Tauhid, Kejujuran, Adab Al-Qur'an & Huruf Hijaiyah",
  "bian-paibp-annas-messages": "Surah An-N\u0101s \u2014 Pesan utama",
  "bian-paibp-concept-meaning-example": "Konsep Dasar PAIBP \u2014 Makna dan contoh",
  "bian-paibp-true-false-integrated": "Adab, Tauhid, Akhlak, An-N\u0101s & Huruf Hijaiyah \u2014 Benar/Salah",
  "bian-paibp-basic-facts": "Konsep Dasar PAIBP \u2014 Fakta dasar",
  "bian-paibp-appropriate-choice": "Surah An-N\u0101s, Huruf Hijaiyah, Tauhid & Kejujuran \u2014 Pilihan tepat",
  "bian-paibp-annas-first-verse": "Surah An-N\u0101s \u2014 Ayat pertama",
  "bian-paibp-asmaul-husna-meaning": "Asmaul Husna \u2014 Arti Asmaul Husna",
  "bian-paibp-good-character-examples": "Akhlak Terpuji \u2014 Tiga contoh",
  "bian-paibp-write-hijaiyah": "Huruf Hijaiyah \u2014 Menulis tiga huruf",
  "bian-paibp-who-is-allah": "Allah SWT \u2014 Penjelasan singkat",
  "bian-paibp-akhlaq-tauhid-annas": "Akhlak, Tauhid & Surah An-N\u0101s \u2014 Benar/Salah"
});
function getBianPaibpBlueprint(requestedId = "") {
  const requested = String(requestedId || "").trim();
  if (requested && requested !== BIAN_PAIBP_BLUEPRINT.id) {
    throw new HttpError(404, "EXAM_BLUEPRINT_NOT_FOUND", "Assessment PAIBP belum tersedia untuk blueprint ini.");
  }
  return BIAN_PAIBP_BLUEPRINT;
}

// backend/src/assessment/registry.js
function strategy(type2, adapter) {
  return Object.freeze({ type: type2, adapter });
}
function definition(spec) {
  return Object.freeze({
    status: "active",
    blueprintVersion: 1,
    ...spec,
    selectionStrategy: strategy(spec.selectionStrategy.type, spec.selectionStrategy.adapter)
  });
}
var DEFAULT_ADAPTER = "legacy-exam-blueprints-v1";
var ASSESSMENT_DEFINITIONS = Object.freeze([
  definition({
    id: "bian-g2-2026-2027-s1-midterm-english",
    profileSlug: "bian",
    grade: 2,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "midterm",
    subjectId: "english",
    blueprintId: "bian-english-mid-s1-2026",
    blueprintSource: "exam-blueprints",
    selectionStrategy: { type: "topic-stimulus-quota", adapter: DEFAULT_ADAPTER }
  }),
  definition({
    id: "bian-g2-2026-2027-s1-midterm-math",
    profileSlug: "bian",
    grade: 2,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "midterm",
    subjectId: "math",
    blueprintId: "bian-math-mid-s1-2026",
    blueprintSource: "bian-math",
    selectionStrategy: { type: "validated-variant", adapter: "bian-math-v1" }
  }),
  definition({
    id: "bian-g2-2026-2027-s1-midterm-science",
    profileSlug: "bian",
    grade: 2,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "midterm",
    subjectId: "science",
    blueprintId: "bian-science-mid-s1-2026",
    blueprintSource: "bian-science",
    selectionStrategy: { type: "topic-difficulty-type-quota", adapter: "bian-science-v1" }
  }),
  definition({
    id: "bian-g2-2026-2027-s1-final-science",
    profileSlug: "bian",
    grade: 2,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "final",
    subjectId: "science",
    blueprintId: "bian-science-final-s1-2026",
    blueprintSource: "bian-science-final",
    selectionStrategy: { type: "validated-variant", adapter: "bian-science-final-v1" }
  }),
  definition({
    id: "bian-g2-2026-2027-s1-midterm-bahasa-indonesia",
    profileSlug: "bian",
    grade: 2,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "midterm",
    subjectId: "bahasa-indonesia",
    blueprintId: "bian-bahasa-indonesia-mid-s1-2026",
    blueprintSource: "bian-bahasa-indonesia",
    selectionStrategy: { type: "validated-variant", adapter: "bian-bahasa-indonesia-v1" }
  }),
  definition({
    id: "bian-g2-2026-2027-s1-final-bahasa-indonesia",
    profileSlug: "bian",
    grade: 2,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "final",
    subjectId: "bahasa-indonesia",
    blueprintId: "bian-bahasa-indonesia-final-s1-2026",
    blueprintSource: "bian-bahasa-indonesia-final",
    selectionStrategy: { type: "validated-variant", adapter: "bian-bahasa-indonesia-final-v1" }
  }),
  definition({
    id: "bian-g2-2026-2027-s1-midterm-pancasila",
    profileSlug: "bian",
    grade: 2,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "midterm",
    subjectId: "pancasila",
    blueprintId: "bian-pancasila-mid-s1-2026",
    blueprintSource: "bian-pancasila",
    selectionStrategy: { type: "validated-variant", adapter: "bian-pancasila-v1" }
  }),
  definition({
    id: "bian-g2-2026-2027-s1-final-pancasila",
    profileSlug: "bian",
    grade: 2,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "final",
    subjectId: "pancasila",
    blueprintId: "bian-pancasila-final-s1-2026",
    blueprintSource: "bian-pancasila-final",
    selectionStrategy: { type: "validated-variant", adapter: "bian-pancasila-final-v1" }
  }),
  definition({
    id: "bian-g2-2026-2027-s1-midterm-paibp",
    profileSlug: "bian",
    grade: 2,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "midterm",
    subjectId: "paibp",
    blueprintId: "bian-paibp-mid-s1-2026",
    blueprintSource: "bian-paibp",
    selectionStrategy: { type: "validated-variant", adapter: "bian-paibp-v1" }
  }),
  definition({
    id: "bian-g2-2026-2027-s1-final-paibp",
    profileSlug: "bian",
    grade: 2,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "final",
    subjectId: "paibp",
    blueprintId: "bian-paibp-final-s1-2026",
    blueprintSource: "bian-paibp-final",
    selectionStrategy: { type: "validated-variant", adapter: "bian-paibp-final-v1" }
  }),
  definition({
    id: "ubay-g7-2026-2027-s1-midterm-english",
    profileSlug: "ubay",
    grade: 7,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "midterm",
    subjectId: "english",
    blueprintId: "ubay-english-mid-s1-2026",
    blueprintSource: "exam-blueprints",
    selectionStrategy: { type: "topic-stimulus-quota", adapter: DEFAULT_ADAPTER }
  }),
  definition({
    id: "ubay-g7-2026-2027-s1-midterm-math",
    profileSlug: "ubay",
    grade: 7,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "midterm",
    subjectId: "math",
    blueprintId: "ubay-math-mid-s1-2026",
    blueprintSource: "exam-blueprints",
    selectionStrategy: { type: "topic-difficulty-quota", adapter: DEFAULT_ADAPTER }
  }),
  definition({
    id: "ubay-g7-2026-2027-s1-midterm-pancasila",
    profileSlug: "ubay",
    grade: 7,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "midterm",
    subjectId: "pancasila",
    blueprintId: "ubay-pancasila-mid-s1-2026",
    blueprintSource: "exam-blueprints",
    selectionStrategy: { type: "topic-difficulty-quota", adapter: DEFAULT_ADAPTER }
  }),
  definition({
    id: "ubay-g7-2026-2027-s1-final-pancasila",
    profileSlug: "ubay",
    grade: 7,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "final",
    subjectId: "pancasila",
    blueprintId: "ubay-pancasila-final-s1-2026",
    blueprintSource: "ubay-pancasila-final",
    selectionStrategy: { type: "topic-difficulty-type-quota", adapter: "ubay-pancasila-final-v1" }
  }),
  definition({
    id: "ubay-g7-2026-2027-s1-midterm-bahasa-indonesia",
    profileSlug: "ubay",
    grade: 7,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "midterm",
    subjectId: "bahasa-indonesia",
    blueprintId: "ubay-bahasa-indonesia-mid-s1-2026",
    blueprintSource: "exam-blueprints",
    selectionStrategy: { type: "topic-difficulty-quota", adapter: DEFAULT_ADAPTER }
  }),
  definition({
    id: "ubay-g7-2026-2027-s1-midterm-global-citizenship",
    profileSlug: "ubay",
    grade: 7,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "midterm",
    subjectId: "global-citizenship",
    blueprintId: "ubay-global-citizenship-mid-s1-2026",
    blueprintSource: "exam-blueprints",
    selectionStrategy: { type: "topic-difficulty-quota", adapter: DEFAULT_ADAPTER }
  }),
  definition({
    id: "ubay-g7-2026-2027-s1-midterm-science",
    profileSlug: "ubay",
    grade: 7,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "midterm",
    subjectId: "science",
    blueprintId: "ubay-science-mid-s1-2026",
    blueprintSource: "exam-blueprints",
    selectionStrategy: { type: "topic-difficulty-visual-quota", adapter: DEFAULT_ADAPTER }
  }),
  definition({
    id: "ubay-g7-2026-2027-s1-final-science",
    profileSlug: "ubay",
    grade: 7,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "final",
    subjectId: "science",
    blueprintId: "ubay-science-final-s1-2026",
    blueprintSource: "ubay-science-final",
    selectionStrategy: { type: "topic-difficulty-quota", adapter: "ubay-science-final-v1" }
  }),
  definition({
    id: "ubay-g7-2026-2027-s1-midterm-informatika",
    profileSlug: "ubay",
    grade: 7,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "midterm",
    subjectId: "informatika",
    blueprintId: "ubay-informatika-mid-s1-2026",
    blueprintSource: "exam-blueprints",
    selectionStrategy: { type: "topic-difficulty-quota", adapter: DEFAULT_ADAPTER }
  }),
  definition({
    id: "ubay-g7-2026-2027-s1-final-informatika",
    profileSlug: "ubay",
    grade: 7,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "final",
    subjectId: "informatika",
    blueprintId: "ubay-informatika-final-s1-2026",
    blueprintSource: "ubay-informatika-final",
    selectionStrategy: { type: "topic-difficulty-type-visual-quota", adapter: "ubay-informatika-final-v1" }
  }),
  definition({
    id: "ubay-g7-2026-2027-s1-midterm-pai",
    profileSlug: "ubay",
    grade: 7,
    academicYear: "2026/2027",
    semester: 1,
    assessmentType: "midterm",
    subjectId: "pai",
    blueprintId: "ubay-pai-mid-s1-2026",
    blueprintSource: "exam-blueprints",
    selectionStrategy: { type: "topic-difficulty-quota", adapter: DEFAULT_ADAPTER }
  })
]);
var BLUEPRINT_LOADERS = Object.freeze({
  "exam-blueprints": (item, requestedId) => getExamBlueprint2(item.profileSlug, item.subjectId, requestedId),
  "bian-math": (_item, requestedId) => getBianMathBlueprint(requestedId),
  "ubay-informatika-final": (_item, requestedId) => getUbayInformatikaFinalBlueprint(requestedId),
  "ubay-pancasila-final": (_item, requestedId) => getUbayPancasilaFinalBlueprint(requestedId),
  "ubay-science-final": (_item, requestedId) => getUbayScienceFinalBlueprint(requestedId),
  "bian-science-final": (_item, requestedId) => getBianScienceFinalBlueprint(requestedId),
  "bian-science": (_item, requestedId) => getBianScienceBlueprint(requestedId),
  "bian-bahasa-indonesia-final": (_item, requestedId) => getBianBahasaIndonesiaFinalBlueprint(requestedId),
  "bian-bahasa-indonesia": (_item, requestedId) => getBianBahasaIndonesiaBlueprint(requestedId),
  "bian-pancasila-final": (_item, requestedId) => getBianPancasilaFinalBlueprint(requestedId),
  "bian-pancasila": (_item, requestedId) => getBianPancasilaBlueprint(requestedId),
  "bian-paibp-final": (_item, requestedId) => getBianPaibpFinalBlueprint(requestedId),
  "bian-paibp": (_item, requestedId) => getBianPaibpBlueprint(requestedId)
});
function listAssessmentDefinitions({ profileSlug = "", status = "active" } = {}) {
  return ASSESSMENT_DEFINITIONS.filter((item) => (!profileSlug || item.profileSlug === profileSlug) && (!status || item.status === status));
}
function assessmentDefinitionForBlueprint(blueprintId) {
  const id = String(blueprintId || "").trim();
  return ASSESSMENT_DEFINITIONS.find((item) => item.blueprintId === id) || null;
}
function publicAssessmentDefinition(item) {
  if (!item) return null;
  return Object.freeze({
    id: item.id,
    profile: item.profileSlug,
    grade: item.grade,
    academicYear: item.academicYear,
    semester: item.semester,
    assessmentType: item.assessmentType,
    subjectId: item.subjectId,
    blueprintId: item.blueprintId,
    blueprintVersion: item.blueprintVersion,
    selectionStrategy: item.selectionStrategy.type,
    status: item.status
  });
}

// backend/src/assessment/academic-engine.js
var ASSESSMENT_SIZE = 30;
var ACADEMIC_STRATEGY = "balanced-random-30-v2";
var DIFFICULTIES = ["mudah", "sedang", "sulit"];
var DURATIONS = Object.freeze({
  ubay: Object.freeze({ english: 120, math: 120, science: 120, "bahasa-indonesia": 90, pancasila: 90, pai: 90, informatika: 90, "global-citizenship": 90 }),
  bian: Object.freeze({ english: 90, math: 90, science: 60, "bahasa-indonesia": 90, pancasila: 90, paibp: 60 })
});
function academicPolicy(profile, subjectId, now = Date.now()) {
  const grade = Number(profile?.grade);
  const durationMinutes = DURATIONS[profile?.slug]?.[subjectId];
  if (!durationMinutes || !Number.isInteger(grade) || grade < 1 || grade > 12) {
    throw new HttpError(422, "ASSESSMENT_POLICY_INVALID", "Profil, grade, atau pelajaran Assessment belum tersedia.");
  }
  const date = new Date(now + 7 * 36e5);
  const year = date.getUTCFullYear() - (date.getUTCMonth() < 6 ? 1 : 0);
  return {
    grade,
    durationMinutes,
    academicYear: year + "/" + (year + 1),
    difficultyTargets: grade <= 6 ? [15, 12, 3] : [9, 15, 6]
  };
}
function blockKey(q) {
  return q.stimulusId ? "stimulus:" + q.stimulusId : "question:" + q.id;
}
function difficultyIndex(q) {
  return DIFFICULTIES.indexOf(String(q.difficulty || "").trim().toLowerCase());
}
function category(q) {
  return String(q.topic || "").trim().replace(/\s+/g, " ").toLowerCase() || "(unspecified)";
}
function type(q) {
  return String(q.type || "unknown");
}
function visual(q) {
  return Boolean(q.imageUrl || q.stimulus?.imageUrl || q.choices?.some((c) => c.imageUrl));
}
function vectorKey(v) {
  return v.join(",");
}
function validateAssessmentStimulusPublication(rows, available) {
  const activeSets = new Set(available.map((q) => q.stimulusId).filter(Boolean));
  const incomplete = /* @__PURE__ */ new Set();
  for (const row of rows.slice(1)) {
    const id = String(row?.[19] ?? "").trim();
    const status = String(row?.[17] ?? "").trim().toLowerCase();
    if (activeSets.has(id) && !["aktif", "published"].includes(status)) incomplete.add(id);
  }
  if (incomplete.size) throw new HttpError(
    422,
    "EXAM_STIMULUS_PARTIAL_PUBLICATION",
    "Status soal dalam satu Stimulus ID harus semuanya Aktif/Published atau semuanya nonaktif: " + [...incomplete].slice(0, 5).join(", ")
  );
}
function makeBlocks(available) {
  const map = /* @__PURE__ */ new Map(), ids = /* @__PURE__ */ new Set();
  for (const q of available) {
    if (!q.id || ids.has(q.id) || difficultyIndex(q) < 0) throw new HttpError(422, "INVALID_PUBLISHED_BANK", "ID atau tingkat kesulitan soal tidak valid.");
    ids.add(q.id);
    const key = blockKey(q);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(q);
  }
  return [...map.values()].map((rows) => {
    const questions = [...rows].sort((a, b) => (a.stimulusOrder || 0) - (b.stimulusOrder || 0));
    if (questions[0].stimulusId && questions.some((q, i) => Number(q.stimulusOrder) !== i + 1)) {
      throw new HttpError(422, "STIMULUS_ORDER_INVALID", "Urutan Dalam Set harus dimulai dari 1, berurutan, dan tidak duplikat: " + questions[0].stimulusId);
    }
    const v = [0, 0, 0];
    for (const q of questions) v[difficultyIndex(q)]++;
    return { questions, size: questions.length, v, key: vectorKey(v) };
  });
}
function closestDifficulty(blocks, target) {
  const N = ASSESSMENT_SIZE, stride = N + 1;
  const encode = (n, e, h) => (n * stride + e) * stride + h;
  const levels = Array.from({ length: N + 1 }, () => /* @__PURE__ */ new Map());
  levels[0].set(0, null);
  const exact = encode(N, target[0], target[2]);
  for (const block of shuffleQuestions(blocks)) {
    if (block.size > N) continue;
    for (let n = N - block.size; n >= 0; n--) {
      for (const code2 of levels[n].keys()) {
        const e = Math.floor(code2 / stride) % stride, h = code2 % stride;
        const next = encode(n + block.size, e + block.v[0], h + block.v[2]);
        const dest = levels[n + block.size];
        if (!dest.has(next)) dest.set(next, { prev: code2, level: n, block });
      }
    }
    if (levels[N].has(exact)) break;
  }
  if (!levels[N].size) throw new HttpError(422, "EXAM_STIMULUS_INCOMPLETE", "Assessment tidak dapat merakit tepat 30 soal tanpa memecah set stimulus. Periksa status dan jumlah soal aktif.");
  let best = Infinity, bestEasy = Infinity, candidates = [];
  for (const code2 of levels[N].keys()) {
    const e = Math.floor(code2 / stride) % stride, h = code2 % stride, m = N - e - h;
    const distance = Math.abs(e - target[0]) + Math.abs(m - target[1]) + Math.abs(h - target[2]);
    const easyGap = Math.abs(e - target[0]);
    if (distance < best || distance === best && easyGap < bestEasy) {
      best = distance;
      bestEasy = easyGap;
      candidates = [code2];
    } else if (distance === best && easyGap === bestEasy) candidates.push(code2);
  }
  let code = shuffleQuestions(candidates)[0], level = N;
  const chosen = [];
  while (level > 0) {
    const item = levels[level].get(code);
    chosen.push(item.block);
    code = item.prev;
    level = item.level;
  }
  return chosen;
}
function distribution(rows) {
  const topics = /* @__PURE__ */ new Map(), types = /* @__PURE__ */ new Map();
  let images = 0, stimuli = 0;
  for (const q of rows) {
    const t = category(q), k = type(q);
    topics.set(t, (topics.get(t) || 0) + 1);
    types.set(k, (types.get(k) || 0) + 1);
    images += Number(visual(q));
    stimuli += Number(Boolean(q.stimulusId));
  }
  return { topics, types, images, stimuli };
}
function balanceScore(rows, pool, poolSize) {
  const sample = distribution(rows), ratio = ASSESSMENT_SIZE / poolSize;
  let score2 = 0;
  for (const [k, n] of pool.topics) {
    const expected = n * ratio, actual = sample.topics.get(k) || 0;
    score2 += 2 * Math.abs(actual - expected);
    if (expected >= 1 && actual === 0) score2 += 3;
  }
  for (const [k, n] of pool.types) score2 += 1.5 * Math.abs((sample.types.get(k) || 0) - n * ratio);
  score2 += Math.abs(sample.images - pool.images * ratio);
  score2 += Math.abs(sample.stimuli - pool.stimuli * ratio);
  return score2;
}
function improveCoverage(chosen, blocks, available) {
  const pool = distribution(available), chosenSet = new Set(chosen), byVector = /* @__PURE__ */ new Map();
  for (const block of blocks) {
    if (!byVector.has(block.key)) byVector.set(block.key, []);
    byVector.get(block.key).push(block);
  }
  const priority = new Map(shuffleQuestions(available).map((q, i) => [q.id, 3 * i / Math.max(1, available.length - 1)]));
  const objective = (rows) => balanceScore(rows, pool, available.length) + rows.reduce((s, q) => s + priority.get(q.id), 0);
  let score2 = objective(chosen.flatMap((b) => b.questions));
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (const index of shuffleQuestions(chosen.map((_, i) => i))) {
      const original = chosen[index];
      const alternatives = shuffleQuestions(byVector.get(original.key).filter((b) => !chosenSet.has(b))).slice(0, 12);
      let winner = original, best = score2;
      for (const alternative of alternatives) {
        chosen[index] = alternative;
        const candidate = objective(chosen.flatMap((b) => b.questions));
        if (candidate < best - 1e-9) {
          winner = alternative;
          best = candidate;
        }
      }
      chosen[index] = winner;
      if (winner !== original) {
        chosenSet.delete(original);
        chosenSet.add(winner);
        score2 = best;
        changed = true;
      }
    }
    if (!changed) break;
  }
  return chosen;
}
function balancedAssessment(available, difficultyTargets) {
  if (available.length < ASSESSMENT_SIZE) throw new HttpError(422, "EXAM_BANK_INCOMPLETE", "Assessment membutuhkan 30 soal Aktif/Published. Saat ini tersedia " + available.length + " soal.");
  const blocks = makeBlocks(available);
  const chosen = improveCoverage(closestDifficulty(blocks, difficultyTargets), blocks, available);
  const ordered = shuffleQuestions(chosen).flatMap((block) => block.questions.map((q, i) => q.stimulus ? { ...q, stimulus: { ...q.stimulus, order: i + 1, total: block.size } } : q));
  return randomizeChoicePositions(ordered).map(questionForSnapshot);
}

// backend/src/exam-service.js
function questionFromDb(row) {
  return {
    id: row.question_id,
    type: row.question_type,
    prompt: row.prompt,
    imageUrl: row.image_url || "",
    difficulty: row.difficulty,
    explanation: row.explanation || "",
    answerKey: row.answer_key,
    choices: JSON.parse(row.choices_json || "[]"),
    readingContext: readReadingContext(row.stimulus_json)
  };
}
function correctAnswerFor(question) {
  if (question.type === "open-response") return "";
  if (question.type === "text") return String(question.answerKey || "").split("||")[0]?.trim() || "";
  return String(question.answerKey || "").trim().toUpperCase();
}
async function examSession(env, familyId, sessionId) {
  const session = await env.DB.prepare(
    "SELECT * FROM exam_sessions WHERE id = ? AND family_id = ?"
  ).bind(sessionId, familyId).first();
  if (!session) throw new HttpError(404, "EXAM_SESSION_NOT_FOUND", "Sesi Assessment tidak ditemukan.");
  return session;
}
async function examQuestionRow(env, sessionId, position) {
  return env.DB.prepare(
    "SELECT * FROM exam_session_questions WHERE session_id = ? AND position = ?"
  ).bind(sessionId, position).first();
}
async function answeredCount(env, sessionId) {
  const row = await env.DB.prepare("SELECT COUNT(*) AS count FROM exam_answers WHERE session_id = ?").bind(sessionId).first();
  return Number(row?.count || 0);
}
function timing(session) {
  const deadlineAt = Number(session.deadline_at || 0);
  return {
    deadlineAt,
    remainingSeconds: Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1e3)),
    expired: deadlineAt > 0 && Date.now() >= deadlineAt
  };
}
function assessmentContextFromSession(session) {
  const inferred = publicAssessmentDefinition(assessmentDefinitionForBlueprint(session?.blueprint_id));
  if (!inferred && !session?.assessment_definition_id) return null;
  return Object.freeze({
    id: String(session?.assessment_definition_id || inferred?.id || ""),
    profile: String(inferred?.profile || (session?.assessment_type === "assessment" ? session.blueprint_id.split("-")[0] : "")),
    grade: Number(session?.grade ?? inferred?.grade ?? 0),
    academicYear: String(session?.academic_year || inferred?.academicYear || ""),
    semester: Number(session?.semester ?? inferred?.semester ?? 0),
    assessmentType: String(session?.assessment_type || inferred?.assessmentType || ""),
    subjectId: String(session?.subject_id || inferred?.subjectId || ""),
    blueprintId: String(session?.blueprint_id || inferred?.blueprintId || ""),
    blueprintVersion: Number(session?.blueprint_version ?? inferred?.blueprintVersion ?? 0),
    selectionStrategy: String(session?.selection_strategy || inferred?.selectionStrategy || ""),
    status: String(inferred?.status || "historical")
  });
}
async function publicExamState(env, session, position) {
  const safePosition = Math.max(0, Math.min(Number(session.total_questions) - 1, Number(position) || 0));
  const row = await examQuestionRow(env, session.id, safePosition);
  if (!row) throw new HttpError(409, "EXAM_QUESTION_STATE_INVALID", "Posisi soal Assessment tidak valid.");
  const answer = await env.DB.prepare(
    "SELECT answer FROM exam_answers WHERE session_id = ? AND question_id = ?"
  ).bind(session.id, row.question_id).first();
  return {
    sessionId: session.id,
    subjectId: session.subject_id,
    blueprintId: session.blueprint_id,
    assessment: assessmentContextFromSession(session),
    title: session.title,
    durationMinutes: Number(session.duration_minutes),
    progress: { current: safePosition + 1, total: Number(session.total_questions) },
    answeredCount: await answeredCount(env, session.id),
    savedAnswer: String(answer?.answer || ""),
    question: publicQuestion(questionFromDb(row)),
    ...timing(session)
  };
}
async function loadQuestionBank(env, profileSlug, subjectId) {
  const { sheetName } = sheetConfig(profileSlug, subjectId);
  const rows = await readSheetValues(env, profileSlug, sheetName);
  let available = parsePublishedQuestions(rows);
  if (!available.length) throw new HttpError(422, "NO_PUBLISHED_QUESTIONS", "Belum ada soal Aktif/Published yang siap untuk pelajaran ini.");
  validateAssessmentStimulusPublication(rows, available);
  if (available.some((question) => question.stimulusId)) {
    const stimulusRows = await readSheetValues(env, profileSlug, "STIMULUS");
    available = attachStimuli(available, parsePublishedStimuli(stimulusRows), sheetName, { allowPartial: false });
  }
  return available;
}
function legacySessionInsert(env, values) {
  return env.DB.prepare(`INSERT INTO exam_sessions
    (id, family_id, profile_id, subject_id, blueprint_id, title, duration_minutes, total_questions, correct_count, created_at, deadline_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`).bind(
    values.sessionId,
    values.familyId,
    values.profileId,
    values.subjectId,
    values.blueprint.id,
    values.blueprint.title,
    values.blueprint.durationMinutes,
    values.totalQuestions,
    values.now,
    values.deadlineAt
  );
}
function contextualSessionInsert(env, values) {
  const definition2 = values.definition;
  return env.DB.prepare(`INSERT INTO exam_sessions
    (id, family_id, profile_id, subject_id, blueprint_id, title, duration_minutes, total_questions, correct_count, created_at, deadline_at,
      assessment_definition_id, academic_year, grade, semester, assessment_type, blueprint_version, selection_strategy)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(
    values.sessionId,
    values.familyId,
    values.profileId,
    values.subjectId,
    values.blueprint.id,
    values.blueprint.title,
    values.blueprint.durationMinutes,
    values.totalQuestions,
    values.now,
    values.deadlineAt,
    definition2.id,
    definition2.academicYear,
    definition2.grade,
    definition2.semester,
    definition2.assessmentType,
    definition2.blueprintVersion,
    definition2.selectionStrategy.type
  );
}
function isAssessmentContextSchemaMissing(error) {
  const message = String(error?.message || "");
  return /assessment_definition_id|academic_year|blueprint_version|selection_strategy/i.test(message) && /no such column|no column named|has no column named/i.test(message);
}
async function persistAssessmentSession(env, values, questionStatements) {
  try {
    await env.DB.batch([contextualSessionInsert(env, values), ...questionStatements]);
    return true;
  } catch (error) {
    if (!isAssessmentContextSchemaMissing(error)) throw error;
    await env.DB.batch([legacySessionInsert(env, values), ...questionStatements]);
    return false;
  }
}
function drawAssessmentQuestions(available, profile = { grade: 7 }) {
  const targets = Number(profile.grade) <= 6 ? [15, 12, 3] : [9, 15, 6];
  return balancedAssessment(available, targets);
}
async function startExam(env, familyId, profile, subjectId) {
  const policy = academicPolicy(profile, subjectId);
  const available = await loadQuestionBank(env, profile.slug, subjectId);
  const selected = drawAssessmentQuestions(available, profile);
  const ids = available.map((question) => question.id).sort();
  const fingerprint = await sha256Base64Url(JSON.stringify(ids));
  const id = [profile.slug, subjectId, "sheet", fingerprint].join("-");
  const semesters = new Set(selected.map((question) => Number(question.semester)));
  const semester = semesters.size === 1 ? [...semesters][0] : null;
  const blueprint = {
    id,
    title: "Assessment",
    subtitle: `Grade ${profile.grade}`,
    semester,
    targetQuestions: selected.length,
    durationMinutes: policy.durationMinutes
  };
  const definition2 = {
    id,
    blueprintId: id,
    profileSlug: profile.slug,
    subjectId,
    grade: policy.grade,
    academicYear: policy.academicYear,
    semester,
    assessmentType: "assessment",
    blueprintVersion: 3,
    status: "active",
    selectionStrategy: { type: ACADEMIC_STRATEGY }
  };
  const sessionId = randomToken(24);
  const now = Date.now();
  const deadlineAt = now + blueprint.durationMinutes * 60 * 1e3;
  const questionStatements = selected.map((question, index) => env.DB.prepare(`INSERT INTO exam_session_questions
      (session_id, position, question_id, question_type, prompt, image_url, choices_json, answer_key, explanation, difficulty, stimulus_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(
    sessionId,
    index,
    question.id,
    question.type,
    question.prompt,
    question.imageUrl || "",
    JSON.stringify(question.choices || []),
    question.answerKey || "",
    question.explanation || "",
    question.difficulty,
    question.readingContext ? JSON.stringify(question.readingContext) : null
  ));
  const contextPersisted = await persistAssessmentSession(env, {
    sessionId,
    familyId,
    profileId: profile.id,
    subjectId,
    blueprint,
    definition: definition2,
    totalQuestions: selected.length,
    now,
    deadlineAt
  }, questionStatements);
  const session = await examSession(env, familyId, sessionId);
  return {
    ...await publicExamState(env, session, 0),
    blueprint: {
      ...publicExamBlueprint2(blueprint),
      assessment: publicAssessmentDefinition(definition2)
    },
    assessment: publicAssessmentDefinition(definition2),
    contextPersisted
  };
}
async function getExamQuestion(env, familyId, sessionId, requestedPosition) {
  const session = await examSession(env, familyId, sessionId);
  const position = Number(requestedPosition);
  if (!Number.isInteger(position) || position < 0 || position >= Number(session.total_questions)) {
    throw new HttpError(422, "EXAM_POSITION_INVALID", "Nomor soal Assessment tidak valid.");
  }
  if (session.completed_at) throw new HttpError(409, "EXAM_ALREADY_SUBMITTED", "Assessment sudah disubmit.");
  return publicExamState(env, session, position);
}
async function saveExamAnswer(env, familyId, sessionId, body) {
  const session = await examSession(env, familyId, sessionId);
  if (session.completed_at) throw new HttpError(409, "EXAM_ALREADY_SUBMITTED", "Assessment sudah disubmit.");
  if (timing(session).expired) throw new HttpError(409, "EXAM_TIME_EXPIRED", "Waktu Assessment sudah habis. Submit Assessment untuk melihat hasil.");
  const questionId = String(body?.questionId || "").trim();
  const answer = String(body?.answer ?? "").trim();
  if (!questionId) throw new HttpError(422, "QUESTION_REQUIRED", "Question ID wajib diisi.");
  if (!answer) throw new HttpError(422, "ANSWER_REQUIRED", "Jawaban belum diisi.");
  const row = await env.DB.prepare(
    "SELECT * FROM exam_session_questions WHERE session_id = ? AND question_id = ?"
  ).bind(sessionId, questionId).first();
  if (!row) throw new HttpError(409, "EXAM_QUESTION_MISMATCH", "Soal tidak termasuk dalam Assessment ini.");
  const question = questionFromDb(row);
  const needsReview = question.type === "open-response";
  const autoResult = needsReview ? null : isCorrectAnswer(question, answer);
  const correct = autoResult === true;
  const now = Date.now();
  await env.DB.prepare(`INSERT INTO exam_answers (session_id, question_id, answer, correct, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(session_id, question_id) DO UPDATE SET
      answer = excluded.answer,
      correct = excluded.correct,
      updated_at = excluded.updated_at`).bind(sessionId, questionId, answer.slice(0, 1e3), correct ? 1 : 0, now).run();
  return {
    saved: true,
    needsReview,
    answeredCount: await answeredCount(env, sessionId),
    ...timing(session)
  };
}
async function completedExamResult(env, session) {
  const rows = await env.DB.prepare(`SELECT q.position, q.question_id, q.question_type, q.prompt, q.answer_key, q.explanation,
      a.answer, a.correct
    FROM exam_session_questions q
    LEFT JOIN exam_answers a ON a.session_id = q.session_id AND a.question_id = q.question_id
    WHERE q.session_id = ?
    ORDER BY q.position`).bind(session.id).all();
  const items = rows.results || [];
  const total = Number(session.total_questions);
  const isAnswered = (item) => item.answer !== null && item.answer !== void 0 && String(item.answer).length > 0;
  const answered = items.reduce((sum, item) => sum + (isAnswered(item) ? 1 : 0), 0);
  const unanswered = Math.max(0, total - answered);
  const autoItems = items.filter((item) => item.question_type !== "open-response");
  const writingItems = items.filter((item) => item.question_type === "open-response");
  const autoTotal = autoItems.length;
  const autoAnswered = autoItems.reduce((sum, item) => sum + (isAnswered(item) ? 1 : 0), 0);
  const autoCorrect = autoItems.reduce((sum, item) => sum + (Number(item.correct) === 1 ? 1 : 0), 0);
  const autoWrong = Math.max(0, autoAnswered - autoCorrect);
  const autoUnanswered = Math.max(0, autoTotal - autoAnswered);
  const autoScore = autoTotal ? Math.round(autoCorrect / autoTotal * 100) : null;
  const writingTotal = writingItems.length;
  const writingAnswered = writingItems.reduce((sum, item) => sum + (isAnswered(item) ? 1 : 0), 0);
  const writingUnanswered = Math.max(0, writingTotal - writingAnswered);
  const reviewPending = writingAnswered;
  const score2 = writingTotal ? null : autoScore;
  const summary = {
    score: score2,
    autoScore,
    correct: autoCorrect,
    wrong: autoWrong,
    unanswered,
    answered,
    total,
    autoTotal,
    autoAnswered,
    autoUnanswered,
    writingTotal,
    writingAnswered,
    writingUnanswered,
    reviewPending
  };
  const reward = await examRewardForSession(env, session, {
    correct: autoCorrect,
    answered,
    total
  });
  return {
    sessionId: session.id,
    title: session.title,
    blueprintId: session.blueprint_id,
    assessment: assessmentContextFromSession(session),
    summary,
    reward,
    results: items.map((item) => {
      const manualReview = item.question_type === "open-response";
      const answeredItem = isAnswered(item);
      const question = { type: item.question_type, answerKey: item.answer_key };
      return {
        position: Number(item.position) + 1,
        questionId: item.question_id,
        prompt: String(item.prompt || ""),
        answer: String(item.answer || ""),
        manualReview,
        needsReview: manualReview && answeredItem,
        correct: manualReview ? null : Number(item.correct) === 1,
        correctAnswer: manualReview ? "" : correctAnswerFor(question),
        explanation: String(item.explanation || "")
      };
    })
  };
}
async function finishExam(env, familyId, sessionId) {
  const session = await examSession(env, familyId, sessionId);
  if (session.completed_at) return completedExamResult(env, session);
  const counts = await env.DB.prepare(`SELECT COALESCE(SUM(a.correct), 0) AS correct
    FROM exam_answers a
    JOIN exam_session_questions q ON q.session_id = a.session_id AND q.question_id = a.question_id
    WHERE a.session_id = ? AND q.question_type <> 'open-response'`).bind(sessionId).first();
  const correct = Number(counts?.correct || 0);
  const now = Date.now();
  await env.DB.prepare(`UPDATE exam_sessions
    SET correct_count = ?, submitted_at = ?, completed_at = ?
    WHERE id = ? AND family_id = ?`).bind(correct, now, now, sessionId, familyId).run();
  const completed = await examSession(env, familyId, sessionId);
  return completedExamResult(env, completed);
}

// backend/src/parent-access.js
var encoder2 = new TextEncoder();
var PIN_ITERATIONS = 1e5;
var UNLOCK_TTL_MS = 10 * 60 * 1e3;
var MAX_FAILED_ATTEMPTS = 5;
var LOCKOUT_MS = 5 * 60 * 1e3;
function requireDb2(env) {
  if (!env.DB || typeof env.DB.prepare !== "function") {
    throw new HttpError(503, "DB_BINDING_MISSING", "Binding database DB belum tersedia pada deployment Worker aktif.");
  }
  return env.DB;
}
function normalizePin(value) {
  const pin = String(value ?? "").trim();
  if (!/^\d{4,6}$/.test(pin)) {
    throw new HttpError(422, "PARENT_PIN_INVALID", "Parent PIN harus terdiri dari 4\u20136 angka.");
  }
  return pin;
}
async function derivePin(pin, salt, iterations = PIN_ITERATIONS) {
  const safeIterations = Math.min(1e5, Math.max(1e4, Number(iterations) || PIN_ITERATIONS));
  const material = await crypto.subtle.importKey(
    "raw",
    encoder2.encode(String(pin)),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: base64UrlToBytes(salt),
      iterations: safeIterations
    },
    material,
    256
  );
  return {
    salt,
    iterations: safeIterations,
    hash: bytesToBase64Url(new Uint8Array(bits))
  };
}
async function hashPin(pin) {
  const salt = randomToken(16);
  return derivePin(normalizePin(pin), salt, PIN_ITERATIONS);
}
async function verifyPin(pin, row) {
  let candidate;
  try {
    candidate = await derivePin(normalizePin(pin), row.pin_salt, Number(row.pin_iterations));
  } catch (error) {
    if (error instanceof HttpError) return false;
    throw error;
  }
  const a = base64UrlToBytes(candidate.hash);
  const b = base64UrlToBytes(row.pin_hash);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}
async function ensureParentAccessSchema(env) {
  const db = requireDb2(env);
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS parent_security (
      family_id INTEGER PRIMARY KEY REFERENCES family_accounts(id) ON DELETE CASCADE,
      pin_salt TEXT NOT NULL,
      pin_hash TEXT NOT NULL,
      pin_iterations INTEGER NOT NULL,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS parent_unlocks (
      token_hash TEXT PRIMARY KEY,
      family_id INTEGER NOT NULL REFERENCES family_accounts(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_parent_unlocks_family
      ON parent_unlocks(family_id, expires_at)`)
  ]);
}
async function clearExpiredUnlocks(env, now = Date.now()) {
  const db = requireDb2(env);
  await db.prepare("DELETE FROM parent_unlocks WHERE expires_at <= ?").bind(now).run();
}
async function parentAccessStatus(env, familyId) {
  await ensureParentAccessSchema(env);
  await clearExpiredUnlocks(env);
  const row = await requireDb2(env).prepare("SELECT family_id FROM parent_security WHERE family_id = ?").bind(familyId).first();
  return {
    pinConfigured: Boolean(row),
    unlockTtlSeconds: Math.floor(UNLOCK_TTL_MS / 1e3)
  };
}
async function setParentPin(env, familyId, familyPassword, pin) {
  await ensureParentAccessSchema(env);
  const db = requireDb2(env);
  const account = await db.prepare("SELECT * FROM family_accounts WHERE id = ?").bind(familyId).first();
  if (!account) throw new HttpError(404, "FAMILY_NOT_FOUND", "Akun keluarga tidak ditemukan.");
  let passwordOk = false;
  try {
    passwordOk = await verifyPassword(String(familyPassword ?? ""), account);
  } catch {
    passwordOk = false;
  }
  if (!passwordOk) {
    throw new HttpError(403, "PARENT_PASSWORD_INVALID", "Password keluarga tidak cocok.");
  }
  const pinData = await hashPin(pin);
  const now = Date.now();
  await db.prepare(`INSERT INTO parent_security
      (family_id, pin_salt, pin_hash, pin_iterations, failed_attempts, locked_until, updated_at)
      VALUES (?, ?, ?, ?, 0, 0, ?)
      ON CONFLICT(family_id) DO UPDATE SET
        pin_salt = excluded.pin_salt,
        pin_hash = excluded.pin_hash,
        pin_iterations = excluded.pin_iterations,
        failed_attempts = 0,
        locked_until = 0,
        updated_at = excluded.updated_at`).bind(familyId, pinData.salt, pinData.hash, pinData.iterations, now).run();
  await db.prepare("DELETE FROM parent_unlocks WHERE family_id = ?").bind(familyId).run();
  return { ok: true, pinConfigured: true };
}
async function unlockParentAccess(env, familyId, pin) {
  await ensureParentAccessSchema(env);
  const db = requireDb2(env);
  const now = Date.now();
  await clearExpiredUnlocks(env, now);
  const row = await db.prepare("SELECT * FROM parent_security WHERE family_id = ?").bind(familyId).first();
  if (!row) {
    throw new HttpError(409, "PARENT_PIN_NOT_SET", "Parent PIN belum dibuat.");
  }
  if (Number(row.locked_until || 0) > now) {
    const seconds = Math.ceil((Number(row.locked_until) - now) / 1e3);
    throw new HttpError(429, "PARENT_PIN_LOCKED", `Terlalu banyak percobaan. Coba lagi dalam ${seconds} detik.`);
  }
  const ok = await verifyPin(pin, row);
  if (!ok) {
    const attempts = Number(row.failed_attempts || 0) + 1;
    const lockedUntil = attempts >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_MS : 0;
    const storedAttempts = attempts >= MAX_FAILED_ATTEMPTS ? 0 : attempts;
    await db.prepare("UPDATE parent_security SET failed_attempts = ?, locked_until = ? WHERE family_id = ?").bind(storedAttempts, lockedUntil, familyId).run();
    if (lockedUntil) {
      throw new HttpError(429, "PARENT_PIN_LOCKED", "Terlalu banyak percobaan PIN. Parent Access dikunci selama 5 menit.");
    }
    throw new HttpError(403, "PARENT_PIN_WRONG", `PIN belum tepat. Sisa percobaan: ${MAX_FAILED_ATTEMPTS - attempts}.`);
  }
  await db.prepare("UPDATE parent_security SET failed_attempts = 0, locked_until = 0 WHERE family_id = ?").bind(familyId).run();
  const token = randomToken(32);
  const tokenHash = await sha256Base64Url(token);
  const expiresAt = now + UNLOCK_TTL_MS;
  await db.prepare("INSERT INTO parent_unlocks (token_hash, family_id, created_at, expires_at) VALUES (?, ?, ?, ?)").bind(tokenHash, familyId, now, expiresAt).run();
  return { parentToken: token, expiresAt, ttlSeconds: Math.floor(UNLOCK_TTL_MS / 1e3) };
}
async function lockParentAccess(request, env, familyId) {
  await ensureParentAccessSchema(env);
  const token = String(request.headers.get("X-Parent-Token") || "").trim();
  if (!token) return { ok: true, locked: true };
  const tokenHash = await sha256Base64Url(token);
  await requireDb2(env).prepare("DELETE FROM parent_unlocks WHERE token_hash = ? AND family_id = ?").bind(tokenHash, familyId).run();
  return { ok: true, locked: true };
}
async function requireParentAccess(request, env, familyId) {
  await ensureParentAccessSchema(env);
  const token = String(request.headers.get("X-Parent-Token") || "").trim();
  if (!token) {
    throw new HttpError(403, "PARENT_ACCESS_REQUIRED", "Buka Parent Access dengan PIN terlebih dahulu.");
  }
  const now = Date.now();
  const tokenHash = await sha256Base64Url(token);
  const row = await requireDb2(env).prepare("SELECT expires_at FROM parent_unlocks WHERE token_hash = ? AND family_id = ?").bind(tokenHash, familyId).first();
  if (!row || Number(row.expires_at || 0) <= now) {
    if (row) await requireDb2(env).prepare("DELETE FROM parent_unlocks WHERE token_hash = ?").bind(tokenHash).run();
    throw new HttpError(403, "PARENT_ACCESS_EXPIRED", "Parent Access sudah terkunci lagi. Masukkan PIN kembali.");
  }
  return { expiresAt: Number(row.expires_at) };
}

// backend/src/review-queue.js
var EXAM_REVIEW_POLICY_START_AT = Date.parse("2026-09-12T12:40:00Z");
function reviewKey(row) {
  return `${String(row?.subject_id || "")}::${String(row?.question_id || "")}`;
}
function mergeReviewEvents(events) {
  const ordered = [...events || []].map((row) => ({
    subject_id: String(row?.subject_id || ""),
    question_id: String(row?.question_id || ""),
    correct: Number(row?.correct) === 1 ? 1 : 0,
    event_at: Number(row?.event_at || 0),
    source: String(row?.source || "practice")
  })).filter((row) => row.subject_id && row.question_id).sort((a, b) => {
    const time = b.event_at - a.event_at;
    if (time) return time;
    const sourceRank = (value) => value === "practice" ? 2 : 1;
    return sourceRank(b.source) - sourceRank(a.source);
  });
  const latest = /* @__PURE__ */ new Map();
  for (const row of ordered) {
    const key = reviewKey(row);
    if (!latest.has(key)) latest.set(key, row);
  }
  return [...latest.values()];
}
async function practiceReviewEvents(env, familyId, profileId, subjectId = null) {
  const subjectFilter = subjectId ? " AND qs.subject_id = ?" : "";
  const query = env.DB.prepare(`
    SELECT qs.subject_id, qa.question_id, qa.correct, qa.answered_at AS event_at, 'practice' AS source
    FROM quiz_answers qa
    JOIN quiz_sessions qs ON qs.id = qa.session_id
    WHERE qs.family_id = ? AND qs.profile_id = ?${subjectFilter}
  `);
  const result = subjectId ? await query.bind(familyId, profileId, subjectId).all() : await query.bind(familyId, profileId).all();
  return result.results || [];
}
async function examReviewEvents(env, familyId, profileId, subjectId = null) {
  const subjectFilter = subjectId ? " AND es.subject_id = ?" : "";
  const query = env.DB.prepare(`
    SELECT es.subject_id, q.question_id,
      CASE WHEN a.question_id IS NULL THEN 0 ELSE a.correct END AS correct,
      es.completed_at AS event_at,
      'exam' AS source
    FROM exam_sessions es
    JOIN exam_session_questions q ON q.session_id = es.id
    LEFT JOIN exam_answers a ON a.session_id = q.session_id AND a.question_id = q.question_id
    WHERE es.family_id = ? AND es.profile_id = ?
      AND es.completed_at IS NOT NULL AND es.completed_at >= ?
      AND q.question_type <> 'open-response'${subjectFilter}
  `);
  const args = subjectId ? [familyId, profileId, EXAM_REVIEW_POLICY_START_AT, subjectId] : [familyId, profileId, EXAM_REVIEW_POLICY_START_AT];
  const result = await query.bind(...args).all();
  return result.results || [];
}
async function reviewQuestionStates(env, familyId, profileId, subjectId = null) {
  const [practice, exam] = await Promise.all([
    practiceReviewEvents(env, familyId, profileId, subjectId),
    examReviewEvents(env, familyId, profileId, subjectId)
  ]);
  return mergeReviewEvents([...practice, ...exam]).filter((row) => row.correct !== 1);
}
async function reviewQuestionIds(env, familyId, profileId, subjectId) {
  const states = await reviewQuestionStates(env, familyId, profileId, subjectId);
  return new Set(states.map((row) => row.question_id));
}

// backend/src/progress.js
var LEVELS = Object.freeze([
  { level: 1, minXp: 0, title: "Rookie Bot", emoji: "\u{1F916}" },
  { level: 2, minXp: 100, title: "Curious Bot", emoji: "\u{1F50E}" },
  { level: 3, minXp: 300, title: "Smart Explorer", emoji: "\u{1F9E0}" },
  { level: 4, minXp: 700, title: "Knowledge Ranger", emoji: "\u{1F680}" },
  { level: 5, minXp: 1500, title: "Brain Commander", emoji: "\u26A1" },
  { level: 6, minXp: 3e3, title: "UbayBian Legend", emoji: "\u{1F31F}" }
]);
function levelForXp(xp) {
  let current = LEVELS[0];
  for (const level of LEVELS) if (xp >= level.minXp) current = level;
  const index = LEVELS.findIndex((level) => level.level === current.level);
  const next = LEVELS[index + 1] || null;
  return {
    ...current,
    nextXp: next?.minXp ?? null,
    progressPercent: next ? Math.max(0, Math.min(100, Math.round((xp - current.minXp) / (next.minXp - current.minXp) * 100))) : 100
  };
}
function jakartaDateKey(timestamp) {
  return new Date(Number(timestamp) + 7 * 60 * 60 * 1e3).toISOString().slice(0, 10);
}
function dayNumber(dateKey) {
  return Math.floor(Date.parse(`${dateKey}T00:00:00Z`) / 864e5);
}
function streakInfo(completedAtValues) {
  const unique = [...new Set(completedAtValues.filter(Boolean).map(jakartaDateKey))].map(dayNumber).sort((a, b) => a - b);
  if (!unique.length) return { current: 0, longest: 0 };
  let longest = 1;
  let run = 1;
  for (let i = 1; i < unique.length; i += 1) {
    if (unique[i] === unique[i - 1] + 1) run += 1;
    else run = 1;
    longest = Math.max(longest, run);
  }
  const today = dayNumber(jakartaDateKey(Date.now()));
  const last = unique[unique.length - 1];
  if (last < today - 1) return { current: 0, longest };
  let current = 1;
  for (let i = unique.length - 1; i > 0; i -= 1) {
    if (unique[i - 1] === unique[i] - 1) current += 1;
    else break;
  }
  return { current, longest };
}
function scoreForSession(row) {
  const total = Math.max(1, Number(row.total_questions) || 1);
  return Math.round((Number(row.correct_count) || 0) / total * 100);
}
function badge(id, name, description, emoji, extra = {}) {
  return { id, name, description, emoji, ...extra };
}
function safeCount2(value) {
  return Math.max(0, Math.floor(Number(value) || 0));
}
function assessmentReportEntry(row) {
  const questionTotal = safeCount2(row?.total_questions);
  const autoTotal = safeCount2(row?.auto_total);
  const openResponseTotal = safeCount2(row?.open_response_total);
  const openResponseAnswered = Math.min(openResponseTotal, safeCount2(row?.open_response_answered));
  const autoAnswered = Math.min(autoTotal, safeCount2(row?.auto_answered_count));
  const correct = Math.min(autoTotal, safeCount2(row?.correct_count));
  const score2 = autoTotal ? Math.round(correct / autoTotal * 100) : null;
  return {
    sessionId: String(row?.id || ""),
    subjectId: String(row?.subject_id || ""),
    kind: "assessment",
    title: String(row?.title || ""),
    blueprintId: String(row?.blueprint_id || ""),
    total: autoTotal || questionTotal,
    questionTotal,
    correct,
    score: score2,
    scoreStatus: openResponseTotal > 0 ? "auto" : "final",
    autoAnswered,
    answered: Math.min(questionTotal, safeCount2(row?.answered_count)),
    openResponseTotal,
    reviewPending: openResponseAnswered,
    completedAt: safeCount2(row?.completed_at)
  };
}
function mergeLearningReport(practiceRows = [], assessmentRows = [], limit = 10) {
  const practice = practiceRows.map((row) => ({
    sessionId: String(row?.id || row?.sessionId || ""),
    subjectId: String(row?.subject_id || row?.subjectId || ""),
    kind: "practice",
    total: safeCount2(row?.total_questions ?? row?.total),
    questionTotal: safeCount2(row?.total_questions ?? row?.total),
    correct: safeCount2(row?.correct_count ?? row?.correct),
    score: Number.isFinite(Number(row?.score)) ? Number(row.score) : scoreForSession(row),
    scoreStatus: "final",
    reviewPending: 0,
    completedAt: safeCount2(row?.completed_at ?? row?.completedAt)
  }));
  const assessment = assessmentRows.map((row) => row?.kind === "assessment" ? row : assessmentReportEntry(row));
  return [...practice, ...assessment].filter((row) => row.sessionId && row.subjectId && row.completedAt).sort((a, b) => b.completedAt - a.completedAt).slice(0, Math.max(0, safeCount2(limit)));
}
async function progressForFamily(env, familyId, profileId = null) {
  const sql = profileId ? `SELECT p.slug AS profileId, ps.subject_id AS subjectId, ps.attempted, ps.correct, ps.last_practiced_at AS lastPracticedAt
       FROM progress_summary ps JOIN profiles p ON p.id = ps.profile_id
       WHERE ps.family_id = ? AND ps.profile_id = ? ORDER BY ps.subject_id` : `SELECT p.slug AS profileId, ps.subject_id AS subjectId, ps.attempted, ps.correct, ps.last_practiced_at AS lastPracticedAt
       FROM progress_summary ps JOIN profiles p ON p.id = ps.profile_id
       WHERE ps.family_id = ? ORDER BY p.id, ps.subject_id`;
  const query = profileId ? env.DB.prepare(sql).bind(familyId, profileId) : env.DB.prepare(sql).bind(familyId);
  const result = await query.all();
  return (result.results || []).map((row) => ({ profileId: row.profileId, subjectId: row.subjectId, attempted: Number(row.attempted), correct: Number(row.correct), lastPracticedAt: Number(row.lastPracticedAt) }));
}
async function dashboardForProfile(env, familyId, profile) {
  const [sessionResult, answerResult, assessmentResult, engagement, examRewards] = await Promise.all([
    env.DB.prepare(`SELECT id, subject_id, total_questions, correct_count, created_at, completed_at
      FROM quiz_sessions WHERE family_id = ? AND profile_id = ? AND completed_at IS NOT NULL ORDER BY completed_at DESC`).bind(familyId, profile.id).all(),
    env.DB.prepare(`SELECT qa.question_id, qa.answer, qa.correct, qa.answered_at, qs.subject_id
      FROM quiz_answers qa JOIN quiz_sessions qs ON qs.id = qa.session_id
      WHERE qs.family_id = ? AND qs.profile_id = ? ORDER BY qa.answered_at DESC`).bind(familyId, profile.id).all(),
    env.DB.prepare(`SELECT es.id, es.subject_id, es.blueprint_id, es.title, es.total_questions, es.correct_count, es.created_at, es.completed_at,
        (SELECT COUNT(*) FROM exam_answers ea WHERE ea.session_id = es.id) AS answered_count,
        (SELECT COUNT(*) FROM exam_session_questions eq WHERE eq.session_id = es.id AND eq.question_type <> 'open-response') AS auto_total,
        (SELECT COUNT(*) FROM exam_session_questions eq WHERE eq.session_id = es.id AND eq.question_type = 'open-response') AS open_response_total,
        (SELECT COUNT(*) FROM exam_answers ea JOIN exam_session_questions eq ON eq.session_id = ea.session_id AND eq.question_id = ea.question_id
          WHERE ea.session_id = es.id AND eq.question_type <> 'open-response') AS auto_answered_count,
        (SELECT COUNT(*) FROM exam_answers ea JOIN exam_session_questions eq ON eq.session_id = ea.session_id AND eq.question_id = ea.question_id
          WHERE ea.session_id = es.id AND eq.question_type = 'open-response') AS open_response_answered
      FROM exam_sessions es
      WHERE es.family_id = ? AND es.profile_id = ? AND es.completed_at IS NOT NULL
      ORDER BY es.completed_at DESC`).bind(familyId, profile.id).all(),
    engagementTotals(env, familyId, profile.id),
    examRewardTotals(env, familyId, profile.id)
  ]);
  const sessions = sessionResult.results || [];
  const answersDesc = answerResult.results || [];
  const assessments = (assessmentResult.results || []).map(assessmentReportEntry);
  const quizTotalCorrect = answersDesc.reduce((sum, row) => sum + (Number(row.correct) === 1 ? 1 : 0), 0);
  const quizTotalAnswered = answersDesc.length;
  const assessmentAnswered = assessments.reduce((sum, row) => sum + row.answered, 0);
  const assessmentAutoAnswered = assessments.reduce((sum, row) => sum + row.autoAnswered, 0);
  const assessmentCorrect = assessments.reduce((sum, row) => sum + row.correct, 0);
  const totalAnswered = quizTotalAnswered + assessmentAnswered;
  const totalCorrect = quizTotalCorrect + assessmentCorrect;
  const perfectSessions = sessions.filter((row) => scoreForSession(row) === 100).length;
  const completedAtValues = [
    ...sessions.map((row) => row.completed_at),
    ...assessments.map((row) => row.completedAt)
  ];
  const streak = streakInfo(completedAtValues);
  const streakXpBonus = (streak.longest >= 3 ? 30 : 0) + (streak.longest >= 7 ? 70 : 0);
  const quizXp = quizTotalCorrect * 10 + sessions.length * 20;
  const xp = quizXp + examRewards.xp + engagement.gameXp + streakXpBonus;
  const quizCoinsEarned2 = quizTotalCorrect * 50 + perfectSessions * 100;
  const coinsEarned = quizCoinsEarned2 + examRewards.coins;
  const coins = Math.max(0, coinsEarned - engagement.rewardSpent);
  const level = levelForXp(xp);
  const subjectStats = /* @__PURE__ */ new Map();
  for (const row of answersDesc) {
    const id = String(row.subject_id || "");
    const item = subjectStats.get(id) || { subjectId: id, attempted: 0, correct: 0, review: 0 };
    item.attempted += 1;
    if (Number(row.correct) === 1) item.correct += 1;
    subjectStats.set(id, item);
  }
  for (const row of assessments) {
    const id = String(row.subjectId || "");
    if (!id) continue;
    const item = subjectStats.get(id) || { subjectId: id, attempted: 0, correct: 0, review: 0 };
    item.attempted += row.autoAnswered;
    item.correct += row.correct;
    subjectStats.set(id, item);
  }
  const pendingReviewStates = await reviewQuestionStates(env, familyId, profile.id);
  const reviewKeys = /* @__PURE__ */ new Set();
  for (const row of pendingReviewStates) {
    const key = reviewKey(row);
    reviewKeys.add(key);
    const subjectId = String(row.subject_id || "");
    const subject = subjectStats.get(subjectId) || { subjectId, attempted: 0, correct: 0, review: 0 };
    subject.review += 1;
    subjectStats.set(subject.subjectId, subject);
  }
  const reviewTotal = reviewKeys.size;
  const answersAsc = [...answersDesc].reverse();
  const previouslyWrong = /* @__PURE__ */ new Set();
  const comeback = /* @__PURE__ */ new Set();
  for (const row of answersAsc) {
    const key = reviewKey(row);
    if (Number(row.correct) === 1) {
      if (previouslyWrong.has(key)) comeback.add(key);
    } else previouslyWrong.add(key);
  }
  const totalSessions = sessions.length + assessments.length;
  const badges = [];
  if (perfectSessions >= 1) badges.push(badge("perfect-1", "Perfect Score x1", "Mendapat nilai 100% dalam 1 sesi Practice.", "\u{1F31F}"));
  if (perfectSessions >= 3) badges.push(badge("perfect-3", "Perfect Score x3", "Mendapat nilai 100% dalam 3 sesi Practice.", "\u{1F31F}\u{1F31F}"));
  if (perfectSessions >= 5) badges.push(badge("perfect-5", "Perfect Score x5", "Mendapat nilai 100% dalam 5 sesi Practice.", "\u{1F31F}\u{1F31F}\u{1F31F}"));
  if (perfectSessions >= 10) badges.push(badge("perfect-10", "Perfect Score x10", "Mendapat nilai 100% dalam 10 sesi Practice.", "\u{1F451}"));
  if (streak.longest >= 3) badges.push(badge("on-fire", "On Fire", "Belajar pada 3 hari berturut-turut.", "\u{1F525}"));
  if (streak.longest >= 14) badges.push(badge("steady-14", "Steady Learner", "Menjaga kebiasaan belajar selama 14 hari berturut-turut.", "\u{1F5D3}\uFE0F"));
  if (totalSessions >= 10) badges.push(badge("study-habit", "Study Habit", "Menyelesaikan 10 sesi Practice atau Assessment.", "\u{1F4DA}"));
  if (totalAnswered >= 100) badges.push(badge("hundred-questions", "100 Questions", "Menjawab 100 soal Practice atau Assessment.", "\u{1F9E0}"));
  if (sessions.some((row) => Number(row.total_questions) >= 15)) badges.push(badge("challenge-accepted", "Challenge Accepted", "Menyelesaikan sesi Practice 15 soal.", "\u{1F680}"));
  if (comeback.size >= 10) badges.push(badge("comeback", "Comeback", "Menguasai 10 soal yang sebelumnya masih salah.", "\u{1F501}"));
  const masteredSubjects = /* @__PURE__ */ new Set();
  for (const row of sessions) if (scoreForSession(row) >= 90 && row.subject_id && row.subject_id !== "mix") masteredSubjects.add(String(row.subject_id));
  for (const row of assessments) {
    if (row.scoreStatus === "final" && Number(row.score) >= 90 && row.subjectId && row.subjectId !== "mix") masteredSubjects.add(String(row.subjectId));
  }
  for (const subjectId of masteredSubjects) badges.push(badge(`master-${subjectId}`, "Subject Master", "Mencapai nilai final minimal 90% pada satu mata pelajaran.", "\u{1F3C6}", { subjectId }));
  const report = mergeLearningReport(sessions, assessments, 10);
  return {
    stats: {
      xp,
      quizXp,
      examXp: examRewards.xp,
      gameXp: engagement.gameXp,
      coins,
      coinsEarned,
      quizCoinsEarned: quizCoinsEarned2,
      examCoins: examRewards.coins,
      rewardedExams: examRewards.rewardedExams,
      rewardSpent: engagement.rewardSpent,
      rewardReserved: engagement.rewardReserved,
      level,
      streak,
      streakXpBonus,
      totalSessions,
      practiceSessions: sessions.length,
      assessmentSessions: assessments.length,
      totalAnswered,
      practiceAnswered: quizTotalAnswered,
      assessmentAnswered,
      assessmentAutoAnswered,
      totalCorrect,
      practiceCorrect: quizTotalCorrect,
      assessmentCorrect,
      perfectSessions,
      reviewTotal
    },
    subjects: [...subjectStats.values()].sort((a, b) => a.subjectId.localeCompare(b.subjectId)),
    badges,
    report,
    rules: {
      correctXp: 10,
      correctCoins: 50,
      completionXp: 20,
      perfectCoins: 100,
      streak3Xp: 30,
      streak7Xp: 70,
      gameDailyXpCap: 50,
      examEffortXpMax: EXAM_REWARD_RULES.effortXpMax,
      examEffortCoinsMax: EXAM_REWARD_RULES.effortCoinsMax,
      examCompletionXpQualified: EXAM_REWARD_RULES.completionXpQualified,
      examCompletionCoinsQualified: EXAM_REWARD_RULES.completionCoinsQualified,
      examCompletionXpFull: EXAM_REWARD_RULES.completionXpFull,
      examCompletionCoinsFull: EXAM_REWARD_RULES.completionCoinsFull,
      examAccuracyXpMax: EXAM_REWARD_RULES.accuracyXpMax,
      examAccuracyCoinsMax: EXAM_REWARD_RULES.accuracyCoinsMax,
      examCompletionAnswerRatio: EXAM_REWARD_RULES.completionAnswerRatio
    }
  };
}

// backend/src/achievements.js
var SUBJECT_NAMES = Object.freeze({
  "bahasa-indonesia": "Bahasa Indonesia",
  english: "English",
  math: "Math",
  science: "Science",
  pancasila: "Pancasila",
  paibp: "PAIBP",
  pai: "PAI",
  informatika: "Informatika",
  "global-citizenship": "Global Citizenship"
});
var RARITY_PRIORITY = Object.freeze({ common: 35, uncommon: 50, rare: 70, legendary: 90 });
function safeCount3(value) {
  return Math.max(0, Math.floor(Number(value) || 0));
}
function score(correct, total) {
  return total > 0 ? Math.round(safeCount3(correct) / total * 100) : 0;
}
function subjectName(subjectId) {
  const id = String(subjectId || "").trim();
  return SUBJECT_NAMES[id] || id.split("-").filter(Boolean).map((part) => part[0]?.toUpperCase() + part.slice(1)).join(" ") || "Subject";
}
function dayKey(timestamp) {
  return new Date(Number(timestamp) + 7 * 60 * 60 * 1e3).toISOString().slice(0, 10);
}
function dayNumber2(key) {
  return Math.floor(Date.parse(`${key}T00:00:00Z`) / 864e5);
}
function sortedNumbers(values) {
  return [...values].map(Number).filter((value) => Number.isFinite(value) && value > 0).sort((a, b) => a - b);
}
function currentAcademicContext(profile) {
  const matches = ASSESSMENT_DEFINITIONS.filter((item) => item.status === "active" && item.profileSlug === profile.slug && Number(item.grade) === Number(profile.grade)).sort((a, b) => String(b.academicYear).localeCompare(String(a.academicYear)) || Number(b.semester) - Number(a.semester));
  const active = matches[0] || null;
  return {
    academicYear: active?.academicYear || "",
    grade: Number(active?.grade ?? profile.grade ?? 0) || null,
    semester: Number(active?.semester || 0) || null
  };
}
function makeCandidate({
  badgeId,
  scopeKey = "",
  category: category2,
  tier = 1,
  tierLabel = "",
  rarity = "common",
  name,
  description,
  emoji,
  context,
  unlockedAt,
  upgradedAt = unlockedAt,
  priority = null,
  metadata = {}
}) {
  return Object.freeze({
    badgeId,
    scopeKey: String(scopeKey || ""),
    category: category2,
    tier: Math.max(1, safeCount3(tier)),
    tierLabel,
    rarity,
    priority: priority ?? RARITY_PRIORITY[rarity] ?? 0,
    name,
    description,
    emoji,
    academicYear: String(context?.academicYear || ""),
    grade: Number(context?.grade || 0) || null,
    semester: Number(context?.semester || 0) || null,
    unlockedAt: Number(unlockedAt || Date.now()),
    upgradedAt: Number(upgradedAt || unlockedAt || Date.now()),
    metadata: Object.freeze({ ...metadata })
  });
}
function milestoneCandidate(value, events, levels, spec) {
  const achieved = levels.filter((level) => value >= level.threshold);
  if (!achieved.length) return null;
  const first = achieved[0];
  const current = achieved[achieved.length - 1];
  const eventAt = (threshold) => {
    const index = Math.max(0, threshold - 1);
    return Number(events[index] || events[events.length - 1] || Date.now());
  };
  return makeCandidate({
    ...spec,
    tier: current.tier,
    tierLabel: current.tierLabel,
    rarity: current.rarity,
    name: current.name,
    description: current.description,
    emoji: current.emoji || spec.emoji,
    unlockedAt: eventAt(first.threshold),
    upgradedAt: eventAt(current.threshold),
    metadata: { ...spec.metadata || {}, value, threshold: current.threshold }
  });
}
function streakMilestoneTimes(completedAtValues) {
  const perDay = /* @__PURE__ */ new Map();
  for (const timestamp of sortedNumbers(completedAtValues)) {
    const key = dayKey(timestamp);
    if (!perDay.has(key)) perDay.set(key, timestamp);
  }
  const days = [...perDay.keys()].sort((a, b) => dayNumber2(a) - dayNumber2(b));
  const reached = /* @__PURE__ */ new Map();
  let run = 0;
  let previous = null;
  for (const key of days) {
    const day = dayNumber2(key);
    run = previous !== null && day === previous + 1 ? run + 1 : 1;
    previous = day;
    for (const threshold of [3, 14, 30]) {
      if (run >= threshold && !reached.has(threshold)) reached.set(threshold, perDay.get(key));
    }
  }
  return reached;
}
function recoveryStats(events) {
  const ordered = [...events].sort((a, b) => {
    const diff = Number(a.event_at || 0) - Number(b.event_at || 0);
    if (diff) return diff;
    return String(a.source) === "exam" ? -1 : 1;
  });
  const state = /* @__PURE__ */ new Map();
  const recovered = [];
  const everWrong = /* @__PURE__ */ new Set();
  for (const event of ordered) {
    const key = `${String(event.subject_id || "")}::${String(event.question_id || "")}`;
    if (!event.subject_id || !event.question_id) continue;
    const item = state.get(key) || { hadWrong: false, recovered: false };
    if (Number(event.correct) === 1) {
      if (item.hadWrong && !item.recovered) {
        item.recovered = true;
        recovered.push({ key, eventAt: Number(event.event_at || 0), subjectId: event.subject_id });
      }
    } else {
      item.hadWrong = true;
      everWrong.add(key);
    }
    state.set(key, item);
  }
  return { recovered: recovered.sort((a, b) => a.eventAt - b.eventAt), everWrongCount: everWrong.size };
}
function definitionContext(definition2, fallback) {
  return definition2 ? {
    academicYear: definition2.academicYear,
    grade: definition2.grade,
    semester: definition2.semester
  } : fallback;
}
function buildAchievementCandidates({ profile, dashboard, practiceSessions = [], assessments = [], answerEvents = [], recoveryEvents = [] }) {
  const context = currentAcademicContext(profile);
  const candidates = [];
  const practiceCompleted = [...practiceSessions].filter((row) => Number(row.completed_at) > 0);
  const assessmentCompleted = [...assessments].filter((row) => Number(row.completed_at) > 0);
  const allSessionTimes = sortedNumbers([
    ...practiceCompleted.map((row) => row.completed_at),
    ...assessmentCompleted.map((row) => row.completed_at)
  ]);
  const streakTimes = streakMilestoneTimes(allSessionTimes);
  const longest = safeCount3(dashboard?.stats?.streak?.longest);
  const streakLevels = [
    { threshold: 3, tier: 1, tierLabel: "Bronze", rarity: "common", name: "On Fire", description: "Belajar pada 3 hari berturut-turut.", emoji: "\u{1F525}" },
    { threshold: 14, tier: 2, tierLabel: "Gold", rarity: "rare", name: "Steady Learner", description: "Menjaga kebiasaan belajar selama 14 hari berturut-turut.", emoji: "\u{1F5D3}\uFE0F" },
    { threshold: 30, tier: 3, tierLabel: "Crown", rarity: "legendary", name: "Unstoppable", description: "Menjaga kebiasaan belajar selama 30 hari berturut-turut.", emoji: "\u{1F48E}" }
  ];
  const reachedStreak = streakLevels.filter((item) => longest >= item.threshold);
  if (reachedStreak.length) {
    const first = reachedStreak[0];
    const current = reachedStreak[reachedStreak.length - 1];
    candidates.push(makeCandidate({
      badgeId: "learning-streak",
      category: "consistency",
      context,
      tier: current.tier,
      tierLabel: current.tierLabel,
      rarity: current.rarity,
      name: current.name,
      description: current.description,
      emoji: current.emoji,
      unlockedAt: streakTimes.get(first.threshold) || allSessionTimes[0] || Date.now(),
      upgradedAt: streakTimes.get(current.threshold) || allSessionTimes[allSessionTimes.length - 1] || Date.now(),
      metadata: { longestStreak: longest, threshold: current.threshold }
    }));
  }
  const perfectTimes = sortedNumbers(practiceCompleted.filter((row) => score(row.correct_count, safeCount3(row.total_questions)) === 100).map((row) => row.completed_at));
  const perfectBadge = milestoneCandidate(perfectTimes.length, perfectTimes, [
    { threshold: 1, tier: 1, tierLabel: "Bronze", rarity: "common", name: "Perfect Starter", description: "Mendapat 100% pada 1 sesi Practice.", emoji: "\u{1F31F}" },
    { threshold: 3, tier: 2, tierLabel: "Silver", rarity: "uncommon", name: "Perfect Pro", description: "Mendapat 100% pada 3 sesi Practice.", emoji: "\u{1F31F}" },
    { threshold: 5, tier: 3, tierLabel: "Gold", rarity: "rare", name: "Perfect Expert", description: "Mendapat 100% pada 5 sesi Practice.", emoji: "\u2728" },
    { threshold: 10, tier: 4, tierLabel: "Crown", rarity: "legendary", name: "Perfect Legend", description: "Mendapat 100% pada 10 sesi Practice.", emoji: "\u{1F451}" }
  ], { badgeId: "perfect-score", category: "practice", context, emoji: "\u{1F31F}" });
  if (perfectBadge) candidates.push(perfectBadge);
  const studyBadge = milestoneCandidate(allSessionTimes.length, allSessionTimes, [
    { threshold: 10, tier: 1, tierLabel: "Bronze", rarity: "common", name: "Study Habit", description: "Menyelesaikan 10 sesi Practice atau Assessment.", emoji: "\u{1F4DA}" },
    { threshold: 25, tier: 2, tierLabel: "Silver", rarity: "uncommon", name: "Dedicated Learner", description: "Menyelesaikan 25 sesi belajar.", emoji: "\u{1F4DA}" },
    { threshold: 50, tier: 3, tierLabel: "Gold", rarity: "rare", name: "Study Champion", description: "Menyelesaikan 50 sesi belajar.", emoji: "\u{1F3C5}" },
    { threshold: 100, tier: 4, tierLabel: "Crown", rarity: "legendary", name: "Learning Legend", description: "Menyelesaikan 100 sesi belajar.", emoji: "\u{1F31F}" }
  ], { badgeId: "study-habit", category: "practice", context, emoji: "\u{1F4DA}" });
  if (studyBadge) candidates.push(studyBadge);
  const answerTimes = sortedNumbers(answerEvents.map((row) => row.event_at));
  const answeredValue = safeCount3(dashboard?.stats?.totalAnswered);
  const questionBadge = milestoneCandidate(answeredValue, answerTimes, [
    { threshold: 100, tier: 1, tierLabel: "Bronze", rarity: "common", name: "100 Questions", description: "Menjawab 100 soal Practice atau Assessment.", emoji: "\u{1F9E0}" },
    { threshold: 250, tier: 2, tierLabel: "Silver", rarity: "uncommon", name: "250 Questions", description: "Menjawab 250 soal Practice atau Assessment.", emoji: "\u{1F9E0}" },
    { threshold: 500, tier: 3, tierLabel: "Gold", rarity: "rare", name: "500 Questions", description: "Menjawab 500 soal Practice atau Assessment.", emoji: "\u{1F9E0}" },
    { threshold: 1e3, tier: 4, tierLabel: "Crown", rarity: "legendary", name: "1,000 Questions", description: "Menjawab 1.000 soal Practice atau Assessment.", emoji: "\u{1F9E0}" }
  ], { badgeId: "questions-answered", category: "practice", context, emoji: "\u{1F9E0}" });
  if (questionBadge) candidates.push(questionBadge);
  const challenge = practiceCompleted.filter((row) => safeCount3(row.total_questions) >= 15).sort((a, b) => Number(a.completed_at) - Number(b.completed_at))[0];
  if (challenge) candidates.push(makeCandidate({
    badgeId: "challenge-accepted",
    category: "practice",
    context,
    rarity: "uncommon",
    name: "Challenge Accepted",
    description: "Menyelesaikan sesi Practice 15 soal.",
    emoji: "\u{1F680}",
    unlockedAt: challenge.completed_at,
    metadata: { totalQuestions: safeCount3(challenge.total_questions) }
  }));
  const practiceStars = /* @__PURE__ */ new Map();
  for (const row of practiceCompleted.sort((a, b) => Number(a.completed_at) - Number(b.completed_at))) {
    const subjectId = String(row.subject_id || "");
    if (!subjectId || subjectId === "mix" || score(row.correct_count, safeCount3(row.total_questions)) < 90) continue;
    if (!practiceStars.has(subjectId)) practiceStars.set(subjectId, Number(row.completed_at));
  }
  const assessmentMasters = /* @__PURE__ */ new Map();
  for (const row of assessmentCompleted.sort((a, b) => Number(a.completed_at) - Number(b.completed_at))) {
    const subjectId = String(row.subject_id || "");
    const openResponseTotal = safeCount3(row.open_response_total);
    const total = safeCount3(row.total_questions);
    if (!subjectId || subjectId === "mix" || openResponseTotal > 0 || score(row.correct_count, total) < 90) continue;
    if (!assessmentMasters.has(subjectId)) assessmentMasters.set(subjectId, row);
  }
  const masterySubjects = /* @__PURE__ */ new Set([...practiceStars.keys(), ...assessmentMasters.keys()]);
  const masterUnlockTimes = [];
  for (const subjectId of masterySubjects) {
    const starAt = practiceStars.get(subjectId) || 0;
    const masterRow = assessmentMasters.get(subjectId) || null;
    const masterAt = Number(masterRow?.completed_at || 0);
    const isMaster = Boolean(masterAt);
    const definition2 = masterRow ? assessmentDefinitionForBlueprint(masterRow.blueprint_id) : null;
    const label = subjectName(subjectId);
    candidates.push(makeCandidate({
      badgeId: "subject-mastery",
      scopeKey: subjectId,
      category: "mastery",
      tier: isMaster ? 2 : 1,
      tierLabel: isMaster ? "Master" : "Star",
      rarity: isMaster ? "rare" : "uncommon",
      priority: isMaster ? 82 : 52,
      name: `${label} ${isMaster ? "Master" : "Star"}`,
      description: isMaster ? `Mencapai nilai final minimal 90% pada Assessment ${label}.` : `Mencapai minimal 90% pada Practice ${label}.`,
      emoji: isMaster ? "\u{1F3C6}" : "\u2B50",
      context: definitionContext(definition2, context),
      unlockedAt: starAt || masterAt,
      upgradedAt: masterAt || starAt,
      metadata: { subjectId, assessmentBlueprintId: masterRow?.blueprint_id || "" }
    }));
    if (isMaster) masterUnlockTimes.push(masterAt);
  }
  masterUnlockTimes.sort((a, b) => a - b);
  const multiMaster = milestoneCandidate(masterUnlockTimes.length, masterUnlockTimes, [
    { threshold: 2, tier: 1, tierLabel: "Silver", rarity: "uncommon", name: "Dual Master", description: "Meraih Subject Master pada 2 mata pelajaran.", emoji: "\u{1F3C6}" },
    { threshold: 3, tier: 2, tierLabel: "Gold", rarity: "rare", name: "All-Rounder", description: "Meraih Subject Master pada 3 mata pelajaran.", emoji: "\u{1F308}" },
    { threshold: 5, tier: 3, tierLabel: "Crown", rarity: "legendary", name: "Multi-Subject Master", description: "Meraih Subject Master pada 5 mata pelajaran.", emoji: "\u{1F451}" }
  ], { badgeId: "multi-subject-mastery", category: "mastery", context, emoji: "\u{1F3C6}", priority: 88 });
  if (multiMaster) candidates.push(multiMaster);
  const recovery = recoveryStats(recoveryEvents);
  const recoveryTimes = recovery.recovered.map((item) => item.eventAt);
  const recoveryBadge = milestoneCandidate(recoveryTimes.length, recoveryTimes, [
    { threshold: 10, tier: 1, tierLabel: "Silver", rarity: "uncommon", name: "Comeback", description: "Menguasai 10 soal yang sebelumnya masih salah atau dilewati.", emoji: "\u{1F501}" },
    { threshold: 25, tier: 2, tierLabel: "Gold", rarity: "rare", name: "Never Give Up", description: "Menguasai 25 soal yang sebelumnya masih salah atau dilewati.", emoji: "\u{1F4AA}" }
  ], { badgeId: "recovery", category: "growth", context, emoji: "\u{1F501}" });
  if (recoveryBadge) candidates.push(recoveryBadge);
  if (recoveryTimes.length >= 5 && safeCount3(dashboard?.stats?.reviewTotal) === 0) {
    candidates.push(makeCandidate({
      badgeId: "review-clear",
      category: "growth",
      context,
      rarity: "rare",
      priority: 74,
      name: "Review Clear",
      description: "Memperbaiki setidaknya 5 soal dan membersihkan seluruh antrean Review.",
      emoji: "\u{1F3AF}",
      unlockedAt: recoveryTimes[Math.min(4, recoveryTimes.length - 1)] || Date.now(),
      upgradedAt: recoveryTimes[recoveryTimes.length - 1] || Date.now(),
      metadata: { recoveredQuestions: recoveryTimes.length, everWrongQuestions: recovery.everWrongCount }
    }));
  }
  const assessmentsByTime = [...assessmentCompleted].sort((a, b) => Number(a.completed_at) - Number(b.completed_at));
  const firstAssessment = assessmentsByTime[0];
  if (firstAssessment) {
    const definition2 = assessmentDefinitionForBlueprint(firstAssessment.blueprint_id);
    candidates.push(makeCandidate({
      badgeId: "assessment-journey",
      category: "assessment",
      context: definitionContext(definition2, context),
      rarity: "common",
      name: "First Assessment",
      description: "Menyelesaikan Assessment pertama di UbayBian.",
      emoji: "\u{1F4DD}",
      unlockedAt: firstAssessment.completed_at,
      metadata: { blueprintId: firstAssessment.blueprint_id }
    }));
  }
  const finalScored = assessmentsByTime.filter((row) => safeCount3(row.open_response_total) === 0 && safeCount3(row.total_questions) > 0);
  const aceRows = finalScored.filter((row) => score(row.correct_count, safeCount3(row.total_questions)) >= 90);
  const perfectAssessmentRows = finalScored.filter((row) => score(row.correct_count, safeCount3(row.total_questions)) === 100);
  if (aceRows.length) {
    const perfect = perfectAssessmentRows[0] || null;
    const ace = aceRows[0];
    const current = perfect || ace;
    const definition2 = assessmentDefinitionForBlueprint(current.blueprint_id);
    candidates.push(makeCandidate({
      badgeId: "assessment-performance",
      category: "assessment",
      tier: perfect ? 2 : 1,
      tierLabel: perfect ? "Crown" : "Gold",
      rarity: perfect ? "legendary" : "rare",
      priority: perfect ? 96 : 78,
      name: perfect ? "Assessment Perfect" : "Assessment Ace",
      description: perfect ? "Mendapat nilai final 100% pada sebuah Assessment." : "Mendapat nilai final minimal 90% pada sebuah Assessment.",
      emoji: perfect ? "\u{1F4AF}" : "\u{1F3AF}",
      context: definitionContext(definition2, context),
      unlockedAt: ace.completed_at,
      upgradedAt: perfect?.completed_at || ace.completed_at,
      metadata: { blueprintId: current.blueprint_id, score: score(current.correct_count, safeCount3(current.total_questions)) }
    }));
  }
  const finalDefinitions = ASSESSMENT_DEFINITIONS.filter((item) => item.profileSlug === profile.slug && item.assessmentType === "final");
  const finalGroups = /* @__PURE__ */ new Map();
  for (const definition2 of finalDefinitions) {
    const key = `${definition2.academicYear}::g${definition2.grade}::s${definition2.semester}`;
    if (!finalGroups.has(key)) finalGroups.set(key, []);
    finalGroups.get(key).push(definition2);
  }
  for (const [scopeKey, definitions] of finalGroups) {
    const completionTimes = [];
    let complete = true;
    for (const definition3 of definitions) {
      const row = assessmentsByTime.find((assessment) => assessment.blueprint_id === definition3.blueprintId);
      if (!row) {
        complete = false;
        break;
      }
      completionTimes.push(Number(row.completed_at));
    }
    if (!complete || !completionTimes.length) continue;
    const definition2 = definitions[0];
    candidates.push(makeCandidate({
      badgeId: "semester-finisher",
      scopeKey,
      category: "assessment",
      rarity: "legendary",
      priority: 94,
      name: `Semester ${definition2.semester} Finisher`,
      description: `Menyelesaikan seluruh Final Assessment Grade ${definition2.grade} Semester ${definition2.semester}.`,
      emoji: "\u{1F3C5}",
      context: definitionContext(definition2, context),
      unlockedAt: Math.max(...completionTimes),
      metadata: { assessmentCount: definitions.length, assessmentType: "final" }
    }));
  }
  return candidates.sort((a, b) => b.priority - a.priority || b.tier - a.tier || b.upgradedAt - a.upgradedAt);
}
async function loadAchievementHistory(env, familyId, profileId) {
  const [practiceResult, assessmentResult, answerEventResult, recoveryEventResult] = await Promise.all([
    env.DB.prepare(`SELECT id, subject_id, total_questions, correct_count, completed_at
      FROM quiz_sessions
      WHERE family_id = ? AND profile_id = ? AND completed_at IS NOT NULL
      ORDER BY completed_at`).bind(familyId, profileId).all(),
    env.DB.prepare(`SELECT es.id, es.subject_id, es.blueprint_id, es.title, es.total_questions, es.correct_count, es.completed_at,
        (SELECT COUNT(*) FROM exam_session_questions eq WHERE eq.session_id = es.id AND eq.question_type = 'open-response') AS open_response_total
      FROM exam_sessions es
      WHERE es.family_id = ? AND es.profile_id = ? AND es.completed_at IS NOT NULL
      ORDER BY es.completed_at`).bind(familyId, profileId).all(),
    env.DB.prepare(`SELECT qa.answered_at AS event_at
      FROM quiz_answers qa JOIN quiz_sessions qs ON qs.id = qa.session_id
      WHERE qs.family_id = ? AND qs.profile_id = ?
      UNION ALL
      SELECT ea.updated_at AS event_at
      FROM exam_answers ea JOIN exam_sessions es ON es.id = ea.session_id
      WHERE es.family_id = ? AND es.profile_id = ?`).bind(familyId, profileId, familyId, profileId).all(),
    env.DB.prepare(`SELECT qs.subject_id, qa.question_id, qa.correct, qa.answered_at AS event_at, 'practice' AS source
      FROM quiz_answers qa JOIN quiz_sessions qs ON qs.id = qa.session_id
      WHERE qs.family_id = ? AND qs.profile_id = ?
      UNION ALL
      SELECT es.subject_id, eq.question_id,
        CASE WHEN ea.question_id IS NULL THEN 0 ELSE ea.correct END AS correct,
        es.completed_at AS event_at, 'exam' AS source
      FROM exam_sessions es
      JOIN exam_session_questions eq ON eq.session_id = es.id
      LEFT JOIN exam_answers ea ON ea.session_id = eq.session_id AND ea.question_id = eq.question_id
      WHERE es.family_id = ? AND es.profile_id = ?
        AND es.completed_at IS NOT NULL AND es.completed_at >= ?
        AND eq.question_type <> 'open-response'`).bind(familyId, profileId, familyId, profileId, EXAM_REVIEW_POLICY_START_AT).all()
  ]);
  return {
    practiceSessions: practiceResult.results || [],
    assessments: assessmentResult.results || [],
    answerEvents: answerEventResult.results || [],
    recoveryEvents: recoveryEventResult.results || []
  };
}
async function ledgerReady(env) {
  try {
    const row = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'achievements'").first();
    return Boolean(row?.name);
  } catch {
    return false;
  }
}
function displayCandidate(candidate, persisted = false) {
  return {
    id: candidate.scopeKey ? `${candidate.badgeId}:${candidate.scopeKey}` : candidate.badgeId,
    badgeId: candidate.badgeId,
    scopeKey: candidate.scopeKey,
    category: candidate.category,
    tier: candidate.tier,
    tierLabel: candidate.tierLabel,
    rarity: candidate.rarity,
    priority: candidate.priority,
    name: candidate.name,
    description: candidate.description,
    emoji: candidate.emoji,
    academicYear: candidate.academicYear,
    grade: candidate.grade,
    semester: candidate.semester,
    unlockedAt: candidate.unlockedAt,
    upgradedAt: candidate.upgradedAt,
    persisted,
    subjectKey: String(candidate.metadata?.subjectId || "")
  };
}
function ledgerRow(row) {
  let metadata = {};
  try {
    metadata = JSON.parse(String(row.metadata_json || "{}"));
  } catch {
    metadata = {};
  }
  return {
    id: String(row.scope_key || "") ? `${row.badge_id}:${row.scope_key}` : String(row.badge_id || ""),
    badgeId: String(row.badge_id || ""),
    scopeKey: String(row.scope_key || ""),
    category: String(row.category || ""),
    tier: safeCount3(row.tier) || 1,
    tierLabel: String(row.tier_label || ""),
    rarity: String(row.rarity || "common"),
    priority: Number(row.priority || 0),
    name: String(row.name || ""),
    description: String(row.description || ""),
    emoji: String(row.emoji || "\u{1F3C5}"),
    academicYear: String(row.academic_year || ""),
    grade: Number(row.grade || 0) || null,
    semester: Number(row.semester || 0) || null,
    unlockedAt: Number(row.unlocked_at || 0),
    upgradedAt: Number(row.upgraded_at || 0),
    persisted: true,
    subjectKey: String(metadata.subjectId || "")
  };
}
async function syncLedger(env, familyId, profileId, candidates) {
  const statements = candidates.map((item) => env.DB.prepare(`INSERT INTO achievements
    (family_id, profile_id, badge_id, scope_key, category, tier, tier_label, rarity, priority, name, description, emoji,
      academic_year, grade, semester, metadata_json, unlocked_at, upgraded_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(profile_id, badge_id, scope_key) DO UPDATE SET
      category = excluded.category,
      tier = MAX(achievements.tier, excluded.tier),
      tier_label = CASE WHEN excluded.tier >= achievements.tier THEN excluded.tier_label ELSE achievements.tier_label END,
      rarity = CASE WHEN excluded.tier >= achievements.tier THEN excluded.rarity ELSE achievements.rarity END,
      priority = MAX(achievements.priority, excluded.priority),
      name = CASE WHEN excluded.tier >= achievements.tier THEN excluded.name ELSE achievements.name END,
      description = CASE WHEN excluded.tier >= achievements.tier THEN excluded.description ELSE achievements.description END,
      emoji = CASE WHEN excluded.tier >= achievements.tier THEN excluded.emoji ELSE achievements.emoji END,
      academic_year = COALESCE(achievements.academic_year, excluded.academic_year),
      grade = COALESCE(achievements.grade, excluded.grade),
      semester = COALESCE(achievements.semester, excluded.semester),
      metadata_json = CASE WHEN excluded.tier >= achievements.tier THEN excluded.metadata_json ELSE achievements.metadata_json END,
      unlocked_at = MIN(achievements.unlocked_at, excluded.unlocked_at),
      upgraded_at = CASE WHEN excluded.tier > achievements.tier THEN excluded.upgraded_at ELSE achievements.upgraded_at END`).bind(
    familyId,
    profileId,
    item.badgeId,
    item.scopeKey,
    item.category,
    item.tier,
    item.tierLabel,
    item.rarity,
    item.priority,
    item.name,
    item.description,
    item.emoji,
    item.academicYear || null,
    item.grade,
    item.semester,
    JSON.stringify(item.metadata || {}),
    item.unlockedAt,
    item.upgradedAt
  ));
  if (statements.length) await env.DB.batch(statements);
  const rows = await env.DB.prepare(`SELECT * FROM achievements
    WHERE family_id = ? AND profile_id = ?
    ORDER BY priority DESC, tier DESC, upgraded_at DESC, unlocked_at DESC`).bind(familyId, profileId).all();
  return (rows.results || []).map(ledgerRow);
}
async function achievementsForDashboard(env, familyId, profile, dashboard) {
  const history = await loadAchievementHistory(env, familyId, profile.id);
  const candidates = buildAchievementCandidates({ profile, dashboard, ...history });
  const ready = await ledgerReady(env);
  let badges = candidates.map((item) => displayCandidate(item, false));
  if (ready) {
    try {
      badges = await syncLedger(env, familyId, profile.id, candidates);
    } catch (error) {
      console.error("ACHIEVEMENT_LEDGER_SYNC_FAILED", error);
    }
  }
  const categories = badges.reduce((counts, item) => {
    counts[item.category] = (counts[item.category] || 0) + 1;
    return counts;
  }, {});
  return {
    badges,
    stats: {
      total: badges.length,
      categories,
      ledgerReady: ready
    }
  };
}

// backend/src/progress-dashboard.js
var achievementFingerprints = /* @__PURE__ */ new Map();
var achievementRefreshInflight = /* @__PURE__ */ new Map();
function safeCount4(value) {
  return Math.max(0, Math.floor(Number(value) || 0));
}
function profileCacheKey(familyId, profileId) {
  return `${String(familyId)}::${String(profileId)}`;
}
function dashboardFingerprint(dashboard) {
  const stats = dashboard?.stats || {};
  const latest = dashboard?.report?.[0] || {};
  return JSON.stringify([
    safeCount4(stats.totalSessions),
    safeCount4(stats.totalAnswered),
    safeCount4(stats.totalCorrect),
    safeCount4(stats.perfectSessions),
    safeCount4(stats.reviewTotal),
    safeCount4(stats.streak?.longest),
    safeCount4(stats.assessmentSessions),
    safeCount4(stats.practiceSessions),
    safeCount4(latest.completedAt),
    String(latest.sessionId || "")
  ]);
}
function ledgerRow2(row) {
  let metadata = {};
  try {
    metadata = JSON.parse(String(row.metadata_json || "{}"));
  } catch {
    metadata = {};
  }
  return {
    id: String(row.scope_key || "") ? `${row.badge_id}:${row.scope_key}` : String(row.badge_id || ""),
    badgeId: String(row.badge_id || ""),
    scopeKey: String(row.scope_key || ""),
    category: String(row.category || ""),
    tier: safeCount4(row.tier) || 1,
    tierLabel: String(row.tier_label || ""),
    rarity: String(row.rarity || "common"),
    priority: Number(row.priority || 0),
    name: String(row.name || ""),
    description: String(row.description || ""),
    emoji: String(row.emoji || "\u{1F3C5}"),
    academicYear: String(row.academic_year || ""),
    grade: Number(row.grade || 0) || null,
    semester: Number(row.semester || 0) || null,
    unlockedAt: Number(row.unlocked_at || 0),
    upgradedAt: Number(row.upgraded_at || 0),
    persisted: true,
    subjectKey: String(metadata.subjectId || "")
  };
}
function statsForBadges(badges, ledgerReady2 = true) {
  const categories = badges.reduce((counts, item) => {
    counts[item.category] = (counts[item.category] || 0) + 1;
    return counts;
  }, {});
  return { total: badges.length, categories, ledgerReady: ledgerReady2 };
}
async function readAchievementLedger(env, familyId, profileId) {
  try {
    const rows = await env.DB.prepare(`SELECT * FROM achievements
      WHERE family_id = ? AND profile_id = ?
      ORDER BY priority DESC, tier DESC, upgraded_at DESC, unlocked_at DESC`).bind(familyId, profileId).all();
    const badges = (rows.results || []).map(ledgerRow2);
    return { ready: true, badges, stats: statsForBadges(badges, true) };
  } catch (error) {
    console.error("ACHIEVEMENT_LEDGER_FAST_READ_FAILED", error);
    return { ready: false, badges: [], stats: statsForBadges([], false) };
  }
}
function scheduleAchievementRefresh(env, familyId, profile, dashboard, fingerprint, ctx) {
  const key = profileCacheKey(familyId, profile.id);
  if (achievementFingerprints.get(key) === fingerprint || achievementRefreshInflight.has(key)) return;
  const refresh = achievementsForDashboard(env, familyId, profile, dashboard).then(() => achievementFingerprints.set(key, fingerprint)).catch((error) => console.error("ACHIEVEMENT_BACKGROUND_REFRESH_FAILED", error)).finally(() => achievementRefreshInflight.delete(key));
  achievementRefreshInflight.set(key, refresh);
  if (ctx?.waitUntil) ctx.waitUntil(refresh);
}
async function dashboardForProfile2(env, familyId, profile, ctx = null) {
  const dashboard = await dashboardForProfile(env, familyId, profile);
  const fingerprint = dashboardFingerprint(dashboard);
  const ledger = await readAchievementLedger(env, familyId, profile.id);
  if (ledger.ready && ledger.badges.length) {
    scheduleAchievementRefresh(env, familyId, profile, dashboard, fingerprint, ctx);
    return {
      ...dashboard,
      badges: ledger.badges,
      achievementStats: ledger.stats
    };
  }
  if (safeCount4(dashboard?.stats?.totalSessions) === 0 && safeCount4(dashboard?.stats?.totalAnswered) === 0) {
    achievementFingerprints.set(profileCacheKey(familyId, profile.id), fingerprint);
    return {
      ...dashboard,
      badges: [],
      achievementStats: ledger.stats
    };
  }
  const achievements = await achievementsForDashboard(env, familyId, profile, dashboard);
  achievementFingerprints.set(profileCacheKey(familyId, profile.id), fingerprint);
  return {
    ...dashboard,
    badges: achievements.badges,
    achievementStats: achievements.stats
  };
}

// backend/src/quiz-service.js
var ALLOWED_LIMITS = /* @__PURE__ */ new Set([5, 10, 15]);
var ALLOWED_MODES = /* @__PURE__ */ new Set(["normal", "challenge", "review"]);
function questionFromDb2(row) {
  return {
    id: row.question_id,
    type: row.question_type,
    prompt: row.prompt,
    imageUrl: row.image_url || "",
    difficulty: row.difficulty,
    explanation: row.explanation || "",
    answerKey: row.answer_key,
    choices: JSON.parse(row.choices_json || "[]"),
    readingContext: readReadingContext(row.stimulus_json)
  };
}
async function dbQuestion(env, sessionId, position) {
  return env.DB.prepare("SELECT * FROM quiz_session_questions WHERE session_id = ? AND position = ?").bind(sessionId, position).first();
}
function normalizedLimit(requestedLimit, profileSlug) {
  const parsed = Number(requestedLimit);
  if (ALLOWED_LIMITS.has(parsed)) return parsed;
  return profileSlug === "bian" ? 5 : 10;
}
function normalizedMode(value) {
  const mode = String(value || "normal").toLowerCase();
  return ALLOWED_MODES.has(mode) ? mode : "normal";
}
function correctAnswerFor2(question) {
  if (question.type === "text") return String(question.answerKey || "").split("||")[0]?.trim() || "";
  return String(question.answerKey || "").trim().toUpperCase();
}
function reindexStimulusContext(questions) {
  const copy = questions.map((question) => ({
    ...question,
    stimulus: question.stimulus ? { ...question.stimulus } : null
  }));
  const groups = /* @__PURE__ */ new Map();
  for (const question of copy) {
    if (!question.stimulusId || !question.stimulus) continue;
    if (!groups.has(question.stimulusId)) groups.set(question.stimulusId, []);
    groups.get(question.stimulusId).push(question);
  }
  for (const group of groups.values()) {
    const ordered = [...group].sort((a, b) => (a.stimulusOrder || 0) - (b.stimulusOrder || 0));
    ordered.forEach((question, index) => {
      question.stimulus.order = index + 1;
      question.stimulus.total = ordered.length;
    });
  }
  return copy;
}
async function startQuiz(env, familyId, profile, subjectId, requestedLimit, requestedMode = "normal") {
  const { profileSlug, sheetName } = sheetConfig(profile.slug, subjectId);
  const rows = await readSheetValues(env, profileSlug, sheetName);
  let available = parsePublishedQuestions(rows);
  if (!available.length) throw new HttpError(422, "NO_PUBLISHED_QUESTIONS", "Belum ada soal Aktif/Published yang siap untuk pelajaran ini.");
  if (available.some((question) => question.stimulusId)) {
    const stimulusRows = await readSheetValues(env, profileSlug, "STIMULUS");
    const stimuli = parsePublishedStimuli(stimulusRows);
    available = attachStimuli(available, stimuli, sheetName);
  }
  available = reindexStimulusContext(available.filter((question) => question.type !== "open-response"));
  if (!available.length) throw new HttpError(422, "NO_AUTO_SCORED_PRACTICE", "Belum ada soal auto-scored yang siap untuk latihan harian ini.");
  const limit = normalizedLimit(requestedLimit, profile.slug);
  const mode = normalizedMode(requestedMode);
  if (profileSlug === "bian" && subjectId === "pancasila" && mode !== "review") {
    available = reindexStimulusContext(available.filter((q) => !/^BIAN-G2-PAN-FINAL-/.test(q.id)));
  }
  if (profileSlug === "bian" && subjectId === "paibp" && mode !== "review") {
    available = reindexStimulusContext(available.filter((q) => !/^BIAN-G2-PAIBP-FINAL-/i.test(q.id)));
  }
  if (mode === "review") {
    const ids = await reviewQuestionIds(env, familyId, profile.id, subjectId);
    available = reindexStimulusContext(available.filter((question) => ids.has(question.id)));
    if (!available.length) throw new HttpError(422, "NO_REVIEW_QUESTIONS", "Belum ada soal yang perlu diulang untuk pelajaran ini.");
  }
  const selected = reindexStimulusContext(selectGroupedQuestions(available, limit, profile.slug, mode)).map(questionForSnapshot);
  if (!selected.length) throw new HttpError(422, "NO_SESSION_QUESTIONS", "Belum ada kombinasi soal yang dapat membentuk sesi ini.");
  const sessionId = randomToken(24);
  const now = Date.now();
  const statements = [
    env.DB.prepare(`INSERT INTO quiz_sessions (id, family_id, profile_id, subject_id, current_index, total_questions, correct_count, created_at, updated_at)
                    VALUES (?, ?, ?, ?, 0, ?, 0, ?, ?)`).bind(sessionId, familyId, profile.id, subjectId, selected.length, now, now)
  ];
  selected.forEach((question, index) => statements.push(
    env.DB.prepare(`INSERT INTO quiz_session_questions
      (session_id, position, question_id, question_type, prompt, image_url, choices_json, answer_key, explanation, difficulty, stimulus_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(
      sessionId,
      index,
      question.id,
      question.type,
      question.prompt,
      question.imageUrl || "",
      JSON.stringify(question.choices),
      question.answerKey,
      question.explanation || "",
      question.difficulty,
      question.readingContext ? JSON.stringify(question.readingContext) : null
    )
  ));
  await env.DB.batch(statements);
  return {
    sessionId,
    subjectId,
    mode,
    progress: { current: 1, total: selected.length },
    question: publicQuestion(selected[0])
  };
}
async function submitAnswer(env, familyId, sessionId, body, idempotencyKey) {
  if (!idempotencyKey || idempotencyKey.length > 200) throw new HttpError(422, "IDEMPOTENCY_REQUIRED", "Idempotency-Key wajib diisi.");
  const session = await env.DB.prepare("SELECT * FROM quiz_sessions WHERE id = ? AND family_id = ?").bind(sessionId, familyId).first();
  if (!session) throw new HttpError(404, "SESSION_NOT_FOUND", "Sesi latihan tidak ditemukan.");
  const duplicate = await env.DB.prepare("SELECT response_json FROM quiz_answers WHERE session_id = ? AND idempotency_key = ?").bind(sessionId, idempotencyKey).first();
  if (duplicate?.response_json) return JSON.parse(duplicate.response_json);
  if (session.completed_at) throw new HttpError(409, "SESSION_COMPLETE", "Sesi latihan sudah selesai.");
  const position = Number(session.current_index);
  const row = await dbQuestion(env, sessionId, position);
  if (!row) throw new HttpError(409, "QUESTION_STATE_INVALID", "Posisi soal pada sesi tidak valid.");
  if (String(body?.questionId || "") !== row.question_id) throw new HttpError(409, "QUESTION_MISMATCH", "Soal yang dijawab bukan soal aktif.");
  const skipped = Boolean(body?.skip);
  const answer = skipped ? "__SKIP__" : String(body?.answer ?? "").trim();
  if (!skipped && !answer) throw new HttpError(422, "ANSWER_REQUIRED", "Jawaban belum diisi.");
  const question = questionFromDb2(row);
  if (question.type === "open-response") throw new HttpError(409, "WRITING_NOT_AVAILABLE_IN_PRACTICE", "Writing digunakan di Exam Simulation dan belum dinilai otomatis di latihan harian.");
  const correct = skipped ? false : isCorrectAnswer(question, answer);
  const now = Date.now();
  const nextIndex = position + 1;
  const complete = nextIndex >= Number(session.total_questions);
  const nextRow = complete ? null : await dbQuestion(env, sessionId, nextIndex);
  const finalCorrect = Number(session.correct_count) + (correct ? 1 : 0);
  let summary = null;
  if (complete) {
    const previousSkipped = await env.DB.prepare(`SELECT COUNT(*) AS count FROM quiz_answers WHERE session_id = ? AND answer = '__SKIP__'`).bind(sessionId).first();
    const skippedCount = Number(previousSkipped?.count || 0) + (skipped ? 1 : 0);
    const total = Number(session.total_questions);
    const wrong = Math.max(0, total - finalCorrect - skippedCount);
    const score2 = total ? Math.round(finalCorrect / total * 100) : 0;
    const perfectBonusCoins = score2 === 100 ? 100 : 0;
    summary = {
      score: score2,
      correct: finalCorrect,
      wrong,
      skipped: skippedCount,
      total,
      xpEarned: finalCorrect * 10 + 20,
      coinsEarned: finalCorrect * 50 + perfectBonusCoins,
      completionXp: 20,
      perfectBonusCoins
    };
  }
  const response = {
    correct,
    skipped,
    correctAnswer: correctAnswerFor2(question),
    explanation: question.explanation,
    xpEarned: correct ? 10 : 0,
    coinEarned: correct ? 50 : 0,
    sessionComplete: complete,
    progress: { current: complete ? Number(session.total_questions) : nextIndex + 1, total: Number(session.total_questions) },
    ...summary ? { summary } : {},
    ...nextRow ? { nextQuestion: publicQuestion(questionFromDb2(nextRow)) } : {}
  };
  const statements = [
    env.DB.prepare(`INSERT INTO quiz_answers (session_id, question_id, answer, correct, answered_at, idempotency_key, response_json)
                    VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(sessionId, row.question_id, answer.slice(0, 1e3), correct ? 1 : 0, now, idempotencyKey, JSON.stringify(response)),
    env.DB.prepare(`UPDATE quiz_sessions SET current_index = ?, correct_count = correct_count + ?, updated_at = ?, completed_at = ? WHERE id = ? AND family_id = ?`).bind(nextIndex, correct ? 1 : 0, now, complete ? now : null, sessionId, familyId),
    env.DB.prepare(`INSERT INTO progress_summary (family_id, profile_id, subject_id, attempted, correct, last_practiced_at)
                    VALUES (?, ?, ?, 1, ?, ?)
                    ON CONFLICT(family_id, profile_id, subject_id) DO UPDATE SET
                      attempted = attempted + 1,
                      correct = correct + excluded.correct,
                      last_practiced_at = excluded.last_practiced_at`).bind(familyId, session.profile_id, session.subject_id, correct ? 1 : 0, now)
  ];
  try {
    await env.DB.batch(statements);
  } catch (error) {
    const raced = await env.DB.prepare("SELECT response_json FROM quiz_answers WHERE session_id = ? AND idempotency_key = ?").bind(sessionId, idempotencyKey).first();
    if (raced?.response_json) return JSON.parse(raced.response_json);
    throw error;
  }
  return response;
}

// backend/src/index.js
async function health(env) {
  const result = {
    ok: true,
    service: "ubaybian-api",
    version: "0.6.2",
    db: {
      bound: Boolean(env.DB),
      schemaReady: false,
      examSchemaReady: false,
      assessmentContextReady: false,
      achievementLedgerReady: false
    },
    gateway: {
      urlConfigured: Boolean(env.APPS_SCRIPT_URL),
      secretConfigured: Boolean(env.APPS_SCRIPT_SECRET)
    },
    setupTokenConfigured: Boolean(env.SETUP_TOKEN)
  };
  if (!env.DB || typeof env.DB.prepare !== "function") return result;
  try {
    const tables = await env.DB.prepare(`
      SELECT name
      FROM sqlite_master
      WHERE type = 'table'
        AND name IN (
          'family_accounts', 'profiles', 'sessions', 'quiz_sessions', 'quiz_session_questions', 'quiz_answers', 'progress_summary',
          'exam_sessions', 'exam_session_questions', 'exam_answers', 'achievements'
        )
    `).all();
    const names = new Set((tables.results || []).map((row) => row.name));
    result.db.schemaReady = ["family_accounts", "profiles", "sessions", "quiz_sessions", "quiz_session_questions", "quiz_answers", "progress_summary"].every((name) => names.has(name));
    result.db.examSchemaReady = ["exam_sessions", "exam_session_questions", "exam_answers"].every((name) => names.has(name));
    result.db.achievementLedgerReady = names.has("achievements");
    if (result.db.examSchemaReady) {
      const columns = await env.DB.prepare("PRAGMA table_info(exam_sessions)").all();
      const columnNames = new Set((columns.results || []).map((row) => String(row.name || "")));
      result.db.assessmentContextReady = [
        "assessment_definition_id",
        "academic_year",
        "grade",
        "semester",
        "assessment_type",
        "blueprint_version",
        "selection_strategy"
      ].every((name) => columnNames.has(name));
    }
  } catch (error) {
    console.error("HEALTH_DB_CHECK_FAILED", error);
  }
  return result;
}
async function handler(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (request.method === "GET" && path === "/v1/health") return json(await health(env));
  if (request.method === "POST" && path === "/v1/setup") {
    const body = await readJson(request);
    const result = await setupFamily(env, body, request.headers.get("X-Setup-Token") || "");
    return json({ ok: true, family: result }, 201);
  }
  if (request.method === "POST" && path === "/v1/auth/login") {
    const result = await login(env, await readJson(request));
    const profiles = await familyProfiles(env, result.family.id);
    return json({ token: result.token, expiresAt: result.expiresAt, family: result.family, profiles });
  }
  if (request.method === "POST" && path === "/v1/auth/logout") {
    await logout(request, env);
    return json({ ok: true });
  }
  if (request.method === "GET" && path === "/v1/auth/me") {
    const session = await requireSession(request, env);
    return json({ family: session.family, profiles: await familyProfiles(env, session.familyId) });
  }
  if (request.method === "GET" && path === "/v1/progress") {
    const session = await requireSession(request, env);
    return json({ items: await progressForFamily(env, session.familyId) });
  }
  if (request.method === "GET" && path === "/v1/parent/status") {
    const session = await requireSession(request, env);
    return json(await parentAccessStatus(env, session.familyId));
  }
  if (request.method === "POST" && path === "/v1/parent/pin") {
    const session = await requireSession(request, env);
    const body = await readJson(request);
    return json(await setParentPin(env, session.familyId, body?.familyPassword, body?.pin));
  }
  if (request.method === "POST" && path === "/v1/parent/unlock") {
    const session = await requireSession(request, env);
    const body = await readJson(request);
    return json(await unlockParentAccess(env, session.familyId, body?.pin));
  }
  if (request.method === "POST" && path === "/v1/parent/lock") {
    const session = await requireSession(request, env);
    return json(await lockParentAccess(request, env, session.familyId));
  }
  const dashboardParams = routeMatch(path, "/v1/dashboard/:profileId");
  if (request.method === "GET" && dashboardParams) {
    const session = await requireSession(request, env);
    const profile = await requireProfile(env, session.familyId, dashboardParams.profileId);
    return json(await dashboardForProfile2(env, session.familyId, profile, ctx));
  }
  const progressParams = routeMatch(path, "/v1/progress/:profileId");
  if (request.method === "GET" && progressParams) {
    const session = await requireSession(request, env);
    const profile = await requireProfile(env, session.familyId, progressParams.profileId);
    return json({ items: await progressForFamily(env, session.familyId, profile.id) });
  }
  const assessmentCatalogParams = routeMatch(path, "/v1/assessments/:profileId");
  if (request.method === "GET" && assessmentCatalogParams) {
    const session = await requireSession(request, env);
    const profile = await requireProfile(env, session.familyId, assessmentCatalogParams.profileId);
    const subjectId = String(url.searchParams.get("subjectId") || "").trim();
    const academicYear = String(url.searchParams.get("academicYear") || "").trim();
    const semester = Number(url.searchParams.get("semester")) || null;
    const assessmentType = String(url.searchParams.get("assessmentType") || "").trim();
    const items = listAssessmentDefinitions({ profileSlug: profile.slug }).filter((item) => Number(item.grade) === Number(profile.grade)).filter((item) => !subjectId || item.subjectId === subjectId).filter((item) => !academicYear || item.academicYear === academicYear).filter((item) => !semester || Number(item.semester) === semester).filter((item) => !assessmentType || item.assessmentType === assessmentType).map(publicAssessmentDefinition);
    return json({ items });
  }
  const gameStatusParams = routeMatch(path, "/v1/games/:profileId/status");
  if (request.method === "GET" && gameStatusParams) {
    const session = await requireSession(request, env);
    const profile = await requireProfile(env, session.familyId, gameStatusParams.profileId);
    return json(await gameStatus(env, session.familyId, profile));
  }
  const gameStartParams = routeMatch(path, "/v1/games/:profileId/start");
  if (request.method === "POST" && gameStartParams) {
    const session = await requireSession(request, env);
    const profile = await requireProfile(env, session.familyId, gameStartParams.profileId);
    const body = await readJson(request);
    return json(await startGame(env, session.familyId, profile, String(body?.gameId || "")), 201);
  }
  const gameFinishParams = routeMatch(path, "/v1/games/:profileId/finish");
  if (request.method === "POST" && gameFinishParams) {
    const session = await requireSession(request, env);
    const profile = await requireProfile(env, session.familyId, gameFinishParams.profileId);
    const body = await readJson(request);
    return json(await finishGame(env, session.familyId, profile, String(body?.sessionId || ""), body?.score));
  }
  const rewardParams = routeMatch(path, "/v1/rewards/:profileId");
  if (request.method === "GET" && rewardParams) {
    const session = await requireSession(request, env);
    const profile = await requireProfile(env, session.familyId, rewardParams.profileId);
    return json(await rewardShop(env, session.familyId, profile));
  }
  const rewardRequestParams = routeMatch(path, "/v1/rewards/:profileId/requests");
  if (request.method === "POST" && rewardRequestParams) {
    const session = await requireSession(request, env);
    const profile = await requireProfile(env, session.familyId, rewardRequestParams.profileId);
    const body = await readJson(request);
    return json(await requestReward(env, session.familyId, profile, String(body?.rewardId || "")), 201);
  }
  const rewardResolveParams = routeMatch(path, "/v1/rewards/:profileId/requests/:requestId/resolve");
  if (request.method === "POST" && rewardResolveParams) {
    const session = await requireSession(request, env);
    const profile = await requireProfile(env, session.familyId, rewardResolveParams.profileId);
    await requireParentAccess(request, env, session.familyId);
    const body = await readJson(request);
    return json(await resolveReward(env, session.familyId, profile, rewardResolveParams.requestId, String(body?.decision || "")));
  }
  if (request.method === "POST" && path === "/v1/quiz/sessions") {
    const session = await requireSession(request, env);
    const body = await readJson(request);
    const profile = await requireProfile(env, session.familyId, String(body?.profileId || ""));
    return json(await startQuiz(
      env,
      session.familyId,
      profile,
      String(body?.subjectId || ""),
      body?.limit,
      body?.mode
    ), 201);
  }
  const answerParams = routeMatch(path, "/v1/quiz/sessions/:sessionId/answers");
  if (request.method === "POST" && answerParams) {
    const session = await requireSession(request, env);
    const body = await readJson(request);
    return json(await submitAnswer(env, session.familyId, answerParams.sessionId, body, request.headers.get("Idempotency-Key") || ""));
  }
  if (request.method === "POST" && path === "/v1/exam/sessions") {
    const session = await requireSession(request, env);
    const body = await readJson(request);
    const profile = await requireProfile(env, session.familyId, String(body?.profileId || ""));
    return json(await startExam(
      env,
      session.familyId,
      profile,
      String(body?.subjectId || "")
    ), 201);
  }
  const examQuestionParams = routeMatch(path, "/v1/exam/sessions/:sessionId/questions/:position");
  if (request.method === "GET" && examQuestionParams) {
    const session = await requireSession(request, env);
    return json(await getExamQuestion(env, session.familyId, examQuestionParams.sessionId, examQuestionParams.position));
  }
  const examAnswerParams = routeMatch(path, "/v1/exam/sessions/:sessionId/answers");
  if (request.method === "POST" && examAnswerParams) {
    const session = await requireSession(request, env);
    return json(await saveExamAnswer(env, session.familyId, examAnswerParams.sessionId, await readJson(request)));
  }
  const examFinishParams = routeMatch(path, "/v1/exam/sessions/:sessionId/finish");
  if (request.method === "POST" && examFinishParams) {
    const session = await requireSession(request, env);
    return json(await finishExam(env, session.familyId, examFinishParams.sessionId));
  }
  throw new HttpError(404, "NOT_FOUND", "Endpoint tidak ditemukan.");
}
var index_default = {
  async fetch(request, env, ctx) {
    let cors = {};
    try {
      cors = corsHeaders(request, env);
      if (request.method === "OPTIONS") return withCors(new Response(null, { status: 204 }), cors);
      return withCors(await handler(request, env, ctx), cors);
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500;
      const code = error instanceof HttpError ? error.code : "INTERNAL_ERROR";
      const message = error instanceof HttpError ? error.message : "Terjadi kesalahan pada layanan belajar.";
      console.error(code, error);
      return withCors(json({ code, message }, status), cors);
    }
  }
};

// backend/src/launch-baseline.js
var LAUNCH_BASELINE_KEY = "production-launch-2026-09-13-v1";
var OPTIONAL_PROGRESS_TABLES = Object.freeze([
  "game_sessions",
  "reward_requests",
  "achievements"
]);

// backend/src/worker.js
var VERSION = "0.9.4";
var baselineSnapshot = null;
var baselineInflight = null;
function isSetupRequest(request) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  return request.method === "POST" && path === "/v1/setup";
}
async function readProductionLaunchBaseline(env) {
  const row = await env.DB.prepare("SELECT reset_at FROM launch_resets WHERE reset_key = ?").bind(LAUNCH_BASELINE_KEY).first();
  if (!row) throw new Error("Historical launch marker missing; manual investigation required.");
  return { alreadyApplied: true, ready: true, resetAt: Number(row.reset_at || 0) };
}
async function productionLaunchBaseline(env) {
  if (baselineSnapshot) return baselineSnapshot;
  if (baselineInflight) return baselineInflight;
  baselineInflight = readProductionLaunchBaseline(env).then((result) => {
    if (result?.applied || result?.alreadyApplied) baselineSnapshot = result;
    return result;
  }).finally(() => {
    baselineInflight = null;
  });
  return baselineInflight;
}
async function patchHealthResponse(request, response, baseline) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (request.method !== "GET" || path !== "/v1/health" || !response.ok) return response;
  try {
    const payload = await response.clone().json();
    payload.version = VERSION;
    payload.db = payload.db || {};
    payload.db.launchBaselineApplied = Boolean(baseline?.applied || baseline?.alreadyApplied);
    payload.db.launchBaselineResetAt = Number(baseline?.resetAt || 0) || null;
    return new Response(JSON.stringify(payload), {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers
    });
  } catch {
    return response;
  }
}
var worker_default = {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS" || isSetupRequest(request)) {
      return index_default.fetch(request, env, ctx);
    }
    let cors = {};
    try {
      cors = corsHeaders(request, env);
      const baseline = await productionLaunchBaseline(env);
      const response = await index_default.fetch(request, env, ctx);
      return await patchHealthResponse(request, response, baseline);
    } catch (error) {
      console.error("PRODUCTION_LAUNCH_BASELINE_FAILED", error);
      return withCors(json({
        code: "LAUNCH_BASELINE_FAILED",
        message: "Persiapan data awal UbayBian belum selesai. Coba lagi sebentar."
      }, 503), cors);
    }
  }
};
export {
  worker_default as default,
  readProductionLaunchBaseline
};
