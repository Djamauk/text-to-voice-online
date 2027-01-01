// Local test server: the real API plus the built site. SPEECH=fake avoids calling the voice service.
import { serve } from "@hono/node-server";
import { readFileSync, existsSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { createApp } from "../server/app.js";

const app = createApp(process.env.SPEECH === "fake" ? async () => new Uint8Array(readFileSync(process.env.FAKE_MP3!)) : undefined);
const types: Record<string, string> = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".png": "image/png" };

serve({
  port: 3000,
  hostname: "127.0.0.1",
  fetch(request) {
    const path = new URL(request.url).pathname;
    if (path.startsWith("/api/")) return app.fetch(request);
    let file = join("dist", path);
    if (!existsSync(file) || statSync(file).isDirectory()) file = "dist/index.html";
    return new Response(readFileSync(file), { headers: { "Content-Type": types[extname(file)] ?? "application/octet-stream" } });
  },
});
