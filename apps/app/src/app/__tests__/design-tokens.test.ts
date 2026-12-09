import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";

const globalsCss = readFileSync(resolve(__dirname, "../globals.css"), "utf8");

describe("globals.css design tokens", () => {
  it("defines --border-default once, as an alias of --color-border", () => {
    const definitions = [...globalsCss.matchAll(/--border-default:\s*([^;]+);/g)].map(
      (match) => match[1].trim()
    );

    expect(definitions).toEqual(["var(--color-border)"]);
  });
});
