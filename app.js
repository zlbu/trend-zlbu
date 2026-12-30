/* TrendLens · trend.zlbu.kr — 프론트 로직 v4 (3단 필터: 형식·지역·장르 · 장르별 지연 로딩 JSON · 인앱 플레이어 · 시청 기록 · 로그인 · 방문자 통계) */
(function () {
  'use strict';
  /* v4: 페이지 안에 넣던 1.24MB 영상 데이터는 /data/{지역}-{형식}-{장르}.json?v=… 샤드로 분리했고,
     window.TREND_META 에는 작은 메타(장르·지역·건수 등)만 들어온다. 현재 화면 조합의 샤드만 불러온다. */
  var D = (window.TREND_META || window.TREND_DATA || {});
  D.pools = D.pools || {};
  var API = 'https://zlbu-auction-api.vercel.app';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var LANG = 'ko';
  var MODE = 'longform';     // longform | shorts
  var REGION = 'global';     // global | korea
  var GENRE = 'all';         // all | music | variety | gaming | kids | sports | food | film | beauty | pets | travel | health | howto
  var SESSION = null;        // { token, exp, name, uid }
  var STORE = { items: [], lastFilter: null };
  var OWNER = false;
  var STATS_LOADING = false;

  /* ---------------- i18n ---------------- */
  var I18N = {
    ko: {
      langBtn: '🌐 EN', history: '🕘 내 시청 기록', login: '로그인', logout: '로그아웃',
      visitorAria: '방문자 수 — 누르면 오너 통계', vToday: '오늘', vTotal: '누적',
      footDesc: '전세계·한국 유튜브 최다 조회수 롱폼·숏폼 TOP 100 · 장르 12종 — 2026-12-29~30 유튜브 공개 페이지 직접 확인.',
      footPrivacy: '방문 통계는 개인정보 없이 숫자만 집계합니다. 영상 제목·썸네일·조회수의 저작권은 각 YouTube 채널에 있습니다.',
      flHub: '즐부 허브 · zlbu.kr →', flFate: 'FateLens · fate.zlbu.kr →', flLecture: '즐부 실전 강의 과정 →',
      eyebrow: 'GLOBAL · KOREA YOUTUBE TOP 100 · 2026-12-29~30 기준',
      h1a: '유튜브에서 가장 많이 본 영상 ', h1b: '전세계 · 한국 TOP 100',
      lede: '롱폼과 숏폼, 전세계 TOP 100과 한국 TOP 100, 그리고 음악·예능·코미디·게임·아동·키즈·스포츠·먹방·요리·영화·드라마·애니·뷰티·패션·동물·반려동물·여행·브이로그·건강·운동·하우투·지식·기술 12개 장르 — 원하는 조합을 3단 필터로 골라 보세요. 카드를 누르면 유튜브로 나가지 않고 이 앱 안에서 바로 재생됩니다. 조회수는 2026-12-29~30 유튜브 공개 페이지에서 직접 확인한 실제 숫자입니다.',
      stGL: '전세계 롱폼 TOP 100', stGS: '전세계 숏폼 TOP 100', stKL: '한국 롱폼 TOP 100', stKS: '한국 숏폼 TOP 100',
      fFormat: '형식', fRegion: '지역', fGenre: '장르',
      fmtLong: '🎬 롱폼', fmtShort: '📱 숏폼',
      regGlobal: '전세계 TOP 100', regKorea: '한국 TOP 100',
      topicAll: '전체',
      cntUnit: '건', asOf: '2026-12-29~30 기준', viewsUnit: '회',
      countFull: function (n) { return n + '건 · 2026-12-29~30 기준'; },
      countHonest: function (n) { return '확인된 ' + n + '건 · 2026-12-29~30 기준'; },
      honestNote: function (n) { return '이 조합은 유튜브에서 조회수를 직접 확인한 영상이 ' + n + '건입니다. 지어낸 순위로 채우지 않고 확인된 영상만 보여드립니다.'; },
      filterState: function (f, r, g, n) { return f + ' · ' + r + ' · ' + g + ' · ' + n; },
      play: '▶ 앱에서 재생', ytOpen: 'YouTube ↗', shareBtn: '📤 공유', shareAria: '공유하기',
      kpop: 'K-POP',
      empty: '조건에 맞는 영상이 없습니다.',
      loading: '불러오는 중…',
      loadError: '목록을 불러오지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.',
      retry: '다시 시도',
      noTitle: '제목 없음',
      playerClose: '닫기', ytOpenLong: '유튜브에서 열기 ↗', shareLong: '📤 공유하기',
      playerNote: '일부 공식 뮤직비디오는 저작권자 설정으로 앱 안에서 재생이 막힐 수 있습니다. 그때는 ‘유튜브에서 열기’를 눌러 주세요.',
      copied: '링크를 복사했습니다.', shared: '공유 창을 열었습니다.',
      histTitle: '내 시청 기록', histSub: '최근 본 영상과 마지막 조회 필터',
      histGuest: '지금은 이 기기 임시 기록입니다. 로그인하면 계정별로 보관됩니다.',
      histLogin: '로그인', histAccount: '로그인 계정 기준 · 이 기기에 보관 (클라우드 동기화 없음)',
      histEmpty: '아직 본 영상이 없습니다. 카드를 눌러 앱 안에서 재생하면 여기에 쌓입니다.',
      histResume: '이어보기 ▶', histClear: '기록 비우기', histCleared: '기록을 비웠습니다.',
      histLast: '마지막 조회 필터: ', histViewed: '봤음',
      histItemPlay: '다시 보기', justNow: '방금', minAgo: '분 전', hourAgo: '시간 전', dayAgo: '일 전',
      loginTitle: '로그인', loginSub: '카카오·구글 간편 로그인',
      loginKakao: '카카오로 시작하기', loginGoogle: '구글로 시작하기', loginNaver: '네이버로 시작하기',
      naverSoon: '검수 중 · 곧 오픈', naverToast: '네이버 로그인은 검수 중입니다 · 곧 오픈합니다.',
      loginNote: '로그인하면 이 계정의 최근 본 영상·마지막 조회 필터가 보관됩니다. 시청 기록은 현재 이 기기에만 저장되며(클라우드 동기화 없음) 서버에는 숫자 집계만 남습니다.',
      loginDone: '로그인되었습니다', loginFail: '로그인에 실패했습니다. 다시 시도해 주세요.',
      logoutDone: '로그아웃되었습니다',
      statsTitle: '방문자 통계', statsSub: '오너 전용 상세 — 일반 방문자에게는 오늘·누적 숫자만 보입니다',
      statsLoading: '불러오는 중…', statsError: '통계를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.',
      statsLock: '관리자 전용 상세 통계입니다. 오너 인증 코드를 입력하면 최근 7일·필터·클릭 통계가 열립니다.',
      statsCodePh: '오너 코드', statsCodeBtn: '인증', statsWrong: '오너 코드가 일치하지 않습니다.',
      statsToday: '오늘 방문', statsTotal: '누적 방문', statsWeek: '최근 7일 일별 방문',
      statsModes: '형식 전환', statsPlays: '재생 클릭', statsTopics: '필터 클릭 집계',
      statsClicks: '클릭 집계', statsShare: '공유 클릭', statsChat: '강의 오픈채팅 클릭', statsCourse: '강의 과정 클릭',
      statsPrivacy: '개인정보 0건 — 숫자 집계만 저장하며, 이 상세 화면은 오너 인증 후에만 서버가 내려줍니다.',
      statsUpdated: '마지막 집계', longName: '롱폼', shortName: '숏폼',
      lecEyebrow: '즐부 실전 강의 사전 모집',
      lecH2a: '조회수 터지는 구조, ', lecH2b: '부동산 실전도 똑같습니다',
      lecSub: '셀프등기 290건 · 경매·공매·명도 110건 — 즐부 실전 강의 사전 모집',
      lecChat: '오픈채팅 사전 모집 들어가기 →', lecCourse: '강의 과정 보기',
      lecNote: '개강 일정과 수강료는 오픈채팅에서 안내합니다.'
    },
    en: {
      langBtn: '🌐 KR', history: '🕘 Watch history', login: 'Log in', logout: 'Log out',
      visitorAria: 'Visitors — click for owner stats', vToday: 'Today', vTotal: 'Total',
      footDesc: 'Global & Korea YouTube most-watched long-form and Shorts TOP 100 · 12 genres — checked directly on YouTube public pages on Dec 29–30, 2026.',
      footPrivacy: 'Visitors are counted as anonymous numbers only. Titles, thumbnails and view counts belong to their YouTube channels.',
      flHub: 'ZLBU Hub · zlbu.kr →', flFate: 'FateLens · fate.zlbu.kr →', flLecture: 'ZLBU live masterclass →',
      eyebrow: 'GLOBAL · KOREA YOUTUBE TOP 100 · AS OF DEC 29–30, 2026',
      h1a: 'The most-watched on YouTube: ', h1b: 'Global · Korea TOP 100',
      lede: 'Long-form or Shorts, Global or Korea TOP 100, and 12 genres — Music, Entertainment, Gaming, Kids, Sports, Food, Film & Anime, Beauty & Fashion, Pets & Animals, Travel & Vlog, Health & Fitness, How-to & Tech. Pick any combination with the three-level filter. Tap a card to play it right here inside the app. Every view count was checked on YouTube’s public pages on Dec 29–30, 2026.',
      stGL: 'Global long-form TOP 100', stGS: 'Global Shorts TOP 100', stKL: 'Korea long-form TOP 100', stKS: 'Korea Shorts TOP 100',
      fFormat: 'Format', fRegion: 'Region', fGenre: 'Genre',
      fmtLong: '🎬 Long-form', fmtShort: '📱 Shorts',
      regGlobal: 'Global TOP 100', regKorea: 'Korea TOP 100',
      topicAll: 'All',
      cntUnit: '', asOf: 'as of Dec 29–30, 2026', viewsUnit: 'views',
      countFull: function (n) { return n + ' videos · as of Dec 29–30, 2026'; },
      countHonest: function (n) { return 'confirmed ' + n + ' videos · as of Dec 29–30, 2026'; },
      honestNote: function (n) { return 'Only ' + n + ' videos in this combination were verified directly on YouTube — we show what is confirmed instead of padding the list.'; },
      filterState: function (f, r, g, n) { return f + ' · ' + r + ' · ' + g + ' · ' + n; },
      play: '▶ Play here', ytOpen: 'YouTube ↗', shareBtn: '📤 Share', shareAria: 'Share',
      kpop: 'K-POP',
      empty: 'No videos match this filter.',
      loading: 'Loading…',
      loadError: 'Could not load this list. Check your connection and try again.',
      retry: 'Try again',
      noTitle: 'Untitled',
      playerClose: 'Close', ytOpenLong: 'Open on YouTube ↗', shareLong: '📤 Share',
      playerNote: 'Some official music videos are set by their copyright holders to block embedded playback. If that happens, tap “Open on YouTube”.',
      copied: 'Link copied.', shared: 'Share sheet opened.',
      histTitle: 'Watch history', histSub: 'Recently viewed videos and your last filter',
      histGuest: 'Temporary history on this device. Log in to keep a separate list for your account.',
      histLogin: 'Log in', histAccount: 'Saved per logged-in account · stored on this device (no cloud sync)',
      histEmpty: 'Nothing watched yet. Tap a card to play inside the app and it will show up here.',
      histResume: 'Resume ▶', histClear: 'Clear history', histCleared: 'History cleared.',
      histLast: 'Last filter: ', histViewed: 'Viewed',
      histItemPlay: 'Replay', justNow: 'just now', minAgo: ' min ago', hourAgo: ' h ago', dayAgo: ' d ago',
      loginTitle: 'Log in', loginSub: 'Quick sign-in with Kakao or Google',
      loginKakao: 'Continue with Kakao', loginGoogle: 'Continue with Google', loginNaver: 'Continue with Naver',
      naverSoon: 'Under review · coming soon', naverToast: 'Naver login is under review and will open soon.',
      loginNote: 'Logging in keeps your recently viewed videos and last filter per account. Your history stays on this device only (no cloud sync); the server stores anonymous counts only.',
      loginDone: 'Logged in', loginFail: 'Login failed. Please try again.', logoutDone: 'Logged out',
      statsTitle: 'Visitor stats', statsSub: 'Owner-only detail — visitors only see today · total',
      statsLoading: 'Loading…', statsError: 'Could not load the stats. Please try again in a moment.',
      statsLock: 'Admin-only detailed stats. Enter the owner code to open the 7-day, filter and click breakdown.',
      statsCodePh: 'Owner code', statsCodeBtn: 'Verify', statsWrong: 'The owner code does not match.',
      statsToday: 'Today', statsTotal: 'Total visits', statsWeek: 'Last 7 days',
      statsModes: 'Format switches', statsPlays: 'Play clicks', statsTopics: 'Filter click counts',
      statsClicks: 'Click totals', statsShare: 'Share clicks', statsChat: 'Lecture open-chat clicks', statsCourse: 'Lecture course clicks',
      statsPrivacy: 'Zero personal data — anonymous counts only; this detail is returned by the server only after owner verification.',
      statsUpdated: 'Last updated', longName: 'Long-form', shortName: 'Shorts',
      lecEyebrow: 'ZLBU LIVE MASTERCLASS · EARLY SIGN-UP',
      lecH2a: 'The structure that makes views explode ', lecH2b: 'works the same in real estate',
      lecSub: '290 self-registrations · 110 auction, public-sale & eviction cases — ZLBU’s hands-on class is now taking early sign-ups',
      lecChat: 'Join the open chat for early sign-up →', lecCourse: 'View the course',
      lecNote: 'Schedule and tuition are announced in the open chat.'
    }
  };
  function t(k) { var v = I18N[LANG][k]; return v === undefined ? k : v; }

  /* ---------------- storage helpers ---------------- */
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function acctKey() { return SESSION && SESSION.uid ? SESSION.uid : 'guest'; }
  function storeKey() { return 'trend.hist.v1.' + acctKey(); }

  function loadStore() {
    var s = lsGet(storeKey(), null);
    if (!s || !Array.isArray(s.items)) s = { items: [], lastFilter: null };
    STORE = s;
  }
  function saveStore() { lsSet(storeKey(), STORE); }
  function saveFilter() {
    STORE.lastFilter = { mode: MODE, region: REGION, genre: GENRE, topic: GENRE, lang: LANG };
    saveStore();
  }

  /* ---------------- data helpers (lazy shards) ---------------- */
  var BY_ID = {};
  var SHARDS = {};          // "region|format|genre" -> [videos] (불러온 샤드만)
  var SHARD_PENDING = {};   // 진행 중인 fetch promise
  var SHARD_ERR = {};       // 불러오기 실패한 샤드
  var DATA_BASE = '/data/';
  function shardKey(reg, fmt, genre) { return reg + '|' + fmt + '|' + genre; }
  function shardUrl(reg, fmt, genre) {
    return DATA_BASE + reg + '-' + fmt + '-' + genre + '.json?v=' + encodeURIComponent(D.dataVer || '1');
  }
  function loadShard(reg, fmt, genre) {
    var k = shardKey(reg, fmt, genre);
    if (SHARDS[k]) return Promise.resolve(SHARDS[k]);
    if (SHARD_PENDING[k]) return SHARD_PENDING[k];
    SHARD_ERR[k] = false;
    SHARD_PENDING[k] = fetch(shardUrl(reg, fmt, genre), { credentials: 'omit' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (arr) {
      if (!Array.isArray(arr)) throw new Error('bad shard');
      arr.forEach(function (v) { v._fmt = fmt; v._reg = reg; if (!BY_ID[v.id]) BY_ID[v.id] = v; });
      SHARDS[k] = arr;
      delete SHARD_PENDING[k];
      return arr;
    }).catch(function (e) {
      delete SHARD_PENDING[k];
      SHARD_ERR[k] = true;
      throw e;
    });
    return SHARD_PENDING[k];
  }
  function prefetchShard(reg, fmt, genre) {
    var k = shardKey(reg, fmt, genre);
    if (SHARDS[k] || SHARD_PENDING[k]) return;
    loadShard(reg, fmt, genre).catch(function () {});
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function vTitle(v) { return (LANG === 'en' && v.titleEn) ? v.titleEn : v.title; }
  function vChannel(v) { return (LANG === 'en' && v.channelEn) ? v.channelEn : v.channel; }
  function genreLabel(key) {
    if (!key) return '';
    var g = (D.genres || []).filter(function (x) { return x.key === key; })[0];
    return g ? g[LANG] : key;
  }
  function regionLabel(key) {
    var r = (D.regions || []).filter(function (x) { return x.key === key; })[0];
    if (!r) return key || '';
    return LANG === 'en' ? r.labelEn : r.labelKo;
  }
  function fmtLabel(m) { return m === 'shorts' ? t('shortName') : t('longName'); }
  function asOfText(v) {
    var d = (v && v.checked) ? v.checked : '2026-12-30';
    return LANG === 'en' ? ('as of ' + d) : (d + ' 기준');
  }
  function fmtViews(n) {
    if (LANG === 'en') {
      if (n >= 1e9) return (n / 1e9).toFixed(1) + 'B ' + t('viewsUnit');
      if (n >= 1e6) return Math.round(n / 1e6) + 'M ' + t('viewsUnit');
      return n.toLocaleString('en-US') + ' ' + t('viewsUnit');
    }
    if (n >= 1e8) return (n / 1e8).toFixed(1) + '억 ' + t('viewsUnit');
    if (n >= 1e4) return Math.round(n / 1e4).toLocaleString('ko-KR') + '만 ' + t('viewsUnit');
    return n.toLocaleString('ko-KR') + t('viewsUnit');
  }
  function fmtExact(n) { return LANG === 'en' ? n.toLocaleString('en-US') : n.toLocaleString('ko-KR'); }
  function fmtLen(sec) {
    sec = parseInt(sec || 0, 10);
    if (!sec) return '';
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h ? (h + ':' + ('0' + m).slice(-2) + ':' + ('0' + s).slice(-2)) : (m + ':' + ('0' + s).slice(-2));
  }
  function ytUrl(v) {
    return (v._fmt === 'shorts' || v._mode === 'shorts') ? ('https://www.youtube.com/shorts/' + v.id) : ('https://www.youtube.com/watch?v=' + v.id);
  }
  function thumbOf(v) {
    var isShort = v._fmt === 'shorts' || v._mode === 'shorts';
    return (isShort && v.oar2) ? ('https://i.ytimg.com/vi/' + v.id + '/oar2.jpg') : ('https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg');
  }
  function shortUrl(id) { return 'https://trend.zlbu.kr/#v=' + id; }

  /* ---------------- render: cards ---------------- */
  function currentList() {
    /* 장르별 샤드: 'all' 샤드 = 순위권(rank>0) 100건, 장르 샤드 = 그 장르 전체(확인된 N건) */
    return SHARDS[shardKey(REGION, MODE, GENRE)] || null;
  }
  function currentCount() {
    var c = (((D.counts || {})[REGION] || {})[MODE] || {})[GENRE];
    return c === undefined ? (currentList() || []).length : c;
  }
  function cardHtml(v, idx) {
    var th = thumbOf(v);
    var alt = esc(vTitle(v)) + ' thumbnail';
    var tags = '';
    if (v.genre) tags += '<span class="tag topic">' + esc(genreLabel(v.genre)) + '</span>';
    if (v.kpop) tags += '<span class="tag kpop">' + esc(t('kpop')) + '</span>';
    var cat = LANG === 'en' ? v.cat : v.catKo;
    if (cat) tags += '<span class="tag cat">' + esc(cat) + '</span>';
    var len = fmtLen(v.len);
    return '<article class="card" data-id="' + v.id + '">' +
      '<button type="button" class="thumb" data-play="' + v.id + '" aria-label="' + esc(t('play')) + ': ' + alt + '">' +
        '<img src="' + th + '" data-hq="https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg" alt="' + alt + '" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=this.getAttribute(\'data-hq\');">' +
        '<span class="rank">#' + (idx + 1) + '</span>' +
        (len ? '<span class="len">' + esc(len) + '</span>' : '') +
        '<span class="playcue"><i>▶</i></span>' +
      '</button>' +
      '<div class="card-body">' +
        '<h3 class="card-title" data-play="' + v.id + '">' + esc(vTitle(v)) + '</h3>' +
        '<p class="card-channel">' + esc(vChannel(v)) + '</p>' +
        '<p class="card-views"><span class="v-main">' + esc(fmtViews(v.views)) + '</span><span class="v-exact">' + fmtExact(v.views) + '</span><span class="v-asof">' + esc(asOfText(v)) + '</span></p>' +
        '<div class="tags">' + tags + '</div>' +
        '<div class="card-actions">' +
          '<button type="button" class="btn-play" data-play="' + v.id + '">' + esc(t('play')) + '</button>' +
          '<button type="button" class="btn-share" data-share="' + v.id + '" aria-label="' + esc(t('shareAria')) + '">' + esc(t('shareBtn')) + '</button>' +
          '<a class="btn-yt" href="' + esc(ytUrl(v)) + '" target="_blank" rel="noopener">' + esc(t('ytOpen')) + '</a>' +
        '</div>' +
      '</div>' +
    '</article>';
  }
  function updateFilterState() {
    var count = currentCount();
    var gLabel = GENRE === 'all' ? t('topicAll') : genreLabel(GENRE);
    var num = (count >= 100) ? t('countFull')(count) : t('countHonest')(count);
    $('#filterState').textContent = t('filterState')(fmtLabel(MODE), regionLabel(REGION), gLabel, num);
    var note = $('#honestNote');
    if (count < 100) { note.textContent = t('honestNote')(count); note.classList.remove('hidden'); }
    else { note.textContent = ''; note.classList.add('hidden'); }
  }
  function renderGrid() {
    var k = shardKey(REGION, MODE, GENRE);
    var list = SHARDS[k];
    var grid = $('#cardGrid');
    grid.className = 'grid mode-' + MODE;
    updateFilterState();
    if (!list) {
      grid.innerHTML = SHARD_ERR[k]
        ? '<div class="empty">' + esc(t('loadError')) + '<br><button type="button" class="chip" data-retry="1" style="margin-top:10px">' + esc(t('retry')) + '</button></div>'
        : '<div class="empty">' + esc(t('loading')) + '</div>';
      return;
    }
    grid.innerHTML = list.length ? list.map(cardHtml).join('') : '<div class="empty">' + esc(t('empty')) + '</div>';
  }
  /* 현재 필터 조합의 샤드를 보장하고, 도착하면 다시 그린다 */
  function showCurrent() {
    var k = shardKey(REGION, MODE, GENRE);
    renderGrid();
    if (SHARDS[k]) return;
    loadShard(REGION, MODE, GENRE).then(function () {
      if (k === shardKey(REGION, MODE, GENRE)) renderGrid();
    }).catch(function () {
      if (k === shardKey(REGION, MODE, GENRE)) renderGrid();
    });
  }
  function renderTabs() {
    $$('.mode-tabs button').forEach(function (b) {
      var on = b.getAttribute('data-mode') === MODE;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.region-tabs button').forEach(function (b) {
      var on = b.getAttribute('data-region') === REGION;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  function renderChips() {
    var counts = ((D.counts || {})[REGION] || {})[MODE] || {};
    var box = $('#genreChips');
    var html = '';
    (D.genres || []).forEach(function (tp) {
      var n = counts[tp.key] || 0;
      var label = tp.key === 'all' ? t('topicAll') : tp[LANG];
      html += '<button type="button" class="chip' + (GENRE === tp.key ? ' is-active' : '') + '" data-genre="' + tp.key + '" aria-pressed="' + (GENRE === tp.key ? 'true' : 'false') + '">' + esc(label) + '<span class="cnt">' + n + '</span></button>';
    });
    box.innerHTML = html;
  }

  /* ---------------- static i18n ---------------- */
  function applyStaticI18n() {
    document.documentElement.lang = LANG;
    document.documentElement.classList.toggle('lang-en', LANG === 'en');
    $$('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      var v = I18N[LANG][k];
      if (typeof v === 'string') el.textContent = v;
    });
    $$('[data-i18n-aria]').forEach(function (el) {
      var v = I18N[LANG][el.getAttribute('data-i18n-aria')];
      if (typeof v === 'string') el.setAttribute('aria-label', v);
    });
    $('#langBtn').textContent = t('langBtn');
    $('#loginBtn').textContent = t('login');
    $('#logoutBtn').textContent = t('logout');
    $('#historyBtnLabel').textContent = t('history');
  }

  /* ---------------- tracking ---------------- */
  /* 테스트·자동화·미리보기 환경에서는 집계를 보내지 않는다(서버에서도 한 번 더 거름) */
  function isTrackTestEnv() {
    try {
      if (navigator.webdriver === true) return true;
      var h = String(location.hostname || '').toLowerCase();
      if (h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || h === '[::1]' || h === '::1' || /\.vercel\.app$/i.test(h)) return true;
      if (new URLSearchParams(location.search).get('notrack') === '1') return true;
      if (sessionStorage.getItem('trend.notrack') === '1') return true;
    } catch (e) {}
    return false;
  }
  /* 오너(대표) 방문인지 — 오너 토큰·오너 링크(?owner=…)·오너 플래그·대표 계정 로그인 */
  function isOwnerVisit() {
    if (OWNER) return true;
    if (readOwnerToken()) return true;
    try {
      if (localStorage.getItem('trend.owner.unlocked') === '1') return true;
      if (sessionStorage.getItem('trend.owner.seen') === '1') return true;
      if (new URLSearchParams(location.search).has('owner')) return true;
    } catch (e) {}
    if (SESSION && SESSION.isOwner) return true;
    return false;
  }
  function track(event, extra) {
    if (isOwnerVisit() || isTrackTestEnv()) return; // 오너·테스트 방문은 집계를 보내지 않는다
    try {
      var body = JSON.stringify(Object.assign({ event: event }, extra || {}));
      var headers = { 'Content-Type': 'application/json' };
      if (SESSION && SESSION.token) headers['Authorization'] = 'Bearer ' + SESSION.token; // 서버가 대표 계정 세션을 확인할 수 있게
      fetch(API + '/api/trend-status?mode=track', { method: 'POST', headers: headers, body: body, keepalive: true, credentials: 'omit' }).catch(function () {});
    } catch (e) {}
  }
  function loadVisitorBadge() {
    fetch(API + '/api/trend-status?mode=summary', { credentials: 'omit', cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) throw new Error('bad');
        $('#visToday').textContent = d.todayVisits.toLocaleString(LANG === 'en' ? 'en-US' : 'ko-KR');
        $('#visTotal').textContent = d.totalVisits.toLocaleString(LANG === 'en' ? 'en-US' : 'ko-KR');
      })
      .catch(function () {});
  }

  /* ---------------- player modal ---------------- */
  var LAST_FOCUS = null;
  function openPlayer(id, opts) {
    var v = BY_ID[id];
    if (!v) return;
    LAST_FOCUS = document.activeElement;
    var pm = $('#playerModal');
    var card = $('#playerCard');
    var isShort = (v._fmt === 'shorts');
    card.classList.toggle('is-short', isShort);
    card.classList.toggle('is-long', !isShort);
    $('#playerFrame').innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + v.id + '?autoplay=1&rel=0&modestbranding=1" title="' + esc(vTitle(v)) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="eager"></iframe>';
    $('#playerTitle').textContent = vTitle(v);
    var idx = (currentList() || []).indexOf(v);
    var rank = idx >= 0 ? ('#' + (idx + 1)) : (v.rank ? ('#' + v.rank) : '');
    $('#playerMeta').innerHTML = '<span>' + esc(rank) + ' · ' + esc(regionLabel(v._reg)) + ' · ' + esc(fmtLabel(v._fmt)) + '</span>' + (v.genre ? '<span>' + esc(genreLabel(v.genre)) + '</span>' : '') + '<span>' + esc(vChannel(v)) + '</span><span>' + esc(fmtViews(v.views)) + '</span>' + (v.len ? '<span>' + esc(fmtLen(v.len)) + '</span>' : '') + (v.pub ? '<span>' + esc(v.pub) + '</span>' : '');
    var yt = $('#playerOpenYt');
    yt.href = ytUrl(v);
    yt.textContent = t('ytOpenLong');
    $('#playerShareBtn').textContent = t('shareLong');
    $('#playerNote').textContent = t('playerNote');
    pm.hidden = false;
    document.body.style.overflow = 'hidden';
    $('#playerClose').focus();
    recordView(v);
    if (opts && opts.silent) return;
    track('play', { mode: v._fmt });
    // share/replay deep link in the address bar
    try { history.replaceState(null, '', '#v=' + v.id); } catch (e) {}
  }
  function closePlayer() {
    var pm = $('#playerModal');
    if (pm.hidden) return;
    pm.hidden = true;
    $('#playerFrame').innerHTML = '';
    document.body.style.overflow = '';
    try { if (location.hash.indexOf('#v=') === 0) history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    if (LAST_FOCUS && LAST_FOCUS.focus) { try { LAST_FOCUS.focus(); } catch (e) {} }
  }
  function recordView(v) {
    var items = STORE.items || [];
    items = items.filter(function (x) { return x.id !== v.id; });
    items.unshift({ id: v.id, mode: v._fmt, region: v._reg || '', genre: v.genre || '', title: v.title, titleEn: v.titleEn || '', channel: v.channel, channelEn: v.channelEn || '', views: v.views, oar2: !!v.oar2, viewedAt: Date.now() });
    STORE.items = items.slice(0, 80);
    STORE.lastFilter = { mode: MODE, region: REGION, genre: GENRE, topic: GENRE, lang: LANG };
    saveStore();
    updateHistoryCount();
    if (!$('#historyDrawer').hidden) renderHistory();
  }

  /* ---------------- share ---------------- */
  function shareVideo(id, fromPlayer) {
    var v = BY_ID[id];
    if (!v) return;
    var url = shortUrl(id);
    var title = vTitle(v);
    track('share');
    if (navigator.share) {
      navigator.share({ title: title, text: title + ' — TrendLens', url: url }).then(function () { toast(t('shared')); }).catch(function () {});
      return;
    }
    copyText(url).then(function () { toast(t('copied')); }).catch(function () { toast(url); });
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); resolve();
      } catch (e) { reject(e); }
    });
  }

  /* ---------------- toast ---------------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  /* ---------------- history drawer ---------------- */
  function ago(ts) {
    var s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (s < 60) return t('justNow');
    if (s < 3600) return Math.floor(s / 60) + t('minAgo');
    if (s < 86400) return Math.floor(s / 3600) + t('hourAgo');
    return Math.floor(s / 86400) + t('dayAgo');
  }
  function updateHistoryCount() {
    var n = (STORE.items || []).length;
    var b = $('#histCount');
    b.textContent = n; b.classList.toggle('hidden', n === 0);
  }
  function filterSummaryText() {
    var lf = STORE.lastFilter;
    if (!lf) return '';
    var langName = lf.lang === 'en' ? 'EN' : 'KR';
    var mName = fmtLabel(lf.mode === 'shorts' ? 'shorts' : 'longform');
    var rName = regionLabel(lf.region === 'korea' ? 'korea' : 'global');
    var gKey = lf.genre !== undefined ? lf.genre : lf.topic;
    var gName = (!gKey || gKey === 'all') ? t('topicAll') : genreLabel(gKey);
    return mName + ' · ' + rName + ' · ' + gName + ' · ' + langName;
  }
  function renderHistory() {
    var d = $('#historyDrawer');
    $('#drawerSub').textContent = t('histSub');
    var items = STORE.items || [];
    var banner = $('#drawerBanner');
    if (SESSION) {
      banner.innerHTML = '<span>' + esc(t('histAccount')) + '</span>';
    } else {
      banner.innerHTML = '<span>' + esc(t('histGuest')) + '</span><button type="button" id="histLogin">' + esc(t('histLogin')) + '</button>';
      var hb = $('#histLogin'); if (hb) hb.addEventListener('click', function () { closeHistory(); openLogin(); });
    }
    var lfText = filterSummaryText();
    $('#drawerLast').textContent = lfText ? (t('histLast') + lfText) : '';
    var listEl = $('#historyList');
    if (!items.length) {
      listEl.innerHTML = '<div class="h-empty">' + esc(t('histEmpty')) + '</div>';
    } else {
      listEl.innerHTML = items.map(function (it, idx) {
        var title = (LANG === 'en' && it.titleEn) ? it.titleEn : it.title;
        var ch = (LANG === 'en' && it.channelEn) ? it.channelEn : it.channel;
        var th = (it.mode === 'shorts' && it.oar2 !== false) ? ('https://i.ytimg.com/vi/' + it.id + '/oar2.jpg') : ('https://i.ytimg.com/vi/' + it.id + '/hqdefault.jpg');
        var hq = 'https://i.ytimg.com/vi/' + it.id + '/hqdefault.jpg';
        var gname = it.genre ? (' · ' + genreLabel(it.genre)) : '';
        return '<div class="h-item ' + (it.mode === 'shorts' ? 'short' : 'long') + '">' +
          '<img src="' + th + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=\'' + hq + '\';">' +
          '<div class="h-body"><p class="h-title">' + esc(title) + '</p>' +
          '<p class="h-meta">' + (it.mode === 'shorts' ? esc(t('shortName')) : esc(t('longName'))) + esc(gname) + ' · ' + esc(ch || '') + ' · ' + ago(it.viewedAt) + '</p></div>' +
          '<button type="button" class="h-play" data-replay="' + it.id + '">' + esc(t('histItemPlay')) + '</button>' +
        '</div>';
      }).join('');
    }
    var resume = $('#histResume');
    if (items.length) { resume.classList.remove('hidden'); resume.textContent = t('histResume'); } else { resume.classList.add('hidden'); }
    $('#histClear').textContent = t('histClear');
    updateHistoryCount();
  }
  function openHistory() {
    renderHistory();
    $('#historyDrawer').hidden = false;
    $('#drawerBackdrop').hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeHistory() {
    $('#historyDrawer').hidden = true;
    $('#drawerBackdrop').hidden = true;
    if ($('#playerModal').hidden) document.body.style.overflow = '';
  }

  /* ---------------- login ---------------- */
  function decodePayload(tok) {
    try {
      var body = String(tok || '').split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
      while (body.length % 4) body += '=';
      return JSON.parse(decodeURIComponent(escape(atob(body))));
    } catch (e) { return null; }
  }
  function readSession() {
    var s = lsGet('trend.session', null);
    if (!s || !s.token) return null;
    if (s.exp && Date.parse(s.exp) < Date.now()) { lsDel('trend.session'); return null; }
    return s;
  }
  function applySession(s) {
    SESSION = s || null;
    $('#loginBtn').classList.toggle('hidden', !!SESSION);
    $('#logoutBtn').classList.toggle('hidden', !SESSION);
    $('#userChip').classList.toggle('hidden', !SESSION);
    if (SESSION) $('#userChip').textContent = '👤 ' + (SESSION.name || 'me');
  }
  function mergeGuestToAccount() {
    if (!SESSION || !SESSION.uid) return;
    var guest = lsGet('trend.hist.v1.guest', null);
    if (!guest || !guest.items || !guest.items.length) return;
    var acc = lsGet(storeKey(), null) || { items: [], lastFilter: null };
    var seen = {};
    (acc.items || []).forEach(function (x) { seen[x.id] = true; });
    guest.items.forEach(function (x) { if (!seen[x.id]) { acc.items.push(x); seen[x.id] = true; } });
    acc.items.sort(function (a, b) { return b.viewedAt - a.viewedAt; });
    acc.items = acc.items.slice(0, 80);
    if (!acc.lastFilter && guest.lastFilter) acc.lastFilter = guest.lastFilter;
    lsSet(storeKey(), acc);
  }
  function openLogin() { $('#loginModal').hidden = false; document.body.style.overflow = 'hidden'; }
  function closeLogin() { $('#loginModal').hidden = true; if ($('#playerModal').hidden && $('#historyDrawer').hidden) document.body.style.overflow = ''; }
  function logout() {
    lsDel('trend.session');
    applySession(null);
    loadStore();
    renderHistory(); updateHistoryCount();
    toast(t('logoutDone'));
  }
  function handleAuthCode(code) {
    return fetch(API + '/api/auth/fate-exchange', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ code: String(code) }), cache: 'no-store', credentials: 'omit'
    }).then(function (r) { return r.json().then(function (d) { return { status: r.status, d: d }; }); })
      .then(function (x) {
        if (!x.d || !x.d.ok) throw new Error('exchange');
        var p = decodePayload(x.d.token) || {};
        var s = { token: x.d.token, exp: x.d.exp || '', name: (x.d.user && x.d.user.name) || p.n || '', uid: p.u || '', isOwner: !!(x.d.user && x.d.user.isOwner === true) || p.o === 1 };
        lsSet('trend.session', s);
        applySession(s);
        mergeGuestToAccount();
        loadStore();
        renderHistory(); updateHistoryCount();
        toast(t('loginDone'));
        return true;
      });
  }
  function verifySession() {
    if (!SESSION || !SESSION.token) return;
    fetch(API + '/api/auth/fate-me', { headers: { 'Accept': 'application/json', 'Authorization': 'Bearer ' + SESSION.token }, cache: 'no-store', credentials: 'omit' })
      .then(function (r) {
        if (r.status === 401 || r.status === 403) { lsDel('trend.session'); applySession(null); loadStore(); renderHistory(); updateHistoryCount(); return; }
        return r.json().then(function (d) {
          if (d && d.ok && d.user && typeof d.user.isOwner === 'boolean' && SESSION && SESSION.isOwner !== d.user.isOwner) {
            SESSION.isOwner = d.user.isOwner;
            lsSet('trend.session', SESSION);
          }
        }).catch(function () {});
      }).catch(function () {});
  }

  /* ---------------- owner stats ---------------- */
  /* v3 장르 12종 라벨 — trend.zlbu.kr 필터 키와 1:1 */
  var TOPIC_LABELS = {
    music: ['음악', 'Music'], variety: ['예능·코미디', 'Entertainment'], gaming: ['게임', 'Gaming'],
    kids: ['아동·키즈', 'Kids'], sports: ['스포츠', 'Sports'], food: ['먹방·요리', 'Food'],
    film: ['영화·드라마·애니', 'Film & Anime'], beauty: ['뷰티·패션', 'Beauty & Fashion'],
    pets: ['동물·반려동물', 'Pets & Animals'], travel: ['여행·브이로그', 'Travel & Vlog'],
    health: ['건강·운동', 'Health & Fitness'], howto: ['하우투·지식·기술', 'How-to & Tech']
  };
  function topicTitle(k) {
    if (TOPIC_LABELS[k]) return TOPIC_LABELS[k][LANG === 'en' ? 1 : 0];
    return genreLabel(k) || k;
  }
  function readOwnerToken() {
    var o = lsGet('trend.owner.token', null);
    if (!o || !o.token) return '';
    if (o.exp && Date.parse(o.exp) < Date.now()) { lsDel('trend.owner.token'); return ''; }
    return o.token;
  }
  function ownerLogin(code) {
    return fetch(API + '/api/trend-status?mode=owner', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: String(code) }), credentials: 'omit'
    }).then(function (r) { return r.json().then(function (d) { return { status: r.status, d: d }; }); })
      .then(function (x) {
        if (!x.d || !x.d.ok) throw new Error(x.d && x.d.code ? x.d.code : 'OWNER');
        lsSet('trend.owner.token', { token: x.d.token, exp: x.d.exp || '' });
        OWNER = true;
        return true;
      });
  }
  function openStats() {
    $('#statsModal').hidden = false;
    document.body.style.overflow = 'hidden';
    renderStats();
  }
  function closeStats() {
    $('#statsModal').hidden = true;
    if ($('#playerModal').hidden && $('#historyDrawer').hidden) document.body.style.overflow = '';
  }
  function renderOwnerLock(msg) {
    var body = $('#statsBody');
    body.innerHTML = '<div class="owner-lock"><p>' + esc(t('statsLock')) + '</p>' +
      '<form class="owner-form" id="ownerForm" autocomplete="off"><input type="password" id="ownerCode" placeholder="' + esc(t('statsCodePh')) + '" autocomplete="off" spellcheck="false">' +
      '<button type="submit">' + esc(t('statsCodeBtn')) + '</button></form>' +
      '<p class="stats-msg" id="statsMsg">' + esc(msg || '') + '</p></div>';
    $('#ownerForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var code = ($('#ownerCode').value || '').trim();
      if (!code) return;
      ownerLogin(code).then(function () { renderStats(); }).catch(function () { $('#statsMsg').textContent = t('statsWrong'); });
    });
  }
  function renderStats() {
    var body = $('#statsBody');
    var tok = readOwnerToken();
    if (!tok) { renderOwnerLock(''); return; }
    body.innerHTML = '<p class="stats-msg" style="color:var(--muted)">' + esc(t('statsLoading')) + '</p>';
    fetch(API + '/api/trend-status?mode=stats', { headers: { 'Authorization': 'Bearer ' + tok, 'Accept': 'application/json' }, cache: 'no-store', credentials: 'omit' })
      .then(function (r) {
        if (r.status === 401 || r.status === 403) { lsDel('trend.owner.token'); throw { needAuth: true }; }
        return r.json();
      })
      .then(function (d) {
        if (!d || !d.ok) throw d || {};
        renderStatsData(d);
      })
      .catch(function (e) {
        if (e && e.needAuth) { renderOwnerLock(''); return; }
        body.innerHTML = '<p class="stats-msg">' + esc(t('statsError')) + '</p>';
      });
  }
  function renderStatsData(d) {
    var maxDay = 1;
    (d.daily || []).forEach(function (x) { if (x.visits > maxDay) maxDay = x.visits; });
    var daily = (d.daily || []).map(function (x) {
      var pct = Math.round(x.visits / maxDay * 100);
      return '<div class="bar-row"><span>' + x.date.slice(5) + '</span><span class="bar-track"><span class="bar-fill" style="width:' + pct + '%"></span></span><b>' + x.visits + '</b></div>';
    }).join('');
    var tkeys = Object.keys(d.topics || {});
    var topicRows = tkeys.map(function (k) {
      return '<div class="kv"><span>' + esc(topicTitle(k)) + '</span><b>' + ((d.topics || {})[k] || 0) + '</b></div>';
    }).join('') || '<div class="kv"><span>—</span><b>0</b></div>';
    var updated = d.updatedAt ? new Date(d.updatedAt).toLocaleString(LANG === 'en' ? 'en-US' : 'ko-KR') : '—';
    var html = '' +
      '<div class="stat-cards">' +
        '<div class="stat-card"><div class="num">' + (d.todayVisits || 0).toLocaleString() + '</div><div class="lbl">' + esc(t('statsToday')) + ' · ' + esc(d.today || '') + '</div></div>' +
        '<div class="stat-card"><div class="num">' + (d.totalVisits || 0).toLocaleString() + '</div><div class="lbl">' + esc(t('statsTotal')) + '</div></div>' +
      '</div>' +
      '<div class="stats-h3">' + esc(t('statsWeek')) + '</div><div class="bars">' + daily + '</div>' +
      '<div class="stats-h3">' + esc(t('statsModes')) + ' · ' + esc(t('statsPlays')) + '</div>' +
      '<div class="kv-grid">' +
        '<div class="kv"><span>' + esc(t('statsModes')) + ' · ' + esc(t('longName')) + '</span><b>' + ((d.modes || {}).longform || 0) + '</b></div>' +
        '<div class="kv"><span>' + esc(t('statsModes')) + ' · ' + esc(t('shortName')) + '</span><b>' + ((d.modes || {}).shorts || 0) + '</b></div>' +
        '<div class="kv"><span>' + esc(t('statsPlays')) + ' · ' + esc(t('longName')) + '</span><b>' + ((d.plays || {}).longform || 0) + '</b></div>' +
        '<div class="kv"><span>' + esc(t('statsPlays')) + ' · ' + esc(t('shortName')) + '</span><b>' + ((d.plays || {}).shorts || 0) + '</b></div>' +
      '</div>' +
      '<div class="stats-h3">' + esc(t('statsTopics')) + '</div><div class="kv-grid">' + topicRows + '</div>' +
      '<div class="stats-h3">' + esc(t('statsClicks')) + '</div><div class="kv-grid">' +
        '<div class="kv"><span>' + esc(t('statsShare')) + '</span><b>' + ((d.clicks || {}).share || 0) + '</b></div>' +
        '<div class="kv"><span>' + esc(t('statsChat')) + '</span><b>' + ((d.clicks || {}).lectureChat || 0) + '</b></div>' +
        '<div class="kv"><span>' + esc(t('statsCourse')) + '</span><b>' + ((d.clicks || {}).lectureCourse || 0) + '</b></div>' +
        '<div class="kv"><span>' + esc(t('statsUpdated')) + '</span><b style="font-size:11.5px">' + esc(updated) + '</b></div>' +
      '</div>' +
      '<p style="margin:12px 0 0;font-size:11.5px;color:var(--muted);line-height:1.6">' + esc(t('statsPrivacy')) + '</p>';
    $('#statsBody').innerHTML = html;
  }

  /* ---------------- filters ---------------- */
  function setMode(m, silent) {
    if (MODE === m) return;
    MODE = m;
    saveFilter(); renderTabs(); renderChips(); showCurrent();
    if (!silent) track('mode', { mode: m });
  }
  function setRegion(r, silent) {
    if (REGION === r) return;
    REGION = r;
    saveFilter(); renderTabs(); renderChips(); showCurrent();
  }
  function setGenre(g, silent) {
    if (GENRE === g) return;
    GENRE = g;
    saveFilter(); renderChips(); showCurrent();
    if (!silent && g && g !== 'all') track('topic', { topic: g }); /* 장르 클릭 집계 */
  }
  function setLang(l) {
    LANG = l === 'en' ? 'en' : 'ko';
    try { localStorage.setItem('trend.lang', LANG); } catch (e) {}
    saveFilter();
    applyStaticI18n(); renderTabs(); renderChips(); renderGrid();
    if (!$('#historyDrawer').hidden) renderHistory();
    if (!$('#statsModal').hidden && readOwnerToken()) renderStats();
    loadVisitorBadge();
  }

  /* ---------------- deep link / history replay (#v=ID) ---------------- */
  function synthFromHistory(it) {
    var o = { id: it.id, title: it.title || '', titleEn: it.titleEn || '', channel: it.channel || '', channelEn: it.channelEn || '', views: it.views || 0, genre: it.genre || '', oar2: !!it.oar2, _fmt: it.mode === 'shorts' ? 'shorts' : 'longform', _reg: it.region || '', rank: 0 };
    if (o.titleEn === o.title) o.titleEn = '';
    if (o.channelEn === o.channel) o.channelEn = '';
    return o;
  }
  /* 아직 안 불러온 샤드의 영상(#v=ID 공유 링크·기록 다시보기)은 그 영상이 나올 때까지 샤드를 차례로 확인한다 */
  function resolveVideo(id) {
    if (BY_ID[id]) return Promise.resolve(BY_ID[id]);
    var hist = (STORE.items || []).filter(function (x) { return x.id === id; })[0];
    if (hist) { BY_ID[id] = synthFromHistory(hist); return Promise.resolve(BY_ID[id]); }
    var gkeys = (D.genres || []).map(function (g) { return g.key; });
    var gorder = [GENRE].concat(gkeys.filter(function (k) { return k !== GENRE; }));
    var scopes = [[REGION, MODE]];
    ['global', 'korea'].forEach(function (r) { ['longform', 'shorts'].forEach(function (f) { if (!(r === REGION && f === MODE)) scopes.push([r, f]); }); });
    var sc = 0, gi = 0;
    return new Promise(function (resolve) {
      function step() {
        if (BY_ID[id]) { resolve(BY_ID[id]); return; }
        if (sc >= scopes.length) { resolve(null); return; }
        var r = scopes[sc][0], f = scopes[sc][1];
        var order = sc === 0 ? gorder : gkeys;
        if (gi >= order.length) { sc++; gi = 0; step(); return; }
        var g = order[gi++];
        loadShard(r, f, g).then(function () { step(); }).catch(function () { step(); });
      }
      step();
    });
  }
  function openById(id, opts) {
    if (!id) return;
    if (BY_ID[id]) { openPlayer(id, opts); return; }
    resolveVideo(id).then(function (v) { if (v) openPlayer(id, opts); });
  }

  /* ---------------- URL params ---------------- */
  function readUrlParams() {
    return new URLSearchParams(location.search);
  }
  function cleanUrl() {
    try { history.replaceState(null, '', location.pathname + (location.hash || '')); } catch (e) {}
  }

  /* ---------------- wire up ---------------- */
  function bind() {
    $('#langBtn').addEventListener('click', function () { setLang(LANG === 'ko' ? 'en' : 'ko'); });
    $$('.mode-tabs button').forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
    });
    $$('.region-tabs button').forEach(function (b) {
      b.addEventListener('click', function () { setRegion(b.getAttribute('data-region')); });
    });
    $('#genreChips').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-genre]');
      if (b) setGenre(b.getAttribute('data-genre'));
    });
    $('#cardGrid').addEventListener('click', function (ev) {
      var rt = ev.target.closest('[data-retry]');
      if (rt) { SHARD_ERR[shardKey(REGION, MODE, GENRE)] = false; showCurrent(); return; }
      var sh = ev.target.closest('[data-share]');
      if (sh) { shareVideo(sh.getAttribute('data-share')); return; }
      var pl = ev.target.closest('[data-play]');
      if (pl) { openPlayer(pl.getAttribute('data-play')); return; }
    });
    /* 샤드 미리 받기 — 형식·지역 버튼에 마우스를 올리거나 포커스할 때, 장르 칩에 올릴 때 */
    $$('.mode-tabs button').forEach(function (b) {
      var fn = function () { prefetchShard(REGION, b.getAttribute('data-mode'), GENRE); };
      b.addEventListener('pointerenter', fn); b.addEventListener('focus', fn);
    });
    $$('.region-tabs button').forEach(function (b) {
      var fn = function () { prefetchShard(b.getAttribute('data-region'), MODE, GENRE); };
      b.addEventListener('pointerenter', fn); b.addEventListener('focus', fn);
    });
    $('#genreChips').addEventListener('pointerover', function (ev) {
      var b = ev.target.closest('[data-genre]'); if (b) prefetchShard(REGION, MODE, b.getAttribute('data-genre'));
    });
    $('#genreChips').addEventListener('focusin', function (ev) {
      var b = ev.target.closest('[data-genre]'); if (b) prefetchShard(REGION, MODE, b.getAttribute('data-genre'));
    });
    $('#historyBtn').addEventListener('click', openHistory);
    $('#drawerClose').addEventListener('click', closeHistory);
    $('#drawerBackdrop').addEventListener('click', closeHistory);
    $('#histClear').addEventListener('click', function () { STORE.items = []; saveStore(); renderHistory(); toast(t('histCleared')); });
    $('#histResume').addEventListener('click', function () {
      var it = (STORE.items || [])[0];
      if (it) { closeHistory(); openPlayer(it.id); }
    });
    $('#historyList').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-replay]');
      if (b) { var id = b.getAttribute('data-replay'); closeHistory(); openPlayer(id); }
    });
    $('#loginBtn').addEventListener('click', openLogin);
    $('#logoutBtn').addEventListener('click', logout);
    $('#loginClose').addEventListener('click', closeLogin);
    $('#loginBackdrop').addEventListener('click', closeLogin);
    $('#loginNaver').addEventListener('click', function (ev) { ev.preventDefault(); toast(t('naverToast')); });
    $('#visitorBadge').addEventListener('click', openStats);
    $('#statsClose').addEventListener('click', closeStats);
    $('#statsBackdrop').addEventListener('click', closeStats);
    $('#playerClose').addEventListener('click', closePlayer);
    $('#playerBackdrop').addEventListener('click', closePlayer);
    $('#playerShareBtn').addEventListener('click', function () {
      var m = /[#&?]v=([A-Za-z0-9_-]{11})/.exec(location.hash || '');
      if (m) shareVideo(m[1]);
    });
    var lecChat = $('#lecChat'), lecCourse = $('#lecCourse');
    if (lecChat) lecChat.addEventListener('click', function () { track('lectureChat'); });
    if (lecCourse) lecCourse.addEventListener('click', function () { track('lectureCourse'); });
    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      if (!$('#playerModal').hidden) { closePlayer(); return; }
      if (!$('#statsModal').hidden) { closeStats(); return; }
      if (!$('#loginModal').hidden) { closeLogin(); return; }
      if (!$('#historyDrawer').hidden) { closeHistory(); return; }
    });
    window.addEventListener('hashchange', function () {
      var m = /[#&?]v=([A-Za-z0-9_-]{11})/.exec(location.hash || '');
      if (m) openById(m[1], { silent: true });
    });
  }

  function validGenre(k) { return (D.genres || []).some(function (x) { return x.key === k; }); }
  function validRegion(k) { return k === 'global' || k === 'korea'; }

  function init() {
    var q = readUrlParams();
    // 1) language: ?lang= > saved > ko
    var savedLang = 'ko';
    try { savedLang = localStorage.getItem('trend.lang') || 'ko'; } catch (e) {}
    LANG = (q.get('lang') === 'en' || q.get('lang') === 'ko') ? q.get('lang') : (savedLang === 'en' ? 'en' : 'ko');

    // 2) session
    SESSION = readSession();
    applySession(SESSION);

    // 3) filter: URL > stored lastFilter > default
    loadStore();
    var lf = STORE.lastFilter || null;
    if (q.get('mode') === 'shorts' || q.get('mode') === 'longform') MODE = q.get('mode');
    else if (lf && (lf.mode === 'shorts' || lf.mode === 'longform')) MODE = lf.mode;
    if (validRegion(q.get('region'))) REGION = q.get('region');
    else if (lf && validRegion(lf.region)) REGION = lf.region;
    var qGenre = q.get('genre') || q.get('topic');
    var lfGenre = lf ? (lf.genre !== undefined ? lf.genre : lf.topic) : null;
    if (qGenre && validGenre(qGenre)) GENRE = qGenre;
    else if (lfGenre && validGenre(lfGenre)) GENRE = lfGenre;
    if (!q.get('lang') && !q.get('mode') && !q.get('region') && !q.get('genre') && !q.get('topic') && lf && lf.lang) LANG = lf.lang === 'en' ? 'en' : 'ko';

    // 4) owner link ?owner=CODE  (never stored in plain text; exchanged for a signed token)
    if (q.get('notrack') === '1') { try { sessionStorage.setItem('trend.notrack', '1'); } catch (e) {} }
    if (q.get('owner')) {
      var code = q.get('owner');
      try { localStorage.setItem('trend.owner.unlocked', '1'); sessionStorage.setItem('trend.owner.seen', '1'); } catch (e) {}
      OWNER = true;
      ownerLogin(code).then(function () { openStats(); }).catch(function () { openStats(); });
      cleanUrl();
    } else {
      OWNER = !!readOwnerToken() || (function () { try { return localStorage.getItem('trend.owner.unlocked') === '1'; } catch (e) { return false; } })();
    }

    // 5) auth_code handoff (direct OAuth return or hub handoff)
    if (q.get('auth_code')) {
      var ac = q.get('auth_code');
      cleanUrl();
      handleAuthCode(ac).catch(function () { toast(t('loginFail')); });
    } else if (q.get('login') === 'error') {
      cleanUrl();
      toast(t('loginFail'));
    }

    applyStaticI18n();
    bind();
    renderTabs(); renderChips(); showCurrent();
    updateHistoryCount();
    loadVisitorBadge();
    verifySession();

    // 6) visit tracking (once per browser session, not for owner mode)
    if (!OWNER) {
      var seen = false;
      try { seen = sessionStorage.getItem('trend.track.visit') === '1'; } catch (e) {}
      if (!seen) {
        try { sessionStorage.setItem('trend.track.visit', '1'); } catch (e) {}
        track('visit');
        setTimeout(loadVisitorBadge, 1200);
      }
    }

    // 7) deep link #v=ID (해당 영상이 든 샤드를 찾아서 연다)
    var m = /[#&?]v=([A-Za-z0-9_-]{11})/.exec(location.hash || '');
    if (m) openById(m[1], { silent: true });

    window.__trendDebug = function () { return { LANG: LANG, MODE: MODE, REGION: REGION, GENRE: GENRE, SESSION: SESSION, OWNER: OWNER, items: (STORE.items || []).length, skipTrack: isOwnerVisit() || isTrackTestEnv(), shards: Object.keys(SHARDS), shardErrs: Object.keys(SHARD_ERR).filter(function (k) { return SHARD_ERR[k]; }) }; };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* ---------------- service worker — 재방문 시 즉시 로드 (sw.js) ---------------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      try {
        if (new URLSearchParams(location.search).get('nosw') === '1') return;
        navigator.serviceWorker.register('/sw.js').catch(function () {});
      } catch (e) {}
    });
  }
})();
