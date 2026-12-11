import { spawn } from "node:child_process";
import os from "node:os";

/**
 * Runs Claude Code in headless mode on this computer, with the student's own
 * Claude subscription (they log in once with `claude`). Used in local mode
 * instead of an API key. The prompt goes through stdin so no shell quoting is needed.
 */

export type CliResult = { ok: true; text: string } | { ok: false; error: string; notLoggedIn?: boolean };

const ALIAS: Record<string, string> = {
  "claude-opus-5-5": "opus",
  "claude-sonnet-5-5": "sonnet",
  "claude-haiku-5-5": "haiku",
};

const LOGIN_HINT = /login|log in|not logged|authenticat|api key|credential/i;

export function runClaude(prompt: string, model: string, timeoutMs = 10 * 60_000): Promise<CliResult> {
  const win = process.platform === "win32";
  // With a Windows shell an empty argument must be written as "" to survive.
  const empty = win ? '""' : "";
  const args = [
    "-p",
    "--output-format", "json",
    "--model", ALIAS[model] ?? model,
    "--tools", empty,
    "--setting-sources", empty,
    "--no-session-persistence",
    "--max-turns", "1",
  ];

  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(process.env.CLAUDE_BIN ?? "claude", args, {
        // npm installs claude as a .cmd on Windows, which needs the shell.
        shell: win,
        cwd: os.tmpdir(),
        windowsHide: true,
      });
    } catch {
      resolve({ ok: false, error: "No s'ha pogut executar Claude Code. Està instal·lat?" });
      return;
    }

    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      child.kill();
      resolve({ ok: false, error: "Claude ha trigat massa a respondre. Torna-ho a provar." });
    }, timeoutMs);

    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      resolve({
        ok: false,
        error: e.code === "ENOENT" ? "Claude Code no està instal·lat en aquest ordinador." : `Error en executar Claude Code: ${e.message}`,
      });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      let parsed: { is_error?: boolean; result?: string } | null = null;
      try {
        parsed = JSON.parse(out);
      } catch {
        // not JSON: fall through with the raw output
      }
      const text = parsed?.result ?? "";
      if (code === 0 && parsed && !parsed.is_error) {
        resolve({ ok: true, text });
        return;
      }
      const detail = (text || err || out).trim().slice(0, 400);
      if (/not recognized|no se reconoce|no es reconeix|command not found/i.test(detail)) {
        resolve({ ok: false, error: "Claude Code no està instal·lat en aquest ordinador." });
      } else if (LOGIN_HINT.test(detail)) {
        resolve({ ok: false, notLoggedIn: true, error: "Claude Code no té la sessió iniciada amb el teu compte de Claude." });
      } else if (/limit|usage/i.test(detail)) {
        resolve({ ok: false, error: `Has arribat al límit d'ús de la subscripció. Torna-ho a provar més tard. (${detail})` });
      } else {
        resolve({ ok: false, error: `Claude Code ha fallat: ${detail || `codi ${code}`}` });
      }
    });

    child.stdin.end(prompt);
  });
}

/** Pulls the JSON object out of a reply that may be wrapped in prose or ``` fences. */
export function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no JSON object in the reply");
  return JSON.parse(text.slice(start, end + 1));
}
