import { createServer as createHttpServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createStore } from "./lib/store.js";
import { handleApiRequest } from "./routes/api.js";
import { renderApiPage, renderClientPage, renderCoachPage, renderNotFoundPage } from "./routes/pages.js";
import { sendHtml, sendText } from "./lib/utils.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, "../public");

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json; charset=utf-8"
};

export function createApp() {
  const store = createStore();

  const server = createHttpServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    const pathname = url.pathname;

    if (pathname.startsWith("/styles.css") || pathname.startsWith("/app.js") || pathname.startsWith("/manifest.json") || pathname.startsWith("/sw.js") || pathname.startsWith("/icons/")) {
      const filePath = path.join(publicDir, pathname === "/" ? "index.html" : pathname);
      try {
        const file = await readFile(filePath);
        const extension = path.extname(filePath);
        return sendText(response, 200, file, contentTypes[extension] ?? "application/octet-stream");
      } catch {
        return sendText(response, 404, "Not found");
      }
    }

    const apiHandled = await handleApiRequest({ request, response, pathname, store });
    if (apiHandled) {
      return;
    }

    if (request.method === "GET" && pathname === "/") {
      return sendHtml(
        response,
        200,
        renderCoachPage(store.getCoachDashboardData("tenant_fit"), {
          selectedLeadId: url.searchParams.get("lead") ?? undefined
        })
      );
    }

    if (request.method === "GET" && pathname === "/api") {
      return sendHtml(response, 200, renderApiPage());
    }

    const clientMatch = pathname.match(/^\/client\/([^/]+)$/);
    if (request.method === "GET" && clientMatch) {
      try {
        return sendHtml(response, 200, renderClientPage(store.getClientPortalData(clientMatch[1], "tenant_fit")));
      } catch {
        return sendHtml(response, 404, renderNotFoundPage());
      }
    }

    return sendHtml(response, 404, renderNotFoundPage());
  });

  return { server, store };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT ?? 3000);
  const { server } = createApp();
  server.listen(port, () => {
    console.log(`Coach OS listening on http://localhost:${port}`);
  });
}
