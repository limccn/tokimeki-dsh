import { describe, expect, it } from "vitest";

import { buildAttachPlan, buildHostPlan, buildSharePlan } from "./plans.js";
import { ACP_COMMANDS, sanitizeText } from "./shared.js";

describe("tokimeki-dsh plans", () => {
  it("guides self-hosted hosting without executing deployment", () => {
    const plan = buildHostPlan({ path: "self-hosted", command: "codex" });
    expect(plan.path).toBe("self-hosted");
    expect(plan.steps.join("\n")).toContain("deploy.workers.cloudflare.com");
    expect(plan.commands).toContain("tokimeki host codex");
    expect(plan.warnings.join("\n")).toContain("never runs wrangler");
    expect(plan.warnings.join("\n")).toContain("TOKIMEKI_MASTER_TOKEN");
    expect(plan.warnings.join("\n")).toContain("429");
    expect(plan.warnings.join("\n")).toContain("config purge");
    expect(plan.steps.join("\n")).toContain("tokimeki login");
    expect(plan.commands.join("\n")).toContain("tokimeki host codex");
  });

  it("describes anonymous hosting limits without calling anon-host", () => {
    const plan = buildHostPlan({ path: "anonymous" });
    expect(plan.steps.join("\n")).toContain("tokiapi.app/tokimeki");
    expect(plan.warnings.join("\n")).toContain("429");
    expect(plan.warnings.join("\n")).toContain("never calls");
    expect(plan.warnings.join("\n")).toContain("six consecutive");
    expect(plan.productionStatus).toContain("2026-11-23");
    expect(plan.steps.join("\n")).toContain("tokimeki host");
    expect(plan.commands.join("\n")).toContain("tokimeki host claude");
    expect(plan.steps.join("\n")).toContain("there is no QR flag");
    expect(plan.steps.join("\n")).not.toContain("--show-qr");
    expect(plan.warnings.join("\n")).toContain("Daemon mode forbids");
  });

  it("supports the account --config template without reading the file", () => {
    const plan = buildHostPlan({
      path: "account",
      command: "gemini",
      configPath: "C:/Users/me/tokimeki-config.json",
    });
    expect(plan.commands.join("\n")).toContain(
      'tokimeki --config "C:/Users/me/tokimeki-config.json" gemini',
    );
    expect(plan.warnings.join("\n")).toContain("did not read");
    expect(plan.steps.join("\n")).toContain("tokimeki login");
    expect(plan.steps.join("\n")).toContain("tokimeki host");
    expect(() =>
      buildHostPlan({ path: "account", configPath: 'bad"; rm -rf /' }),
    ).toThrow(/invalid configPath/);
    expect(() =>
      buildHostPlan({ path: "account", configPath: "C:\\Users\\me\\" }),
    ).toThrow(/invalid configPath/);
  });

  it("rejects unknown paths and commands", () => {
    expect(() => buildHostPlan({ path: "internet" })).toThrow(/invalid path/);
    expect(() => buildHostPlan({ path: "self-hosted", command: "bash" })).toThrow(
      /invalid command/,
    );
  });

  it("never includes actual share URLs or tokens in attach plans", () => {
    const plan = buildAttachPlan({ source: "share-url", listen: false });
    expect(plan.commands.join("\n")).toContain("tokimeki attach");
    expect(plan.commands.join("\n")).not.toContain("#t-");
    expect(plan.warnings.join("\n")).toContain("capability secret");
    expect(plan.warnings.join("\n")).toContain("TOKIMEKI_PASSCODE");
    const listener = buildAttachPlan({ source: "env", listen: true });
    expect(listener.commands).toContain("tokimeki attach --listen");
    expect(listener.warnings.join("\n")).toContain("listener");
    expect(listener.warnings.join("\n")).toContain("--passcode");
    const config = buildAttachPlan({ source: "config" });
    expect(config.warnings.join("\n")).toContain("TOKIMEKI_CONFIG");
    expect(config.warnings.join("\n")).toContain("host-only");
  });

  it("returns sharing steps without secrets", () => {
    const plan = buildSharePlan();
    const text = JSON.stringify(plan);
    expect(plan.steps.join("\n")).toContain("F12");
    expect(text).not.toContain("sessionToken");
    expect(text).not.toContain("#t-");
    expect(plan.warnings.join("\n")).toContain("clipboard");
    expect(plan.steps.join("\n")).toContain("display.resize");
    expect(plan.warnings.join("\n")).toContain("display_size");
    expect(plan.steps.join("\n")).toContain("shares by default");
    expect(plan.steps.join("\n")).toContain("--qr/--show-qr (removed)");
    expect(plan.steps.join("\n")).toContain("tokimeki attach is the real viewer path");
    expect(plan.steps.join("\n")).toContain("tmux attach");
    expect(plan.warnings.join("\n")).toContain("capability secret");
    expect(plan.steps.join("\n")).toContain("in-banner share page");
    expect(plan.warnings.join("\n")).toContain("daemon/non-TTY");
  });

  it("exports all 14 ACP commands and accepts 0.1.13 aliases", () => {
    expect([...ACP_COMMANDS]).toEqual([
      "claude",
      "pi",
      "codex",
      "gemini",
      "cursor",
      "aider",
      "opencode",
      "goose",
      "amp",
      "kimi",
      "qoder",
      "codebuddy",
      "zcode",
      "omp",
    ]);
    expect(buildHostPlan({ path: "self-hosted", command: "kimi" }).commands).toContain(
      "tokimeki host kimi",
    );
    expect(buildHostPlan({ path: "self-hosted", command: "cbc" }).commands).toContain(
      "tokimeki host codebuddy",
    );
    expect(buildHostPlan({ path: "self-hosted", command: "qodercn" }).commands).toContain(
      "tokimeki host qoder",
    );
    expect(buildHostPlan({ path: "self-hosted", command: "cursor-agent" }).commands).toContain(
      "tokimeki host cursor",
    );
  });

  it("sanitizes ANSI/control characters from external output", () => {
    expect(sanitizeText("a\x1b[31mred\x1b[0m\nb\x07c")).toBe("ared\nbc");
  });
});
