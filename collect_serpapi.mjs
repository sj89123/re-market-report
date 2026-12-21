// SerpAPI 수집 스크립트: google 2회 + naver 2회 + google_trends 1회 = 총 5회 검색
// 실행: node collect_serpapi.mjs
// .env 의 SERPAPI_KEY 를 읽습니다. 키 값은 어디에도 출력/저장하지 않습니다.
// 재검색(재시도)은 하지 않습니다.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));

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

const KEY = loadEnv(join(ROOT, ".env")).SERPAPI_KEY;
if (!KEY) {
  console.error("SERPAPI_KEY 가 .env 에 비어 있습니다.");
  process.exit(1);
}

const GOOGLE = { engine: "google", gl: "kr", hl: "ko", google_domain: "google.co.kr" };

const SEARCHES = [
  { file: "google_아파트_청약_일정.json", params: { ...GOOGLE, q: "아파트 청약 일정" } },
  { file: "google_분양_모델하우스.json", params: { ...GOOGLE, q: "분양 모델하우스" } },
  { file: "naver_신혼부부_특별공급.json", params: { engine: "naver", query: "신혼부부 특별공급" } },
  { file: "naver_아파트_분양_정보.json", params: { engine: "naver", query: "아파트 분양 정보" } },
  {
    file: "google_trends_청약_전세_월세.json",
    params: { engine: "google_trends", q: "청약,전세,월세", geo: "KR", date: "today 12-m", data_type: "TIMESERIES", hl: "ko" },
  },
];

if (SEARCHES.length > 10) throw new Error("검색 횟수가 10회를 넘습니다.");

const scrub = (s) => s.split(KEY).join("***");

// 응답 안의 결과 배열별 건수 (메타데이터 제외)
function countSections(json) {
  const counts = {};
  for (const [k, v] of Object.entries(json)) {
    if (/^search_(metadata|parameters|information)$|^pagination$|^serpapi_pagination$/.test(k)) continue;
    if (Array.isArray(v)) counts[k] = v.length;
    else if (v && typeof v === "object") {
      for (const [k2, v2] of Object.entries(v)) if (Array.isArray(v2)) counts[`${k}.${k2}`] = v2.length;
    }
  }
  return counts;
}

mkdirSync(join(ROOT, "data"), { recursive: true });
const summary = [];

for (const s of SEARCHES) {
  const url = "https://serpapi.com/search.json?" + new URLSearchParams({ ...s.params, api_key: KEY });
  try {
    const res = await fetch(url);
    const text = scrub(await res.text());
    writeFileSync(join(ROOT, "data", s.file), text, "utf8");
    const json = JSON.parse(text);
    summary.push({ file: s.file, http: res.status, status: json.search_metadata?.status, error: json.error, counts: countSections(json) });
  } catch (err) {
    summary.push({ file: s.file, error: scrub(String(err.message || err)) });
  }
}

writeFileSync(join(ROOT, "data", "_serpapi_summary.json"), JSON.stringify(summary, null, 2), "utf8");
console.log(JSON.stringify(summary, null, 2));
