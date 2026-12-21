# 카드뉴스 생성 프롬프트

- 모델: `gpt-image-2.6-flare` · 크기 1024x1536 · 품질 medium
- 스크립트: `gen_cards.mjs` (글자는 이미지 모델이 직접 그림, 코드로 덧입히지 않음)
- 저장: `report/assets/cards/card-1~4.png`

## card-1

- 인사이트: ① 핵심 메시지는 내 소득·자산 기준에 대한 답 (고민 1위 자격·가점 43.3%)
- 제목 "내 소득으로 될까?" · 숫자 "43.3%" · 설명 "고민 1위는 청약 자격" · 출처 "인스타그램·검색 글 164건 분석"

```text
Scene: a young newlywed couple sitting on the floor of a bright living room, leaning toward each other in a lively moment. One holds a calculator, the other holds up a savings passbook for home subscription (a generic blue bankbook with no logo). Above their heads a big speech bubble bursts open showing a checklist with check marks (icons only, no words). In the foreground a white apartment building model sits on a low table, and a glowing golden key is rising up from the top of the model, trailing sparkles.

Style (identical across a 4-card series): bright, polished 3D illustration, soft clay-like rendering with glossy highlights, cinematic depth and strong perspective, dynamic diagonal composition, motion and energy frozen at its peak moment. Lighting and color: a luminous gradient of light from deep teal #2E6B5E to sky blue #3A8FB7, with warm white rim light; clean, airy, optimistic mood. Characters are fictional, friendly stylized Korean people (not real persons).

Layout: vertical 2:3 card-news poster. The illustrated scene must fill at least 60% of the canvas and be rich in detail; text sits in clean areas at the top and bottom without covering the main action.
Text rendering (very important): render ONLY the exact Korean text given in quotes below, spelled exactly character by character, in a bold, clean, modern Korean sans-serif typeface, high contrast and perfectly legible. Do not add any other words, letters, numbers, captions, watermarks or UI text anywhere in the image.
Do not include any real apartment complex names, construction company logos, real people, or brand logos/names.
Exact text to render (and nothing else):
- At the top, large bold headline on one line: "내 소득으로 될까?"
- A very large, eye-catching number: "43.3%"
- Directly under the number, a short line in smaller bold type: "고민 1위는 청약 자격"
- At the very bottom, one small line of source text: "인스타그램·검색 글 164건 분석"
```

## card-2

- 인사이트: ② 댓글 키워드 → 자격 진단표 DM (댓글 요청형 댓글 중앙값 569 vs 28)
- 제목 "댓글이 DM이 된다" · 숫자 "20배" · 설명 "댓글 요청 게시물의 댓글 수" · 출처 "인스타그램 게시물 96건"

```text
Scene: a young office worker in their twenties (a first-job young adult) stands holding a smartphone high in one hand. From the phone screen dozens of glossy speech bubbles burst out in a swirling stream, and as they fly they fold and transform into paper airplanes (representing direct messages) that soar out toward the edge of the frame. Speech bubbles contain only small heart or dot icons, no words.

Style (identical across a 4-card series): bright, polished 3D illustration, soft clay-like rendering with glossy highlights, cinematic depth and strong perspective, dynamic diagonal composition, motion and energy frozen at its peak moment. Lighting and color: a luminous gradient of light from deep teal #2E6B5E to sky blue #3A8FB7, with warm white rim light; clean, airy, optimistic mood. Characters are fictional, friendly stylized Korean people (not real persons).

Layout: vertical 2:3 card-news poster. The illustrated scene must fill at least 60% of the canvas and be rich in detail; text sits in clean areas at the top and bottom without covering the main action.
Text rendering (very important): render ONLY the exact Korean text given in quotes below, spelled exactly character by character, in a bold, clean, modern Korean sans-serif typeface, high contrast and perfectly legible. Do not add any other words, letters, numbers, captions, watermarks or UI text anywhere in the image.
Do not include any real apartment complex names, construction company logos, real people, or brand logos/names.
Exact text to render (and nothing else):
- At the top, large bold headline on one line: "댓글이 DM이 된다"
- A very large, eye-catching number: "20배"
- Directly under the number, a short line in smaller bold type: "댓글 요청 게시물의 댓글 수"
- At the very bottom, one small line of source text: "인스타그램 게시물 96건"
```

## card-3

- 인사이트: ③ 영상(릴스) 중심 (영상 좋아요 중앙값 530 vs 캐러셀 140)
- 제목 "짧은 영상이 이긴다" · 숫자 "3.8배" · 설명 "릴스 좋아요, 사진 여러 장 대비" · 출처 "인스타그램 게시물 96건"

```text
Scene: a giant vertical smartphone standing at a dramatic angle. On its screen a short video is playing (a big play-button icon and progress bar, no text), and a family with a small child is popping out of the screen toward the viewer, waving happily, as a burst of glossy hearts explodes outward. Beside the phone, a small quiet stack of still photo cards lies flat and dim, clearly less exciting by contrast.

Style (identical across a 4-card series): bright, polished 3D illustration, soft clay-like rendering with glossy highlights, cinematic depth and strong perspective, dynamic diagonal composition, motion and energy frozen at its peak moment. Lighting and color: a luminous gradient of light from deep teal #2E6B5E to sky blue #3A8FB7, with warm white rim light; clean, airy, optimistic mood. Characters are fictional, friendly stylized Korean people (not real persons).

Layout: vertical 2:3 card-news poster. The illustrated scene must fill at least 60% of the canvas and be rich in detail; text sits in clean areas at the top and bottom without covering the main action.
Text rendering (very important): render ONLY the exact Korean text given in quotes below, spelled exactly character by character, in a bold, clean, modern Korean sans-serif typeface, high contrast and perfectly legible. Do not add any other words, letters, numbers, captions, watermarks or UI text anywhere in the image.
Do not include any real apartment complex names, construction company logos, real people, or brand logos/names.
Exact text to render (and nothing else):
- At the top, large bold headline on one line: "짧은 영상이 이긴다"
- A very large, eye-catching number: "3.8배"
- Directly under the number, a short line in smaller bold type: "릴스 좋아요, 사진 여러 장 대비"
- At the very bottom, one small line of source text: "인스타그램 게시물 96건"
```

## card-4

- 인사이트: ⑤ 12월 저점 → 1월 집중 (청약 관심도 최근 3개월 -19.9%)
- 제목 "지금 모으고 1월에" · 숫자 "-19.9%" · 설명 "최근 3개월 청약 관심도" · 출처 "구글 트렌드 51주"

```text
Scene: a huge desk calendar in the middle of the frame with a page flipping over mid-air, the left side calm in cool blue tones and the right side bursting with bright light and confetti. Show the months only as the numerals "12" on the falling page and "1" on the new page. A family with a small child reaches up joyfully toward a glowing golden key floating above the new page.

Style (identical across a 4-card series): bright, polished 3D illustration, soft clay-like rendering with glossy highlights, cinematic depth and strong perspective, dynamic diagonal composition, motion and energy frozen at its peak moment. Lighting and color: a luminous gradient of light from deep teal #2E6B5E to sky blue #3A8FB7, with warm white rim light; clean, airy, optimistic mood. Characters are fictional, friendly stylized Korean people (not real persons).

Layout: vertical 2:3 card-news poster. The illustrated scene must fill at least 60% of the canvas and be rich in detail; text sits in clean areas at the top and bottom without covering the main action.
Text rendering (very important): render ONLY the exact Korean text given in quotes below, spelled exactly character by character, in a bold, clean, modern Korean sans-serif typeface, high contrast and perfectly legible. Do not add any other words, letters, numbers, captions, watermarks or UI text anywhere in the image.
Do not include any real apartment complex names, construction company logos, real people, or brand logos/names.
Exact text to render (and nothing else):
- At the top, large bold headline on one line: "지금 모으고 1월에"
- A very large, eye-catching number: "-19.9%"
- Directly under the number, a short line in smaller bold type: "최근 3개월 청약 관심도"
- At the very bottom, one small line of source text: "구글 트렌드 51주"
```

## 생성 기록

| 시각 (UTC) | 카드 | 결과 |
|---|---|---|
| 2026-12-21 10:52:51 | card-1 | 생성 · 저장 |
| 2026-12-21 10:52:51 | card-2 | 생성 · 저장 |
| 2026-12-21 10:52:51 | card-3 | 생성 · 저장 |
| 2026-12-21 10:52:51 | card-4 | 생성 · 저장 |
| — | card-2 | 검수: 설명 줄의 두 번째 "댓글"이 "댓굴"로 그려짐 → 재생성 1회차 |
| 2026-12-21 10:53:29 | card-2 | 생성 · 저장 |
| — | card-1~4 | 최종 검수: 4장 모두 지정한 글자와 일치 (card-2는 재생성 1회차에서 통과) |
