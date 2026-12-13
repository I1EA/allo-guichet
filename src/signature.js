import crypto from "node:crypto";

export function twilioSignature(authToken, url, params = {}) {
  const keys = Object.keys(params).sort();
  let data = url;
  for (const key of keys) data += key + String(params[key] ?? "");
  return crypto.createHmac("sha1", authToken).update(data, "utf8").digest("base64");
}

export function validTwilioSignature(authToken, url, params, signature) {
  if (!authToken || !signature) return false;
  const expected = twilioSignature(authToken, url, params);
  const left = Buffer.from(expected);
  const right = Buffer.from(String(signature));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

export function publicRequestUrl(req, config) {
  const pathAndQuery = req.url || "/";
  if (config.publicBaseUrl) return `${config.publicBaseUrl}${pathAndQuery}`;
  const forwardedProto = header(req, "x-forwarded-proto");
  const proto = forwardedProto || (req.socket?.encrypted ? "https" : "http");
  const host = header(req, "x-forwarded-host") || req.headers.host || "localhost";
  return `${proto}://${host}${pathAndQuery}`;
}

function header(req, name) {
  const value = req.headers[name];
  if (!value) return "";
  return String(Array.isArray(value) ? value[0] : value).split(",")[0].trim();
}
