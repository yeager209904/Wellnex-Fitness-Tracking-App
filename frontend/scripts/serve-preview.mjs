import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("./", import.meta.url));
const port = Number(process.env.PORT || 8081);
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
};

createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  try {
    const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    const filename = resolve(root, "." + path);
    const candidates = extname(filename) ? [filename] : [resolve(filename, "index.html"), filename + ".html", resolve(root, "index.html")];
    for (const candidate of candidates) {
      const local = relative(root, candidate);
      if (local === ".." || local.startsWith(".." + sep) || isAbsolute(local)) continue;
      const info = await stat(candidate).catch(() => null);
      if (!info?.isFile()) continue;
      response.writeHead(200, {
        "Content-Type": contentTypes[extname(candidate)] ?? "application/octet-stream",
        "Content-Length": info.size,
        "X-Content-Type-Options": "nosniff",
      });
      if (request.method === "HEAD") response.end();
      else createReadStream(candidate).on("error", () => response.destroy()).pipe(response);
      return;
    }
    response.writeHead(404).end("File not found");
  } catch {
    response.writeHead(400).end("Invalid request");
  }
}).listen(port, "127.0.0.1", () => {
  console.log("Open Wellnex at http://127.0.0.1:" + port);
});
