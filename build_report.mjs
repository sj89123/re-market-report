// research/metrics.json + templates/report.html → report/index.html
// 실행: node build_report.mjs
// report/ 는 그대로 올리면 되는 정적 사이트입니다(빌드 불필요). 페이지에 필요한 숫자만 넣습니다.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const m = JSON.parse(readFileSync(join(ROOT, "research", "metrics.json"), "utf8"));

const data = {
  generated_at: m.generated_at,
  inputs: { text_docs: m.inputs.text_docs, serp_items: m.inputs.serp_items },
  social_overall: m.social_overall,
  channels: m.channels.map(({ files, ...c }) => c),
  hashtags_top10: m.hashtags_top10,
  hashtags_base_social_posts: m.hashtags_base_social_posts,
  keywords: { pairs_top10: m.keywords.pairs_top10 },
  concerns: {
    share: m.concerns.share,
    by_group: m.concerns.by_group,
    by_group_share_pct: m.concerns.by_group_share_pct,
    representative: m.concerns.representative,
  },
  top_posts: m.top_posts.map(({ channel, likes, comments, concern }) => ({ channel, likes, comments, concern })),
  comment_bait: { bait: m.comment_bait.bait, others: m.comment_bait.others },
  instagram_formats: m.instagram_formats,
  time: m.time,
  source_types: m.source_types,
  source_types_by_file: m.source_types_by_file,
  ads: { top_advertiser_share_pct: m.ads.by_advertiser[0]?.share_pct ?? null },
  trends: { range: m.trends.range, weekly: m.trends.weekly, monthly_avg: m.trends.monthly_avg, by_keyword: m.trends.by_keyword },
};

const json = JSON.stringify(data).replace(/</g, "\\u003c");
const tpl = readFileSync(join(ROOT, "templates", "report.html"), "utf8");
if (!tpl.includes("/*__DATA__*/null")) throw new Error("템플릿에 데이터 자리표시가 없습니다.");
writeFileSync(join(ROOT, "report", "index.html"), tpl.replace("/*__DATA__*/null", json), "utf8");
console.log(`report/index.html 생성 (${(json.length / 1024).toFixed(1)} KB 데이터 포함)`);
