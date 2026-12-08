import { Hono } from "hono";
import { cors } from "hono/cors";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createMcpServer } from "./server.js";

export function createApp(allowedOrigins: string[] = ["*"]) {
  const sessions = new Map<string, WebStandardStreamableHTTPServerTransport>();

  const app = new Hono();

  app.use(
    "*",
    cors({
      origin:
        allowedOrigins.length === 1 && allowedOrigins[0] === "*"
          ? "*"
          : allowedOrigins,
      allowMethods: ["GET", "POST", "DELETE", "OPTIONS"],
      allowHeaders: [
        "Content-Type",
        "mcp-session-id",
        "Last-Event-ID",
        "mcp-protocol-version",
      ],
      exposeHeaders: ["mcp-session-id", "mcp-protocol-version"],
    })
  );

  app.get("/health", (c) => c.json({ status: "ok" }));

  app.all("/mcp", async (c) => {
    const sessionId = c.req.header("mcp-session-id");

    if (sessionId && sessions.has(sessionId)) {
      return sessions.get(sessionId)!.handleRequest(c.req.raw);
    }

    // Stateless transport: the SDK lets a server connect to only one
    // transport, so each request gets its own server and transport.
    const server = createMcpServer();
    const transport = new WebStandardStreamableHTTPServerTransport();
    await server.connect(transport);

    const response = await transport.handleRequest(c.req.raw);

    const newSessionId = response.headers.get("mcp-session-id");
    if (newSessionId) {
      sessions.set(newSessionId, transport);
      transport.onclose = () => {
        sessions.delete(newSessionId);
      };
    }

    return response;
  });

  return app;
}
