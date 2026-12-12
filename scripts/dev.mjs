import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const envPath = path.join(rootDir, ".env");
const envExamplePath = path.join(rootDir, ".env.example");
if (!fs.existsSync(envPath) && fs.existsSync(envExamplePath)) {
  fs.copyFileSync(envExamplePath, envPath);
  console.log("[storykami] Created .env from .env.example");
}

const isWindows = process.platform === "win32";
const pythonBin = isWindows
  ? path.join(rootDir, "apps", "api", ".venv", "Scripts", "python.exe")
  : path.join(rootDir, "apps", "api", ".venv", "bin", "python");

const viteBin = path.join(rootDir, "apps", "web", "node_modules", "vite", "bin", "vite.js");

if (!fs.existsSync(pythonBin)) {
  console.error(
    `[storykami] Missing backend virtualenv at ${pythonBin}.\n` +
      `Run:\n  python -m venv apps/api/.venv\n  ${pythonBin} -m pip install -r apps/api/requirements.txt`
  );
  process.exit(1);
}

if (!fs.existsSync(viteBin)) {
  console.error(
    `[storykami] Missing Vite dependencies in apps/web/node_modules.\n` +
      `Run:\n  npm --prefix apps/web install`
  );
  process.exit(1);
}

const children = [];
let shuttingDown = false;

function pipeWithPrefix(stream, prefix, target) {
  let buffer = "";
  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (line.length > 0) {
        target.write(`${prefix} ${line}\n`);
      }
    }
  });
  stream.on("end", () => {
    if (buffer.length > 0) {
      target.write(`${prefix} ${buffer}\n`);
      buffer = "";
    }
  });
}

function killTree(child) {
  if (!child || child.exitCode !== null || child.pid === undefined) return;
  if (isWindows) {
    spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    child.kill("SIGTERM");
  }
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    killTree(child);
  }
  process.exit(exitCode);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

console.log(
  "[storykami] Starting FastAPI (http://localhost:8000/docs) and Vite Studio (http://localhost:3000)..."
);

const api = spawn(
  pythonBin,
  ["-m", "uvicorn", "app.main:app", "--app-dir", "apps/api", "--reload", "--port", "8000"],
  { cwd: rootDir, stdio: ["ignore", "pipe", "pipe"] }
);
pipeWithPrefix(api.stdout, "[api]", process.stdout);
pipeWithPrefix(api.stderr, "[api]", process.stderr);

const web = spawn(process.execPath, [viteBin, "--port", "3000", "--host"], {
  cwd: path.join(rootDir, "apps", "web"),
  stdio: ["ignore", "pipe", "pipe"],
});
pipeWithPrefix(web.stdout, "[web]", process.stdout);
pipeWithPrefix(web.stderr, "[web]", process.stderr);

children.push(api, web);

for (const [name, child] of [
  ["api", api],
  ["web", web],
]) {
  child.on("exit", (code) => {
    if (!shuttingDown) {
      console.error(
        `[storykami] ${name} exited with code ${code ?? 1}. Stopping remaining service...`
      );
      shutdown(code ?? 1);
    }
  });
}
