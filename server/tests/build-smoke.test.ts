import { execSync, spawn } from "node:child_process";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Finding 8: `npm run build && npm start` must work. Builds the server, boots the compiled
 * entrypoint against the test database and waits for /api/health. Startup runs migrations,
 * so a build that forgets the .sql files fails here.
 */
const serverRoot = fileURLToPath(new URL("..", import.meta.url));

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, () => {
      const { port } = srv.address() as { port: number };
      srv.close(() => resolve(port));
    });
  });
}

describe("compiled server", () => {
  it("builds, boots from dist/ and serves /api/health", async () => {
    execSync("npm run build", { cwd: serverRoot, stdio: "pipe" });

    const port = await freePort();
    const child = spawn(process.execPath, ["dist/index.js"], {
      cwd: serverRoot,
      env: { ...process.env, PORT: String(port) },
      stdio: ["ignore", "pipe", "pipe"]
    });
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    const exited = new Promise<number | null>((resolve) => child.on("exit", resolve));

    try {
      const deadline = Date.now() + 20_000;
      let status = 0;
      while (Date.now() < deadline && child.exitCode === null) {
        status = await fetch(`http://127.0.0.1:${port}/api/health`)
          .then((r) => r.status)
          .catch(() => 0);
        if (status === 200) break;
        await new Promise((r) => setTimeout(r, 250));
      }
      expect(status, `server output:\n${output}`).toBe(200);
    } finally {
      child.kill();
      await exited;
    }
  }, 60_000);
});
