// data/ 수집 결과 분석 → research/metrics.json
// 실행: node analyze.mjs
// data/instagram.json, data/threads.json 이 있으면 소셜 지표(좋아요·댓글·요일/시간대·상위 게시물)도 계산합니다.

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const DATA = join(ROOT, "data");
const OUT = join(ROOT, "research");
const read = (f) => JSON.parse(readFileSync(join(DATA, f), "utf8"));
const has = (f) => existsSync(join(DATA, f));
const round = (n, d = 1) => (n == null || Number.isNaN(n) ? null : Math.round(n * 10 ** d) / 10 ** d);
const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pct = (n, total) => round((100 * n) / total, 1);

// ---------------------------------------------------------------------------
// 1) 문서 모으기
// ---------------------------------------------------------------------------
const docs = []; // { channel, file, text, likes, comments, time, summary }
const serpItems = []; // 출처 유형 분석용 { engine, section, file, link, source, sponsored }

// --- 소셜 (Apify 결과가 있을 때만)
const social = { instagram: has("instagram.json"), threads: has("threads.json") };
if (social.instagram) {
  const seen = new Set(); // 여러 해시태그에 같은 게시물이 잡히면 1번만
  for (const p of read("instagram.json")) {
    const id = p.id || p.shortCode;
    if (id && seen.has(id)) continue;
    seen.add(id);
    docs.push({
      channel: "인스타그램",
      file: "data/instagram.json",
      text: p.caption || "",
      hashtags: (p.hashtags || []).map((h) => String(h).replace(/^#/, "")),
      likes: Number.isFinite(p.likesCount) && p.likesCount >= 0 ? p.likesCount : null,
      comments: Number.isFinite(p.commentsCount) ? p.commentsCount : null,
      time: p.timestamp ? new Date(p.timestamp) : null,
      social: true,
    });
  }
}
if (social.threads) {
  for (const p of read("threads.json")) {
    const ts = p.created_at_timestamp ? Number(p.created_at_timestamp) * (String(p.created_at_timestamp).length <= 10 ? 1000 : 1) : null;
    docs.push({
      channel: "스레드",
      file: "data/threads.json",
      text: p.text_content || "",
      hashtags: (p.hashtags || []).map((h) => String(h).replace(/^#/, "")),
      likes: Number.isFinite(p.like_count) ? p.like_count : null,
      comments: Number.isFinite(p.reply_count) ? p.reply_count : null,
      time: ts ? new Date(ts) : p.created_at ? new Date(p.created_at) : null,
      social: true,
    });
  }
}

// --- 검색 결과 (SerpAPI)
const serpFiles = readdirSync(DATA).filter((f) => /^(google|naver)_/.test(f) && !f.includes("trends"));
for (const f of serpFiles) {
  const j = read(f);
  const engine = f.startsWith("google") ? "구글" : "네이버";
  const file = `data/${f}`;
  const text = (...xs) => xs.filter(Boolean).join(" ");

  for (const o of j.organic_results || []) {
    serpItems.push({ engine, section: "organic", file, link: o.link, source: o.source, title: o.title });
    docs.push({ channel: "구글 웹검색", file, text: text(o.title, o.snippet), date: o.date });
  }
  for (const q of j.related_questions || []) {
    docs.push({ channel: `${engine} 연관 질문`, file, text: q.question || "" });
  }
  for (const o of j.web_results || []) {
    serpItems.push({ engine, section: "web", file, link: o.link, source: o.source, title: o.title });
    docs.push({ channel: "네이버 웹문서", file, text: text(o.title, o.snippet) });
  }
  for (const o of j.post_results || []) {
    serpItems.push({ engine, section: "post", file, link: o.link, source: o.source, title: o.title, sponsored: !!o.sponsored });
    if (o.sponsored || /ader\.naver\.com/.test(o.link || "")) continue; // 광고 글은 내용 분석에서 제외
    const host = hostOf(o.link);
    const ch = host.startsWith("cafe.") ? "네이버 카페" : host.startsWith("kin.") ? "네이버 지식iN" : "네이버 블로그";
    docs.push({ channel: ch, file, text: text(o.title, o.snippet), date: o.date });
  }
  for (const o of j.news_results || []) {
    serpItems.push({ engine, section: "news", file, link: o.link, source: o.news_info?.name, title: o.title });
    docs.push({ channel: "네이버 뉴스", file, text: text(o.title, o.snippet) });
  }
  for (const o of j.influencer_results || []) {
    serpItems.push({ engine, section: "influencer", file, link: o.link, source: o.author?.name, title: o.title });
    docs.push({ channel: "네이버 인플루언서", file, text: text(o.title, o.description), date: o.date });
  }
  for (const o of j.knowledge_results || []) {
    serpItems.push({ engine, section: "knowledge", file, link: o.question?.link, source: "지식iN", title: o.question?.title });
    docs.push({ channel: "네이버 지식iN", file, text: text(o.question?.title, o.snippet) });
  }
  for (const o of j.ads_results || []) {
    serpItems.push({ engine, section: "ads", file, link: o.link, source: o.source, title: o.title });
  }
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

// ---------------------------------------------------------------------------
// 2) 채널별 게시물 수 · 평균 좋아요 · 평균 댓글
// ---------------------------------------------------------------------------
const channels = {};
for (const d of docs) {
  const c = (channels[d.channel] ||= { posts: 0, likes: [], comments: [], files: new Set() });
  c.posts++;
  c.files.add(d.file);
  if (d.likes != null) c.likes.push(d.likes);
  if (d.comments != null) c.comments.push(d.comments);
}
const adCount = serpItems.filter((s) => s.section === "ads" || s.sponsored || /ader\.naver\.com/.test(s.link || "")).length;
const channelStats = Object.entries(channels).map(([name, c]) => ({
  channel: name,
  posts: c.posts,
  avg_likes: c.likes.length ? round(mean(c.likes)) : null,
  median_likes: c.likes.length ? median(c.likes) : null,
  median_comments: c.comments.length ? median(c.comments) : null,
  posts_with_hidden_likes: c.posts - c.likes.length,
  avg_comments: c.comments.length ? round(mean(c.comments)) : null,
  files: [...c.files],
}));
channelStats.push({ channel: "네이버 광고(파워링크·광고 글)", posts: adCount, avg_likes: null, avg_comments: null, files: serpFiles.filter((f) => f.startsWith("naver")).map((f) => `data/${f}`) });
channelStats.sort((a, b) => b.posts - a.posts);

// ---------------------------------------------------------------------------
// 3) 키워드 · 해시태그 빈도, 함께 나오는 쌍 (문서 빈도 기준)
// ---------------------------------------------------------------------------
const JOSA = /(으로써|으로서|에서는|에게서|이라는|이라고|으로는|부터는|까지는|에서|에게|한테|으로|부터|까지|보다|처럼|이란|라는|이나|에는|과의|와의|은|는|이|가|을|를|의|에|와|과|도|만|로|나|요|죠)$/;
const STOP = new Set(
  ("있는 있습니다 합니다 하는 하고 해서 그리고 하지만 위해 대한 대해 통해 관련 정리 총정리 확인 방법 바로 지금 모든 가장 정말 함께 " +
    "어떻게 무엇 경우 이번 오늘 위한 같은 많은 보면 보다 되는 된다 됩니다 있다 없는 없습니다 하나 이상 이하 기준으로 내용 한눈 " +
    "있어 있어요 있으면 있고 네이버 블로그 카페 공식 홈페이지 사이트 페이지 분들 저도 제가 우리 여러분 꼭 더 잘 및 등 수 것 때 중 약 년 월 일 vs").split(/\s+/)
);
const NORMAL = { 특공: "특별공급", 신혼: "신혼부부", 분양정보: "분양", 청약일정: "청약", 아파트분양: "분양" };

function tokens(text) {
  const out = new Set();
  for (let w of String(text).toLowerCase().split(/[^0-9a-z\uAC00-\uD7A3]+/)) {
    if (!w) continue;
    for (let i = 0; i < 2; i++) w = w.replace(JOSA, "");
    w = NORMAL[w] || w;
    if (w.length < 2 || STOP.has(w) || /^\d+$/.test(w)) continue;
    out.add(w);
  }
  return out;
}

const QUERY_TERMS = new Set(["아파트", "청약", "일정", "분양", "모델하우스", "신혼부부", "특별공급", "정보"]);
const textDocs = docs.filter((d) => d.text && d.text.trim());
const df = new Map();
const docTokens = textDocs.map((d) => {
  const t = tokens(d.text);
  for (const w of t) df.set(w, (df.get(w) || 0) + 1);
  return t;
});
const ranked = [...df.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
const keywordTop = ranked.slice(0, 10).map(([k, n]) => ({ keyword: k, docs: n, share_pct: pct(n, textDocs.length), is_search_query_term: QUERY_TERMS.has(k) }));
const keywordTopExQuery = ranked.filter(([k]) => !QUERY_TERMS.has(k)).slice(0, 10).map(([k, n]) => ({ keyword: k, docs: n, share_pct: pct(n, textDocs.length) }));

// 쌍: 검색어 자체를 뺀 상위 30개 키워드 사이에서 같은 문서에 함께 나온 횟수
const pairBase = ranked.filter(([k, n]) => !QUERY_TERMS.has(k) && n >= 2).slice(0, 30).map(([k]) => k);
const pairCount = new Map();
for (const t of docTokens) {
  const ws = pairBase.filter((w) => t.has(w));
  for (let i = 0; i < ws.length; i++)
    for (let j = i + 1; j < ws.length; j++) {
      const key = [ws[i], ws[j]].sort().join(" + ");
      pairCount.set(key, (pairCount.get(key) || 0) + 1);
    }
}
const pairTop = [...pairCount.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10).map(([pair, n]) => ({ pair, docs: n }));

// 해시태그 (소셜 + 본문 안의 #태그)
const tagCount = new Map();
for (const d of docs) {
  const tags = new Set([...(d.hashtags || []), ...[...String(d.text).matchAll(/#([0-9a-zA-Z\uAC00-\uD7A3_]+)/g)].map((m) => m[1])]);
  for (const t of tags) tagCount.set(t, (tagCount.get(t) || 0) + 1);
}
const SEARCH_TAGS = new Set(["청약", "내집마련", "부동산스터디", "신혼부부청약"]);
const tagRanked = [...tagCount.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
const hashtagTop = tagRanked.slice(0, 10).map(([tag, n]) => ({ hashtag: `#${tag}`, posts: n, is_search_tag: SEARCH_TAGS.has(tag) }));
const hashtagTopExSearch = tagRanked.filter(([t]) => !SEARCH_TAGS.has(t)).slice(0, 10).map(([tag, n]) => ({ hashtag: `#${tag}`, posts: n }));
const socialPosts = docs.filter((d) => d.social).length;

// ---------------------------------------------------------------------------
// 4) 고민 유형 분류 (규칙 기반, 키워드 일치 수가 가장 많은 유형 1개)
// ---------------------------------------------------------------------------
const CONCERNS = [
  { type: "자금·대출", words: ["대출", "금리", "이자", "중도금", "잔금", "계약금", "자금", "분양가", "dsr", "ltv", "디딤돌", "보금자리", "목돈", "비용", "적금", "세금", "취득세"] },
  { type: "청약 자격·가점", words: ["자격", "가점", "특별공급", "생애최초", "다자녀", "신생아", "무주택", "청약통장", "통장", "1순위", "2순위", "순위", "소득", "소득기준", "당첨", "경쟁률", "부적격", "추첨", "혼인신고", "혼인", "줍줍", "무순위", "조건"] },
  { type: "입지·학군", words: ["입지", "학군", "역세권", "교통", "출퇴근", "gtx", "초품아", "학교", "생활권", "인프라", "호수공원", "숲세권", "직주근접", "삼성전자", "산업단지", "개발"] },
  { type: "전세 불안", words: ["전세", "전세사기", "깡통", "보증보험", "역전세", "전셋값", "전셋집", "월세", "임대", "장기안심", "장기전세", "보증금", "안심주택", "행복주택", "영구임대"] },
  { type: "시세 전망", words: ["시세", "집값", "전망", "상승", "하락", "오르는", "오르", "안전마진", "프리미엄", "미분양", "매매가", "실거래", "상한제", "분양가상한제", "투자"] },
];
function classify(text) {
  const t = [...tokens(text)];
  const raw = String(text).toLowerCase();
  let best = { type: "기타", score: 0, hits: [] };
  for (const c of CONCERNS) {
    const hits = c.words.filter((w) => t.some((x) => x === w || x.startsWith(w)) || (w.length >= 3 && raw.includes(w)));
    if (hits.length > best.score) best = { type: c.type, score: hits.length, hits };
  }
  return best;
}
const concernCounts = Object.fromEntries([...CONCERNS.map((c) => c.type), "기타"].map((t) => [t, 0]));
const concernByChannelGroup = {};
const classified = textDocs.map((d) => {
  const c = classify(d.text);
  concernCounts[c.type]++;
  const g = d.social ? "소셜" : "검색";
  (concernByChannelGroup[g] ||= Object.fromEntries(Object.keys(concernCounts).map((t) => [t, 0])))[c.type]++;
  return { ...d, concern: c.type, hits: c.hits };
});
// 유형별 대표 글: 좋아요 상위 소셜 글(없으면 검색 글) 앞부분, 개인정보·핸들·링크·해시태그 제거
function cleanExcerpt(t, max = 70) {
  let x = String(t)
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "")           // 이메일
    .replace(/\b0\d{1,2}[-. ]?\d{3,4}[-. ]?\d{4}\b/g, "") // 전화
    .replace(/https?:\/\/\S+|www\.\S+/g, "")             // 링크
    .replace(/@[\w.]+/g, "")                              // 계정 핸들
    .replace(/#[^\s#]+/g, "")                             // 해시태그
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{2B00}-\u{2BFF}]/gu, "") // 이모지
    .replace(/\s+/g, " ").trim();
  const first = x.split(/(?<=[.!?。])\s|\s{2,}/)[0] || x;
  x = first.length >= 15 ? first : x;
  return x.length > max ? x.slice(0, max).trim() + "…" : x;
}
const concernRepresentative = Object.fromEntries(
  [...CONCERNS.map((c) => c.type), "기타"].map((t) => {
    const pool = classified.filter((d) => d.concern === t);
    const soc = pool.filter((d) => d.social && d.likes != null).sort((a, b) => b.likes - a.likes);
    const pick = (soc.length >= 2 ? soc : [...soc, ...pool.filter((d) => !d.social)]).slice(0, 3);
    return [t, pick.map((d) => ({ channel: d.channel, likes: d.likes ?? null, excerpt: cleanExcerpt(d.text) }))];
  })
);
const concernShare = Object.entries(concernCounts).map(([type, n]) => ({ type, docs: n, share_pct: pct(n, textDocs.length) }));
// 원문 일부를 남길 때 이메일·전화·계정 핸들은 가림
const maskPII = (t) => String(t)
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[이메일]")
  .replace(/\b0\d{1,2}[-. ]?\d{3,4}[-. ]?\d{4}\b/g, "[전화]")
  .replace(/@[\w.]+/g, "@***");
const concernExamples = Object.fromEntries(
  Object.keys(concernCounts).map((t) => [t, classified.filter((d) => d.concern === t).slice(0, 3).map((d) => maskPII(d.text).slice(0, 60))])
);

// ---------------------------------------------------------------------------
// 5) 반응 상위 게시물 5개 (소셜만: 좋아요 기준, 계정명 없음)
// ---------------------------------------------------------------------------
const topPosts = docs
  .filter((d) => d.social && d.likes != null)
  .sort((a, b) => b.likes - a.likes || (b.comments || 0) - (a.comments || 0))
  .slice(0, 5)
  .map((d) => ({ channel: d.channel, likes: d.likes, comments: d.comments, text_head: maskPII(d.text).replace(/\s+/g, " ").slice(0, 80), concern: classify(d.text).type, file: d.file }));

// 5-1) 댓글 유도형 게시물 (예: "댓글 남기면 링크/자료 보내드려요") vs 나머지
const BAIT = /댓글[^.!?\n]{0,60}(남겨|달아|링크|보내|dm|디엠|드릴|드려|드립|자료|공유)|(링크|자료|dm|디엠)[^.!?\n]{0,40}댓글/i;
const sp = docs.filter((d) => d.social);
const baitGroup = (flag) => {
  const g = sp.filter((d) => BAIT.test(d.text) === flag);
  const L = g.filter((d) => d.likes != null).map((d) => d.likes);
  const C = g.filter((d) => d.comments != null).map((d) => d.comments);
  return { posts: g.length, median_likes: median(L), median_comments: median(C), avg_comments: round(mean(C)), comments_per_like_median: median(g.filter((d) => d.likes > 0 && d.comments != null).map((d) => round(d.comments / d.likes, 3))) };
};
const commentBait = sp.length ? { rule: String(BAIT), bait: baitGroup(true), others: baitGroup(false) } : null;

// 콘텐츠 형식별 (인스타그램)
const formatStats = {};
if (social.instagram) {
  const seenF = new Set();
  for (const p of read("instagram.json")) {
    const id = p.id || p.shortCode; if (seenF.has(id)) continue; seenF.add(id);
    const f = (formatStats[p.type] ||= { likes: [], comments: [], posts: 0 });
    f.posts++;
    if (p.likesCount >= 0) f.likes.push(p.likesCount);
    if (Number.isFinite(p.commentsCount)) f.comments.push(p.commentsCount);
  }
  for (const [k, f] of Object.entries(formatStats)) formatStats[k] = { posts: f.posts, median_likes: median(f.likes), median_comments: median(f.comments) };
}

// ---------------------------------------------------------------------------
// 6) 요일 · 시간대별 평균 반응 (소셜만, 한국 시간)
// ---------------------------------------------------------------------------
const DAYS = ["일", "월", "화", "수", "목", "금", "토"];
const SLOTS = [["새벽 0-6시", 0, 6], ["오전 6-12시", 6, 12], ["오후 12-18시", 12, 18], ["저녁 18-24시", 18, 24]];
const byDay = {}, bySlot = {};
for (const d of docs.filter((x) => x.social && x.likes != null && x.time && !Number.isNaN(x.time.getTime()))) {
  const kst = new Date(d.time.getTime() + 9 * 3600e3);
  const day = DAYS[kst.getUTCDay()];
  const h = kst.getUTCHours();
  const slot = SLOTS.find(([, a, b]) => h >= a && h < b)[0];
  const react = (d.likes || 0) + (d.comments || 0);
  (byDay[day] ||= []).push(react);
  (bySlot[slot] ||= []).push(react);
}
const timeStats = {
  by_weekday: DAYS.filter((d) => byDay[d]).map((d) => ({ weekday: d, posts: byDay[d].length, avg_reactions: round(mean(byDay[d])), median_reactions: median(byDay[d]) })),
  by_timeslot: SLOTS.map(([s]) => s).filter((s) => bySlot[s]).map((s) => ({ slot: s, posts: bySlot[s].length, avg_reactions: round(mean(bySlot[s])), median_reactions: median(bySlot[s]) })),
};

// ---------------------------------------------------------------------------
// 7) 구글 · 네이버 상위 결과 출처 유형
// ---------------------------------------------------------------------------
const PUBLIC_SRC = /한국토지주택공사|LH|부동산원|서울특별시|서울시|서울주택도시개발공사|국무조정실|오산시|다산콜|국민신문고|청년안심주택|주택도시기금|마이홈|경기부동산포털|청년정책/;
const PUBLIC_HOST = /\.go\.kr$|(^|\.)lh\.or\.kr$|\.or\.kr$/;
const PLATFORM_HOST = /reby24|hogangnono|bunyangi|daangn|homedubu|asil\.kr|r114|kbland|bun-yang|ebyw|psust|^xn--/;
function sourceType(s) {
  const host = hostOf(s.link);
  if (s.section === "ads" || s.sponsored || host === "ader.naver.com") return "광고";
  if (PUBLIC_HOST.test(host) || PUBLIC_SRC.test(s.source || "")) return "공공";
  if (s.section === "news") return "언론";
  if (host.startsWith("cafe.naver.com")) return "카페";
  if (/blog\.naver\.com$|tistory\.com$|^in\.naver\.com$/.test(host) || s.section === "influencer") return "블로그";
  if (PLATFORM_HOST.test(host) || /분양/.test(s.source || "")) return "분양 플랫폼";
  return "기타";
}
const SOURCE_TYPES = ["공공", "분양 플랫폼", "언론", "블로그", "카페", "광고", "기타"];
const sourceShare = {};
for (const eng of ["구글", "네이버", "전체"]) {
  const items = serpItems.filter((s) => eng === "전체" || s.engine === eng);
  const cnt = Object.fromEntries(SOURCE_TYPES.map((t) => [t, 0]));
  for (const s of items) cnt[sourceType(s)]++;
  sourceShare[eng] = { total: items.length, types: SOURCE_TYPES.map((t) => ({ type: t, count: cnt[t], share_pct: pct(cnt[t], items.length) })) };
}
const sourceByFile = {};
for (const f of [...new Set(serpItems.map((s) => s.file))]) {
  const items = serpItems.filter((s) => s.file === f);
  const cnt = Object.fromEntries(SOURCE_TYPES.map((t) => [t, 0]));
  for (const s of items) cnt[sourceType(s)]++;
  sourceByFile[f] = { total: items.length, types: SOURCE_TYPES.map((t) => ({ type: t, count: cnt[t], share_pct: pct(cnt[t], items.length) })) };
}
const adItems = serpItems.filter((s) => sourceType(s) === "광고");
const adBySource = {};
for (const s of adItems) adBySource[s.source] = (adBySource[s.source] || 0) + 1;
const adsStats = {
  total: adItems.length,
  unique_advertisers: Object.keys(adBySource).length,
  by_advertiser: Object.entries(adBySource).sort((a, b) => b[1] - a[1]).map(([source, n]) => ({ source, count: n, share_pct: pct(n, adItems.length) })),
  in_both_queries: Object.keys(adBySource).filter((src) => new Set(adItems.filter((s) => s.source === src).map((s) => s.file)).size > 1),
};
const sourceDetail = serpItems.map((s) => ({ engine: s.engine, section: s.section, type: sourceType(s), host: hostOf(s.link), source: s.source, title: (s.title || "").slice(0, 50), file: s.file }));

// ---------------------------------------------------------------------------
// 8) 구글 트렌드: 12개월 추이 · 최근 3개월 변화율 (진행 중인 주 제외)
// ---------------------------------------------------------------------------
let trends = null;
const trendFile = readdirSync(DATA).find((f) => f.startsWith("google_trends"));
if (trendFile) {
  const tl = read(trendFile).interest_over_time.timeline_data;
  const partial = tl.filter((w) => w.partial_data);
  const full = tl.filter((w) => !w.partial_data);
  const kws = tl[0].values.map((v) => v.query);
  const val = (w, k) => w.values.find((v) => v.query === k).extracted_value;
  const monthly = {};
  for (const w of full) {
    const d = new Date(Number(w.timestamp) * 1000 + 9 * 3600e3);
    const m = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    (monthly[m] ||= Object.fromEntries(kws.map((k) => [k, []])));
    for (const k of kws) monthly[m][k].push(val(w, k));
  }
  const last13 = full.slice(-13), prev13 = full.slice(-26, -13);
  const latest = full.at(-1), weekAgo13 = full.at(-14);
  trends = {
    file: `data/${trendFile}`,
    weeks_total: tl.length,
    excluded_partial_weeks: partial.map((w) => w.date),
    range: `${full[0].date} ~ ${latest.date}`,
    weekly: full.map((w) => ({ week: w.date, ...Object.fromEntries(kws.map((k) => [k, val(w, k)])) })),
    monthly_avg: Object.entries(monthly).map(([m, o]) => ({ month: m, weeks: o[kws[0]].length, ...Object.fromEntries(kws.map((k) => [k, round(mean(o[k]))])) })),
    by_keyword: kws.map((k) => {
      const all = full.map((w) => val(w, k));
      const peak = full.reduce((a, w) => (val(w, k) > val(a, k) ? w : a));
      const a13 = mean(last13.map((w) => val(w, k))), p13 = mean(prev13.map((w) => val(w, k)));
      return {
        keyword: k,
        avg_12m: round(mean(all)),
        peak: { week: peak.date, value: val(peak, k) },
        min: Math.min(...all),
        last_13w_avg: round(a13),
        prev_13w_avg: round(p13),
        change_3m_avg_pct: round((100 * (a13 - p13)) / p13),
        latest_full_week: { week: latest.date, value: val(latest, k) },
        week_13_ago: { week: weekAgo13.date, value: val(weekAgo13, k) },
        change_3m_point_pct: round((100 * (val(latest, k) - val(weekAgo13, k))) / val(weekAgo13, k)),
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// 저장
// ---------------------------------------------------------------------------
const metrics = {
  generated_at: new Date().toISOString(),
  inputs: {
    social_available: social,
    serp_files: serpFiles.map((f) => `data/${f}`),
    text_docs: textDocs.length,
    serp_items: serpItems.length,
  },
  channels: channelStats,
  keywords: { basis: "문서 빈도(한 글에 여러 번 나와도 1회)", top10: keywordTop, top10_excluding_query_terms: keywordTopExQuery, pairs_top10: pairTop },
  hashtags_top10: hashtagTop,
  hashtags_top10_excluding_search_tags: hashtagTopExSearch,
  hashtags_base_social_posts: socialPosts,
  concerns: { rules: CONCERNS, share: concernShare, by_group: concernByChannelGroup,
    by_group_share_pct: Object.fromEntries(Object.entries(concernByChannelGroup).map(([g, o]) => { const tot = Object.values(o).reduce((a, b) => a + b, 0); return [g, Object.fromEntries(Object.entries(o).map(([t, n]) => [t, pct(n, tot)]))]; })), examples: concernExamples, representative: concernRepresentative },
  social_overall: (() => {
    const v = docs.filter((d) => d.social && d.likes != null);
    const r = v.map((d) => d.likes + (d.comments || 0));
    const ts = docs.filter((d) => d.social && d.time && !Number.isNaN(d.time.getTime())).map((d) => d.time.toISOString()).sort();
    return { posts: docs.filter((d) => d.social).length, posts_with_likes: v.length, avg_reactions: round(mean(r)), median_reactions: median(r), first_post: ts[0] || null, last_post: ts.at(-1) || null };
  })(),
  top_posts: topPosts,
  comment_bait: commentBait,
  instagram_formats: formatStats,
  time: timeStats,
  source_types: sourceShare,
  source_types_by_file: sourceByFile,
  ads: adsStats,
  source_detail: sourceDetail,
  trends,
};
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "metrics.json"), JSON.stringify(metrics, null, 2), "utf8");

// 콘솔 요약
const { source_detail, trends: tr, concerns, ...brief } = metrics;
console.log(JSON.stringify({ ...brief, concerns: { share: concerns.share, examples: concerns.examples }, trends: tr && { range: tr.range, excluded_partial_weeks: tr.excluded_partial_weeks, monthly_avg: tr.monthly_avg, by_keyword: tr.by_keyword } }, null, 1));
console.log("\nSOURCE DETAIL");
for (const s of source_detail) console.log(s.engine, s.type.padEnd(6), s.section.padEnd(10), s.host, "|", s.source);
