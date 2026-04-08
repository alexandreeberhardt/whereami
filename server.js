const { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { createServer } = require("node:http");
const { extname, join, normalize, relative, resolve } = require("node:path");

const port = Number(process.env.PORT || 3000);
const publicRoot = __dirname;
const dataDir = process.env.DATA_DIR || join(__dirname, "data");
const leaderboardPath = join(dataDir, "leaderboard.json");
const maxLeaderboardEntries = 10;
const roundLimit = 20;

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
};

function ensureLeaderboardFile() {
  if (!existsSync(dataDir)) {
    mkdirSync(dataDir, { recursive: true });
  }
  if (!existsSync(leaderboardPath)) {
    writeFileSync(leaderboardPath, "[]\n");
  }
}

function sortLeaderboard(leaderboard) {
  return [...leaderboard].sort((first, second) => {
    if (second.score !== first.score) {
      return second.score - first.score;
    }
    if (second.accuracy !== first.accuracy) {
      return second.accuracy - first.accuracy;
    }
    return first.createdAt - second.createdAt;
  });
}

function readLeaderboard() {
  ensureLeaderboardFile();
  try {
    const leaderboard = JSON.parse(readFileSync(leaderboardPath, "utf8"));
    if (Array.isArray(leaderboard)) {
      return sortLeaderboard(leaderboard).slice(0, maxLeaderboardEntries);
    }
  } catch {
    writeFileSync(leaderboardPath, "[]\n");
  }
  return [];
}

function writeLeaderboard(leaderboard) {
  ensureLeaderboardFile();
  writeFileSync(leaderboardPath, `${JSON.stringify(leaderboard, null, 2)}\n`);
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(payload));
}

function readRequestBody(request) {
  return new Promise((resolveBody, rejectBody) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 10_000) {
        rejectBody(new Error("Body too large"));
        request.destroy();
      }
    });
    request.on("end", () => resolveBody(body));
    request.on("error", rejectBody);
  });
}

function cleanName(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().replace(/\s+/g, " ").slice(0, 20);
}

function buildLeaderboardEntry(payload) {
  const name = cleanName(payload.name);
  const score = Number(payload.score);
  const correct = Number(payload.correct);
  const rounds = Number(payload.rounds);

  if (!name || !Number.isInteger(score) || !Number.isInteger(correct) || rounds !== roundLimit) {
    return null;
  }
  if (score < 0 || score > roundLimit || correct < 0 || correct > roundLimit || score !== correct) {
    return null;
  }

  return {
    name,
    score,
    accuracy: Math.round((correct / roundLimit) * 100),
    correct,
    rounds,
    createdAt: Date.now(),
  };
}

async function handleLeaderboard(request, response) {
  if (request.method === "GET") {
    sendJson(response, 200, readLeaderboard());
    return;
  }

  if (request.method === "POST") {
    try {
      const payload = JSON.parse(await readRequestBody(request));
      const entry = buildLeaderboardEntry(payload);
      if (!entry) {
        sendJson(response, 400, { error: "Score invalide." });
        return;
      }

      const leaderboard = sortLeaderboard([...readLeaderboard(), entry]).slice(0, maxLeaderboardEntries);
      writeLeaderboard(leaderboard);
      sendJson(response, 200, leaderboard);
    } catch {
      sendJson(response, 400, { error: "Requete invalide." });
    }
    return;
  }

  response.writeHead(405, { Allow: "GET, POST" });
  response.end();
}

function isAllowedStaticPath(pathname) {
  return pathname === "/" ||
    pathname === "/index.html" ||
    pathname === "/app.js" ||
    pathname === "/styles.css" ||
    pathname.startsWith("/photos/");
}

function handleStaticRequest(pathname, response) {
  const staticPath = pathname === "/" ? "/index.html" : pathname;
  const normalizedPath = normalize(staticPath).replace(/\\/g, "/");
  const filePath = resolve(publicRoot, normalizedPath.replace(/^\/+/, ""));
  const relativePath = relative(publicRoot, filePath);

  if (!isAllowedStaticPath(normalizedPath) || relativePath.startsWith("..") || relativePath === "server.js") {
    response.writeHead(404);
    response.end("Not found");
    return;
  }

  const contentType = mimeTypes[extname(filePath)] || "application/octet-stream";
  const stream = createReadStream(filePath);
  stream.on("open", () => {
    response.writeHead(200, { "Content-Type": contentType });
    stream.pipe(response);
  });
  stream.on("error", () => {
    response.writeHead(404);
    response.end("Not found");
  });
}

const server = createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);

  if (url.pathname === "/api/leaderboard") {
    handleLeaderboard(request, response);
    return;
  }

  handleStaticRequest(url.pathname, response);
});

ensureLeaderboardFile();
server.listen(port, () => {
  console.log(`Serveur demarre sur http://localhost:${port}`);
});
