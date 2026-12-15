// 玉镜白酥酥 · 本地一键启动服务（零外部依赖，直接用 Node 运行）
const http = require("http");
const fs = require("fs");
const path = require("path");
const { handleChat, resolveProviderConfig } = require("./api/chat");
const { synthesizeVoice } = require("./api/tts");

// 自动读取同目录 .env 文件（若存在）
const envPath = path.join(__dirname, ".env");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
    }
  }
}

const PUBLIC_DIR = path.join(__dirname, "public");
const PORT = Number(process.env.PORT || 3456);
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml"
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", chunk => {
      data += chunk;
      if (data.length > 200000) reject(new Error("请求内容过大"));
    });
    req.on("end", () => {
      try { resolve(data ? JSON.parse(data) : {}); }
      catch { reject(new Error("JSON 格式错误")); }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  if (urlPath === "/api/status" && req.method === "GET") {
    const cfg = resolveProviderConfig();
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({
      serverConfigured: Boolean(cfg.apiKey),
      provider: cfg.apiKey ? cfg.provider : "demo"
    }));
  }

  if (urlPath === "/api/tts" && req.method === "POST") {
    try {
      const body = await readBody(req);
      const audioBuf = await synthesizeVoice(body.text, body.style);
      res.writeHead(200, {
        "Content-Type": "audio/mpeg",
        "Content-Length": audioBuf.length,
        "Cache-Control": "no-store"
      });
      return res.end(audioBuf);
    } catch (err) {
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ error: err.message || "语音生成失败" }));
    }
  }

  if (urlPath === "/api/chat" && req.method === "POST") {
    try {
      const body = await readBody(req);
      const result = await handleChat(body);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify(result));
    } catch (err) {
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ error: err.message || "服务出错" }));
    }
  }

  const safePath = path.normalize(urlPath === "/" ? "/index.html" : urlPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(PUBLIC_DIR, safePath);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    return fs.createReadStream(filePath).pipe(res);
  }

  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not Found");
});

const HOST = process.env.HOST || "0.0.0.0";
server.listen(PORT, HOST, () => {
  const cfg = resolveProviderConfig();
  console.log(`\n🎀 玉镜白酥酥 · NFC 陪伴小屋已启动`);
  console.log(`👉 打开浏览器访问：http://127.0.0.1:${PORT}`);
  console.log(`🤖 当前模式：${cfg.apiKey ? `真 AI 对话（${cfg.provider} / ${cfg.model}）` : "本地演示模式（可在 .env 或网页右上角设置中填入 DeepSeek / 火山方舟 API Key）"}\n`);
});
