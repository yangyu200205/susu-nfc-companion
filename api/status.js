// 返回服务端是否已配置环境变量 Key（用于隐藏配置提示）
const { resolveProviderConfig } = require("./chat");

module.exports = function handler(req, res) {
  const cfg = resolveProviderConfig();
  res.status(200).json({
    serverConfigured: Boolean(cfg.apiKey),
    provider: cfg.apiKey ? cfg.provider : "demo"
  });
};
