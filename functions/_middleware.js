// Jason-TV: enforce access before static assets and legacy Pages Functions.
const encoder = new TextEncoder();
const ttl = 7 * 24 * 60 * 60;
const cookieName = "__Host-jtv";
const stream = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";
const noStore = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };

function login(message = "", status = 401) {
    const nonce = crypto.randomUUID().replaceAll("-", "");
    return new Response(`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Jason-TV 登入</title>
<style>body{background:#111827;color:#f9fafb;font:17px system-ui;min-height:90vh;display:grid;place-items:center;margin:0}main{width:min(84vw,380px)}label,input,button{display:block;width:100%;box-sizing:border-box;font:inherit}input,button{padding:12px;margin:8px 0 16px;border:0;border-radius:8px}button{background:#93c5fd;color:#172554;font-weight:bold}p{color:#fda4af}.pw-row{display:flex;gap:8px}.pw-row input{min-width:0;flex:1}.pw-row button{width:auto;white-space:nowrap;background:#374151;color:#fff}.pw-row button[hidden]{display:none}</style>
<main><h1>Jason-TV</h1><form action="/_jtv/login" method="post"><label for="password">網站密碼</label><div class="pw-row"><input id="password" name="password" type="password" maxlength="256" autocomplete="current-password" required><button id="toggle-password" type="button" aria-controls="password" hidden>顯示密碼</button></div><button type="submit">登入</button><p role="status">${message}</p></form></main><script nonce="${nonce}">const field=document.getElementById("password");const toggle=document.getElementById("toggle-password");toggle.hidden=false;toggle.addEventListener("click",()=>{const show=field.type==="password";field.type=show?"text":"password";toggle.textContent=show?"隱藏密碼":"顯示密碼";});</script></html>`, {
        status, headers: { ...noStore, "Referrer-Policy": "same-origin", "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'` }
    });
}
async function key(secret) {
    return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
const hex = (bytes) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
const unhex = (text) => Uint8Array.from(text.match(/../g), (b) => parseInt(b, 16));
const sessionMessage = (host, expiry) => encoder.encode(`Jason-TV session v1:${host}:${expiry}`);
async function validSession(request, url, k) {
    const token = (request.headers.get("Cookie") || "").split(/;\s*/).find((v) => v.startsWith(cookieName + "="))?.slice(cookieName.length + 1);
    const match = /^(\d{10})\.([0-9a-f]{64})$/.exec(token || "");
    const now = Math.floor(Date.now() / 1000);
    return !!match && +match[1] > now && +match[1] <= now + ttl &&
        await crypto.subtle.verify("HMAC", k, unhex(match[2]), sessionMessage(url.host, match[1]));
}
function response(message, status) { return new Response(message, { status, headers: noStore }); }
async function verifyLogin(request, url, k) {
    const origin = request.headers.get("Origin");
    if (request.method !== "POST") return response("Use the login form to sign in.", 405);
    if (request.headers.get("Sec-Fetch-Site") === "cross-site" ||
        (origin && origin !== "null" && origin !== url.origin)) return response("Open the login form on Jason-TV.", 403);
    if (!request.body) return response("No login form data received.", 400);
    const reader = request.body.getReader();
    const bytes = new Uint8Array(1024);
    let length = 0;
    for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (length + value.byteLength > bytes.length) {
            await reader.cancel();
            return response("Bad request", 400);
        }
        bytes.set(value, length);
        length += value.byteLength;
    }
    const body = new TextDecoder().decode(bytes.subarray(0, length));
    const candidate = new URLSearchParams(body).get("password");
    const check = encoder.encode("Jason-TV password check v1");
    if (!candidate || candidate.length > 256 ||
        !await crypto.subtle.verify("HMAC", k, await crypto.subtle.sign("HMAC", await key(candidate), check), check)) {
        return login("密碼唔正確，請再試。");
    }
    const expiry = Math.floor(Date.now() / 1000) + ttl;
    const sig = hex(await crypto.subtle.sign("HMAC", k, sessionMessage(url.host, expiry)));
    return new Response(null, { status: 303, headers: {
        ...noStore, Location: "/", "Set-Cookie": `${cookieName}=${expiry}.${sig}; Path=/; Max-Age=${ttl}; Secure; HttpOnly; SameSite=Lax`
    } });
}
function catalog(url) {
    const query = (url.searchParams.get("wd") || "").trim().toLowerCase();
    const ids = url.searchParams.get("ids");
    const match = ids ? ids === "1" : !query || "big buck bunny 大雄兔 開放影片 blender".includes(query);
    return Response.json({ code: 1, page: 1, pagecount: 1, total: match ? 1 : 0, list: match ? [{
        vod_id: 1, vod_name: "Big Buck Bunny", vod_year: "2008", type_name: "動畫短片",
        vod_pic: "/image/logo.png", vod_play_from: "Mux HLS", vod_play_url: "正片$" + stream,
        vod_content: "© 2008 Blender Foundation / www.bigbuckbunny.org. Creative Commons Attribution 3.0. HLS sample hosted by Mux."
    }] : [] }, { headers: noStore });
}

export async function onRequest(context) {
    const { request, env } = context;
    const url = new URL(request.url);
    if (url.protocol !== "https:") return response("HTTPS required", 403);
    if (typeof env.PASSWORD !== "string" || env.PASSWORD.length < 16) return response("Jason-TV is not configured", 503);
    const k = await key(env.PASSWORD);
    if (url.pathname === "/_jtv/login") return verifyLogin(request, url, k);
    if (!await validSession(request, url, k)) {
        return request.method === "GET" && (url.pathname === "/" || request.headers.get("Sec-Fetch-Mode") === "navigate")
            ? login() : response("Unauthorized", 401);
    }

    // Legacy requests must never turn this deployment into an arbitrary outbound proxy.
    if (url.pathname.startsWith("/proxy/") || url.pathname === "/proxy") {
        if (request.method !== "GET") return response("Method not allowed", 405);
        let target;
        try { target = new URL(decodeURIComponent(url.pathname.slice("/proxy/".length))); } catch { return response("Source not available", 403); }
        if (target.origin === url.origin && target.pathname === "/_jtv/catalog") return catalog(target);
        return response("Only approved sources are enabled", 403);
    }
    if (url.pathname === "/_jtv/catalog" && request.method === "GET") return catalog(url);

    const asset = await context.next();
    const headers = new Headers(asset.headers);
    for (const [name, value] of Object.entries(noStore)) headers.set(name, value);
    headers.set("X-Frame-Options", "DENY");
    const ct = headers.get("Content-Type") || "";
    const patched = asset.ok && request.method === "GET" &&
        (ct.includes("text/html") || url.pathname === "/js/config.js" || url.pathname === "/js/app.js" || url.pathname === "/js/customer_site.js" || url.pathname === "/js/password.js" || url.pathname === "/manifest.json");
    if (!patched) return new Response(asset.body, { status: asset.status, headers });
    let body = await asset.text();
    if (ct.includes("text/html")) {
        body = body.replace('window.__ENV__.PASSWORD = "{{PASSWORD}}";', "window.__ENV__.JTV_SESSION = true;")
            .replaceAll("LibreTV", "Jason-TV");
    } else if (url.pathname === "/manifest.json") {
        body = body.replaceAll("LibreTV", "Jason-TV");
    } else if (url.pathname === "/js/config.js") {
        body = body.replace("'https://www.example.com/api.php/provide/vod'", "location.origin + '/_jtv/catalog'")
            .replace("'空内容测试源'", "'開放授權試播'").replace("adult: true", "adult: false")
            .replace("name: 'LibreTV'", "name: 'Jason-TV'");
    } else if (url.pathname === "/js/app.js") {
        body = body.replace(/^let selectedAPIs = [^\n]+/m, 'let selectedAPIs = ["testSource"];');
    } else if (url.pathname === "/js/customer_site.js") {
        body = "/* Additional sources must be explicitly approved for Jason-TV. */";
    } else if (url.pathname === "/js/password.js") {
        body = body.replace("function isPasswordProtected() {", "function isPasswordProtected() {\n    if (window.__ENV__?.JTV_SESSION) return true;")
            .replace("function isPasswordVerified() {", "function isPasswordVerified() {\n    if (window.__ENV__?.JTV_SESSION) return true;");
    }
    for (const h of ["content-length", "content-encoding", "etag"]) headers.delete(h);
    return new Response(body, { status: asset.status, headers });
}
