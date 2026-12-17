// 📊 검사 진행 화면 보기 (D198): http://127.0.0.1:3199 — progress.html · progress.js 두 파일만 보여 줘요
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { RESULT } from "./where.mjs";
const FILES = { "/": ["progress.html", "text/html"], "/progress.js": ["progress.js", "text/javascript"], "/pipeline.js": ["pipeline.js", "text/javascript"] };
http
  .createServer((req, res) => {
    const f = FILES[(req.url || "/").split("?")[0]];
    if (!f) return res.writeHead(404).end();
    try {
      res.writeHead(200, { "content-type": `${f[1]}; charset=utf-8`, "cache-control": "no-store" }).end(fs.readFileSync(path.join(RESULT, f[0])));
    } catch {
      res.writeHead(404).end();
    }
  })
  .listen(3199, "127.0.0.1", () => console.log("📊 검사 진행 화면: http://127.0.0.1:3199"));
