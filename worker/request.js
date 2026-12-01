import { check } from "./game.js";

const bodyLimit = 8192;

export async function readJson(request) {
  check(Number(request.headers.get("Content-Length")) <= bodyLimit, "Request too large.", 413);
  if (!request.body) return {};
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > bodyLimit) {
        void reader.cancel().catch(() => {});
        check(false, "Request too large.", 413);
      }
      body += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
  try {
    return JSON.parse(body + decoder.decode() || "{}");
  } catch {
    check(false, "Invalid JSON.");
  }
}
