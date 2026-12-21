// 카드뉴스 생성: OpenAI 이미지 API → report/assets/cards/card-N.png
// 실행: node gen_cards.mjs          (4장 모두)
//       node gen_cards.mjs 2 4      (지정한 장만 다시 생성)
// .env 의 OPENAI_API_KEY 를 읽습니다. 키 값은 어디에도 출력하지 않습니다.
// 글자는 이미지 모델이 직접 그립니다(코드로 덧입히지 않음).

import { readFileSync, writeFileSync, mkdirSync, existsSync, appendFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const MODEL = "gpt-image-2.6-flare";
const SIZE = "1024x1536";
const QUALITY = "medium";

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
const KEY = loadEnv(join(ROOT, ".env")).OPENAI_API_KEY;
if (!KEY) {
  console.error("OPENAI_API_KEY 가 .env 에 비어 있습니다.");
  process.exit(1);
}
const scrub = (s) => String(s).split(KEY).join("***");

const STYLE = `Style (identical across a 4-card series): bright, polished 3D illustration, soft clay-like rendering with glossy highlights, cinematic depth and strong perspective, dynamic diagonal composition, motion and energy frozen at its peak moment. Lighting and color: a luminous gradient of light from deep teal #2E6B5E to sky blue #3A8FB7, with warm white rim light; clean, airy, optimistic mood. Characters are fictional, friendly stylized Korean people (not real persons).`;

const RULES = `Layout: vertical 2:3 card-news poster. The illustrated scene must fill at least 60% of the canvas and be rich in detail; text sits in clean areas at the top and bottom without covering the main action.
Text rendering (very important): render ONLY the exact Korean text given in quotes below, spelled exactly character by character, in a bold, clean, modern Korean sans-serif typeface, high contrast and perfectly legible. Do not add any other words, letters, numbers, captions, watermarks or UI text anywhere in the image.
Do not include any real apartment complex names, construction company logos, real people, or brand logos/names.`;

const CARDS = [
  {
    n: 1,
    insight: "① 핵심 메시지는 내 소득·자산 기준에 대한 답 (고민 1위 자격·가점 43.3%)",
    scene: `Scene: a young newlywed couple sitting on the floor of a bright living room, leaning toward each other in a lively moment. One holds a calculator, the other holds up a savings passbook for home subscription (a generic blue bankbook with no logo). Above their heads a big speech bubble bursts open showing a checklist with check marks (icons only, no words). In the foreground a white apartment building model sits on a low table, and a glowing golden key is rising up from the top of the model, trailing sparkles.`,
    title: "내 소득으로 될까?",
    number: "43.3%",
    label: "고민 1위는 청약 자격",
    source: "인스타그램·검색 글 164건 분석",
  },
  {
    n: 2,
    insight: "② 댓글 키워드 → 자격 진단표 DM (댓글 요청형 댓글 중앙값 569 vs 28)",
    scene: `Scene: a young office worker in their twenties (a first-job young adult) stands holding a smartphone high in one hand. From the phone screen dozens of glossy speech bubbles burst out in a swirling stream, and as they fly they fold and transform into paper airplanes (representing direct messages) that soar out toward the edge of the frame. Speech bubbles contain only small heart or dot icons, no words.`,
    title: "댓글이 DM이 된다",
    number: "20배",
    label: "댓글 요청 게시물의 댓글 수",
    source: "인스타그램 게시물 96건",
  },
  {
    n: 3,
    insight: "③ 영상(릴스) 중심 (영상 좋아요 중앙값 530 vs 캐러셀 140)",
    scene: `Scene: a giant vertical smartphone standing at a dramatic angle. On its screen a short video is playing (a big play-button icon and progress bar, no text), and a family with a small child is popping out of the screen toward the viewer, waving happily, as a burst of glossy hearts explodes outward. Beside the phone, a small quiet stack of still photo cards lies flat and dim, clearly less exciting by contrast.`,
    title: "짧은 영상이 이긴다",
    number: "3.8배",
    label: "릴스 좋아요, 사진 여러 장 대비",
    source: "인스타그램 게시물 96건",
  },
  {
    n: 4,
    insight: "⑤ 12월 저점 → 1월 집중 (청약 관심도 최근 3개월 -19.9%)",
    scene: `Scene: a huge desk calendar in the middle of the frame with a page flipping over mid-air, the left side calm in cool blue tones and the right side bursting with bright light and confetti. Show the months only as the numerals "12" on the falling page and "1" on the new page. A family with a small child reaches up joyfully toward a glowing golden key floating above the new page.`,
    title: "지금 모으고 1월에",
    number: "-19.9%",
    label: "최근 3개월 청약 관심도",
    source: "구글 트렌드 51주",
  },
];

function buildPrompt(c) {
  return `${c.scene}

${STYLE}

${RULES}
Exact text to render (and nothing else):
- At the top, large bold headline on one line: "${c.title}"
- A very large, eye-catching number: "${c.number}"
- Directly under the number, a short line in smaller bold type: "${c.label}"
- At the very bottom, one small line of source text: "${c.source}"`;
}

async function generate(c) {
  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODEL, prompt: buildPrompt(c), size: SIZE, quality: QUALITY, n: 1 }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`card-${c.n}: HTTP ${res.status} ${scrub(text).slice(0, 400)}`);
  const j = JSON.parse(text);
  const b64 = j.data?.[0]?.b64_json;
  if (!b64) throw new Error(`card-${c.n}: 이미지 데이터가 없습니다 ${scrub(text).slice(0, 200)}`);
  return { buf: Buffer.from(b64, "base64"), usage: j.usage };
}

// prompts/cards.md 작성(처음 한 번) + 생성 기록 추가
const PROMPT_MD = join(ROOT, "prompts", "cards.md");
mkdirSync(dirname(PROMPT_MD), { recursive: true });
mkdirSync(join(ROOT, "report", "assets", "cards"), { recursive: true });
if (!existsSync(PROMPT_MD)) {
  let md = `# 카드뉴스 생성 프롬프트\n\n- 모델: \`${MODEL}\` · 크기 ${SIZE} · 품질 ${QUALITY}\n- 스크립트: \`gen_cards.mjs\` (글자는 이미지 모델이 직접 그림, 코드로 덧입히지 않음)\n- 저장: \`report/assets/cards/card-1~4.png\`\n\n`;
  for (const c of CARDS) md += `## card-${c.n}\n\n- 인사이트: ${c.insight}\n- 제목 "${c.title}" · 숫자 "${c.number}" · 설명 "${c.label}" · 출처 "${c.source}"\n\n\`\`\`text\n${buildPrompt(c)}\n\`\`\`\n\n`;
  md += `## 생성 기록\n\n| 시각 (UTC) | 카드 | 결과 |\n|---|---|---|\n`;
  writeFileSync(PROMPT_MD, md, "utf8");
}

const only = process.argv.slice(2).map(Number).filter(Boolean);
const targets = only.length ? CARDS.filter((c) => only.includes(c.n)) : CARDS;

const results = await Promise.allSettled(targets.map(async (c) => {
  const { buf, usage } = await generate(c);
  const out = join(ROOT, "report", "assets", "cards", `card-${c.n}.png`);
  writeFileSync(out, buf);
  return { c, bytes: buf.length, usage };
}));

for (const [i, r] of results.entries()) {
  const c = targets[i];
  const stamp = new Date().toISOString().slice(0, 19).replace("T", " ");
  if (r.status === "fulfilled") {
    console.log(`card-${c.n} 저장 (${(r.value.bytes / 1024).toFixed(0)} KB)${r.value.usage ? " usage " + JSON.stringify(r.value.usage) : ""}`);
    appendFileSync(PROMPT_MD, `| ${stamp} | card-${c.n} | 생성 · 저장 |\n`, "utf8");
  } else {
    console.error(scrub(r.reason?.message || r.reason));
    appendFileSync(PROMPT_MD, `| ${stamp} | card-${c.n} | 실패 |\n`, "utf8");
    process.exitCode = 1;
  }
}
