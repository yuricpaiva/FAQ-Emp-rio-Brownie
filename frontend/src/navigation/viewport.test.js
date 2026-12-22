import { describe, expect, it } from "vitest";
import { nextMobileLayout } from "./viewport";

function matchMediaFor({ media, width }) {
  return (query) => {
    if (query === "print") return { matches: media === "print" };
    const maxWidth = query.match(/max-width:\s*(\d+)px/);
    const matchesWidth = maxWidth ? width <= Number(maxWidth[1]) : false;
    const wantsScreen = /\bscreen\b/.test(query);
    const matchesMedia = !wantsScreen || media === "screen";
    return { matches: matchesMedia && matchesWidth };
  };
}

describe("nextMobileLayout", () => {
  it("mantém o desktop durante a impressão A4", () => {
    expect(nextMobileLayout(false, matchMediaFor({ media: "print", width: 718 }))).toBe(false);
  });

  it("mantém o celular durante a impressão", () => {
    expect(nextMobileLayout(true, matchMediaFor({ media: "print", width: 718 }))).toBe(true);
  });

  it("usa o layout de celular quando a tela tem até 720px", () => {
    expect(nextMobileLayout(false, matchMediaFor({ media: "screen", width: 720 }))).toBe(true);
    expect(nextMobileLayout(true, matchMediaFor({ media: "screen", width: 721 }))).toBe(false);
  });
});
