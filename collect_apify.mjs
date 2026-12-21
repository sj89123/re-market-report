// Apify 수집 스크립트: 인스타그램 해시태그 + 스레드 검색
// 실행: node collect_apify.mjs
// .env 의 APIFY_TOKEN 을 읽습니다. 토큰 값은 어디에도 출력하지 않습니다.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const API = "https://api.apify.com/v2";

// ---------- .env 읽기 ----------
function loadEnv(path) {
  const env = {};
  for (const raw of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const i = line.indexOf("=");
    let v = line.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    env[line.slice(0, i).trim()] = v;
  }
  return env;
}

const TOKEN = loadEnv(join(ROOT, ".env")).APIFY_TOKEN;
if (!TOKEN) {
  console.error("APIFY_TOKEN 이 .env 에 비어 있습니다.");
  process.exit(1);
}
const AUTH = { Authorization: `Bearer ${TOKEN}` };

// ---------- 작업 정의 ----------
const JOBS = [
  {
    name: "instagram",
    actor: "apify~instagram-hashtag-scraper",
    input: {
      hashtags: ["청약", "내집마련", "부동산스터디", "신혼부부청약"],
      resultsType: "posts",
      resultsLimit: 25,
    },
    maxChargeUsd: 0.3, // 안전 상한 (예상 약 $0.26)
    keep: (item) => HANGUL.test(item.caption || ""),
    out: "data/instagram.json",
  },
  {
    name: "threads",
    actor: "futurizerush~meta-threads-scraper",
    input: {
      mode: "search",
      keywords: ["청약 당첨", "전세 매매 고민"],
      max_posts: 20,
      search_filter: "top",
    },
    maxChargeUsd: 0.25, // 안전 상한 (예상 약 $0.18)
    // language 가 ko_KR 인 글만. language 가 비어 있으면 본문 한글 여부로 판단.
    keep: (item) => {
      const lang = (item.language || "").trim();
      if (lang) return lang === "ko_KR" || lang.toLowerCase().startsWith("ko");
      return HANGUL.test(item.text_content || "");
    },
    out: "data/threads.json",
  },
];

const HANGUL = /[\uAC00-\uD7A3\u3131-\u318E]/;

// 계정명 · 프로필 사진 · 이메일 · 전화 관련 필드 (중첩 객체 안까지 제거)
const DROP_KEY =
  /user_?name|owner_?full_?name|full_?name|display_name|profile_?url|profile_?pic|email|phone|mention|tagged_?users|coauthor/i;

function strip(value) {
  if (Array.isArray(value)) return value.map(strip);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (DROP_KEY.test(k)) continue;
      out[k] = strip(v);
    }
    return out;
  }
  return value;
}

// ---------- Apify 호출 ----------
async function api(path, init = {}) {
  const res = await fetch(`${API}${path}`, { ...init, headers: { ...AUTH, ...(init.headers || {}) } });
  if (!res.ok) throw new Error(`${init.method || "GET"} ${path} -> HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runActor(job) {
  const qs = new URLSearchParams({ maxTotalChargeUsd: String(job.maxChargeUsd) });
  const { data: run } = await api(`/acts/${job.actor}/runs?${qs}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(job.input),
  });
  console.log(`[${job.name}] 실행 시작 (run ${run.id})`);

  let status = run.status;
  while (!["SUCCEEDED", "FAILED", "ABORTED", "TIMED-OUT"].includes(status)) {
    await sleep(10_000);
    const { data } = await api(`/actor-runs/${run.id}`);
    status = data.status;
    process.stdout.write(`[${job.name}] ${status}\n`);
    if (["SUCCEEDED", "FAILED", "ABORTED", "TIMED-OUT"].includes(status)) {
      if (data.usageTotalUsd != null) console.log(`[${job.name}] 실제 비용: $${Number(data.usageTotalUsd).toFixed(4)}`);
    }
  }
  if (status !== "SUCCEEDED") throw new Error(`[${job.name}] 실행이 ${status} 상태로 끝났습니다.`);

  const items = [];
  for (let offset = 0; ; offset += 1000) {
    const res = await fetch(`${API}/datasets/${run.defaultDatasetId}/items?clean=true&format=json&offset=${offset}&limit=1000`, { headers: AUTH });
    if (!res.ok) throw new Error(`[${job.name}] 데이터셋 읽기 실패 HTTP ${res.status}`);
    const page = await res.json();
    items.push(...page);
    if (page.length < 1000) break;
  }
  return items;
}

// ---------- 실행 ----------
mkdirSync(join(ROOT, "data"), { recursive: true });

for (const job of JOBS) {
  try {
    const raw = await runActor(job);
    const kept = raw.filter((it) => !it.error && job.keep(it)).map(strip);
    writeFileSync(join(ROOT, job.out), JSON.stringify(kept, null, 2), "utf8");
    console.log(`[${job.name}] 수집 ${raw.length}건 → 한국어 ${kept.length}건 저장: ${job.out}`);
  } catch (err) {
    console.error(String(err.message || err).replaceAll(TOKEN, "***"));
    process.exitCode = 1;
  }
}
