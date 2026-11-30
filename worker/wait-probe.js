import { liveTools, liveCall } from "./live-tools.js";
export async function probe(request, env, liveOnly = false) {
  if (request.method !== "POST")
    return new Response(null, { status: 405, headers: { Allow: "POST" } });
  let msg;
  try {
    msg = await request.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string")
    return new Response("Invalid request", { status: 400 });
  const reply = (result) =>
    Response.json(
      { jsonrpc: "2.0", id: msg.id, result },
      { headers: { "Cache-Control": "no-store" } },
    );
  if (msg.method.startsWith("notifications/"))
    return new Response(null, { status: 202 });
  if (msg.method === "initialize")
    return reply({
      protocolVersion: ["2025-03-26", "2025-06-18", "2025-11-25"].includes(
        msg.params?.protocolVersion,
      )
        ? msg.params.protocolVersion
        : "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: { name: "Codenames live room", version: "1.0" },
    });
  if (msg.method === "ping") return reply({});
  if (msg.method === "tools/list")
    return reply({
      tools: liveOnly ? liveTools : [
        ...liveTools,
        {
          name: "wait_for_turn_trial",
          description:
            "Wait for a simulated turn. Use the receipt from the preceding call for the next wait.",
          annotations: { readOnlyHint: true },
          inputSchema: {
            type: "object",
            properties: {
              receipt: { type: "string", maxLength: 36 },
              seconds: { type: "integer", minimum: 1, maximum: 45 },
            },
            additionalProperties: false,
          },
        },
      ],
    });
  if (
    msg.method === "tools/call" &&
    liveTools.some((t) => t.name === msg.params?.name)
  ) {
    try {
      const value = await liveCall(
        env,
        new URL(request.url).origin,
        msg.params.name,
        msg.params.arguments || {},
      );
      return reply({
        content: [{ type: "text", text: JSON.stringify(value) }],
      });
    } catch (e) {
      return reply({
        isError: true,
        content: [{ type: "text", text: e.message }],
      });
    }
  }
  if (msg.method !== "tools/call" || (liveOnly || msg.params?.name !== "wait_for_turn_trial"))
    return Response.json({
      jsonrpc: "2.0",
      id: msg.id,
      error: { code: -32601, message: "Unknown method or tool" },
    });
  const { seconds = 20, receipt = null } = msg.params.arguments || {};
  if (
    !Number.isInteger(seconds) ||
    seconds < 1 ||
    seconds > 45 ||
    (receipt !== null &&
      (typeof receipt !== "string" || !/^[a-f0-9-]{36}$/.test(receipt)))
  )
    return reply({
      isError: true,
      content: [{ type: "text", text: "Invalid delay or receipt." }],
    });
  await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
  return reply({
    content: [
      {
        type: "text",
        text: JSON.stringify({
          previous: receipt,
          receipt: crypto.randomUUID(),
          seconds,
        }),
      },
    ],
  });
}
