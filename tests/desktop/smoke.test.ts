import assert from "node:assert/strict";
import { readKnowledge } from "../../src/core/knowledge.ts";
import { files } from "../content.ts";
import { desktop } from "./app.ts";

desktop("오프라인 홈에서 행렬과 강화학습을 연다", async ({ page, open, click, section }) => {
  await page.reload();
  await open("수학 / 선형대수");
  await page.locator("svg.plane").first().waitFor();
  await click("LearnScope");
  await open("AI / 강화학습");
  await section("interaction");
  await page.keyboard.press("ArrowRight");
  assert.deepEqual(await page.locator(".scoreboard b").allInnerTexts(), ["1회", "0점"]);
});

desktop(
  "종이로 시작하고 학습 중 고른 야간 테마를 다음 실행에도 유지한다",
  async ({ page, open }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    const toggle = page.getByRole("switch", { name: "야간 모드" });
    const card = page.locator(".atlas").first();
    assert.equal(
      await card.evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgb(250, 247, 239)",
    );
    await open("수학 / 선형대수");
    await toggle.click();
    assert.equal(await toggle.isChecked(), true);
    await page.getByRole("button", { name: "LearnScope" }).click();
    assert.equal(
      await card.evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgb(25, 46, 68)",
    );
  },
  async ({ page }) => {
    const toggle = page.getByRole("switch", { name: "야간 모드" });
    assert.equal(await toggle.isChecked(), true);
    await toggle.click();
    assert.equal(await toggle.isChecked(), false);
    assert.equal(
      await page.locator("html").evaluate((el) => getComputedStyle(el).colorScheme),
      "light",
    );
  },
);

desktop(
  "로드맵의 연결 과목과 검색, 최근 열람 순서와 복귀",
  async ({ page, click, shot }) => {
    assert.equal(await page.locator(".gallery").count(), 0);
    const initialMap = await page.locator(".atlas").innerText();
    await click("수학");
    await click("연결 과목 · 컴퓨터 비전 / 이미지의 기하 →");
    await page.clock.setFixedTime(new Date(2025, 0, 2, 12));
    await click("학습 시작 →");
    await page.getByRole("heading", { name: "컴퓨터 비전과 축척 보정", exact: true }).waitFor();
    await click("LearnScope");
    const search = page.getByRole("searchbox");
    await search.fill("없는검색어");
    await page.getByText("검색 결과가 없습니다.").waitFor();
    await page.clock.setFixedTime(new Date(2025, 0, 3, 12));
    await search.fill("Q-Learning");
    assert.equal(
      await page.locator(".results button").filter({ hasText: "표 기반 Q-Learning" }).count(),
      0,
    );
    await page.locator(".results button").first().click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /표 기반 Q-Learning/ })
      .click();
    await click("LearnScope");
    await click("수학");
    await page.clock.setFixedTime(new Date(2025, 0, 4, 12));
    await click("전체 절 보기");
    await page.locator(".topic").first().click();
    await click("LearnScope");
    // ‘최근접 이웃법’ 등 지식명은 그대로 두고 방문 전후의 지도 표시를 비교한다.
    assert.equal(await page.locator(".atlas").innerText(), initialMap);
    assert.doesNotMatch(
      await page.locator("main").innerText(),
      /지식 로드맵|최근 열람한 학습|최근 학습 이어보기/,
    );
    assert.deepEqual(await page.locator(".gallery time").allTextContents(), [
      "2025년 1월 4일 열람",
      "2025년 1월 3일 열람",
      "2025년 1월 2일 열람",
    ]);
    await shot("-gallery");
    await page.clock.setFixedTime(new Date(2025, 0, 5, 12));
    await page.locator(".gallery button").last().click();
    await page.getByRole("heading", { name: "컴퓨터 비전과 축척 보정", exact: true }).waitFor();
  },
  async ({ page, shot }) => {
    assert.equal(await page.locator(".gallery time").first().innerText(), "2025년 1월 5일 열람");
    assert.deepEqual(await page.locator(".gallery strong").allInnerTexts(), [
      "이미지의 기하",
      "선형대수",
      "강화학습",
    ]);
    await page.setViewportSize({ width: 760, height: 700 });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
    );
    await shot("-narrow");
  },
);

desktop("전 분야 지도 확대와 이동, 전체 화면에서 과목 진입", async ({ page, click, shot }) => {
  const search = page.locator(".scope").getByRole("searchbox", { name: "지식 검색" });
  const field = page.getByLabel("분야 선택");
  const results = page.getByRole("region", { name: "지식 검색 결과" });
  const before = await page.locator(".map-window").boundingBox();
  const input = await search.boundingBox();
  const filter = await field.boundingBox();
  assert.ok(
    input && filter && input.x > filter.x + filter.width && Math.abs(input.y - filter.y) < 4,
  );
  await search.fill("제어");
  await results.waitFor();
  assert.deepEqual(await page.locator(".map-window").boundingBox(), before);
  await shot("-dropdown");
  await page.keyboard.press("Escape");
  await results.waitFor({ state: "hidden" });
  await search.fill("기하");
  await field.focus();
  await results.waitFor({ state: "hidden" });
  await shot("-atlas");
  const map = page.locator(".map-window");
  const { nodes } = readKnowledge(files, []);
  assert.equal(await map.locator(".map-subject").count(), Object.keys(nodes).length);
  await map.getByRole("button", { name: "미분기하학", exact: true }).waitFor();
  const paths = map.locator("path[data-from]");
  assert.equal(
    await paths.evaluateAll(
      (lines) =>
        new Set(
          lines.map((l) =>
            [
              l.getAttribute("stroke"),
              l.getAttribute("stroke-width"),
              l.getAttribute("stroke-dasharray"),
            ].join(),
          ),
        ).size,
    ),
    1,
  );
  await map.getByRole("button", { name: "해석기하학", exact: true }).focus();
  assert.equal(
    await map.locator('[data-from="기하학"][data-to="해석기하학"]').getAttribute("stroke"),
    "var(--prior)",
  );
  assert.equal(
    await map.locator('[data-from="해석기하학"][data-to="미분기하학"]').getAttribute("stroke"),
    "var(--contrast)",
  );
  await shot("-branch");
  await page.getByRole("searchbox").focus();
  const geo = map.getByRole("button", { name: "기하학", exact: true });
  const analytic = map.getByRole("button", { name: "해석기하학", exact: true });
  const differential = map.getByRole("button", { name: "미분기하학", exact: true });
  const xs = await Promise.all(
    [geo, analytic, differential].map(async (node) => (await node.boundingBox())?.x ?? -1),
  );
  assert.ok(xs[0] < xs[1] && xs[1] < xs[2]);
  const start = await map.locator(".field-axis").boundingBox();
  await map.locator(".flow-axis").getByText("분야", { exact: true }).waitFor();
  await map.locator(".flow-axis").getByText("흐름 1", { exact: true }).waitFor();
  await map.evaluate((el) => (el.scrollLeft = el.scrollWidth / 2));
  assert.ok(await map.evaluate((el) => el.scrollLeft > 0));
  assert.equal((await map.locator(".field-axis").boundingBox())?.x, start?.x);
  await shot("-middle");
  await map.evaluate((el) => (el.scrollLeft = el.scrollWidth));
  await shot("-modern");
  await click("지도 초기화");
  await map.hover();
  const zoom = page.getByRole("button", { name: "지도 초기화" });
  await page.mouse.wheel(0, 160);
  await page.waitForFunction(() => (document.querySelector(".map-window")?.scrollTop ?? 0) > 0);
  await page.mouse.wheel(0, -300);
  await page.waitForFunction(() => document.querySelector(".map-window")?.scrollTop === 0);
  assert.equal(await zoom.innerText(), "100%");
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -300);
  await page.keyboard.up("Control");
  await page.waitForFunction(() => (document.querySelector(".map-window")?.scrollLeft ?? 0) > 0);
  const enlarged = await zoom.innerText();
  assert.notEqual(enlarged, "100%");
  const scrolled = await map.evaluate((el) => el.scrollTop);
  await page.mouse.wheel(0, 100);
  await page.waitForFunction(
    (y) => (document.querySelector(".map-window")?.scrollTop ?? 0) > y,
    scrolled,
  );
  assert.equal(await zoom.innerText(), enlarged);
  const left = await map.evaluate((el) => el.scrollLeft);
  const drag = await map.evaluate((el) => {
    const bounds = el.getBoundingClientRect();
    for (let x = bounds.right - 40; x > bounds.left; x -= 20) {
      const y = bounds.top + 120;
      if (document.elementFromPoint(x, y)?.closest(".field-band")) return { x, y };
    }
  });
  assert.ok(drag);
  await page.mouse.move(drag.x, drag.y);
  await page.mouse.down();
  await page.mouse.move(drag.x - 50, drag.y, { steps: 5 });
  await page.mouse.up();
  assert.ok((await map.evaluate((el) => el.scrollLeft)) > left);
  await click("확대");
  const lessonLabel = "Q-Learning 학습 · 표 기반 Q-Learning";
  await map.getByRole("button", { name: lessonLabel, exact: true }).waitFor();
  const axis = map.locator(".flow-axis");
  const top = (await axis.boundingBox())?.y;
  await map.evaluate((el) => (el.scrollTop = el.scrollHeight));
  assert.ok(await map.evaluate((el) => el.scrollTop > 0));
  assert.equal((await axis.boundingBox())?.y, top);
  await shot("-zoom");
  await click("지도 초기화");
  assert.equal(await map.evaluate((el) => el.scrollLeft), 0);
  await click("축소");
  const reduced = Number.parseInt(await zoom.innerText(), 10);
  assert.ok(reduced < 100);
  await map.hover();
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, 600);
  await page.keyboard.up("Control");
  await page.waitForFunction(
    (before) =>
      Number.parseInt(document.querySelector('[aria-label="지도 초기화"]')?.textContent ?? "", 10) <
      before,
    reduced,
  );
  await shot("-reduced");
  await map.getByRole("button", { name: "기하학", exact: true }).click();
  await page.getByRole("dialog").getByRole("heading", { name: "기하학", exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await click("지도 초기화");
  assert.equal(await zoom.innerText(), "100%");
  await click("전체 화면");
  await page.getByRole("button", { name: "전체 화면 종료" }).waitFor();
  await search.fill("제어");
  await results.getByRole("button").first().focus();
  await page.keyboard.press("Escape");
  await results.waitFor({ state: "hidden" });
  await click("AI");
  await page.getByRole("heading", { name: "강화학습", exact: true }).waitFor();
  await click("← 전체 지도");
  await page.getByRole("button", { name: "수학", exact: true }).waitFor();
  for (let step = 0; step < 3; step++) await click("확대");
  await click(lessonLabel);
  await page.getByRole("heading", { name: "표 기반 Q-Learning", exact: true }).waitFor();
});

desktop(
  "준비 중인 과목도 검색과 관계 탐색을 지원하고 공통 자료로 이동한다",
  async ({ page, click, shot }) => {
    const nodes = page.locator(".map-subject");
    await click("전체 과목");
    const knowledge = readKnowledge(files, []);
    const courses = Object.entries(knowledge.nodes).filter(([, n]) => n.kind === "subject");
    assert.equal(await page.getByRole("button", { name: "대표 과목", exact: true }).count(), 0);
    assert.equal(await nodes.filter({ hasText: "사영기하학" }).count(), 0);
    assert.equal(
      await nodes.evaluateAll(
        (items) => new Set(items.map((item) => getComputedStyle(item).backgroundColor)).size,
      ),
      1,
    );
    const names = async (side: string) =>
      page
        .locator(`[data-relation="${side}"]`)
        .evaluateAll((items) => items.map((i) => i.getAttribute("aria-label")));
    const lines = page.locator(".atlas path[data-from]");
    const count = await lines.count();
    const connections = knowledge.links.filter(
      (l) =>
        l.kind !== "related" &&
        l.kind !== "parents" &&
        knowledge.nodes[l.from].kind === "subject" &&
        knowledge.nodes[l.to].kind === "subject",
    );
    assert.equal(count, new Set(connections.map((l) => `${l.from}/${l.to}`)).size);
    await page.getByRole("button", { name: "강화학습", exact: true }).hover();
    assert.equal(await lines.count(), count);
    for (const name of ["선형대수", "최적화", "확률론"])
      assert.ok((await names("before")).includes(name));
    assert.ok((await names("after")).includes("로봇 지능"));
    await shot("-focus");
    await page.getByRole("button", { name: "강화학습", exact: true }).click();
    const flow = page.locator(".learning-flow");
    await flow.getByRole("heading", { name: "강화학습", exact: true }).waitFor();
    await flow.getByRole("button", { name: "최적화" }).waitFor();
    await flow.getByRole("button", { name: "로봇 지능" }).waitFor();
    await page.locator(".milestone strong").filter({ hasText: "대표 사건" }).waitFor();
    await shot("-rl");
    await page.keyboard.press("Escape");
    await flow.waitFor({ state: "detached" });
    await page.keyboard.press("Tab");
    await page.locator(".map-subject:focus[data-relation=current]").waitFor();
    await page.getByRole("button", { name: "생성형 AI", exact: true }).focus();
    await page.locator('[data-relation="before"]').filter({ hasText: "딥러닝" }).waitFor();
    await page.getByRole("searchbox").focus();
    await page.mouse.move(0, 0);
    await shot("-all");
    await page.setViewportSize({ width: 760, height: 700 });
    await click("세부 지식");
    await nodes.filter({ hasText: "사영기하학" }).waitFor();
    assert.equal(
      await nodes.evaluateAll((items) => {
        const boxes = items.map((node) => node.getBoundingClientRect());
        return boxes.some((a, i) =>
          boxes
            .slice(i + 1)
            .some(
              (b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top,
            ),
        );
      }),
      false,
    );
    await shot("-all-narrow");
    await page.setViewportSize({ width: 520, height: 700 });
    await page.getByRole("searchbox").fill("제어");
    const dropdown = page.getByRole("region", { name: "지식 검색 결과" });
    const rect = await dropdown.boundingBox();
    assert.ok(rect && rect.x >= 0 && rect.x + rect.width <= 520);
    await shot("-search-narrow");
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 1340, height: 920 });
    await click("전체 과목");
    assert.deepEqual(
      new Set(
        await nodes.evaluateAll((items) => items.map((item) => item.getAttribute("aria-label"))),
      ),
      new Set(courses.map(([, n]) => n.name)),
    );
    const slam = page.getByRole("button", { name: "SLAM", exact: true });
    await slam.hover();
    await page.locator('[data-to="SLAM"]').first().waitFor();
    await shot("-linked");
    await slam.click();
    const info = page.getByRole("dialog");
    await info.getByText("학습 콘텐츠 준비 예정").waitFor();
    assert.equal(await info.locator(".primary").count(), 0);
    await shot("-subject");
    await info.getByRole("button", { name: "선형대수" }).click();
    await info.getByText("공통 학습 자료").waitFor();
    await info.getByRole("button", { name: "이미지의 기하" }).click();
    await click("과목 로드맵 보기 →");
    await page.getByRole("heading", { name: "이미지의 기하", exact: true }).waitFor();
    await page.getByRole("searchbox").fill("미분방정식");
    await page.locator(".results button").first().click();
    await info.getByRole("heading", { name: "미분방정식", exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await info.waitFor({ state: "hidden" });
    assert.equal(await page.locator(".gallery").count(), 0);
  },
);

desktop("세부 항목은 상위 과목과 시대별 사례를 공유한다", async ({ page, click, shot }) => {
  await click("기하학");
  const info = page.getByRole("dialog");
  await info
    .locator(".history-list")
    .getByRole("button", { name: /해석기하학/ })
    .click();
  await info.locator(".center-subject").getByText("해석기하학", { exact: true }).waitFor();
  await info.getByRole("button", { name: /리만 기하학/ }).click();
  await info.locator(".center-subject").getByText("리만 기하학", { exact: true }).waitFor();
  await shot("-geometry");
  await info.getByRole("button", { name: /사영기하학/ }).click();
  await info.getByRole("button", { name: "신경 복사장" }).click();
  await info.getByRole("heading", { name: "3D 비전", exact: true }).waitFor();
  await click("닫기");
  await click("전체 과목");
  await page.getByRole("searchbox").fill("시간차 학습");
  await page.locator(".results button").filter({ hasText: "강화학습" }).first().click();
  await info.locator(".center-subject").getByText("시간차 학습", { exact: true }).waitFor();
  await info.getByRole("button", { name: "과목 로드맵 보기 →" }).click();
  await page.getByRole("heading", { name: "강화학습", exact: true }).waitFor();
  assert.equal(await page.locator(".gallery").count(), 0);
});

desktop("공유 개념에서 원하는 경로의 절을 열고 해당 경로에만 기록한다", async ({ page, click }) => {
  await page.getByRole("searchbox").fill("내적");
  await page.locator(".results button").first().click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("button", { name: /선형대수 · .*→/ })
    .first()
    .waitFor();
  await dialog
    .getByRole("button", { name: /이미지의 기하 · .*→/ })
    .first()
    .click();
  await page.locator("article").waitFor();
  assert.match(await page.locator(".body h1").first().innerText(), /내적/);
  await click("LearnScope");
  assert.deepEqual(await page.locator(".gallery strong").allTextContents(), ["이미지의 기하"]);
});

desktop(
  "영역과 분야로 공유 과목을 찾고 범위 밖의 구현 관계와 영문 검색으로 이동한다",
  async ({ page, shot }) => {
    const area = page.getByLabel("학문 영역", { exact: true });
    const field = page.getByLabel("분야 선택");
    await area.selectOption("science");
    await field.selectOption("stats");
    const list = page.locator(".subject-list");
    await list.getByRole("button", { name: "확률론", exact: true }).click();
    const dialog = page.getByRole("dialog");
    const membership = await dialog.locator(".row > small").first().innerText();
    for (const label of ["수학", "통계학", "확률론"]) assert.ok(membership.includes(label));
    await page.keyboard.press("Escape");
    await area.selectOption("intelligent");
    await field.selectOption("robotics");
    await list.getByText("상태 추정", { exact: true }).waitFor();
    await shot("-robotics");
    const search = page.getByRole("searchbox");
    for (const [query, title] of [
      ["digital signal processing", "디지털 신호처리"],
      ["경로 계획", "모션 플래닝"],
      ["RRT", "무작위 탐색 트리"],
    ]) {
      await search.fill(query);
      await page.locator(".results button").first().click();
      assert.ok((await dialog.innerText()).includes(title));
      if (query !== "RRT") await page.keyboard.press("Escape");
    }
    await dialog
      .locator(".other-links")
      .filter({ hasText: "구현체·도구" })
      .getByRole("button", { name: "OMPL", exact: true })
      .click();
    await dialog.getByText(/Open Motion Planning Library/).waitFor();
    await dialog
      .locator(".other-links")
      .filter({ hasText: "이 지식에 기반한 항목" })
      .getByRole("button", { name: "MoveIt 2", exact: true })
      .click();
    await dialog.getByText(/로봇 조작을 위한 프레임워크/).waitFor();
  },
);

desktop("과목의 역사적 사건과 근거, 참고 자료와 검색어를 구분한다", async ({ page }) => {
  const search = page.getByRole("searchbox");
  const info = page.getByRole("dialog");
  await search.fill("자동화 설비 및 생산 시스템");
  await page.locator(".results button").first().click();
  await info.getByText(/관련 검색어.*생산 관리/).waitFor();
  await info.getByText("사건 근거", { exact: true }).first().click();
  await info.getByText("지식 참고 자료", { exact: true }).click();
  await info.getByText(/MIT 제조 시스템 입문/).waitFor();
  await page.keyboard.press("Escape");
  await search.fill("임피던스 제어");
  await page.locator(".results button").first().click();
  await info.locator(".center-subject").getByText("임피던스 제어").waitFor();
});

desktop(
  "세부 분야 열에서 공유 지식을 열고 범위 밖 검색으로 이동한다",
  async ({ page, click, shot }) => {
    const map = page.locator(".map-window");
    const row = map.getByRole("button", { name: "수학 · 기하학 세부 분야" });
    const start = await row.boundingBox();
    await map.evaluate((el) => (el.scrollLeft = el.scrollWidth / 2));
    assert.equal((await row.boundingBox())?.x, start?.x);
    await row.click();
    const group = page.getByLabel("세부 분야 선택");
    assert.equal(await group.inputValue(), "geometry");
    const points = map.locator(".map-subject");
    await points.filter({ hasText: "선형대수" }).waitFor();
    await points.filter({ hasText: "미분기하학" }).waitFor();
    assert.equal(await points.filter({ hasText: "정수론" }).count(), 0);
    await shot("-geometry-scope");
    await group.selectOption("analysis");
    await points.filter({ hasText: "미분기하학" }).click();
    const info = page.getByRole("dialog");
    const membership = await info.locator(".row > small").first().innerText();
    for (const name of ["기하학", "해석학"]) assert.ok(membership.includes(name));
    await page.keyboard.press("Escape");
    await click("전체 과목");
    await page.getByRole("searchbox").fill("정수론");
    await page.locator(".results button").first().click();
    await info.getByRole("heading", { name: "정수론", exact: true }).waitFor();
    assert.equal(await group.inputValue(), "");
    assert.equal(await page.getByLabel("분야 선택", { exact: true }).inputValue(), "algebra");
  },
);

desktop(
  "지식 상세 수식에서 해당 절로 이동하고 실습 중 상세를 닫으면 위치와 입력이 남는다",
  async ({ page, click, section, shot }) => {
    await page.getByRole("searchbox").fill("벨만 방정식");
    await page.locator(".results button").first().click();
    const dialog = page.getByRole("dialog");
    await dialog.locator(".knowledge-detail .katex").first().waitFor();
    assert.match(
      (await dialog.locator(".knowledge-detail annotation").first().textContent()) ?? "",
      /gamma.*mid/,
    );
    await shot("-bellman");
    await dialog.getByRole("button", { name: /설명 .*벨만 기대 방정식/ }).click();
    await page.getByRole("heading", { name: "벨만 기대 방정식", exact: true }).waitFor();
    await section("interaction");
    await click("메모");
    const note = page.getByLabel(/개인 메모/);
    await note.fill("다음 보상");
    await click("설명 · 보상");
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await page.keyboard.press("ArrowRight");
    const score = page.locator(".scoreboard b");
    assert.deepEqual(await score.allInnerTexts(), ["1회", "0점"]);
    await page.evaluate(() => window.scrollTo(0, 120));
    const y = await page.evaluate(() => window.scrollY);
    assert.ok(y > 0);
    await page.getByLabel("단원 지식", { exact: true }).selectOption("rl.reward");
    await dialog.getByRole("button", { name: "벨만 방정식", exact: true }).click();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.equal(await page.evaluate(() => window.scrollY), y);
    assert.equal(await note.inputValue(), "다음 보상");
    assert.deepEqual(await score.allInnerTexts(), ["1회", "0점"]);
  },
);

desktop(
  "같은 단원은 경로별로 진도를 나누고 다른 경로의 작성 내용을 조회한다",
  async ({ page, click, section }) => {
    const choose = page.getByLabel("커리큘럼 선택");
    await choose.selectOption("linear/basics/order/plane.compose@7");
    await click("학습 시작 →");
    await section("imaging");
    await click("메모");
    await page.getByLabel(/개인 메모/).fill("기준점 확인");
    await click("학습 완료 표시");
    await click("LearnScope");
    await choose.selectOption("imaging/logo/vertex/plane.compose@7");
    await click("학습 시작 →");
    await click("메모");
    assert.equal(await page.getByLabel(/개인 메모/).inputValue(), "");
    await page.getByText(/다른 경로에서 작성/).click();
    await page.getByText("기준점 확인", { exact: true }).waitFor();
    await page.getByRole("button", { name: "학습 완료 표시", exact: true }).waitFor();
  },
);
