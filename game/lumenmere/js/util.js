// Lumenmere — utilities: math, noise, random, i18n
'use strict';
window.LM = window.LM || {};

(function (LM) {
  // ---------- mat4 (column-major) ----------
  const M = {};
  M.create = () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
  M.mul = (a, b, out) => {
    out = out || new Float32Array(16);
    const r = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let rr = 0; rr < 4; rr++) {
      r[c * 4 + rr] = a[rr] * b[c * 4] + a[4 + rr] * b[c * 4 + 1] + a[8 + rr] * b[c * 4 + 2] + a[12 + rr] * b[c * 4 + 3];
    }
    out.set(r); return out;
  };
  M.perspective = (fovy, aspect, n, f) => {
    const t = 1 / Math.tan(fovy / 2), m = new Float32Array(16);
    m[0] = t / aspect; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f);
    return m;
  };
  M.ortho = (l, r, b, t, n, f) => {
    const m = new Float32Array(16);
    m[0] = 2 / (r - l); m[5] = 2 / (t - b); m[10] = -2 / (f - n);
    m[12] = -(r + l) / (r - l); m[13] = -(t + b) / (t - b); m[14] = -(f + n) / (f - n); m[15] = 1;
    return m;
  };
  M.lookAt = (e, c, up) => {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
    let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    const m = new Float32Array(16);
    m[0] = xx; m[1] = yx; m[2] = zx; m[4] = xy; m[5] = yy; m[6] = zy; m[8] = xz; m[9] = yz; m[10] = zz;
    m[12] = -(xx * e[0] + xy * e[1] + xz * e[2]);
    m[13] = -(yx * e[0] + yy * e[1] + yz * e[2]);
    m[14] = -(zx * e[0] + zy * e[1] + zz * e[2]);
    m[15] = 1; return m;
  };
  M.invert = (a) => {
    const o = new Float32Array(16);
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3], a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11], a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return M.create();
    det = 1 / det;
    o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return o;
  };
  M.xform = (m, x, y, z, w) => {
    w = w === undefined ? 1 : w;
    return [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w,
      m[2] * x + m[6] * y + m[10] * z + m[14] * w, m[3] * x + m[7] * y + m[11] * z + m[15] * w];
  };
  LM.M = M;

  // ---------- vec3 ----------
  LM.v3 = {
    norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; },
    cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; },
    dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; },
  };
  LM.wrapAngle = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a <= -Math.PI) a += 2 * Math.PI; return a; };
  LM.clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  LM.lerp = (a, b, t) => a + (b - a) * t;
  LM.smooth = (a, b, x) => { const t = LM.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ---------- random ----------
  LM.rng = function (seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  LM.hash2 = (x, y, s) => {
    let h = (x * 374761393 + y * 668265263 + (s || 0) * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  // ---------- value noise ----------
  LM.noise2 = (x, y, s) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = LM.hash2(xi, yi, s), b = LM.hash2(xi + 1, yi, s), c = LM.hash2(xi, yi + 1, s), d = LM.hash2(xi + 1, yi + 1, s);
    return LM.lerp(LM.lerp(a, b, u), LM.lerp(c, d, u), v);
  };
  LM.fbm = (x, y, s, oct) => {
    let f = 0, a = 0.5, n = 0;
    for (let i = 0; i < (oct || 5); i++) { f += a * LM.noise2(x, y, s + i * 17); n += a; x *= 2.03; y *= 2.03; a *= 0.5; }
    return f / n;
  };

  // ---------- i18n ----------
  const STR = {
    ko: {
      title: '루멘미어', subtitle: '빛의 호숫가 도시',
      money: '자금', pop: '인구', happy: '행복도', date: '날짜',
      pause: '일시정지', play: '보통', fast: '빠르게', ultra: '매우 빠르게',
      t_inspect: '살펴보기', t_road: '도로', t_rail: '철도', t_level: '땅 고르기', t_fill: '땅 메우기', t_dig: '땅 파기', t_station: '기차역', t_busstop: '버스 정류장', i_rail: '철도', t_res: '주거', t_com: '상업', t_ind: '공업',
      t_power: '석탄 발전소', t_solar: '태양광 단지', t_water: '양수장', t_police: '경찰서', t_fire: '소방서',
      t_clinic: '병원', t_school: '학교', t_park: '공원', t_plaza: '광장 공원', t_tree: '나무 심기', t_bulldoze: '철거',
      t_tower: '전망탑',
      disaster: '재난', t_museum: '박물관', t_ferris: '관람차', t_stadium: '경기장', t_harbor: '항구', t_port: '대형 항구',
      dir_s: '남쪽', dir_e: '동쪽', dir_n: '북쪽', dir_w: '서쪽', rot_set: '입구 방향: {d}', rot_onewater: '물이 한쪽에만 있어서 다른 방향으로 돌릴 수 없어요. 물이 넓게 닿는 곳에 다시 지어 보세요', rot_onewater: 'Water is only on one side, so this cannot turn. Try building where the water is wider', rot_btn: '방향 돌리기', rot_now: '입구: {d}', rot_auto: '입구: 자동(도로 쪽)', i_front: '입구 방향',
      spot_go: '다음', spot_none: '이 지도에서 부족한 곳이 없어요', spot_clear: '{w} 없음', spot_count: '{w} {n}개 · {k}지역',
      spot_none_k: '전기·물 없는 건물', spot_power: '전기 없는 건물', spot_water: '물 없는 건물', spot_value: '땅값 낮은 건물', spot_poll: '오염된 집', spot_crime: '치안 나쁜 건물', spot_serv: '공공서비스 부족한 집', spot_traffic: '막히는 도로', t_airport: '공항',
      st_exports: '수출(컨테이너/월)', st_imports: '수입(컨테이너/월)', st_ships: '입항 배(지난달)', st_xings: '철도 건널목',
      xing_made: '철도 건널목을 만들었어요. 기차가 오면 경고등이 켜지고 차단기가 내려와요',
      policy: '정책', per_month: '/월', p_freebus: '무료 버스', p_freebus_d: '대중교통 이용이 늘고 행복도가 올라요', p_recycle: '재활용', p_recycle_d: '공장·발전소 오염이 줄어요', p_patrol: '방범 순찰', p_patrol_d: '범죄가 4분의 1 줄어요', p_saving: '에너지 절약', p_saving_d: '전기·물을 15% 덜 쓰지만 주민이 조금 불편해해요', p_promo: '관광 홍보', p_promo_d: '관광객이 40% 늘어요', p_prep: '재난 대비', p_prep_d: '재난 피해가 줄고 복구가 빨라져요',
      tax_inc: '세금', tour_inc: '관광 수입', trade_inc: '무역 수입', policy_cost: '정책 비용', rebuild_cost: '복구 비용', st_tourists: '관광객(월)',
      disasters: '재난', dis_mode: '재난 빈도', dis_off: '끄기', dis_rare: '가끔', dis_often: '자주', dis_now: '진행 중: {k}', dis_none: '지금은 재난이 없어요', dis_last: '마지막 재난: {k}', dis_ruins_k: '부서진 건물', dis_rebuild_all: '지금 모두 복구 ({m})', dis_rebuild_note: '부서진 건물은 몇 달에 걸쳐 저절로 다시 지어져요. 소방서 근처이거나 재난 대비 정책이 있으면 더 빨라요. 철거해도 돼요.', dis_trigger: '재난 일으키기', dis_k_quake: '지진', dis_k_flood: '홍수', dis_k_tornado: '토네이도', dis_confirm: '한 번 더 누르면 시작', dis_busy: '이미 재난이 진행 중이에요', dis_quake: '지진이 났어요! 건물이 무너졌어요', dis_flood: '홍수가 났어요! 바닷가 낮은 땅이 물에 잠겨요', dis_tornado: '토네이도가 다가와요!', dis_over: '재난이 지나갔어요. 부서진 건물 {n}채', rebuilt: '건물 {n}채를 다시 지었어요', dis_stats: '지금까지 재난 {a}번 · 부서짐 {b} · 복구 {c}',
      i_ruin: '부서짐', i_rebuild: '복구', i_rebuild_v: '{a}/{b}개월', i_draws: '관광객 끌기', i_draws_v: '{n}점', i_trade: '무역 수입(월)', harbor_water: '항구는 물가에 붙여 지어야 해요',
      saves: '저장 슬롯', slot: '슬롯 {n}', slot_empty: '비어 있음', slot_meta: '{d} · 인구 {p} · {m}', slot_save: '저장', slot_over: '덮어쓰기?', slot_load: '불러오기', slot_del: '지우기', confirm_del: '정말 지우기', slot_saved: '슬롯 {n}에 저장했어요', slot_full: '저장 공간이 부족해요', export: '파일로 내보내기', import: '파일 불러오기', txt_out: '텍스트로 복사', txt_in: '텍스트로 불러오기', txt_out_note: '아래 글자가 이 도시예요. ‘복사’를 누르거나, 상자를 누르고 Ctrl+A, Ctrl+C로 복사해서 원하는 곳에 붙여 넣으세요.', txt_in_note: '복사해 둔 도시 글자를 아래 상자에 붙여 넣고 ‘불러오기’를 누르세요. 지금 도시는 바뀌니 먼저 슬롯에 저장해 두세요.', txt_copy: '복사', txt_copied: '복사했어요', txt_copy_fail: '자동 복사가 막혔어요. 상자에서 Ctrl+A, Ctrl+C로 복사하세요', txt_load: '불러오기', txt_size: '{k}KB', exported: '도시 파일을 내려받았어요', export_fail: '파일을 만들지 못했어요', load_bad: '도시 파일을 읽지 못했어요', saves_note: '슬롯은 이 브라우저에 저장돼요. 파일로 내보내면 다른 기기에서 불러올 수 있어요.',
      help_text2: '예산 창에서 정책을 켜고 끄며, 재난 버튼에서 재난 빈도와 복구를 관리해요. 박물관·관람차·경기장과 해변, 공항은 관광객을 불러 관광 수입을 내고, 항구는 물가에 지으면 화물선이 드나들며 무역 수입을 내고, 인구 3,000부터 짓는 대형 항구는 큰 컨테이너선 두 척이 번갈아 들어와 공업 물건을 수출하고 물건을 들여와요. 일반 도로 위에 선로를 깔면 철도 건널목이 생겨요. 관광 뷰(O 키)를 켜면 카메라가 동네와 명소를 돌고 출동하는 차를 따라가요. 경기장에서는 가끔 경기가 열리고, 정보창의 ‘경기 열기’로 바로 열 수도 있어요. 묶인 도구는 버튼을 눌러 펼쳐요. 땅 메우기로 물을 땅으로 바꾸고, 땅 파기로 땅을 파서 연못이나 운하를 만들 수 있어요. 지도 보기 창의 ‘다음’(M 키)으로 부족한 곳을 차례로 찾아가고, 역·소방서처럼 입구가 있는 건물은 지을 때 T 키나 ‘방향 돌리기’로, 지은 뒤에는 정보창에서 방향을 돌릴 수 있어요. 설정의 저장 슬롯에서 도시를 여러 개 저장하고 파일로 내보낼 수 있어요. 밤에는 경기장 조명이 켜지고, 하늘에는 경찰·응급 헬리콥터와 지나가는 여객기가 보여요.',
      tour: '관광 뷰', tour_hint: '관광 뷰 · 화면을 누르거나 Esc로 끝내요 · H 자막 끄기/켜기', tour_stop: '끝내기', tour_end: '관광 뷰를 끝냈어요', tour_res: '주택가', tour_down: '시내 중심가', tour_ind: '공업 지구', tour_beach: '해변', tour_ride: '도시를 도는 {v}', tour_aerial: '하늘에서 본 도시 · 인구 {n}명', tour_heli_pol: '경찰 헬리콥터', ad_label: '광고', ad_start: '시작하기', ad_reward_btn: '광고 보고 자금 {n} 받기', ad_reward_wait: '{s}초 뒤에 다시 볼 수 있어요', ad_none: '지금은 볼 수 있는 광고가 없어요', ad_reward: '광고 보상으로 {n}을 받았어요', lg_has: '공급됨', lg_lack: '부족한 건물', lg_reach: '빈 구역, 아직 안 닿음', lg_good: '좋음', lg_bad: '부족·나쁨(이동 버튼이 세는 곳)', tour_heli_med: '응급 헬리콥터', club_0: '루멘미어 FC', club_1: '강변 유나이티드', club_2: '항구 시티', club_3: '북부 레인저스', club_4: '언덕 원더러스', club_5: '바닷바람 SC', match_start: '{a}와 {b}의 경기가 곧 시작해요', match_end: '경기 끝: {a} {s} {b} · 입장료 {m}', match_cap: '{a} {s} {b}', match_open: '경기 열기', i_match: '경기', i_nomatch: '경기 없음', g_build: '건설', g_zone: '구역', g_util: '전기·수도', g_serv: '공공 서비스', g_misc: '공원·광장', g_road: '교통', g_land2: '지형', g_sight: '명소', g_trade: '항구·공항',
      demand: '수요', budget: '예산', overlay: '지도 보기', settings: '설정',
      ov_none: '기본', ov_power: '전력', ov_water: '수도', ov_value: '땅값', ov_poll: '오염', ov_crime: '치안', ov_serv: '공공서비스', ov_traffic: '교통 정체',
      tax_r: '주거세', tax_c: '상업세', tax_i: '공업세', fund: '공공 예산 비율',
      income: '월 수입', expense: '월 지출', net: '월 수지',
      quality: '그래픽 품질', q_low: '낮음', q_med: '보통', q_high: '높음', q_ultra: '최고',
      lang: '언어', save: '저장', load: '불러오기', newcity: '새 도시', close: '닫기', shadows: '그림자',
      saved: '도시를 저장했어요', loaded: '도시를 불러왔어요', nosave: '저장된 도시가 없어요',
      nomoney_debt: '빚이 있어서 지을 수 없어요. 세금을 올리거나 공공 예산을 줄이거나 예산 창에서 긴급 대출을 받아 보세요. 철거는 빚이 있어도 할 수 있어요',
      debt: '자금이 마이너스예요. 예산 창에서 세금, 공공 예산, 긴급 대출을 확인해 보세요',
      loan_taken: '긴급 대출 {n}을 받았어요', loan_paid: '대출 하나를 다 갚았어요', loan_max: '대출은 동시에 3개까지 받을 수 있어요',
      loan_pay: '대출 상환', loan_btn: '긴급 대출 {n} 받기', loan_info: '24개월 동안 {t} 상환 · 대출 {k}/{max}개 · 남은 빚 {left}',
      nomoney: '자금이 부족해요', cantbuild: '여기에는 지을 수 없어요', needroad: '도로가 근처에 있어야 해요',
      nopower: '전력이 부족한 건물이 있어요', nowater: '물이 부족한 건물이 있어요', milestone: '인구 {n}명을 넘었어요!', t_highway: '고속도로', i_highway: '고속도로', locked: '인구 {n}명이 되면 열려요', locked_tt: '잠김 · 인구 {n}명', stage_up: '{name}(으)로 성장했어요! 지원금 {m}, 새로 열림: {tools}', stage_up2: '{name}(으)로 성장했어요! 지원금 {m}', goal_done: '목표 달성: {g} (+{m})', goals: '목표', stage_now: '지금 단계', next_stage: '다음 단계: {name} · 인구 {n}명', max_stage: '가장 큰 단계에 올랐어요', opens: '열리는 도구', side_goals: '이번 단계 목표', reward: '보상', sandbox: '모든 도구 열기', stage_0: '작은 마을', stage_1: '마을', stage_2: '읍내', stage_3: '소도시', stage_4: '도시', stage_5: '큰 도시', stage_6: '대도시', stage_7: '광역 도시', stage_8: '메트로폴리스', g_happy: '행복도 {n}% 이상', g_balance: '한 달 수지 흑자', g_utils: '모든 건물에 전기와 물', g_safety: '사건 {n}건 해결', view: '시점', view_top: '위', view_chase: '뒤', view_driver: '운전석', photo: '사진 모드', snap: '사진 찍기', exit_photo: '나가기', photo_saved: '사진을 저장했어요', photo_fail: '사진을 만들지 못했어요', photo_hint: '끌어서 돌리고, 휠로 확대해요. P 키로 나가요.', inc_fire: '불이 났어요! 소방차가 출동해요', inc_crime: '범죄 신고가 들어왔어요. 경찰차가 출동해요', inc_medical: '응급 환자가 생겼어요. 구급차가 출동해요', inc_no_fire: '소방서가 없어 불을 끌 수 없어요', inc_no_police: '경찰서가 없어 출동할 수 없어요', inc_no_clinic: '병원이 없어 구급차를 보낼 수 없어요', inc_fire_ok: '불을 껐어요', inc_crime_ok: '범인을 잡았어요', inc_medical_ok: '환자를 병원으로 옮겼어요', inc_fire_lost: '건물이 불에 타 무너졌어요', inc_crime_lost: '범인이 달아났어요. 주민들이 불안해해요', inc_medical_lost: '구급차가 늦어 주민 불만이 커졌어요', inc_noroad: '도로가 이어지지 않아 출동할 수 없어요',
      cost: '비용', upkeep: '유지비/월', capacity: '용량', radius: '범위',
      i_empty: '빈 땅', i_water: '물', i_hill: '언덕', i_road: '도로',
      i_zone: '구역', i_level: '밀도', i_resid: '거주자', i_jobs: '일자리', i_powered: '전력', i_watered: '수도', i_value: '땅값', i_pollution: '오염',
      yes: '있음', no: '없음', jobs: '일자리', unemp: '실업률', confirm_new: '지금 도시를 지우고 새로 시작할까요?',
      time: '시각', cars: '차량', speed: '속도', help: '도움말',
      help_text: '도로를 깔고 그 옆에 주거·상업·공업 구역을 칠하세요. 발전소와 양수장을 도로로 이어 주면 건물이 자라요. 손가락 한 개로 끌면 건설(살펴보기 도구일 때는 이동), 두 손가락으로 이동·확대·회전해요. PC에서는 오른쪽 드래그로 회전·기울이기, 휠로 확대해요. 살펴보기 도구로 차를 누르면 그 차를 따라가요. 사건 목록에서 위치로 이동하거나 출동 차량을 따라갈 수 있고, N 키는 다음 사건으로, V 키는 출동 중인 다음 차량으로 가요. 차를 따라갈 때 C 키나 시점 버튼으로 위·뒤·운전석 시점을 바꾸고, P 키나 카메라 버튼으로 사진 모드를 켜요. 인구가 늘면 단계가 오르며 지원금과 새 도구가 열려요(목표 버튼). 고속도로는 빠르지만 건물이 붙지 않아요.',
      autosave: '자동 저장됨', welcome: '루멘미어에 오신 걸 환영해요. 도로부터 깔아 보세요.',
      shafts: '햇빛 줄기', style: '화풍', st_vivid: '화사하게', st_real: '실사', season: '계절', se_auto: '자동(오늘 날짜)', se_summer: '여름', se_autumn: '가을', se_winter: '겨울', snowfall: '비·눈 내림', weather: '날씨', inc_list: '진행 중인 사건', inc_name_fire: '화재', inc_name_crime: '범죄 신고', inc_name_medical: '응급 환자', inc_waiting: '출동 대기', inc_onscene: '현장 도착', inc_enroute: '출동 중 · {n}칸', inc_left: '{s}초 남음', goto: '사건 위치로 이동', follow: '출동 차량 따라가기', stop_follow: '그만', following: '따라가는 중: {v} · {s}', follow_lost: '차량이 사라져 따라가기를 멈췄어요', v_patrol: '순찰 중', v_route: '노선 운행', v_drive: '주행 중', v_speed: '{n}km/h', veh_0: '세단', veh_1: '해치백', veh_2: 'SUV', veh_3: '승합차', veh_4: '트럭', veh_5: '버스', veh_6: '소방차', veh_7: '경찰차', veh_8: '구급차', veh_9: '오토바이', i_vehicle: '차량', i_follow_hint: '누르면 따라가요. 화면을 끌면 멈춰요', no_incident: '진행 중인 사건이 없어요', no_oncall: '출동 중인 차량이 없어요', stats: '도시 통계', st_pop: '인구', st_money: '자금', st_happy: '행복도', st_net: '월 수지', st_wait: '한 달이 지나면 그래프가 그려져요', st_riders: '대중교통 이용자', st_stops: '버스 정류장', st_jam: '교통 정체', st_cars: '도로 위 차량', st_handled: '처리한 사건', st_lost: '놓친 사건', st_open: '진행 중인 사건', minimap: '미니맵', w_auto: '자동', w_clear: '맑음', w_cloudy: '흐림', w_rain: '비', w_storm: '뇌우', w_fog: '안개', w_snow: '눈', w_blizzard: '눈보라', volume: '소리 크기', vol_off: '끔', vol_low: '작게', vol_mid: '보통', vol_high: '크게', music: '배경음악', ambience: '도시 소리', gl_mode: '그래픽 방식', gl_auto: '자동(WebGL2 우선)',
      gpu_lost: '그래픽 처리가 멈췄어요. 가벼운 설정으로 다시 열게요.', auto_lower: '움직임이 느려서 그래픽 품질을 낮췄어요', retry_low: '가벼운 설정으로 다시 시도',
      bloom: '빛 번짐', ssao: '주변광 차폐', reflect: '물 반사', timeofday: '하루 시간 흐름', fixed_day: '항상 낮', fixed_night: '항상 밤', cycle: '순환',
    },
    en: {
      title: 'Lumenmere', subtitle: 'A city of lights by the lake',
      money: 'Funds', pop: 'Population', happy: 'Happiness', date: 'Date',
      pause: 'Pause', play: 'Normal', fast: 'Fast', ultra: 'Very fast',
      t_inspect: 'Inspect', t_road: 'Road', t_rail: 'Railway', t_level: 'Level land', t_fill: 'Fill land', t_dig: 'Dig water', t_station: 'Train station', t_busstop: 'Bus stop', i_rail: 'Railway', t_res: 'Residential', t_com: 'Commercial', t_ind: 'Industrial',
      t_power: 'Coal plant', t_solar: 'Solar farm', t_water: 'Water pump', t_police: 'Police', t_fire: 'Fire station',
      t_clinic: 'Hospital', t_school: 'School', t_park: 'Park', t_plaza: 'Plaza park', t_tree: 'Plant trees', t_bulldoze: 'Bulldoze',
      t_tower: 'Lookout tower',
      disaster: 'Disasters', t_museum: 'Museum', t_ferris: 'Observation wheel', t_stadium: 'Stadium', t_harbor: 'Harbor', t_port: 'Big port',
      dir_s: 'south', dir_e: 'east', dir_n: 'north', dir_w: 'west', rot_set: 'Entrance faces {d}', rot_btn: 'Turn', rot_now: 'Entrance: {d}', rot_auto: 'Entrance: auto (toward the road)', i_front: 'Entrance faces',
      spot_go: 'Next', spot_none: 'Nothing is lacking on this map', spot_clear: 'No {w}', spot_count: '{w}: {n} · {k} areas',
      spot_none_k: 'buildings without power or water', spot_power: 'buildings without power', spot_water: 'buildings without water', spot_value: 'low-value buildings', spot_poll: 'polluted homes', spot_crime: 'unsafe buildings', spot_serv: 'homes short of services', spot_traffic: 'jammed roads', t_airport: 'Airport',
      st_exports: 'Exports (boxes/month)', st_imports: 'Imports (boxes/month)', st_ships: 'Ship calls (last month)', st_xings: 'Level crossings',
      xing_made: 'Level crossing built: the lights flash and the barriers come down when a train is near',
      policy: 'Policies', per_month: '/mo', p_freebus: 'Free buses', p_freebus_d: 'More people ride transit, and they are happier', p_recycle: 'Recycling', p_recycle_d: 'Less pollution from factories and power plants', p_patrol: 'Neighborhood patrols', p_patrol_d: 'A quarter less crime', p_saving: 'Energy saving', p_saving_d: '15% less power and water used, residents mind it a little', p_promo: 'Tourism campaign', p_promo_d: '40% more visitors', p_prep: 'Disaster preparedness', p_prep_d: 'Less damage from disasters, faster rebuilding',
      tax_inc: 'Taxes', tour_inc: 'Tourism', trade_inc: 'Trade', policy_cost: 'Policies', rebuild_cost: 'Rebuilding', st_tourists: 'Visitors (month)',
      disasters: 'Disasters', dis_mode: 'How often', dis_off: 'Off', dis_rare: 'Rarely', dis_often: 'Often', dis_now: 'Happening now: {k}', dis_none: 'No disaster right now', dis_last: 'Last disaster: {k}', dis_ruins_k: 'Damaged buildings', dis_rebuild_all: 'Rebuild all now ({m})', dis_rebuild_note: 'Damaged buildings are rebuilt over a few months on their own; near a fire station or with the preparedness policy it is faster. You can also demolish them.', dis_trigger: 'Start a disaster', dis_k_quake: 'Earthquake', dis_k_flood: 'Flood', dis_k_tornado: 'Tornado', dis_confirm: 'Tap again to start', dis_busy: 'A disaster is already under way', dis_quake: 'Earthquake! Buildings have come down', dis_flood: 'Flood! Low land by the water is under water', dis_tornado: 'A tornado is coming!', dis_over: 'The disaster has passed. {n} buildings damaged', rebuilt: '{n} buildings rebuilt', dis_stats: 'So far: {a} disasters · {b} damaged · {c} rebuilt',
      i_ruin: 'Damaged', i_rebuild: 'Rebuilding', i_rebuild_v: '{a}/{b} months', i_draws: 'Draws visitors', i_draws_v: '{n} pts', i_trade: 'Trade (month)', harbor_water: 'A harbor has to be built right by the water',
      saves: 'Save slots', slot: 'Slot {n}', slot_empty: 'Empty', slot_meta: '{d} · population {p} · {m}', slot_save: 'Save', slot_over: 'Overwrite?', slot_load: 'Load', slot_del: 'Delete', confirm_del: 'Really delete', slot_saved: 'Saved to slot {n}', slot_full: 'Not enough storage space', export: 'Export to file', import: 'Load from file', txt_out: 'Copy as text', txt_in: 'Load from text', txt_out_note: 'The text below is this city. Press Copy, or click the box and press Ctrl+A, Ctrl+C, then paste it wherever you like.', txt_in_note: 'Paste copied city text into the box below and press Load. This replaces the current city, so save it to a slot first.', txt_copy: 'Copy', txt_copied: 'Copied', txt_copy_fail: 'Automatic copy was blocked. Use Ctrl+A, Ctrl+C in the box', txt_load: 'Load', txt_size: '{k} KB', exported: 'City file downloaded', export_fail: 'Could not make the file', load_bad: 'Could not read that city file', saves_note: 'Slots are kept in this browser. Export to a file to open the city on another device.',
      help_text2: 'Tour view (O) moves the camera through neighbourhoods and landmarks and follows vehicles on call. Stadiums hold a match now and then, or right away from the info box. Grouped tools open when you press their button. Fill land turns water into flat land and Dig water digs ponds and canals. Switch policies on and off in the budget panel; the disaster button sets how often disasters strike and handles rebuilding. Museums, the observation wheel, stadiums, beaches and an airport bring visitors and tourism income; a harbor built by the water brings cargo ships and trade income, and the big port (from 3,000 people) takes two large container ships in turn, exporting industry goods and bringing goods in. Lay track across an ordinary road to make a level crossing. In the map view, Next (M) jumps between the places that lack something; buildings with an entrance, like stations and fire stations, turn with T or the Turn button while placing, and from the info box once built. Save slots in Settings keep several cities and can export one to a file. At night stadium floodlights come on, and police and medical helicopters and passing airliners fly over the city.',
      tour: 'Tour view', tour_hint: 'Tour view · tap the screen or press Esc to end · H shows or hides captions', tour_stop: 'End', tour_end: 'Tour view ended', tour_res: 'Neighbourhood', tour_down: 'Downtown', tour_ind: 'Industrial district', tour_beach: 'Beach', tour_ride: 'A {v} on its round', tour_aerial: 'The city from above · {n} people', tour_heli_pol: 'Police helicopter', ad_label: 'Advertisement', ad_start: 'Start', ad_reward_btn: 'Watch an ad for {n}', ad_reward_wait: 'Available again in {s}s', ad_none: 'No ad is available right now', ad_reward: 'Received {n} for watching an ad', lg_has: 'Supplied', lg_lack: 'Building lacking it', lg_reach: 'Empty zone, not reached yet', lg_good: 'Good', lg_bad: 'Lacking or bad (what the jump button counts)', tour_heli_med: 'Air ambulance', club_0: 'Lumenmere FC', club_1: 'Riverside United', club_2: 'Harbour City', club_3: 'North Rangers', club_4: 'Hill Wanderers', club_5: 'Seabreeze SC', match_start: '{a} vs {b} kicks off soon', match_end: 'Full time: {a} {s} {b} · tickets {m}', match_cap: '{a} {s} {b}', match_open: 'Hold a match', i_match: 'Match', i_nomatch: 'No match', g_build: 'Build', g_zone: 'Zones', g_util: 'Power & water', g_serv: 'Services', g_misc: 'Parks & plazas', g_road: 'Transport', g_land2: 'Terrain', g_sight: 'Landmarks', g_trade: 'Ports & airport',
      demand: 'Demand', budget: 'Budget', overlay: 'Map view', settings: 'Settings',
      ov_none: 'Default', ov_power: 'Power', ov_water: 'Water', ov_value: 'Land value', ov_poll: 'Pollution', ov_crime: 'Safety', ov_serv: 'Services', ov_traffic: 'Traffic jams',
      tax_r: 'Residential tax', tax_c: 'Commercial tax', tax_i: 'Industrial tax', fund: 'Service funding',
      income: 'Monthly income', expense: 'Monthly costs', net: 'Monthly balance',
      quality: 'Graphics quality', q_low: 'Low', q_med: 'Medium', q_high: 'High', q_ultra: 'Ultra',
      lang: 'Language', save: 'Save', load: 'Load', newcity: 'New city', close: 'Close', shadows: 'Shadows',
      saved: 'City saved', loaded: 'City loaded', nosave: 'No saved city',
      nomoney_debt: "You're in debt and can't build. Raise taxes, cut service funding or take an emergency loan in the budget panel. Demolition still works in debt",
      debt: 'Funds are negative. Check taxes, service funding and the emergency loan in the budget panel',
      loan_taken: 'Emergency loan of {n} received', loan_paid: 'A loan has been paid off', loan_max: 'You can hold up to 3 loans at once',
      loan_pay: 'Loan repayments', loan_btn: 'Take emergency loan {n}', loan_info: 'Repay {t} over 24 months · loans {k}/{max} · owed {left}',
      nomoney: 'Not enough funds', cantbuild: "Can't build here", needroad: 'Needs a road nearby',
      nopower: 'Some buildings lack power', nowater: 'Some buildings lack water', milestone: 'Population passed {n}!', t_highway: 'Highway', i_highway: 'Highway', locked: 'Opens at a population of {n}', locked_tt: 'Locked · population {n}', stage_up: 'Grew into a {name}! Grant {m}, now open: {tools}', stage_up2: 'Grew into a {name}! Grant {m}', goal_done: 'Goal met: {g} (+{m})', goals: 'Goals', stage_now: 'Current stage', next_stage: 'Next: {name} · population {n}', max_stage: 'Your city reached the top stage', opens: 'Opens', side_goals: 'Goals for this stage', reward: 'Reward', sandbox: 'Open all tools', stage_0: 'Hamlet', stage_1: 'Village', stage_2: 'Small town', stage_3: 'Town', stage_4: 'City', stage_5: 'Large city', stage_6: 'Big city', stage_7: 'Metro city', stage_8: 'Metropolis', g_happy: 'Happiness at {n}% or more', g_balance: 'A month in the black', g_utils: 'Power and water for every building', g_safety: 'Handle {n} incidents', view: 'View', view_top: 'Above', view_chase: 'Behind', view_driver: 'Driver', photo: 'Photo mode', snap: 'Take photo', exit_photo: 'Exit', photo_saved: 'Photo saved', photo_fail: 'Could not make the photo', photo_hint: 'Drag to turn, scroll to zoom. P to leave.', inc_fire: 'Fire! A fire engine is on its way', inc_crime: 'Crime reported. Police are on the way', inc_medical: 'Someone needs an ambulance', inc_no_fire: 'No fire station to send help', inc_no_police: 'No police station to respond', inc_no_clinic: 'No hospital to send an ambulance', inc_fire_ok: 'Fire put out', inc_crime_ok: 'Suspect caught', inc_medical_ok: 'Patient taken to hospital', inc_fire_lost: 'A building burned down', inc_crime_lost: 'The suspect got away. Residents feel unsafe', inc_medical_lost: 'The ambulance was too late. Residents are unhappy', inc_noroad: 'No road connects, so help cannot get there',
      cost: 'Cost', upkeep: 'Upkeep/mo', capacity: 'Capacity', radius: 'Range',
      i_empty: 'Empty land', i_water: 'Water', i_hill: 'Hill', i_road: 'Road',
      i_zone: 'Zone', i_level: 'Density', i_resid: 'Residents', i_jobs: 'Jobs', i_powered: 'Power', i_watered: 'Water', i_value: 'Land value', i_pollution: 'Pollution',
      yes: 'Yes', no: 'No', jobs: 'Jobs', unemp: 'Unemployment', confirm_new: 'Erase this city and start a new one?',
      time: 'Time', cars: 'Cars', speed: 'Speed', help: 'Help',
      help_text: 'Lay roads and paint residential, commercial and industrial zones beside them. Connect a power plant and a water pump by road and buildings will grow. Drag with one finger to build (or to pan with the Inspect tool); use two fingers to pan, zoom and rotate. On a PC, right-drag rotates and tilts, the wheel zooms. With the Inspect tool, tap a vehicle to follow it. The incident list jumps to an incident or follows the responding vehicle; N goes to the next incident and V follows the next vehicle on a call. While following, C or the view buttons switch between above, behind and driver views; P or the camera button opens photo mode. As the population grows the city moves up a stage, with a grant and new tools (Goals button). Highways are fast, but buildings do not grow along them.',
      autosave: 'Autosaved', welcome: 'Welcome to Lumenmere. Start by laying some roads.',
      shafts: 'Sun shafts', style: 'Look', st_vivid: 'Vivid', st_real: 'Realistic', season: 'Season', se_auto: 'Auto (today)', se_summer: 'Summer', se_autumn: 'Autumn', se_winter: 'Winter', snowfall: 'Falling rain & snow', weather: 'Weather', inc_list: 'Open incidents', inc_name_fire: 'Fire', inc_name_crime: 'Crime', inc_name_medical: 'Medical', inc_waiting: 'Waiting for a vehicle', inc_onscene: 'On scene', inc_enroute: 'On the way · {n} tiles', inc_left: '{s}s left', goto: 'Go to the incident', follow: 'Follow the responding vehicle', stop_follow: 'Stop', following: 'Following: {v} · {s}', follow_lost: 'The vehicle is gone, so following stopped', v_patrol: 'On patrol', v_route: 'On its route', v_drive: 'Driving', v_speed: '{n} km/h', veh_0: 'Sedan', veh_1: 'Hatchback', veh_2: 'SUV', veh_3: 'Van', veh_4: 'Truck', veh_5: 'Bus', veh_6: 'Fire engine', veh_7: 'Police car', veh_8: 'Ambulance', veh_9: 'Motorcycle', i_vehicle: 'Vehicle', i_follow_hint: 'Following it now. Drag the view to stop', no_incident: 'No open incidents', no_oncall: 'No vehicle is out on a call', stats: 'City statistics', st_pop: 'Population', st_money: 'Funds', st_happy: 'Happiness', st_net: 'Monthly balance', st_wait: 'Charts appear after the first month', st_riders: 'Transit riders', st_stops: 'Bus stops', st_jam: 'Congestion', st_cars: 'Vehicles on the road', st_handled: 'Incidents handled', st_lost: 'Incidents missed', st_open: 'Open incidents', minimap: 'Minimap', w_auto: 'Auto', w_clear: 'Clear', w_cloudy: 'Cloudy', w_rain: 'Rain', w_storm: 'Thunderstorm', w_fog: 'Fog', w_snow: 'Snow', w_blizzard: 'Blizzard', volume: 'Volume', vol_off: 'Off', vol_low: 'Low', vol_mid: 'Medium', vol_high: 'High', music: 'Music', ambience: 'City sounds', gl_mode: 'Graphics API', gl_auto: 'Auto (WebGL2 first)',
      gpu_lost: 'The graphics stopped. Reopening with lighter settings.', auto_lower: 'Lowered graphics quality to keep it smooth', retry_low: 'Retry with light settings',
      bloom: 'Bloom', ssao: 'Ambient occlusion', reflect: 'Water reflections', timeofday: 'Time of day', fixed_day: 'Always day', fixed_night: 'Always night', cycle: 'Cycle',
    },
  };
  LM.lang = 'ko';
  LM.t = (k, vars) => {
    let s = (STR[LM.lang] && STR[LM.lang][k]) || STR.en[k] || k;
    if (vars) for (const v in vars) s = s.replace('{' + v + '}', vars[v]);
    return s;
  };
  LM.fmtMoney = (n) => (n < 0 ? '-' : '') + 'ℓ' + Math.abs(Math.round(n)).toLocaleString('en-US');
  LM.fmtNum = (n) => Math.round(n).toLocaleString('en-US');
})(window.LM);
