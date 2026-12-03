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

    if (url.pathname === "/private-watchlist" && request.method === "GET") return privateWatchlist();
    if (url.pathname === "/live" && request.method === "GET") return liveDirectory(url);
    if (url.pathname === "/open-film" && request.method === "GET") return clipPage(url);
    if (url.pathname === "/" && request.method === "GET") return browseHome();
    if (url.pathname === "/vd-play" && request.method === "GET") return vdPlayer(url,k);
    if (url.pathname === "/vd-search" && request.method === "GET") return vdPage(url);
    if (url.pathname === "/_jtv/vd-meta" && request.method === "GET") return vdRead(url,k);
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
  const html='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>電影及劇集片名搜尋｜Jason-TV</title><style>:root{color-scheme:dark}body{margin:0;background:#101827;color:#eff6ff;font:16px system-ui}main{max-width:820px;margin:auto;padding:24px}a{color:#7dd3fc}p{color:#c5d3e3;line-height:1.5}form{display:grid;grid-template-columns:1fr auto auto;gap:8px;margin:20px 0}label{grid-column:1/-1}input,select,button{font:inherit;min-width:0;padding:10px;border-radius:8px;border:1px solid #71809a}button{background:#93c5fd;color:#111827;font-weight:bold}ul{list-style:none;padding:0;display:grid;gap:12px}li,aside{border:1px solid #334155;background:#192536;border-radius:12px;padding:16px}li h2{margin:.35em 0;font-size:1.2em}li a,aside a{display:inline-block;margin:4px 16px 4px 0}.tag{font-size:.85em;color:#a5b4fc}@media(max-width:520px){form{grid-template-columns:1fr auto}input{grid-column:1/-1}}</style><main><a href="/">← Jason-TV 首頁／站內播放</a><h1>電影及劇集片名搜尋</h1><p>用中英文片名查電影、劇集同部分舞台劇。結果係作品資料，唔代表可喺站內播放；實際片權、地區及收費以官方平台為準。</p><form method="get" action="/catalog"><label for="q">作品名稱</label><input id="q" name="q" type="search" maxlength="100" required value="'+esc(q)+'" placeholder="例如：無間道、Inception、Breaking Bad"><select name="kind" aria-label="作品類別">'+options+'</select><button>搜尋</button></form><aside><span class="tag">查香港播放平台</span><br><a href="'+jwFilm+'">JustWatch 香港電影 ↗</a><a href="'+jwTV+'">JustWatch 香港劇集 ↗</a><br><a href="https://www.netflix.com/hk/browse/genre/34399">Netflix 香港：電影 ↗</a><a href="https://www.netflix.com/hk/browse/genre/83">Netflix 香港：劇集 ↗</a><a href="https://www.disneyplus.com/zh-hk/browse/page-c44952c4-c788-44c3-bdf7-e99fca172f36">Disney+ 香港：電影 ↗</a><a href="https://www.disneyplus.com/zh-hk/browse/page-c71e93ba-d2b6-4f7d-82a9-56c9d7d642e9">Disney+ 香港：劇集 ↗</a><br><a href="https://www.mytvsuper.com/tc/content/1/%E5%8A%87%E9%9B%86/">myTV SUPER：劇集 ↗</a><a href="https://www.viu.com/ott/viuscene/trending/hong-kong/">Viu 香港：劇集 ↗</a><a href="https://tv.apple.com/hk">Apple TV 香港 ↗</a></aside>'+curated+'<p id="jtv-catalog-status" role="status">'+(q?'查緊片名…':'')+'</p><ul id="jtv-catalog-results">'+rows+'</ul><aside id="vd-api-reference"><span class="tag">片名搜尋 · 部分來源可試播</span><h2>vd-api：第三方 VOD 搜尋及下載工具</h2><p>呢個專案本身唔係影片庫。佢係獨立嘅 Python／Flask 服務，透過第三方接口搜尋電影、劇集及下載影片；上游文件提供 Docker 部署方式。Jason-TV 唔會運行或複製呢個服務。</p><dl><dt>已核對嘅片源設定</dt><dd>上游設定檔列出 14 個第三方來源，包含名稱、識別鍵、API 及播放網址欄位。名單唔代表來源仍在線，亦唔代表有播放授權。</dd><dt>接入狀態</dt><dd>按站主確認嘅播放權，已接入片名搜尋同合規 HTTPS 串流試播；未運行或複製上游下載工具。</dd></dl><p><a href="/vd-search">搜尋 vd-api 的 14 個片源項目</a></p><details><summary>上游設定所列來源名稱</summary><p>华为吧、360资源、卧龙资源站资源、魔都资源网、iKun资源、极速资源、黑木耳、卧龙资源、天空资源、飞速资源、非凡资源、U酷资源、无尽资源、樱花资源。</p></details><a href="https://github.com/liuzhuogood/vd-api" target="_blank" rel="noopener noreferrer">上游 GitHub ↗</a><a href="https://github.com/liuzhuogood/vd-api/blob/1e6bcea/README.md" target="_blank" rel="noopener noreferrer">項目說明 ↗</a><a href="https://github.com/liuzhuogood/vd-api/blob/1e6bcea/common/list.json" target="_blank" rel="noopener noreferrer">上游片源設定檔 ↗</a></aside><p>片名資料：<a href="https://www.wikipedia.org/">Wikipedia</a>、<a href="https://www.tvmaze.com/api">TVmaze</a>。內容按來源標示及其授權使用。</p></main><script nonce="'+catalogNonce+'">'+DIRECTORY_LOOKUP+'</script></html>';
  return new Response(html,{headers:{...noStore,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+catalogNonce+"'; connect-src https://zh.wikipedia.org https://en.wikipedia.org https://api.tvmaze.com; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
}
const VD_SOURCES=[["华为吧","https://cjhwba.com/api.php/provide/vod"],["360资源","https://360zy.com/api.php/provide/vod"],["卧龙资源站资源","https://collect.wolongzy.cc/api.php/provide/vod/"],["魔都资源网","https://caiji.moduapi.cc/api.php/provide/vod"],["iKun资源","https://ikunzyapi.com/api.php/provide/vod"],["极速资源","https://jszyapi.com/api.php/provide/vod/from/jsm3u8/at/json"],["黑木耳","https://json.heimuer.xyz/api.php/provide/vod/"],["卧龙资源","https://collect.wolongzy.cc/api.php/provide/vod/"],["天空资源","https://api.tiankongapi.com/api.php/provide/vod/"],["飞速资源","https://www.feisuzyapi.com/api.php/provide/vod/"],["非凡资源","https://cj.ffzyapi.com/api.php/provide/vod/"],["U酷资源","https://api.ukuapi.com/api.php/provide/vod/"],["无尽资源","https://api.wujinapi.com/api.php/provide/vod/"],["樱花资源","https://m3u8.apiyhzy.com/api.php/provide/vod/"]];
const VD_SCRIPT="(async()=>{const q=document.getElementById('vd-q').value.trim();if(!q)return;const status=document.getElementById('vd-status');const items=[...document.querySelectorAll('[data-vd]')];const work=new Map();let done=0,ok=0,total=0;function el(tag,txt){const e=document.createElement(tag);e.textContent=txt;return e;}async function lookup(i){try{const p=new URLSearchParams({i:String(i),q});const r=await fetch('/_jtv/vd-meta?'+p,{credentials:'same-origin',cache:'no-store'});if(r.status===401)return {status:'login'};if(!r.ok)return {status:'offline'};return await r.json();}catch{return {status:'offline'};}}async function run(row){const i=Number(row.dataset.vd), k=i===7?2:i; if(!work.has(k))work.set(k,lookup(k));const result=await work.get(k);const state=row.querySelector('.state');const labels={denied:'來源拒絕請求',redirect:'來源改址，未自動跟隨',timeout:'來源逾時',invalid:'來源回傳格式不符',offline:'來源未能連線',login:'請重新登入'};if(result.status==='ok'){ok++;total+=i===7?0:result.results.length;state.textContent=result.results.length?' '+result.results.length+' 個片名':' 未搵到匹配片名';const list=row.querySelector('ul');for(const x of result.results){const li=el('li',x.title+(x.year?'（'+x.year+'）':'')+(x.genre?' · '+x.genre:''));const a=el('a','查觀看平台');a.href='/catalog?'+new URLSearchParams({q:x.title});li.append(' · ',a); const episodes=Array.isArray(x.episodes)?x.episodes:[];if(episodes.length){const d=document.createElement('details');d.append(el('summary','試播 · '+episodes.length+' 個選項'));for(const ep of episodes){const pl=el('a','▶ '+ep.label);pl.href='/vd-play?'+new URLSearchParams({id:ep.token});const line=el('div','');line.append(pl);d.append(line);}li.append(d);}list.append(li);}}else state.textContent=' '+(labels[result.status]||'來源未能連線');done++;status.textContent='已檢查 '+done+'／'+items.length+' 個列表項目；'+ok+' 個有回應，合計 '+total+' 筆片名（跨來源可能重複）。';}let next=0;await Promise.all(Array.from({length:4},async()=>{while(next<items.length){const row=items[next++];await run(row);}}));})();";

function vdPage(url){
 const q=(url.searchParams.get('q')||'').trim().slice(0,80);const nonce=crypto.randomUUID().replaceAll('-','');
 const rows=VD_SOURCES.map(([name],i)=>'<details data-vd="'+i+'"><summary>'+esc(name)+(i===7?'（同一接口）':'')+'<span class="state">'+(q?' 查詢中':'')+'</span></summary><ul></ul></details>').join('');
 const html='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>vd-api 片名搜尋｜Jason-TV</title><style>:root{color-scheme:dark}body{margin:0;background:#111827;color:#e5e7eb;font:16px system-ui}main{max-width:720px;margin:auto;padding:20px}a{color:#93c5fd}input,button{font:inherit;border-radius:8px;padding:10px;border:1px solid #64748b}input{box-sizing:border-box;flex:1;min-width:0}form{display:flex;gap:8px;margin:14px 0}button{background:#93c5fd;color:#172554}details{background:#1f2937;border:1px solid #334155;border-radius:8px;margin:8px 0;padding:12px}summary{cursor:pointer}.state{color:#a5b4fc;font-size:.9em}p{line-height:1.5}</style><main><a href="/catalog">← 電影及劇集片名目錄</a><h1>vd-api 片名搜尋</h1><p>搜尋詞會送到以下 14 個來源項目。有符合條件嘅 HTTPS 串流會顯示「試播」，未必每條都載入到；本網站唔提供下載。未能連線不等於沒有影片。</p><label for="vd-q">片名</label><form action="/vd-search" method="get"><input id="vd-q" name="q" maxlength="80" required type="search" value="'+esc(q)+'" placeholder="例如：无间道"><button>搜尋</button></form><p id="vd-status" role="status">'+(q?'查緊來源…':'輸入片名開始搜尋。')+'</p>'+rows+'</main><script nonce="'+nonce+'">'+VD_SCRIPT+'</script></html>';
 return new Response(html,{headers:{...noStore,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; connect-src 'self'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
}
async function vdRead(url,k){
 const q=(url.searchParams.get('q')||'').trim(); const raw=url.searchParams.get('i')||'';
 if(!q||q.length>80||!/^(?:[0-9]|1[0-3])$/.test(raw))return response('Bad request',400);
 const [name,endpoint]=VD_SOURCES[Number(raw)];const out=(status,results=[])=>Response.json({name,status,results},{headers:noStore});
 const target=new URL(endpoint);target.searchParams.set('wd',q);target.searchParams.set('ac','detail');target.searchParams.set('pg','1');
 const ac=new AbortController();const timer=setTimeout(()=>ac.abort(),4200);
 try{
   const res=await fetch(target.toString(),{headers:{Accept:'application/json'},redirect:'manual',signal:ac.signal});
   if(res.status>=300&&res.status<400){await res.body?.cancel();return out('redirect');}
   if(!res.ok){await res.body?.cancel();return out([401,403,429].includes(res.status)?'denied':'offline');}
   if(!res.body)return out('invalid');const reader=res.body.getReader();const decoder=new TextDecoder();let bytes=0,body='';
   for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>900000){await reader.cancel();return out('invalid');}body+=decoder.decode(value,{stream:true});}body+=decoder.decode();
   let data;try{data=JSON.parse(body);}catch{return out('invalid');}if(!Array.isArray(data?.list))return out('invalid');
   const words=(x,n)=>typeof x==='string'||typeof x==='number'?String(x).replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,n):'';
   const outRows=[];let budget=85;for(const x of data.list.slice(0,25)){const title=words(x?.vod_name,130);if(!title)continue;const adult=/倫理|伦理|情色|成人|色情|三级片|三級片|18\+/i.test(String(x?.type_name||'')+' '+String(x?.vod_class||''));const upfront=adult?[]:await collectVdEpisodes(x?.vod_play_url,k,url.host,title,name,q,budget);budget-=upfront.length;outRows.push({title,year:words(x?.vod_year,12),genre:words(x?.type_name,45),episodes:upfront});}return out('ok',outRows);
 }catch{return out(ac.signal.aborted?'timeout':'offline');}finally{clearTimeout(timer);}
}
const PLAY_DOMAINS=new Set(['vod2.maowushi.com','vv.jisuzyv.com','v1.ppqrrs.com']);
function vdPlayable(value){
 if(typeof value!=='string'||value.length>1100)return null;
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!PLAY_DOMAINS.has(u.hostname)||!/\.(m3u8|mp4)$/i.test(u.pathname))return null;return u.href;}catch{return null;}
}
const vmsg=(host,part)=>encoder.encode('Jason-TV vd-play v1:'+host+':'+part);
const vpart=(x)=>btoa(String.fromCharCode(...encoder.encode(JSON.stringify(x)))).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');
async function vtoken(k,host,x){const p=vpart(x);return p+'.'+hex(await crypto.subtle.sign('HMAC',k,vmsg(host,p)));}
async function collectVdEpisodes(raw,k,host,title,source,q,budget){
 if(typeof raw!=='string'||!budget)return [];
 const seen=new Set(), videos=[];
 for(const part of raw.replaceAll('$$$','#').split('#')){
  if(videos.length>=Math.min(budget,55))break;
  const at=part.indexOf('$'), a=vdPlayable((at===-1?part:part.slice(at+1)).trim());
  if(!a||seen.has(a))continue;
  seen.add(a); videos.push({a,label:at===-1?'正片':part.slice(0,at).trim().slice(0,44)||'播放'});
 }
 const exp=Math.floor(Date.now()/1000)+1200;
 return Promise.all(videos.map(async({a,label})=>({label,token:await vtoken(k,host,{a,label,title,source,q,exp})})));
}
async function vdPlayer(url,k){
 const token=url.searchParams.get('id')||'';const m=/^([A-Za-z0-9_-]{8,2600})\.([0-9a-f]{64})$/.exec(token);
 if(!m||!await crypto.subtle.verify('HMAC',k,unhex(m[2]),vmsg(url.host,m[1])))return response('播放連結無效，請返回片源搜尋。',400);
 let p;try{p=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0))));}catch{return response('播放連結無效。',400);}
 const stream=vdPlayable(p?.a);if(!Number.isInteger(p?.exp)||p.exp<=Math.floor(Date.now()/1000)||!stream)return response('播放連結已過期，請重新搜尋。',410);
 const nonce=crypto.randomUUID().replaceAll('-',''); const hls=/\.m3u8$/i.test(new URL(stream).pathname);
 const js='(()=>{const v=document.getElementById("video"), s=document.getElementById("status"), u=v.dataset.stream;const fail=()=>{s.textContent="呢條串流未能播放。請返去揀其他集數或片源。";};v.addEventListener("error",fail);v.addEventListener("canplay",()=>{s.textContent="已載入，可以撳播放。";},{once:true});v.addEventListener("playing",()=>{s.textContent="播放中";});if(v.dataset.hls==="1"&&!v.canPlayType("application/vnd.apple.mpegurl")){if(!window.Hls?.isSupported()){fail();return;}const h=new Hls({enableWorker:false,maxBufferLength:20});h.loadSource(u);h.attachMedia(v);h.on(Hls.Events.ERROR,(_,e)=>{if(e.fatal)fail();});}else{v.src=u;v.load();}})();';
 const css=':root{color-scheme:dark}body{margin:0;background:#15151a;color:#fafafa;font:16px system-ui}main{max-width:980px;margin:auto;padding:20px}h1{margin-bottom:6px;font-size:clamp(24px,5vw,42px)}a{color:#dddfef}video{width:100%;max-height:74vh;aspect-ratio:16/9;background:#050505;border-radius:12px}p{color:#d0d1dc}';
 const text='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(p.title)+'｜Jason-TV</title><style>'+css+'</style><main><a href="/vd-search?'+esc(new URLSearchParams({q:typeof p.q==='string'?p.q:''}).toString())+'">← 返回片源搜尋</a><h1>'+esc(p.title)+'</h1><p>'+esc(p.source)+' · '+esc(p.label)+'</p><video id="video" controls playsinline preload="metadata" crossorigin="anonymous" data-stream="'+esc(stream)+'" data-hls="'+(hls?'1':'0')+'"></video><p id="status" role="status">載入串流中…</p></main><script src="/libs/hls.min.js"></script><script nonce="'+nonce+'">'+js+'</script></html>';
 return new Response(text,{headers:{...noStore,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self' 'nonce-"+nonce+"'; style-src 'unsafe-inline'; media-src https: blob:; connect-src https:; frame-ancestors 'none'; base-uri 'none'"}});
}
function browseHome(){
 const watch=(id,title,u)=>'/watch?'+new URLSearchParams({id,source:'testSource',url:u,index:'0',title}).toString();
 const a=watch('1','Big Buck Bunny',stream), b=watch('2','Tears of Steel','https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8');
 const css=':root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#111114;color:#fff;font:16px system-ui,-apple-system,sans-serif}a{color:inherit;text-decoration:none}a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid #ffbac4;outline-offset:3px}.top{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:15px clamp(16px,5vw,60px);background:#101013;border-bottom:1px solid #292931}.brand{font-size:1.35rem;font-weight:900;letter-spacing:.07em;color:#ff5269}nav{display:flex;gap:clamp(10px,3vw,26px);font-size:.92rem;color:#ececf4}.hero{padding:clamp(30px,8vw,88px) clamp(16px,6vw,72px);background:radial-gradient(ellipse at 80% 12%,#751e39 0,transparent 50%),radial-gradient(ellipse at 96% 95%,#263162 0,transparent 50%),linear-gradient(115deg,#171318,#1b1726);border-bottom:1px solid #33303d}.label{color:#ff9eac;font-size:.78rem;font-weight:bold;letter-spacing:.12em}.hero h1{margin:10px 0;font-size:clamp(34px,7vw,70px);line-height:1.08}.hero p,.sub,.foot{color:#ccccd8;line-height:1.55}.search{display:flex;max-width:560px;gap:8px;margin:18px 0}.search input{min-width:0;flex:1;background:#fff;color:#171722;border:0;padding:12px;border-radius:8px;font:inherit}.button{border:0;border-radius:8px;background:#ff5269;color:#181015;font:700 1rem system-ui;padding:12px 16px;cursor:pointer}.linkrow{display:flex;gap:16px;flex-wrap:wrap;font-size:.92rem}.linkrow a{text-decoration:underline;text-underline-offset:4px}main>section:not(.hero){padding:26px clamp(16px,6vw,72px) 8px}h2{margin:0 0 6px;font-size:clamp(22px,4vw,30px)}.cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;margin:15px 0}.card{min-height:120px;padding:16px;display:flex;flex-direction:column;justify-content:flex-end;border-radius:13px;background:linear-gradient(135deg,#332640,#1a1b2b);border:1px solid #3f394a}.card:hover{border-color:#d0bbd7}.card strong{font-size:1.1rem;line-height:1.3}.card small{color:#d6d0e0;margin-top:7px}.play{min-height:150px;background:radial-gradient(ellipse at top right,#238765,transparent 70%),linear-gradient(135deg,#19372d,#141d22)}.play:nth-child(2){background:radial-gradient(ellipse at top right,#75579f,transparent 70%),linear-gradient(135deg,#34253e,#181723)}.foot{padding:26px clamp(16px,6vw,72px)}@media(max-width:615px){.cards{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.card{padding:13px}.top{align-items:flex-start;flex-wrap:wrap}.play{min-height:122px}}';
 const card=(href,t,sub,cls='')=>'<a class="card '+cls+'" href="'+esc(href)+'"><strong>'+esc(t)+'</strong><small>'+esc(sub)+'</small></a>';
 const page='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Jason-TV</title><link rel="manifest" href="/manifest.json"><meta name="theme-color" content="#111114"><link rel="apple-touch-icon" href="/image/logo-black.png"><style>'+css+'</style><header class="top"><a class="brand" href="/">JASON-TV</a><nav aria-label="主要導覽"><a href="#in-house">站內播放</a><a href="/live">直播</a><a href="/vd-search">第三方片源</a><a href="/catalog">片名目錄</a></nav></header><main><section class="hero"><span class="label">電影 · 劇集 · 舞台劇片名</span><h1>今晚想睇咩？</h1><p>查片名、睇開放影片，或者去你已有會籍嘅平台觀看。</p><form class="search" action="/catalog" method="get"><input type="search" name="q" aria-label="搜尋電影或劇集" placeholder="輸入片名，例如 無間道" maxlength="100" required><button class="button">搜尋</button></form><div class="linkrow"><a href="/vd-search">用第三方片源搜尋 →</a><a href="/catalog">睇 Netflix／Disney+ 等官方入口 →</a></div></section><section id="in-house"><h2>站內播放</h2><p class="sub">已試播嘅開放授權影片。</p><div class="cards">'+card(a,'Big Buck Bunny','▶ 站內播放 · 動畫短片','play')+card(b,'Tears of Steel','▶ 站內播放 · 科幻短片','play')+card('/open-film?id=sintel','Sintel','▶ 站內播放 · 奇幻動畫','play')+card('/open-film?id=elephants','Elephants Dream','▶ 站內播放 · 科幻動畫','play')+'</div></section><section><h2>搵更多電影同劇集</h2><div class="cards">'+card('/vd-search','第三方片源','14 個列表項目；可用串流會有試播掣')+card('/catalog','電影及劇集目錄','中文及英文片名搜尋')+card('/catalog','官方播放平台','Netflix、Disney+、myTV SUPER、Viu 等')+card('/live','直播選台','NASA、港台電視及國際新聞')+'</div></section></main><footer class="foot"><a href="/index.html">原有 LibreTV 版面</a> · <a href="/private-watchlist">私人片單</a></footer></html>';
 return new Response(page,{headers:{...noStore,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
}
const JTV_OPEN_FILMS={
 sintel:{title:'Sintel',year:'2010',credit:'© Blender Foundation · CC BY 3.0',proof:'https://durian.blender.org/sharing/',url:'https://archive.org/download/Sintel/sintel-2048-stereo_512kb.mp4'},
 elephants:{title:'Elephants Dream',year:'2006',credit:'© Blender Foundation · CC BY 2.5',proof:'https://orange.blender.org/press/',url:'https://archive.org/download/ElephantsDream/ed_1024_512kb.mp4'}
};
const JTV_LIVE_CHANNELS=[
 ['nasa','NASA · 國際太空站','太空／地球即時影像','https://esrs.jsc.nasa.gov/ESRS/HDEV/','https://www.youtube.com/embed/ROboUHfPUrU'],
 ['rthk31','港台電視 31','香港／資訊及多元節目','https://www.rthk.hk/tv/dtt31',''],
 ['rthk32','港台電視 32','香港／記者會及資訊','https://www.rthk.hk/tv/dtt32/',''],
 ['nasa-plus','NASA+','太空任務及官方直播時間表','https://www.nasa.gov/live/',''],
 ['aje','Al Jazeera English','國際／英語新聞','https://www.aljazeera.com/video/live/','']
];
function clipPage(url){
 const id=url.searchParams.get('id')||'';if(!Object.hasOwn(JTV_OPEN_FILMS,id))return response('搵唔到呢套影片。',404);const f=JTV_OPEN_FILMS[id];
 const page='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(f.title)+'｜Jason-TV</title><style>:root{color-scheme:dark}body{margin:0;background:#111114;color:#fff;font:16px system-ui}main{max-width:960px;margin:auto;padding:20px}a{color:#ef9caa}video{width:100%;max-height:75vh;aspect-ratio:16/9;background:#080808;border-radius:12px}</style><main><a href="/#in-house">← 返回站內片庫</a><h1>'+esc(f.title)+'（'+esc(f.year)+'）</h1><video controls playsinline preload="metadata" src="'+esc(f.url)+'"></video><p>'+esc(f.credit)+' · <a href="'+esc(f.proof)+'" target="_blank" rel="noopener noreferrer">授權詳情</a></p></main></html>';
 return new Response(page,{headers:{...noStore,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; media-src https://archive.org https://*.archive.org; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}});
}
function liveDirectory(url){
 const chosen=JTV_LIVE_CHANNELS.find(c=>c[0]===url.searchParams.get('station'))||JTV_LIVE_CHANNELS[0];
 const list=JTV_LIVE_CHANNELS.map(([id,t,d,_,embed])=>'<a class="channel'+(id===chosen[0]?' selected':'')+'" href="/live?'+new URLSearchParams({station:id})+'"'+(id===chosen[0]?' aria-current="page"':'')+'><strong>'+esc(t)+'</strong><span>'+esc(d)+' · '+(embed?'官方嵌入':'官方網站')+'</span></a>').join('');
 const player=chosen[4]?'<iframe src="'+esc(chosen[4])+'" title="'+esc(chosen[1])+' 官方直播" allow="fullscreen; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>':'<p>呢個頻道喺官方網站播放。</p>';
 const css=':root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#111114;color:#fff;font:16px system-ui}main{max-width:1120px;margin:auto;padding:20px}a{color:inherit}.grid{display:grid;grid-template-columns:250px 1fr;gap:18px}.channel{display:block;text-decoration:none;padding:11px;border:1px solid #3c3c48;background:#20202a;border-radius:9px;margin:0 0 8px}.channel.selected{border-color:#ff6679;background:#482235}.channel span{display:block;font-size:.8rem;color:#d3d2df;margin-top:4px}iframe{width:100%;border:0;aspect-ratio:16/9;background:#050508;border-radius:12px}.watch{display:inline-block;color:#11121a;background:#ff7388;border-radius:8px;padding:10px 14px;text-decoration:none;font-weight:bold}p{color:#dad9e5;line-height:1.5}@media(max-width:700px){.grid{display:flex;flex-direction:column-reverse}.channel{display:inline-block;margin-right:6px}.grid nav{border-top:1px solid #444;padding-top:10px}}';
 const body='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>直播選台｜Jason-TV</title><style>'+css+'</style><main><a href="/">← Jason-TV 首頁</a><h1>直播選台</h1><div class="grid"><nav aria-label="直播頻道">'+list+'</nav><article><h2>'+esc(chosen[1])+'</h2>'+player+'<p>直播由原平台提供，可能受播出時間、地區或網絡限制。若畫面未載入，可去官方頁觀看。</p><a class="watch" href="'+esc(chosen[3])+'" target="_blank" rel="noopener noreferrer">去官方頁觀看 ↗</a></article></div></main></html>';
 return new Response(body,{headers:{...noStore,'Referrer-Policy':'strict-origin-when-cross-origin','Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; frame-src https://www.youtube.com; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}});
}
function privateWatchlist() {
 const nonce = crypto.randomUUID().replaceAll("-", "");
 return new Response(`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>私人片單｜Jason-TV</title>
<style>:root{color-scheme:dark}body{margin:0;background:#111114;color:#f4f4f5;font:16px system-ui}main{max-width:640px;margin:auto;padding:24px}a{color:#a9d9ff}button,input{font:inherit;padding:10px;border-radius:8px;border:1px solid #71717a;box-sizing:border-box}input{display:block;width:100%;margin:6px 0 14px}button{cursor:pointer;margin:4px}li{margin:12px 0;overflow-wrap:anywhere}iframe{display:block;width:100%;aspect-ratio:16/9;border:0;background:#000}p{line-height:1.55;color:#d4d4d8}</style>
<main><a href="/">← Jason-TV</a><h1>私人片單</h1><section id="gate"><p>呢頁只供 18 歲或以上人士自用。</p><button type="button" id="enter">我已年滿 18 歲，繼續</button></section><section id="shelf" hidden><p>收藏只留喺而家呢個瀏覽器，唔會上載或者同步。第三方播放器只會喺你撳「站內播放」之後載入，地區、年齡及登入要求由原平台處理。</p><p><a href="https://www.pornhub.com/" target="_blank" rel="noopener noreferrer">到官方平台搵片 ↗</a></p><form id="add"><label for="label">片名（你自訂）</label><input id="label" required maxlength="100"><label for="link">官方影片連結</label><input id="link" type="url" required maxlength="500" placeholder="貼上官方分享或 Embed 連結"><button>加入收藏</button></form><p id="state" role="status"></p><ul id="list"></ul><div id="video"></div></section></main>
<script nonce="${nonce}">
const get=id=>document.getElementById(id), storage="jtv.private-watchlist.v1", host="https://www.pornhub.com";
const watch=id=>host+"/view_video.php?viewkey="+encodeURIComponent(id);
const safeID=id=>typeof id==="string"&&/^[a-zA-Z0-9_-]{1,64}$/.test(id);
function fromLink(value){try{const u=new URL(value);if(u.protocol!=="https:"||!["pornhub.com","www.pornhub.com"].includes(u.hostname)||u.username||u.password||u.port)return "";const id=u.pathname==="/view_video.php"?u.searchParams.get("viewkey"):u.pathname.startsWith("/embed/")?u.pathname.slice(7):"";return safeID(id)?id:"";}catch{return "";}}
let rows=[], persistent=true;
function save(){try{localStorage.setItem(storage,JSON.stringify(rows));return true;}catch{return false;}}
function render(){const list=get("list");list.replaceChildren();for(const row of rows){const li=document.createElement("li"), label=document.createElement("span");label.textContent=row.label+" ";li.append(label);const play=document.createElement("button");play.textContent="站內播放";play.addEventListener("click",()=>{const frame=document.createElement("iframe"), close=document.createElement("button");frame.title="官方播放器";frame.referrerPolicy="no-referrer";frame.allow="fullscreen";frame.allowFullscreen=true;frame.sandbox="allow-scripts allow-same-origin allow-presentation";frame.src=host+"/embed/"+encodeURIComponent(row.id);close.textContent="關閉播放器";close.addEventListener("click",()=>{get("video").replaceChildren();play.focus();});get("video").replaceChildren(close,frame);close.focus();get("state").textContent="如果內嵌播唔到，可以撳「原平台」。";});li.append(play);const source=document.createElement("a");source.textContent="原平台 ↗";source.href=watch(row.id);source.target="_blank";source.rel="noopener noreferrer";li.append(source);const del=document.createElement("button");del.textContent="移除";del.addEventListener("click",()=>{rows=rows.filter(item=>item.id!==row.id);get("video").replaceChildren();const ok=save();get("state").textContent=ok?"已移除收藏。":"呢次已移除，但瀏覽器未能更新收藏。";render();get("label").focus();});li.append(del);list.append(li);}}
get("enter").addEventListener("click",()=>{try{const saved=JSON.parse(localStorage.getItem(storage)||"[]");if(Array.isArray(saved))rows=saved.filter(r=>r&&safeID(r.id)&&typeof r.label==="string"&&r.label.length<=100).slice(0,100);}catch{persistent=false;}get("gate").hidden=true;get("shelf").hidden=false;render();get("label").focus();get("state").textContent=!persistent?"瀏覽器未能讀取收藏。":rows.length?"":"未有收藏，可以先貼一條官方影片連結。";});
get("add").addEventListener("submit",e=>{e.preventDefault();const label=get("label").value.trim(), id=fromLink(get("link").value);if(!id||!label){get("state").textContent="請輸入片名同有效嘅官方影片連結。";return;}if(rows.length>=100&&!rows.some(r=>r.id===id)){get("state").textContent="已達 100 部收藏上限。";return;}rows=[{label,id},...rows.filter(r=>r.id!==id)];const ok=save();get("state").textContent=ok?"已加入呢個瀏覽器嘅收藏。":"暫時已加入；瀏覽器唔允許儲存，離開後唔會保留。";e.target.reset();render();});
</script></html>`, {headers:{...noStore,"Content-Type":"text/html; charset=utf-8","X-Robots-Tag":"noindex, nofollow","X-Frame-Options":"DENY","Content-Security-Policy":`default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'; frame-src https://www.pornhub.com`}});
}
