/* TrendLens · trend.zlbu.kr — service worker (v4) · 재방문 로드 속도
   - HTML(navigation): network-first → 실패하면 캐시 폴백
   - ?v= 버전 자산(styles.css · app.js · /data/*.json): cache-first (내용이 바뀌면 ?v=도 바뀜)
   - 그 외 같은 출처 정적 파일(아이콘·og 등): stale-while-revalidate
   - 교차 출처(방문 통계 API · 폰트 · 썸네일): 그대로 통과 */
var VER = 'trend-v4-a447600e91';
var CORE = ["/", "/styles.css?v=85c05d67", "/app.js?v=673b4ad1", "/data/global-longform-all.json?v=a447600e91"];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VER).then(function (c) {
      return Promise.all(CORE.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.filter(function (k) { return k.indexOf('trend-') === 0 && k !== VER; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  /* 1) 페이지(HTML) — 항상 새로 받고, 오프라인이거나 실패하면 캐시 */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) { var cl = res.clone(); caches.open(VER).then(function (c) { c.put(req, cl); }); }
        return res;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (r) { return r || Response.error(); });
      })
    );
    return;
  }

  /* 2) 버전 붙은 자산(?v=…) — 캐시 우선, 없으면 받아서 저장 */
  if (url.searchParams.has('v')) {
    e.respondWith(
      caches.match(req).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.ok) { var cl = res.clone(); caches.open(VER).then(function (c) { c.put(req, cl); }); }
          return res;
        });
      })
    );
    return;
  }

  /* 3) 그 외 같은 출처 정적 파일 — 있으면 바로 주고 뒤에서 갱신 */
  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok) { var cl = res.clone(); caches.open(VER).then(function (c) { c.put(req, cl); }); }
        return res;
      }).catch(function () { return hit || Response.error(); });
      return hit || net;
    })
  );
});
