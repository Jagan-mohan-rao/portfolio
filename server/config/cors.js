const configuredOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

export function isAllowedDevOrigin(origin) {
  if (!origin) return true;
  if (configuredOrigins.includes(origin)) return true;

  try {
    const url = new URL(origin);
    const isVitePort = Number(url.port) >= 5173 && Number(url.port) <= 5180;
    const isLocalHost = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
    const isLanHost = /^(10|172\.(1[6-9]|2\d|3[0-1])|192\.168)\./.test(url.hostname);

    return url.protocol === "http:" && isVitePort && (isLocalHost || isLanHost);
  } catch {
    return false;
  }
}

export const corsOptions = {
  origin(origin, callback) {
    callback(isAllowedDevOrigin(origin) ? null : new Error(`CORS blocked origin: ${origin}`), origin || true);
  },
  credentials: true
};
