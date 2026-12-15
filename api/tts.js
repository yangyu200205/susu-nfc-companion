// 玉镜白酥酥 · 神经网络软萌少女语音接口（纯 Node.js，兼容本地 server.js 与云端部署）
const { MsEdgeTTS, OUTPUT_FORMAT } = require("msedge-tts");

const ttsCache = new Map();

async function synthesizeVoice(rawText, style = "xiaoyi") {
  const clean = String(rawText || "")
    .replace(/（[^）]*）|\([^)]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
  if (!clean) throw new Error("没有可朗读的文字");

  const preset = style === "xiaoxiao"
    ? { voice: "zh-CN-XiaoxiaoNeural", rate: "-5%", pitch: "+10Hz" }
    : { voice: "zh-CN-XiaoyiNeural", rate: "-4%", pitch: "+14Hz" };

  const key = `${preset.voice}|${preset.rate}|${preset.pitch}|${clean}`;
  if (ttsCache.has(key)) return ttsCache.get(key);

  const tts = new MsEdgeTTS();
  await tts.setMetadata(preset.voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(clean, { rate: preset.rate, pitch: preset.pitch });

  const chunks = [];
  for await (const chunk of audioStream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const buf = Buffer.concat(chunks);
  if (!buf.length) throw new Error("语音合成结果为空");

  if (ttsCache.size > 40) ttsCache.delete(ttsCache.keys().next().value);
  ttsCache.set(key, buf);
  return buf;
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  try {
    const buf = await synthesizeVoice(req.body?.text, req.body?.style);
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).send(buf);
  } catch (err) {
    return res.status(500).json({ error: err.message || "语音生成失败" });
  }
};

module.exports.synthesizeVoice = synthesizeVoice;
