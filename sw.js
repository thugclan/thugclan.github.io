/* THUG 앱은 공개 화면과 그림·글꼴만 저장한다. 개인 기록과 인증 요청은 처리하지 않는다. */
const VER = 'thug-05db2a40b575-shell2';
const ROOT = new URL('./', self.registration.scope);
const INDEX = new URL('index.html', ROOT);
const SHELL = ['./', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  // ./와 ./index.html은 같은 화면이다. 홈 주소 한 개만 요청하고 유효한 캐시는 재검증한다.
  e.waitUntil(caches.open(VER)
    .then(cache => cache.addAll(SHELL.map(url => new Request(new URL(url, ROOT), {cache:'no-cache'}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // 이 앱이 만든 과거 버전만 정리한다.
  e.waitUntil(caches.keys().then(names => Promise.all(
    names.filter(k => k!==VER && /^thug-[0-9a-f]{12}(?:-shell\d+)?$/.test(k)).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});

async function cached(key) {
  try { return await (await caches.open(VER)).match(key); }
  catch { return undefined; }
}

function keep(e, key, response) {
  // 저장 공간이 모자라더라도 정상적으로 받은 응답은 그대로 보여 준다.
  const copy=response.clone();
  e.waitUntil(caches.open(VER).then(c => c.put(key,copy)).catch(() => {}));
}

async function page(e) {
  let r;
  try { r=await fetch(e.request,{cache:'no-cache'}); }
  catch { return await cached(ROOT.href) || Response.error(); }
  if (r.status>=500) return await cached(ROOT.href) || r;
  // 오류, 리디렉션, 다른 경로의 문서로 클랜 첫 화면을 덮어쓰지 않는다.
  if (r.status===200 && !r.redirected && r.type==='basic' && /^text\/html\b/i.test(r.headers.get('content-type')||''))
    keep(e,ROOT.href,r);
  return r;
}

async function asset(e) {
  const hit=await cached(e.request);
  if (hit) return hit;
  const r=await fetch(e.request);
  if (r.status===200 && !r.redirected && r.type==='basic') keep(e,e.request,r);
  return r;
}

self.addEventListener('fetch', e => {
  const u=new URL(e.request.url);
  if (e.request.method!=='GET' || u.origin!==ROOT.origin || !u.pathname.startsWith(ROOT.pathname)) return;
  if (u.pathname===ROOT.pathname || u.pathname===INDEX.pathname) {
    e.respondWith(page(e));
    return;
  }
  const rel=u.pathname.slice(ROOT.pathname.length);
  if (/^(?:(?:assets|fonts|icons)\/.+\.(?:png|webp|woff2|svg|ico)|manifest\.webmanifest)$/i.test(rel))
    e.respondWith(asset(e));
  // version.json은 캐시를 거치지 않는다.
});
