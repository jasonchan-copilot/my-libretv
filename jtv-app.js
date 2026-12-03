export function buildJasonApp({esc,noStore,stream,VD_SOURCES}) {
const APP_META = '<link rel="manifest" href="/app.webmanifest"><link rel="apple-touch-icon" href="/app-icon.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Jason-TV"><meta name="theme-color" content="#0c0d12">';
const APP_PNG = 'iVBORw0KGgoAAAANSUhEUgAAALQAAAC0AgMAAABAo+6hAAAADFBMVEUMDRLxI0f///97DS33hFBmAAAB+UlEQVR42u3YPW6DMBQH8GcLJJSlDHTPTeIjeOiBOApjhw4cgSMw9RQMqcRGkLs0geLnj39Qq7TyW9pUv5L3nrGxIUqRIsWjhVh/eFY2MG+rDzKASbzwOlf8t2tWa0eyOadzZ22a0aVTZ4xWEX2T4URWqchwIqtUZDiRVSqSG1Mr1EZnXl0yIx8OGVHk8s0yosilKhlT5O1id+WdBVi549plgGV7+g1pFbc0/EImkBZBpx4y73+hFaQrSAssbw3pHOuJgnQFaaGg0akgLbCR15DOsbtKQbqCNN9EGXqMxekcmzsa0hmkuTo9s7iCtMBWCA3pHFt9NKQzSFtN9K+DFaQFtsZqSLeINlAmA6JNh+gLNDotog10Vw2Itmr06gs0d1pET9AKcUY0U6NHD9A62CF6glb7M6LZGp16gJ5pHaIn6FncItpAO44B0h2iJ2hf1SLaQPvBAdJd2tv/tA7/T/2YVdZx7J5rz9jZ9RjAxY4qiwA7Qu8KZqg19XdWR43h18/e35Ri3NGT0d+UY89m5C/yqmZvmXL7vkr5yizmTQb9waOb0cq3jpgx199Gz21YUL/RM7lTaax3j6SoceDDMlluuqcDn7lsaLT344bonfHylT35nIwrmK0ePTn1mTsZmPDpQQZOq0T0wf/5FJ21k18oRYoUKf5YfAL3FKXB25J/2gAAAABJRU5ErkJggg==';
const APP_ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#0c0d12" d="M0 0h512v512H0z"/><rect x="66" y="77" width="380" height="355" rx="87" fill="#7b0d2d"/><rect x="66" y="60" width="380" height="355" rx="87" fill="#f12347"/><path fill="white" d="m207 151 140 85-140 85z"/></svg>';
function appPublic(path, method) {
 const table={
  '/app.webmanifest': ['application/manifest+json; charset=utf-8',()=>JSON.stringify({id:'/',name:'Jason-TV',short_name:'Jason-TV',description:'私人電影、劇集同直播',start_url:'/',scope:'/',display:'standalone',lang:'zh-Hant',background_color:'#0c0d12',theme_color:'#0c0d12',icons:[{src:'/app-icon.png',sizes:'180x180',type:'image/png',purpose:'any'},{src:'/app-icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any maskable'}]})],
  '/app-icon.png':['image/png',()=>Uint8Array.from(atob(APP_PNG),c=>c.charCodeAt(0))],
  '/app-icon.svg':['image/svg+xml',()=>APP_ICON_SVG]
 };
 if(!Object.hasOwn(table,path)||!['GET','HEAD'].includes(method))return null;
 const [type,body]=table[path];
 return new Response(method==='HEAD'?null:body(),{headers:{'Content-Type':type,'Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}});
}
const APP_OFFICIAL=[
 ['逐玉','陸劇 · Netflix','https://www.netflix.com/hk/title/82706180','Pursuit of Jade'],
 ['Matchbox 大電影','動作電影 · Apple TV','https://tv.apple.com/hk/movie/matchbox-%E5%A4%A7%E9%9B%BB%E5%BD%B1/umc.cmc.31qa8j1tn2cnpyk3fx43w928d?ctx_brand=tvs.sbd.4000','火柴盒大電影 Matchbox The Movie'],
 ['無間道','港產犯罪片 · Apple TV','https://tv.apple.com/hk/movie/%E7%84%A1%E9%96%93%E9%81%93/umc.cmc.6o4bhx0oco9jrzkppz4wm7l01','无间道 Infernal Affairs']
];
const appFind=(q='')=>'/search'+(q?'?'+new URLSearchParams({q}):'');
function appFilms(){
 return [
  ['sintel','Sintel','奇幻動畫 · 14 分鐘','奇幻冒險','辛特爾 辛特尔 龍 龙','rose','/open-film?id=sintel'],
  ['tears','Tears of Steel','科幻短片 · 12 分鐘','科幻動作','鋼鐵之淚 钢铁之泪 科幻','blue','/watch?'+new URLSearchParams({id:'2',source:'testSource',url:'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',index:'0',title:'Tears of Steel'})],
  ['bunny','Big Buck Bunny','動畫短片 · 10 分鐘','動畫喜劇','大雄兔 大兔子 動畫 动画','mint','/watch?'+new URLSearchParams({id:'1',source:'testSource',url:stream,index:'0',title:'Big Buck Bunny'})],
  ['elephants','Elephants Dream','科幻動畫 · 11 分鐘','科幻動畫','大象之夢 大象之梦 動畫 动画','violet','/open-film?id=elephants']
 ];
}
const APP_CSS = `
:root{color-scheme:dark;--bg:#0c0d12;--panel:#171a24;--text:#f8f8fc;--dim:#bbbccb;--red:#ff4e68;--line:#303344}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:16px/1.55 system-ui,-apple-system,sans-serif}
a{color:inherit;text-decoration:none}button,input{font:inherit}button{cursor:pointer}a:focus-visible,button:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid #fec569;outline-offset:3px}
header{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:20px;padding:max(12px,env(safe-area-inset-top)) clamp(16px,5vw,62px) 12px;background:#101118;border-bottom:1px solid #2d303e}
.brand{color:#ff536c;font-weight:1000;letter-spacing:.13em;font-size:1.2rem;white-space:nowrap}.desk{display:flex;gap:20px;font-size:.92rem}.desk a:hover,.ghost:hover,.tabs a:hover{color:#ff9aa9}
main,footer{max-width:1340px;margin:auto}main{padding:24px clamp(15px,5vw,64px) 30px}footer{color:var(--dim);display:flex;gap:16px;flex-wrap:wrap;padding:18px clamp(15px,5vw,64px) 38px}footer a{text-decoration:underline;text-underline-offset:4px}
.hero{isolation:isolate;position:relative;overflow:hidden;min-height:360px;display:grid;align-items:end;padding:clamp(24px,6vw,72px);border-radius:24px;border:1px solid #693047;background:linear-gradient(90deg,#1b121c 4%,#201321 33%,#1b1423a0 69%),radial-gradient(ellipse at 80% 28%,#f14859 0%,#a03759 22%,#30254d 55%,#191520 76%)}
.hero:before,.hero:after{content:'';z-index:-1;position:absolute;width:min(55vw,620px);aspect-ratio:1;border-radius:50%;right:-6%;bottom:-70%;background:radial-gradient(ellipse at 35% 18%,#f14b61 0%,#a32d4b 24%,#261d36 70%);box-shadow:0 0 0 28px #f8937222,0 0 95px 12px #a33d635e}
.hero:after{width:min(30vw,330px);bottom:auto;top:-45%;right:17%;opacity:.38}
.kicker{text-transform:uppercase;letter-spacing:.15em;color:#ffacb9;font-size:.76rem;font-weight:850}.hero h1,.heading h1{line-height:1.1;margin:.2em 0;font-size:clamp(36px,7vw,82px);letter-spacing:-.04em}.hero p{max-width:34rem;color:#eee4ef}.pills,.actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.btn,.ghost,.pill{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:9px 15px;border:1px solid transparent;border-radius:10px;font-weight:750}.btn{background:#f8f8fc;color:#101118}.accent{background:var(--red);color:#15111a}.ghost,.pill{background:#242734;color:#fff;border-color:#404456}.pill{font-size:.9rem;font-weight:550}.btn:hover{background:#ff9aaa}.ghost[aria-pressed=true]{background:#393042;border-color:#a36b88}
form.find{display:flex;gap:8px;max-width:710px;margin:16px 0}form.find input{flex:1;min-width:0;border-radius:10px;border:1px solid #45495a;background:#191b26;color:#fff;padding:12px 14px}form.find input::placeholder{color:#b6b5c7}
section.shelf{margin-top:28px}.shelf h2{margin:0;font-size:clamp(21px,4vw,29px);letter-spacing:-.024em}.muted{color:var(--dim);margin:6px 0 12px}[hidden]{display:none!important}.rail{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(177px,1fr);gap:11px;overflow:auto;padding:4px 2px 12px;scroll-snap-type:x proximity;scrollbar-color:#545268 transparent}
.card{border-radius:14px;overflow:hidden;border:1px solid #3e4251;background:var(--panel);scroll-snap-align:start;min-width:0}.poster{padding:12px;min-height:128px;display:flex;flex-direction:column;justify-content:space-between;background:radial-gradient(ellipse at 82% 4%,#ac3d56,#321c2c 72%);border-bottom:1px solid #ffffff26}.blue .poster{background:radial-gradient(ellipse at 90% 8%,#3a6899,#1b2642 70%)}.mint .poster{background:radial-gradient(ellipse at 90% 8%,#32766c,#162f37 70%)}.violet .poster{background:radial-gradient(ellipse at 90% 8%,#7850a1,#2a203f 70%)}.poster span{font-size:.72rem;color:#eee2ed}.poster strong{font-size:1.2rem;line-height:1.2}.cardbody{padding:10px;display:flex;gap:7px;align-items:center;justify-content:space-between;flex-wrap:wrap}.cardbody a,.cardbody button{font-size:.86rem;min-height:42px;padding:7px 9px}
.heading h1{font-size:clamp(32px,6vw,56px)}.results{padding:0;list-style:none;display:grid;gap:9px}.row{background:#191c27;border-radius:12px;border:1px solid #343849;padding:12px 14px;overflow-wrap:anywhere}.row h3{margin:0 0 4px;font-size:1.11rem}.row p{margin:.25rem 0}.row summary,.info summary{cursor:pointer;color:#f7b1bf;min-height:44px;padding-top:10px}.episodes{display:flex;gap:7px;flex-wrap:wrap;margin-top:6px}.source{border-top:1px solid #343849;margin-top:8px;padding-top:6px}.tabs{display:none}.label{color:#ffd5e0;font-size:.85rem}.plantip{scroll-margin-top:86px}
@media(max-width:650px){header{padding-left:15px;padding-right:15px}.desk{display:none}.hero{min-height:305px;padding:23px}.hero:before{bottom:-25%;right:-19%;width:75vw}.hero:after{top:-28%;width:42vw}.rail{grid-auto-columns:clamp(154px,44vw,215px)}.tabs{position:fixed;z-index:6;display:grid;grid-template-columns:repeat(4,1fr);inset:auto 0 0;background:#141620;border-top:1px solid #313544;padding-bottom:env(safe-area-inset-bottom)}.tabs a{min-height:54px;display:grid;place-items:center;text-align:center;font-size:.87rem}.tabs a[aria-current=page]{color:#ff92a4;font-weight:850}footer{padding-bottom:calc(78px + env(safe-area-inset-bottom))}}
`;
function appShell(title,main,js='',active='home'){
 const nonce=crypto.randomUUID().replaceAll('-','');
 const nav=[['home','/','首頁'],['find','/search','搜尋'],['live','/live','直播'],['list','/#my-list','我嘅片單']].map(([id,url,name])=>'<a href="'+url+'"'+(id===active?' aria-current="page"':'')+'>'+name+'</a>').join('');
 const doc='<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>'+esc(title)+'</title>'+APP_META+'<style>'+APP_CSS+'</style></head><body><header><a class="brand" href="/">JASON-TV</a><nav class="desk" aria-label="主要導覽">'+nav+'</nav><a href="/#install" class="pill">安裝 App</a></header><main>'+main+'</main><footer><a href="/catalog">片名目錄</a><a href="/vd-search">原有片源列表</a><a href="/index.html">舊版首頁</a><a href="/private-watchlist">私人片單</a></footer><nav class="tabs" aria-label="手機導覽">'+nav+'</nav>'+(js?'<script nonce="'+nonce+'">'+js+'</script>':'')+'</body></html>';
 return new Response(doc,{headers:{...noStore,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; connect-src 'self'; manifest-src 'self'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
}
function appInput(q=''){
 return '<form class="find" action="/search" method="get"><input type="search" name="q" aria-label="搜尋電影或劇集" placeholder="試下：無間道、慶餘年、Sintel" value="'+esc(q)+'" maxlength="80" required><button class="btn accent">搜尋</button></form>';
}
const appPill=(url,t)=>'<a class="pill" href="'+esc(url)+'">'+esc(t)+'</a>';
const appOfficial=([title,meta,url])=>'<li class="row"><h3>'+esc(title)+'</h3><p class="muted">'+esc(meta)+'</p><a class="ghost" rel="noopener noreferrer" target="_blank" href="'+esc(url)+'">去官方平台 ↗</a></li>';
function appHome(){
 const cards=appFilms().map(([id,t,meta,genre,_,skin,url])=>'<article class="card '+skin+'" data-film="'+id+'"><a class="poster" data-open="'+id+'" href="'+esc(url)+'"><span>'+esc(genre)+'</span><strong>'+esc(t)+'</strong></a><div class="cardbody"><a class="btn" data-open="'+id+'" href="'+esc(url)+'" aria-label="播放 '+esc(t)+'">▶ 播放</a><button class="ghost" type="button" data-save="'+id+'" aria-pressed="false" aria-label="收藏 '+esc(t)+'">＋收藏</button></div></article>').join('');
 const shelf=(t,p,items)=>'<section class="shelf"><h2>'+t+'</h2><p class="muted">'+p+'</p><div class="pills">'+items+'</div></section>';
 const html='<div class="hero"><div><div class="kicker">今晚精選 · Blender 開放電影</div><h1>Sintel</h1><p>一個年輕旅人踏上旅程，尋找失散嘅小龍。奇幻動畫短片，約 14 分鐘。</p><div class="actions"><a class="btn" data-open="sintel" href="/open-film?id=sintel">▶ 即刻睇</a><button class="ghost" type="button" data-save="sintel" aria-pressed="false">＋收藏</button></div></div></div>'
 +'<section class="shelf"><h2>搵套戲睇</h2>'+appInput()+'<div class="pills">'+[['無間道','無間道'],['慶餘年','慶餘年'],['Sintel','Sintel']].map(([q,t])=>appPill(appFind(q),t)).join('')+'</div></section>'
 +'<section class="shelf plantip" id="my-list"><h2>我嘅片單</h2><p class="muted" id="fav-tip">可以收藏下面嘅站內影片，片單只留喺呢個瀏覽器。</p><div class="rail" id="saved-films" hidden></div><h2>最近開啟</h2><p class="muted" id="recent-tip">開啟站內精選後會喺呢度出現。</p><div class="rail" id="recent-films" hidden></div></section>'
 +'<section class="shelf"><h2>站內精選</h2><p class="muted">開放授權短片，可直接開啟播放器。</p><div class="rail" id="film-rail" aria-label="站內精選片單">'+cards+'</div></section>'
 +shelf('電影分類','按片種類型探索，試播同平台連結會分開標示。',[['/catalog?kind=film','全部電影'],[appFind('動作'),'動作'],[appFind('科幻'),'科幻'],[appFind('喜劇'),'喜劇'],[appFind('動畫'),'動畫'],[appFind('紀錄片'),'紀錄片']].map(([u,t])=>appPill(u,t)).join(''))
 +shelf('劇集同其他節目','劇集有串流先會顯示集數按鈕。',[['/catalog?kind=tv','全部劇集'],[appFind('逐玉'),'陸劇 · 逐玉'],[appFind('慶餘年'),'陸劇 · 慶餘年'],[appFind('韓劇'),'搵韓劇'],[appFind('日劇'),'搵日劇'],[appFind('綜藝'),'搵綜藝'],['/catalog?kind=stage','舞台劇']].map(([u,t])=>appPill(u,t)).join(''))
 +'<section class="shelf"><h2>官方平台精選</h2><p class="muted">來源同收費以官方平台為準，唔係站內串流。</p><ul class="results">'+APP_OFFICIAL.map(appOfficial).join('')+'</ul></section>'
 +shelf('直播選台','網絡直播由原平台供應。',[['/live?station=rthk31','港台 31'],['/live?station=rthk32','港台 32'],['/live?station=nasa','NASA 太空直播'],['/live?station=aje','國際新聞']].map(([u,t])=>appPill(u,t)).join(''))
 +shelf('我有會籍','按入片名目錄查 Netflix、Disney+、myTV SUPER 或 Viu 嘅官方入口。',appPill('/catalog','查官方平台 ↗'))
 +'<section class="shelf plantip" id="install"><h2>加到 iPhone 主畫面</h2><p class="muted">用 Safari 開本頁，撳「分享」→「加入主畫面」→ 開啟「以網頁 App 開啟」→「加入」。仍然需要連線，同埋用現有 Jason-TV 密碼登入。</p></section>';
 const js=`(()=>{const stores={fav:'jtv.app.favorites.1',recent:'jtv.app.recent.1'};const initial=[...document.querySelectorAll('#film-rail [data-film]')];const cards=new Map(initial.map(el=>[el.dataset.film,el]));function read(type){try{return [...new Set(JSON.parse(localStorage.getItem(stores[type])||'[]'))].filter(x=>cards.has(x));}catch{return [];}}function write(type,value){try{localStorage.setItem(stores[type],JSON.stringify(value));}catch{}}function render(){for(const [type,id,tip] of [['fav','saved-films','fav-tip'],['recent','recent-films','recent-tip']]){const rail=document.getElementById(id), keys=read(type);rail.replaceChildren(...keys.map(k=>cards.get(k).cloneNode(true)));rail.hidden=!keys.length;document.getElementById(tip).hidden=!!keys.length;}const saved=read('fav');document.querySelectorAll('[data-save]').forEach(btn=>{const yes=saved.includes(btn.dataset.save);btn.setAttribute('aria-pressed',yes);btn.textContent=yes?'✓ 已收藏':'＋收藏';});}document.addEventListener('click',e=>{const button=e.target.closest('[data-save]');if(button){const k=button.dataset.save;let list=read('fav');write('fav',list.includes(k)?list.filter(v=>v!==k):[k,...list]);const inside=button.closest('#saved-films,#recent-films');render();if(inside)document.querySelector('#film-rail [data-save="'+k+'"]')?.focus();return;}const open=e.target.closest('[data-open]');if(open&&cards.has(open.dataset.open)){const k=open.dataset.open;write('recent',[k,...read('recent').filter(v=>v!==k)].slice(0,4));}});window.addEventListener('pageshow',render);render();})();`;
 return appShell('Jason-TV',html,js);
}
function appSearch(url){
 const q=(url.searchParams.get('q')||'').trim().slice(0,80);
 const fold=x=>x.toLowerCase().normalize('NFKC').trim();
 const matches=q?appFilms().filter(([,t,meta,genre,aliases])=>fold(t+' '+meta+' '+genre+' '+aliases).includes(fold(q))):[];
 const list=matches.length?'<section class="shelf"><h2>站內精選</h2><ul class="results">'+matches.map(([,t,meta,,,,u])=>'<li class="row"><h3>'+esc(t)+'</h3><p class="muted">'+esc(meta)+'</p><a class="btn" href="'+esc(u)+'">▶ 直接播放</a></li>').join('')+'</ul></section>':'';
 const aliases={'無間道':'无间道','慶餘年':'庆余年','三體':'三体','繁花':'繁花','琅琊榜':'琅琊榜'};
 const providers=q?APP_OFFICIAL.filter(([title,_,u,aka])=>fold(title+' '+aka).includes(fold(q))):[];
 const meta=q?'<section class="shelf"><h2>第三方試播</h2><p class="muted" id="app-status" role="status">查緊片源…</p><ul class="results" id="app-results"></ul><details class="info"><summary>查看 14 個列表項目嘅狀態</summary><ul id="app-sources"></ul></details></section><section class="shelf"><h2>片名資料同官方平台</h2><p class="muted">冇站內串流，仍可查 Netflix、Disney+ 或其他平台。目錄唔代表有播放權。</p>'+(providers.length?'<ul class="results">'+providers.map(appOfficial).join('')+'</ul>':'')+appPill('/catalog?'+new URLSearchParams({q}),'查「'+q+'」嘅平台 ↗')+'</section>':'<section class="shelf"><h2>試下呢幾個片名</h2><div class="pills">'+['無間道','慶餘年','Sintel','大雄兔'].map(t=>appPill(appFind(t),t)).join('')+'</div></section>';
 const js=q?`(()=>{const config=`+JSON.stringify({q,query:Object.hasOwn(aliases,q)?aliases[q]:q,sources:VD_SOURCES.map(x=>x[0])}).replace(/</g,'\\u003c')+`;
 const root=document.getElementById('app-results'), status=document.getElementById('app-status'), sources=document.getElementById('app-sources');
 const label={ok:'有回應',denied:'拒絕連線',redirect:'改址',timeout:'逾時',invalid:'格式不符',offline:'未能連線',login:'請重新登入'};
 const el=(tag,t,cls)=>{const n=document.createElement(tag);if(t)n.textContent=t;if(cls)n.className=cls;return n;};
 const statuses=config.sources.map((name,i)=>{const n=el('li',name+(i===7?'（同一接口）':'')+'：查緊');sources.append(n);return n;});
 function link(t,url,cls){const a=el('a',t,cls);a.href=url;return a;}
 function normalize(t){return String(t).toLowerCase().normalize('NFKC').replace(/無/g,'无').replace(/慶/g,'庆').replace(/餘/g,'余').trim();}
 const wanted=normalize(config.query), jobs=[], cached=new Map(); let next=0;
 async function load(i){try{const r=await fetch('/_jtv/vd-meta?'+new URLSearchParams({i,q:config.query}),{signal:AbortSignal.timeout(6500),cache:'no-store'});return r.status===401?{status:'login'}:r.ok?await r.json():{status:'offline'};}catch{return {status:'timeout'};}}
 async function run(){while(next<statuses.length){const i=next++,key=i===7?2:i;if(!cached.has(key))cached.set(key,load(key));const d=await cached.get(key);jobs[i]=d;statuses[i].textContent=config.sources[i]+(i===7?'（同一接口）':'')+'：'+(label[d.status]||label.offline)+(d.status==='ok'?'，'+(d.results?.length||0)+' 筆片名':'');}}
 function display(){
 const groups=new Map(), eligible=(Array.isArray(jobs)?jobs:[]).flatMap((d,i)=>i!==7&&Array.isArray(d?.results)?d.results.map(row=>({row,i})):[]);
 for(const {row,i} of eligible){
  if(!row||typeof row.title!=='string'||/倫理|伦理|情色|成人|色情|三级片|三級片|18\\+/i.test(row.genre||''))continue;
  const episodes=(Array.isArray(row.episodes)?row.episodes:[]).filter(e=>typeof e?.token==='string'&&typeof e?.label==='string');
  if(!episodes.length)continue;
  const t=normalize(row.title), key=t+'|'+(row.year||'');let g=groups.get(key);
  if(!g){g={title:row.title,year:row.year,genre:row.genre,score:t===wanted?3:t.startsWith(wanted)?2:t.includes(wanted)?1:0,options:[]};groups.set(key,g);}
  if(!g.options.some(x=>x.i===i))g.options.push({i,episodes});
 }
 const sorted=[...groups.values()].sort((a,b)=>b.score-a.score||Number(b.options.some(x=>x.i===1))-Number(a.options.some(x=>x.i===1))||String(b.year).localeCompare(String(a.year))).slice(0,32);
 for(const g of sorted){
 const li=el('li','','row');li.append(el('h3',g.title+(g.year?'（'+g.year+'）':'')));
 li.append(el('p',[g.genre,g.options.length+' 個試播來源'].filter(Boolean).join(' · '),'muted'));
 const ordered=g.options.sort((a,b)=>Number(b.i===1)-Number(a.i===1)||a.i-b.i);
 for(const [n,opt] of ordered.entries()){
 const box=el(n===0&&opt.episodes.length===1?'div':'details','','source');
 const name=config.sources[opt.i], prefix=n===0?'':'其他片源 · ';
 box.append(el(box.tagName==='DETAILS'?'summary':'p',prefix+name+(opt.episodes.length>1?' · 揀集數':''),'label'));
 const buttons=el('div','','episodes');for(const ep of [...opt.episodes].sort((a,b)=>a.label.localeCompare(b.label,'zh-Hant',{numeric:true}))){buttons.append(link('▶ '+(ep.label==='播放'?'試播':ep.label),'/vd-play?'+new URLSearchParams({id:ep.token}),n===0?'btn':'ghost'));}
 box.append(buttons);li.append(box);
 }
 root.append(li);
 }
 const responded=jobs.filter(x=>x?.status==='ok').length;status.textContent=sorted.length?sorted.length+' 個結果有試播連結。串流由外部來源提供，唔保證每條都播到。':'暫時未搵到試播連結。'+(responded?'可由下面查官方平台。':'片源今次未有有效回應，可由下面查官方平台。');
 }
 Promise.all(Array.from({length:4},run)).then(display);
 })();`:'';
 return appShell(q?'搜尋 '+q+'｜Jason-TV':'搜尋｜Jason-TV','<div class="heading"><div class="kicker">搜尋後直接揀正片或集數</div><h1>搜尋電影同劇集</h1></div>'+appInput(q)+list+meta,js,'find');
}

return {APP_META,appPublic,appHome,appSearch};
}
