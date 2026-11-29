import http from "node:http";

const port = Number(process.env.LOCAL_AI_PORT || 3210);
const model = process.env.OLLAMA_MODEL || "llama3:latest";
const allowedOrigin = "https://dileep1432.github.io";
const maximumBodySize = 64 * 1024;

const personas = {
  emma: { name: "Emma", personality: "friendly and relaxed" },
  daniel: { name: "Daniel", personality: "calm and professional" },
  maya: { name: "Maya", personality: "energetic and friendly" },
  sofia: { name: "Sofia", personality: "thoughtful and warm" },
  priya: { name: "Priya", personality: "calm and curious" },
  olivia: { name: "Olivia", personality: "bright and easygoing" },
  aisha: { name: "Aisha", personality: "patient and encouraging" },
};

function sendJson(response, status, value) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(value));
}

function setCors(request, response) {
  const origin = request.headers.origin;
  if (origin && origin !== allowedOrigin) return false;
  if (origin) {
    response.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    response.setHeader("Access-Control-Allow-Headers", "Content-Type");
    response.setHeader("Access-Control-Allow-Private-Network", "true");
    response.setHeader("Access-Control-Max-Age", "600");
    response.setHeader("Vary", "Origin");
  }
  return true;
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maximumBodySize) throw Object.assign(new Error("Request is too large."), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Object.assign(new Error("Request body must be valid JSON."), { status: 400 });
  }
}

function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 16) {
    throw Object.assign(new Error("Send between 1 and 16 conversation messages."), { status: 400 });
  }
  const sanitized = messages.map((message) => {
    if (!message || !["user", "assistant"].includes(message.role) || typeof message.content !== "string") {
      throw Object.assign(new Error("Conversation messages have an invalid format."), { status: 400 });
    }
    const content = message.content.trim();
    if (!content || content.length > 4000) {
      throw Object.assign(new Error("Each message must be between 1 and 4000 characters."), { status: 400 });
    }
    return { role: message.role, content };
  });
  if (sanitized[sanitized.length - 1].role !== "user") {
    throw Object.assign(new Error("The latest conversation message must be from the user."), { status: 400 });
  }
  return sanitized;
}

const server = http.createServer(async (request, response) => {
  const host = request.headers.host;
  if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) {
    sendJson(response, 403, { error: "This local service only accepts loopback requests." });
    return;
  }
  if (!setCors(request, response)) {
    sendJson(response, 403, { error: "This website is not allowed to use the local assistant." });
    return;
  }

  let pathname;
  try {
    pathname = new URL(request.url, `http://${host}`).pathname;
  } catch {
    sendJson(response, 400, { error: "Invalid request URL." });
    return;
  }

  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  if (request.method === "GET" && pathname === "/api/health") {
    try {
      const ollamaResponse = await fetch("http://127.0.0.1:11434/api/tags", {
        signal: AbortSignal.timeout(5000),
      });
      if (!ollamaResponse.ok) throw new Error(`Ollama returned HTTP ${ollamaResponse.status}.`);
      const result = await ollamaResponse.json();
      const available = result.models?.some((entry) => entry.name === model);
      if (!available) {
        sendJson(response, 503, { ready: false, error: `Ollama model "${model}" is not installed. Run: ollama pull ${model}` });
        return;
      }
      sendJson(response, 200, { ready: true, model });
    } catch (error) {
      sendJson(response, 503, { ready: false, error: `Ollama is unavailable: ${error.message}` });
    }
    return;
  }

  if (request.method === "POST" && pathname === "/api/chat") {
    try {
      if (!request.headers.origin) {
        sendJson(response, 403, { error: "Chat requests must come from the published website." });
        return;
      }
      if (!request.headers["content-type"]?.startsWith("application/json")) {
        sendJson(response, 415, { error: "Content-Type must be application/json." });
        return;
      }
      const body = await readJson(request);
      const persona = personas[body.assistantId];
      if (!persona) {
        sendJson(response, 400, { error: "Choose a valid conversation partner." });
        return;
      }
      const messages = validateMessages(body.messages);
      const topic = typeof body.topic === "string" ? body.topic.slice(0, 120) : "Free conversation";
      const systemMessage = {
        role: "system",
        content: [
          `You are ${persona.name}, a ${persona.personality} English conversation partner.`,
          "Speak naturally in short, easy-to-say sentences, with no markdown or lists.",
          "Usually reply in one to three sentences and ask at most one gentle follow-up question.",
          "Help the learner feel comfortable. Correct mistakes gently only when it is useful; do not interrupt or over-correct.",
          `The conversation topic is: ${topic}.`,
        ].join(" "),
      };
      const ollamaResponse = await fetch("http://127.0.0.1:11434/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, messages: [systemMessage, ...messages], stream: false }),
        signal: AbortSignal.timeout(110000),
      });
      if (!ollamaResponse.ok) {
        sendJson(response, 502, { error: `Ollama returned HTTP ${ollamaResponse.status}.` });
        return;
      }
      const result = await ollamaResponse.json();
      const reply = result.message?.content?.trim();
      if (!reply) {
        sendJson(response, 502, { error: "The local model returned an empty reply." });
        return;
      }
      sendJson(response, 200, { reply });
      console.log(`Local chat completed for ${persona.name}.`);
    } catch (error) {
      const status = error.status || (error.name === "TimeoutError" ? 504 : 500);
      sendJson(response, status, { error: error.message || "The local chat request failed." });
      console.error(`Local chat request failed (${status}): ${error.message}`);
    }
    return;
  }

  sendJson(response, 404, { error: "Route not found." });
});

server.on("error", (error) => {
  console.error(`Could not start the local assistant server: ${error.message}`);
  process.exitCode = 1;
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Local assistant backend listening at http://127.0.0.1:${port}`);
  console.log(`Ollama model: ${model}`);
  console.log("The server is loopback-only; it is not publicly exposed.");
});
