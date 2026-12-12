/* THUG 클랜 — 앱처럼 깔기 도우미. 화면 파일(쪽·그림·글꼴)만 기기에 저장해 두고, 기록(창고 요청)은 건드리지 않는다. */
const VER = 'thug-16df8996a4d8';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VER).then((c) => c.addAll(SHELL.map(url => new Request(url, {cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VER).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // 창고(Supabase) 요청은 그대로 통과
  if (u.pathname.endsWith('/version.json')) return; // 새 판 확인: 저장하지 않고 늘 새로 받음
  const isPage = e.request.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('.html');
  if (isPage) {
    // 쪽은 새것 먼저, 연결이 없으면 저장해 둔 것
    // 정적 호스팅의 브라우저 캐시가 이전 화면을 돌려주지 않게 매번 서버에 확인합니다.
    e.respondWith(fetch(e.request, {cache:'no-cache'}).then((r) => { if (r.ok && r.type === 'basic') { const c = r.clone(); caches.open(VER).then((s) => s.put('./index.html', c)); } return r; }) // 404 같은 실패 쪽은 저장하지 않음(12/10 레드팀 S-7)
      .catch(() => caches.match('./index.html')));
    return;
  }
  // 그림·글꼴은 저장해 둔 것 먼저
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
    if (r.ok) { const c = r.clone(); caches.open(VER).then((s) => s.put(e.request, c)); }
    return r;
  })));
});
