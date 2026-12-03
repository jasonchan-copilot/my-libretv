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
    const query=(url.searchParams.get('wd')||'').trim().toLowerCase();
    const ids=url.searchParams.get('ids');
    const works=[
      {vod_id:1,vod_name:'Big Buck Bunny',vod_year:'2008',type_name:'動畫短片',vod_pic:'/image/logo.png',vod_play_from:'Mux HLS',vod_play_url:'正片$'+stream,vod_content:'© 2008 Blender Foundation / www.bigbuckbunny.org. Creative Commons Attribution 3.0. HLS sample hosted by Mux.',keywords:'大雄兔 blender'},
      {vod_id:2,vod_name:'Tears of Steel',vod_year:'2012',type_name:'科幻短片',vod_pic:'/image/logo.png',vod_play_from:'Unified Streaming HLS',vod_play_url:'正片$https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',vod_content:'© Blender Foundation | mango.blender.org. Creative Commons Attribution 3.0. Original credits preserved; stream hosted by Unified Streaming.',keywords:'鋼鐵之淚 blender'},
    ];
    const list=works.filter(x=>ids?String(x.vod_id)===ids:!query||(x.vod_name.toLowerCase()+' '+x.keywords).includes(query)).map(({keywords,...x})=>x);
    return Response.json({code:1,page:1,pagecount:1,total:list.length,list},{headers:noStore});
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

    if (url.pathname === "/catalog" && request.method === "GET") return directory(url);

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
        if (url.pathname === "/" || url.pathname === "/index.html") {
            body = body.replace(/<\/header>/i, '<p style="text-align:center;margin:12px 0"><a class="gradient-text" style="text-decoration:underline;font-weight:bold" href="/catalog">電影及劇集片名搜尋</a></p></header>');
        }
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
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const jwFilm='https://www.justwatch.com/hk/%E9%9B%BB%E5%BD%B1';
const jwTV='https://www.justwatch.com/hk/%E9%9B%BB%E8%A6%96%E7%AF%80%E7%9B%AE';
async function jsonFrom(endpoint) {
  const result=await fetch(endpoint,{headers:{Accept:'application/json','User-Agent':'JasonTV/1.0 (https://jason-tv.pages.dev/)'},redirect:'error',signal:AbortSignal.timeout(4500)});
  if(!result.ok)throw new Error('Catalog temporarily unavailable');
  return result.json();
}
async function wikiCatalog(lang,q) {
  const u=new URL('https://'+lang+'.wikipedia.org/w/rest.php/v1/search/page');
  u.search=new URLSearchParams({q,limit:'25'}).toString();
  const result=await jsonFrom(u);
  return (Array.isArray(result.pages)?result.pages:[]).flatMap(p=>{
    if(typeof p.title!=='string'||typeof p.key!=='string'||typeof p.description!=='string')return [];
    if (/\blist of\b|\bepisode(?:s)? of\b|soundtrack|disambiguation|列表|配樂|配乐|原聲帶|原声带/i.test(p.description+' '+p.title))return [];
    const kind=/television|TV series|電視劇|电视剧|電視動畫|电视动画|網絡劇|网络剧/i.test(p.description)?'tv':/\bfilm\b|\bmovie\b|電影|电影|動畫長片|动画长片/i.test(p.description)?'film':/\bplay by\b|\bstage play\b|舞台劇|舞台剧|話劇|话剧/i.test(p.description)?'stage':null;
    return kind?[{title:p.title,kind,info:p.description,url:'https://'+lang+'.wikipedia.org/wiki/'+encodeURIComponent(p.key),source:lang==='zh'?'中文維基百科':'English Wikipedia'}]:[];
  });
}
async function tvCatalog(q) {
  const url=new URL('https://api.tvmaze.com/search/shows');url.searchParams.set('q',q);
  const rows=await jsonFrom(url);
  return (Array.isArray(rows)?rows:[]).flatMap(row=>{
    const s=row?.show;
    if(!s||typeof s.name!=='string'||!Number.isSafeInteger(s.id)||s.id<1)return [];
    const info=[typeof s.premiered==='string'?s.premiered.slice(0,4):null,s.language,...(Array.isArray(s.genres)?s.genres.slice(0,3):[])].filter(v=>typeof v==='string'&&v.length>0).join(' · ');
    return [{title:s.name,kind:'tv',info,url:'https://www.tvmaze.com/shows/'+s.id,source:'TVmaze'}];
  });
}

const officialPicks=[
 {title:'KPop Demon Hunters',kind:'film',source:'Netflix',url:'https://www.netflix.com/hk-en/title/81498621',aka:'獵魔女團 獵魔女團：KPOP之戰'},
 {title:'曼達洛人',kind:'tv',source:'Disney+',url:'https://www.disneyplus.com/zh-hk/browse/entity-422f6dcc-226f-44e7-98d4-22de69b31cf3',aka:'The Mandalorian'},
 {title:'Loki',kind:'tv',source:'Disney+',url:'https://www.disneyplus.com/en-hk/browse/entity-8f8c5cbb-e5ba-4285-9e2c-86abcac9fd50',aka:'洛基'},
 {title:'Andor',kind:'tv',source:'Disney+',url:'https://www.disneyplus.com/en-hk/browse/entity-faba988a-a9f5-45f2-a074-0775a7d6f67a',aka:'安道爾 安多'},
 {title:'失衡凶間之罪與殺',kind:'film',source:'Disney+',url:'https://www.disneyplus.com/zh-hk/browse/entity-1b2ab21e-6dfc-41d1-9a5c-e7cc4a9668d4',aka:'Tales from the Occult'},
];

const DIRECTORY_LOOKUP = "(async()=>{\n const input=document.getElementById('q'), select=document.querySelector('select[name=kind]'), status=document.getElementById('jtv-catalog-status'), list=document.getElementById('jtv-catalog-results');\n const q=input.value.trim(), kind=select.value;if(!q)return;status.textContent='查緊片名…';\n const jp={film:'https://www.justwatch.com/hk/%E9%9B%BB%E5%BD%B1',tv:'https://www.justwatch.com/hk/%E9%9B%BB%E8%A6%96%E7%AF%80%E7%9B%AE'};\n const types={film:'電影',tv:'電視劇',stage:'舞台劇'};\n async function read(url){const r=await fetch(url,{mode:'cors',credentials:'omit',signal:AbortSignal.timeout(5000),headers:{Accept:'application/json'}});if(!r.ok)throw Error('source unavailable');return r.json();}\n async function wiki(lang){const path='https://'+lang+'.wikipedia.org';const u=new URL(path+'/w/rest.php/v1/search/page');u.search=new URLSearchParams({q,limit:'20'});const d=await read(u);return (d.pages||[]).flatMap(p=>{if(typeof p.title!=='string'||typeof p.description!=='string'||typeof p.key!=='string')return [];const t=p.description;if(/list of|episode of|soundtrack|disambiguation|列表|配樂|配乐/i.test(t+' '+p.title))return [];const type=/television|TV series|電視劇|电视剧|電視動畫|电视动画|網絡劇|网络剧/i.test(t)?'tv':/\\bfilm\\b|\\bmovie\\b|電影|电影|動畫長片|动画长片/i.test(t)?'film':/\\bplay by\\b|\\bstage play\\b|舞台劇|舞台剧|話劇|话剧/i.test(t)?'stage':null;return type?[{title:p.title,info:t,kind:type,url:path+'/wiki/'+encodeURIComponent(p.key),source:lang==='zh'?'中文維基百科':'English Wikipedia'}]:[];});}\n async function tv(){const u=new URL('https://api.tvmaze.com/search/shows');u.searchParams.set('q',q);const rows=await read(u);return (Array.isArray(rows)?rows:[]).flatMap(({show:s})=>s&&typeof s.name==='string'&&Number.isSafeInteger(s.id)&&s.id>0?[{title:s.name,kind:'tv',info:[s.premiered?.slice?.(0,4),s.language].filter(v=>typeof v==='string').join(' · '),url:'https://www.tvmaze.com/shows/'+s.id,source:'TVmaze'}]:[]);}\n const data=await Promise.allSettled([wiki('zh'),wiki('en'),...(kind==='all'||kind==='tv'?[tv()]:[])]);const ok=data.some(r=>r.status==='fulfilled');let rows=data.flatMap(r=>r.status==='fulfilled'?r.value:[]);\n if(!ok){let backup=[{title:'無間道',aka:'infernal affairs',kind:'film',info:'2002 年香港電影',url:'https://zh.wikipedia.org/wiki/%E7%84%A1%E9%96%93%E9%81%93',source:'中文維基百科'},{title:'Inception',aka:'潛行凶間 盗梦空间',kind:'film',info:'2010 年電影',url:'https://en.wikipedia.org/wiki/Inception',source:'English Wikipedia'},{title:'Breaking Bad',aka:'絕命毒師 绝命毒师',kind:'tv',info:'2008 年美國劇集',url:'https://en.wikipedia.org/wiki/Breaking_Bad',source:'English Wikipedia'}];rows=backup.filter(x=>(x.title+' '+x.aka).toLowerCase().includes(q.toLowerCase()));}\n const seen=new Set();rows=rows.filter(x=>{const key=x.kind+':'+x.title.toLowerCase().trim();if((kind!=='all'&&x.kind!==kind)||seen.has(key))return false;seen.add(key);return true;}).slice(0,45);\n const el=(name,txt)=>{const x=document.createElement(name);x.textContent=txt;return x;};const a=(url,txt)=>{const x=el('a',txt);x.href=url;x.target='_blank';x.rel='noopener noreferrer';return x;};\n list.replaceChildren(...rows.map(x=>{const li=el('li',''),tag=el('span',types[x.kind]+' · 片名資料');tag.className='tag';li.append(tag,el('h2',x.title),el('p',x.info),a(x.url,x.source+'：作品資料 ↗'));if(jp[x.kind])li.append(a(jp[x.kind],'JustWatch 香港：查播放平台 ↗'));return li;}));\n status.textContent=rows.length?rows.length+' 個片名結果'+(ok?'':'（備用片單）'):ok?'未搵到符合嘅片名，試下中英文原名。':'片名來源暫時未能連線；仍可用上面嘅官方平台入口。';\n})();";
async function directory(url) {
  const catalogNonce = crypto.randomUUID().replaceAll("-", "");
  const q=(url.searchParams.get('q')||'').trim().slice(0,100);
  const f=url.searchParams.get('kind');const kind=['film','tv','stage'].includes(f)?f:'all';
  const label={film:'電影',tv:'電視劇',stage:'舞台劇'};
  const caps = [];
  const raw=caps.flatMap(x=>x.status==='fulfilled'?x.value:[]);
  const seen=new Set();const results=raw.filter(x=>{const key=x.kind+':'+x.title.toLocaleLowerCase().trim();if((kind!=='all'&&x.kind!==kind)||seen.has(key))return false;seen.add(key);return true;}).slice(0,45);
  const rows=results.map(x=>'<li><span class="tag">'+label[x.kind]+' · 片名資料</span><h2>'+esc(x.title)+'</h2><p>'+esc(x.info)+'</p><a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.source)+'：作品資料 ↗</a>'+(x.kind==='stage'?'':'<a href="'+(x.kind==='tv'?jwTV:jwFilm)+'" target="_blank" rel="noopener noreferrer">JustWatch 香港：查播放平台 ↗</a>')+'</li>').join('');
  const chosen=officialPicks.filter(p=>(kind==='all'||kind===p.kind)&&(!q||(p.title+' '+p.aka).toLocaleLowerCase().includes(q.toLocaleLowerCase())));
  const curated=chosen.length?'<h2>官方片頁｜用現有會籍觀看</h2><ul>'+chosen.map(p=>'<li><span class="tag">'+label[p.kind]+' · '+esc(p.source)+'</span><h2>'+esc(p.title)+'</h2><a href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer">去 '+esc(p.source)+' 官方播放 ↗</a></li>').join('')+'</ul>':'';
  const status=q?(results.length?results.length+' 個片名結果':caps.length&&caps.every(x=>x.status==='rejected')?'片名來源暫時未能連線，請稍後再試。':'未搵到符合嘅片名，試下中英文原名。'):'';
  const options=[['all','全部'],['film','電影'],['tv','電視劇'],['stage','舞台劇']].map(x=>'<option value="'+x[0]+'"'+(x[0]===kind?' selected':'')+'>'+x[1]+'</option>').join('');
  const html='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>電影及劇集片名搜尋｜Jason-TV</title><style>:root{color-scheme:dark}body{margin:0;background:#101827;color:#eff6ff;font:16px system-ui}main{max-width:820px;margin:auto;padding:24px}a{color:#7dd3fc}p{color:#c5d3e3;line-height:1.5}form{display:grid;grid-template-columns:1fr auto auto;gap:8px;margin:20px 0}label{grid-column:1/-1}input,select,button{font:inherit;min-width:0;padding:10px;border-radius:8px;border:1px solid #71809a}button{background:#93c5fd;color:#111827;font-weight:bold}ul{list-style:none;padding:0;display:grid;gap:12px}li,aside{border:1px solid #334155;background:#192536;border-radius:12px;padding:16px}li h2{margin:.35em 0;font-size:1.2em}li a,aside a{display:inline-block;margin:4px 16px 4px 0}.tag{font-size:.85em;color:#a5b4fc}@media(max-width:520px){form{grid-template-columns:1fr auto}input{grid-column:1/-1}}</style><main><a href="/">← Jason-TV 首頁／站內播放</a><h1>電影及劇集片名搜尋</h1><p>用中英文片名查電影、劇集同部分舞台劇。結果係作品資料，唔代表可喺站內播放；實際片權、地區及收費以官方平台為準。</p><form method="get" action="/catalog"><label for="q">作品名稱</label><input id="q" name="q" type="search" maxlength="100" required value="'+esc(q)+'" placeholder="例如：無間道、Inception、Breaking Bad"><select name="kind" aria-label="作品類別">'+options+'</select><button>搜尋</button></form><aside><span class="tag">查香港播放平台</span><br><a href="'+jwFilm+'">JustWatch 香港電影 ↗</a><a href="'+jwTV+'">JustWatch 香港劇集 ↗</a><br><a href="https://www.netflix.com/hk/browse/genre/34399">Netflix 香港：電影 ↗</a><a href="https://www.netflix.com/hk/browse/genre/83">Netflix 香港：劇集 ↗</a><a href="https://www.disneyplus.com/zh-hk/browse/page-c44952c4-c788-44c3-bdf7-e99fca172f36">Disney+ 香港：電影 ↗</a><a href="https://www.disneyplus.com/zh-hk/browse/page-c71e93ba-d2b6-4f7d-82a9-56c9d7d642e9">Disney+ 香港：劇集 ↗</a><br><a href="https://www.mytvsuper.com/tc/content/1/%E5%8A%87%E9%9B%86/">myTV SUPER：劇集 ↗</a><a href="https://www.viu.com/ott/viuscene/trending/hong-kong/">Viu 香港：劇集 ↗</a><a href="https://tv.apple.com/hk">Apple TV 香港 ↗</a></aside>'+curated+'<p id="jtv-catalog-status" role="status">'+(q?'查緊片名…':'')+'</p><ul id="jtv-catalog-results">'+rows+'</ul><aside id="vd-api-reference"><span class="tag">技術參考 · 未接入播放</span><h2>vd-api：第三方 VOD 搜尋及下載工具</h2><p>呢個專案本身唔係影片庫。佢係獨立嘅 Python／Flask 服務，透過第三方接口搜尋電影、劇集及下載影片；上游文件提供 Docker 部署方式。Jason-TV 唔會運行或複製呢個服務。</p><dl><dt>已核對嘅片源設定</dt><dd>上游設定檔列出 14 個第三方來源，包含名稱、識別鍵、API 及播放網址欄位。名單唔代表來源仍在線，亦唔代表有播放授權。</dd><dt>接入狀態</dt><dd>未核實第三方影片嘅播放授權，亦未見獨立嘅程式碼授權檔；未將第三方接口接入搜尋、播放或下載。</dd></dl><details><summary>上游設定所列來源名稱（只供參考）</summary><p>华为吧、360资源、卧龙资源站资源、魔都资源网、iKun资源、极速资源、黑木耳、卧龙资源、天空资源、飞速资源、非凡资源、U酷资源、无尽资源、樱花资源。</p></details><a href="https://github.com/liuzhuogood/vd-api" target="_blank" rel="noopener noreferrer">上游 GitHub ↗</a><a href="https://github.com/liuzhuogood/vd-api/blob/1e6bcea/README.md" target="_blank" rel="noopener noreferrer">項目說明 ↗</a><a href="https://github.com/liuzhuogood/vd-api/blob/1e6bcea/common/list.json" target="_blank" rel="noopener noreferrer">上游片源設定檔 ↗</a></aside><p>片名資料：<a href="https://www.wikipedia.org/">Wikipedia</a>、<a href="https://www.tvmaze.com/api">TVmaze</a>。內容按來源標示及其授權使用。</p></main><script nonce="'+catalogNonce+'">'+DIRECTORY_LOOKUP+'</script></html>';
  return new Response(html,{headers:{...noStore,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+catalogNonce+"'; connect-src https://zh.wikipedia.org https://en.wikipedia.org https://api.tvmaze.com; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
}
