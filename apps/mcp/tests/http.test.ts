import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import { serve, type ServerType } from "@hono/node-server";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createApp } from "../src/app";

let httpServer: ServerType;
let url: URL;

beforeAll(async () => {
  await new Promise<void>((resolve) => {
    httpServer = serve({ fetch: createApp().fetch, port: 0 }, (info) => {
      url = new URL(`http://127.0.0.1:${(info as AddressInfo).port}/mcp`);
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise((resolve) => httpServer.close(resolve));
});

async function runClientSequence() {
  const client = new Client({ name: "http-test", version: "1.0.0" });
  // connect() sends initialize and then the initialized notification.
  await client.connect(new StreamableHTTPClientTransport(url));

  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name)).toContain("assemble_document");

  const result = await client.callTool({
    name: "assemble_document",
    arguments: { title: "T", description: "D", html: "<p>hello</p>" },
  });
  expect(result.isError).toBeFalsy();
  const [first] = result.content as Array<{ type: string; text: string }>;
  expect(first.type).toBe("text");
  expect(first.text).toContain("<p>hello</p>");

  await client.close();
}

describe("MCP HTTP server", () => {
  it("handles initialize, initialized, tools/list and a tool call", async () => {
    await runClientSequence();
  });

  it("serves a second client after the first one", async () => {
    await runClientSequence();
    await runClientSequence();
  });
});
