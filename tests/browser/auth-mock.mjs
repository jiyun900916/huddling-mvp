// 🎭 흉내 로그인 서버: Supabase 대신 답해요. 실제 계정 · 메일을 쓰지 않고 로그인을 끝까지 검사하려고 (auth.mjs가 켜요)
import { createHash, randomUUID } from "node:crypto";
import { createServer } from "node:http";
export function startMock(port = 3399) {
  const users = new Map(), codes = new Map(), rts = new Map(), log = [];
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const view = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, app_metadata: {}, user_metadata: u.meta, identities: u.ways.map((provider) => ({ id: provider, provider, user_id: u.id })), created_at: "2026-12-29T00:00:00Z" });
  const session = (u) => {
    const exp = Math.floor(Date.now() / 1000) + 3600, rt = randomUUID();
    const at = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: u.id, exp, aud: "authenticated", n: rt })}.${Buffer.from("x".repeat(32)).toString("base64url")}`;
    rts.set(rt, u); u.at.add(at);
    return { access_token: at, refresh_token: rt, token_type: "bearer", expires_in: 3600, expires_at: exp, user: view(u) };
  };
  const server = createServer(async (q, r) => {
    const url = new URL(q.url, "http://x"), path = url.pathname.replace("/auth/v1", "");
    let raw = ""; for await (const c of q) raw += c;
    const b = raw ? JSON.parse(raw) : {};
    const out = (s, o) => { r.writeHead(s, { "content-type": "application/json", "x-supabase-api-version": "2024-01-01" }); r.end(o ? JSON.stringify(o) : ""); };
    const no = (s, code, message = code) => out(s, { code, message });
    log.push(`${q.method} ${path}`);
    const by = () => { const t = (q.headers.authorization ?? "").slice(7); return [...users.values()].find((u) => u.at.has(t)); };
    const mail = (u, kind) => { const code = randomUUID(); codes.set(code, { u, ch: b.code_challenge, kind }); server.mail = { to: u.email, kind, old: `${url.searchParams.get("redirect_to")}?code=${code}`, link: `${url.searchParams.get("redirect_to")}?token_hash=${code}&type=${kind}` }; };
    if (path === "/settings") return out(200, { external: { google: true, kakao: false, email: true } });
    if (path === "/signup") {
      if (b.email.startsWith("blocked")) return no(400, "email_address_not_authorized");
      if (users.has(b.email)) return no(422, "user_already_exists");
      const u = { id: randomUUID(), email: b.email, pw: b.password, meta: b.data ?? {}, ways: ["email"], ok: false, at: new Set() };
      users.set(b.email, u); mail(u, "signup"); return out(200, view(u));
    }
    if (path === "/resend") { const u = users.get(b.email); if (u) mail(u, "signup"); return out(200, {}); }
    if (path === "/recover") { const u = users.get(b.email); if (u) mail(u, "recovery"); return out(200, {}); }
    if (path === "/authorize") { // Google에서 고르고 돌아온 셈
      const email = "minji@example.com"; const u = users.get(email) ?? { id: randomUUID(), email, meta: {}, ways: [], at: new Set() };
      if (!u.ways.includes("google")) u.ways.push("google"); u.ok = true; users.set(email, u);
      const code = randomUUID(); codes.set(code, { u, ch: url.searchParams.get("code_challenge") });
      r.writeHead(302, { location: `${url.searchParams.get("redirect_to")}?code=${code}` }); return r.end();
    }
    if (path === "/verify") { // 메일 버튼의 확인 번호: 한 번만 (D389)
      const c = codes.get(b.token_hash); if (!c || c.kind !== b.type) return no(403, "otp_expired");
      codes.delete(b.token_hash); c.u.ok = true; return out(200, session(c.u));
    }
    if (path === "/token") {
      const g = url.searchParams.get("grant_type");
      if (g === "password") {
        const u = users.get(b.email);
        if (b.email === "many@example.com") return no(429, "over_request_rate_limit");
        if (!u || u.pw !== b.password) return no(400, "invalid_credentials");
        return u.ok ? out(200, session(u)) : no(400, "email_not_confirmed");
      }
      if (g === "pkce") {
        const c = codes.get(b.auth_code); codes.delete(b.auth_code);
        if (!c || createHash("sha256").update(b.code_verifier ?? "").digest("base64url") !== c.ch) return no(400, "bad_code_verifier");
        c.u.ok = true; return out(200, session(c.u));
      }
      const u = rts.get(b.refresh_token); setTimeout(() => rts.delete(b.refresh_token), 10000); // 실제처럼 10초 동안은 같은 열쇠를 또 받아 줘요
     
      return u ? out(200, session(u)) : no(400, "refresh_token_not_found");
    }
    if (path === "/user") {
      const u = by(); if (!u) return no(403, "bad_jwt");
      if (q.method === "PUT") { if (b.password && b.password === u.pw) return no(422, "same_password"); if (b.password) u.pw = b.password; if (b.data) Object.assign(u.meta, b.data); }
      return out(200, view(u));
    }
    if (path === "/rest/v1/rpc/delete_me") { // 회원 탈퇴 (D390)
      const u = by(); if (!u) return no(401, "bad_jwt");
      users.delete(u.email); u.at.clear(); for (const [k, v] of rts) if (v === u) rts.delete(k); r.writeHead(204); return r.end();
    }
    if (path === "/logout") { const u = by(); if (url.searchParams.get("scope") === "local") u?.at.delete((q.headers.authorization ?? "").slice(7)); else u?.at.clear(); r.writeHead(204); return r.end(); } // local = 이 열쇠만
    no(404, "not_found");
  });
  return new Promise((ok) => server.listen(port, () => ok({ log, users, mail: () => server.mail, confirmOnly: (e) => { users.get(e).ok = true; }, close: () => server.close() })));
}
