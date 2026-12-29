# LearnScope

LearnScope는 다양한 분야의 개념과 작동 원리를 눈으로 살펴보고 본문에서 직접 실험하며 필요하면 외부 AI와 함께 탐구하는 로컬 우선 학습 플랫폼이다. 객체 사이의 의존 방향을 바꾸면 어떤 코드가 영향을 받을까? 행렬을 곱하는 순서를 바꾸면 점은 어디에 도착할까? 두 질문 모두 장면을 직접 바꾸고 전후를 대조하며 풀어 간다.

## 설치와 실행

Ubuntu 22.04 데스크톱에서 Node.js 24와 npm 11을 사용한다. nvm 사용자는 저장소에서 `nvm install`로 [.nvmrc](.nvmrc)의 버전을 선택할 수 있다.

```sh
npm ci
npm run dev
```

첫 설치에는 npm 레지스트리와 Electron 바이너리 다운로드 또는 캐시가 필요하다. 개발 모드는 127.0.0.1의 Vite 서버와 앱을 함께 시작한다. 화면 변경 시 새로고침하고 main 변경 시 앱을 재시작한다. 별도 환경 변수나 Python, 계정, AI 연결은 필요 없다.

## 수학 콘텐츠 작성

수학 단원은 [수학 공용 형식](docs/designs/mld/content.md#수학-공용-형식)을 따른다. 개념 중심 목차, 본문 속 Q, 실험과 수학사, 핵심 의미의 작성 기준과 미분 예시를 확인할 수 있다.

## 강화학습 실습

홈에서 **강화학습 → Grid World와 Q-Learning**을 연다. 1부는 이동과 리턴, 2부는 벨만 방정식과 시간차 학습, 3부는 아홉 가지 비교 실험이다. [단원 원본](content/grid/unit.yaml)과 [활동 계약](docs/designs/mld/activity.md#grid-world의-한-행동)을 함께 볼 수 있다.

1. **한 행동**으로 출발 칸과 도착 칸, 점수를 읽는다. 좌표는 위에서부터 행, 왼쪽부터 열을 1부터 센다. 목표 +10과 위험 −10에서 끝나고 벽과 경계에서는 제자리에 머물며 일반 이동과 같은 −0.1을 받는다. 100걸음에서 끊긴 경우 종료 칸이 아니면 다음 최대값을 계속 쓴다.
2. **원리 관찰**에서 **계산 단계**를 열 번 누른다. 3에서 추첨, 6에서 다음 최대값, 9에서 갱신, 10에서 최대 방향의 변화를 본다. 상태 버튼이나 표의 숫자를 선택하면 해당 칸과 값이 연결된다. 재생은 계산별 또는 행동별로 한 에피소드 끝까지 진행한다.
3. **자유 실험**에서 기본값으로 초기화하고 300회 고속 학습 후 **A로 저장**한다. γ만 0으로 바꾸고 **설정 적용 · 새로 시작** 후 300회를 다시 실행한다. 지표에서 보상과 성공률을 선택해 최근 20회 평균과 회차별 값을 비교한다. 탐험을 끄려면 초기 ε와 최소 ε를 함께 0으로 둔다. 같은 시드는 같은 조건에서 결과를 재현한다. 조건이 바뀌면 방문 순서도 달라질 수 있다.
4. **정책 평가**를 누른 뒤 한 에피소드를 실행한다. 탐험과 학습을 멈춘 별도 경로다. **학습 복귀**로 원래 표와 난수 위치를 이어간다. 평가는 복귀 전에 A로 남길 수 있다. A는 한 개이고 새로 저장하면 교체된다.
5. 격자 편집에서 도구를 고르고 칸을 누른다. 출발·목표는 다른 칸으로 옮긴다. 편집 후 **선택**으로 돌아온다. 기본은 초기화이며, **Q 유지 편집**을 먼저 켜면 이전 표로 바뀐 환경에 적응하는 과정을 볼 수 있다. 크기와 보상 등 설정 적용은 항상 새 학습이다.
6. **외부 AI에 질문할 학습 맥락**을 펼쳐 자료를 확인하고 **맥락 복사**로 질문에 붙여 넣는다. 예를 들어 “이 칸에서 오차가 음수인 이유를 알려 줘”라고 묻는다. 앱이 자동 전송하지 않는다.

## 첫 학습 단원

홈에서 **선형대수**를 시작한다. 8개 Part, 50개 절을 따라 벡터와 좌표계 → 행렬의 정의와 구조 → 선형성과 선형결합 → 내적과 행렬-벡터 곱 → 기저와 선형변환 → 평면의 기하학적 변환 → 행렬 곱셈과 선형변환의 합성 → 응용 순으로 학습한다. 이미지의 기하 경로는 8.2 축척 보정부터 시작한다. 이전 판본의 기록은 해당 학습 경로의 이전 판본 카드에서 이어 본다. 완료 표시는 직접 남긴다.

각 절에서는 개념이나 사례를 읽다가 Q에서 잠시 멈추고 결과를 예측해 본다. 절 끝에서 핵심 의미를 확인한다. 1.1 벡터의 정의에서 P를 (2, 1)에 놓고 **같은 변위**과 **같은 목적지**를 번갈아 선택해 두 차의 도착점을 비교한다. 1.2에서 **예제 경로**를 선택하면 변위 (−2, 3)의 크기와 두 경로의 이동 거리를 비교할 수 있다.

**수학사 · 벡터는 누가 왜 만들었을까?** 를 펼치면 방향을 가진 선분부터 물리학의 벡터 계산까지 읽을 수 있다. [수학사 보충 자료](content/transform/history.yaml)는 관련 절 8곳에 있으며 참고 자료의 주소를 복사해 원문을 찾을 수 있다.

2.1에서 과일의 가격과 무게를 표로 정리하고 같은 배열 방식을 세 벡터에 적용한다. 2.2에서 행과 열을 선택해 성분과 화살표를 비교한다. 2.4에서 행벡터와 열벡터를 구분한다. 3.2에서 (a, b)를 (1, 1)에서 (2, 2)로 바꾸고 두 규칙의 결과를 비교한다. 3.3~3.6에서 계수를 조절해 같은 방향과 서로 다른 방향의 벡터가 만드는 범위를 확인한다.

4.1에서 상품 표의 가격과 수량을 짝지어 내적을 계산한다. 4.4~4.6에서 **상품 표**를 선택하고 가격과 수량을 따로 바꿔 본다. 7.1에서 **가로 확대 후 회전**을 선택하면 다음 실험의 기본 조건으로 돌아간다. 아래 화면 자료에는 이전 판본의 목차가 포함되어 있다.

1. [개념 학습](docs/designs/prd/screens/desktop-read.png)에서 점 P를 끈다. 빈 곳을 끌면 시점이 움직인다. 원리 관찰로 전환하고 처음부터 재생한다.
2. 계산 1~8은 합성 행렬, 9~16은 점에 대한 두 번의 변환이다. 계산 4에서 [인수 복사](docs/designs/prd/screens/desktop-copy.png) → [곱 계산](docs/designs/prd/screens/desktop-product.png) → [합 기록](docs/designs/prd/screens/desktop-write.png)을 살펴본다. 세 장은 패키지에서 0.5배속으로 재생하며 찍었다. 실행 코드를 열어 같은 줄의 다른 회차로 이동한다. [계산 14의 연출 반복](docs/designs/prd/screens/desktop-loop.png)에서는 실제 합이 −1일 때 표시값이 0에서 −1로 바뀌는 과정을 확인할 수 있다.
3. 자유 실험에서 초기 조건과 끝을 선택하고 **A 고정 · 비교 시작** 후 순서를 교환한다. [나란히 보기](docs/designs/prd/screens/desktop-compare.png)에서 RS는 (2, 1)을 거쳐 (−1, 2), SR은 (−1, 1)을 거쳐 (−2, 1)에 닿는다. [균일 확대](docs/designs/prd/screens/desktop-review.png)도 비교해 본다.
4. 실험 저장은 현재 경로의 저장본 한 개를 교체한다. 저장본 열기는 기록을 재생하며 재계산은 새 실행을 만든다. 메모·응답·북마크·비교와 현재 위치는 로컬에 자동 저장한다. 재시작하면 홈에서 이어본다. 저장 실패 시 원인을 확인하고 재시도할 수 있다. 다른 창에서 같은 항목을 바꿨을 때는 내 변경으로 다시 저장할지 결정한다. [기록 이전과 충돌 처리](docs/designs/hld/data.md)를 참고한다.

[작성 방법](docs/designs/mld/content.md)과 [장면 연결](docs/designs/mld/activity.md)을 참고해 content 아래 파일을 수정한다. YAML과 Markdown은 앱에 함께 빌드한다. 별도 저작기와 외부 AI 연결은 후속 범위다.

![Ubuntu용 패키지에서 실행한 행렬 변환 화면](docs/designs/prd/screens/desktop.png)

### 개발과 검증

- Linux는 로그인한 그래픽 세션과 GTK 3, NSS, ALSA, GBM, 한글 글꼴이 필요하다. Ubuntu 22.04에서 빠진 경우 `sudo apt install libgtk-3-0 libnss3 libasound2 libgbm1 fonts-noto-cjk`로 설치한다. 전역 npm 도구는 필요 없다.
- `npm run typecheck`는 TypeScript, `npm run check`는 Biome 검사, `npm run format`은 포맷을 적용한다.
- `npm run test:unit`은 화면 없이 계산, 재생 경계, 기록 병합과 SQLite 이전을 검사한다. `npm test`는 단위 검사 후 빌드하고 임시 프로필로 실제 창을 열어 오프라인 새로고침, 재생 중간 장면과 입력·비교, 늦은 응답 무시, 저장 후 재시작을 검사한다. `npm run test:desktop`은 기존 빌드를 사용한다.
- `npm run build` 후 `npm start`로 out의 프로덕션 빌드를 연다. 개발 모드 사용 후에는 다시 빌드한다.
- `npm run package`는 다시 빌드하고 현재 플랫폼의 release 하위 실행 폴더를 교체한다. 최초 패키징에도 Electron 다운로드가 필요할 수 있다. Linux x64에서는 폴더 전체를 유지하고 `./release/LearnScope-linux-x64/LearnScope`를 실행한다. 개발 서버나 네트워크가 필요 없다. Windows x64에서는 같은 npm 명령으로 LearnScope-win32-x64 아래 LearnScope.exe를 만드는 구성이며 검증 전이다.

패키지 검사와 선택적 화면 저장은 Linux에서 다음과 같이 실행한다.

```sh
LEARNSCOPE_BINARY="$PWD/release/LearnScope-linux-x64/LearnScope" SHOT=/tmp/learnscope.png npm run test:desktop
```

SHOT은 지정한 파일과 같은 이름에 단계별 접미사를 붙인 이미지도 저장한다. 실제 창에서 한글·수식 글꼴, 고배율에서의 드래그와 키보드 초점, 연출 속도와 읽기 편안함도 확인한다.

계산 없는 자료는 단위 검사에 포함된다. 실제 표시까지 확인하려면 [의존성 역전 폴더](docs/designs/mld/examples/inversion/)를 content 아래에 임시 복사해 빌드하고 `CHECK_STATIC=1 npm run test:desktop`을 실행한다. 검토 뒤 임시 복사본을 옮기고 다시 빌드한다.

## 설계 찾기

4단계는 [기술 결정과 검증](docs/designs/prd/tech-analysis.md), [시스템 개요](docs/designs/hld/system-overview.md), [구현 모듈과 실행 경계](docs/designs/mld/desktop.md) 순으로 읽는다. ArchScope에서 `mld.desktop`의 implements를 따라 논리 책임을 찾을 수 있다.

| 질문 | 읽을 문서 |
|---|---|
| 누가 무엇을 배우며 어디까지 먼저 만드는가? | [제품 정의와 로드맵](docs/designs/prd/definition.md) · [요구사항과 수락 기준](docs/designs/prd/capability.md) |
| 학습자와 저작자는 어떤 화면을 오가는가? | [학습 흐름과 화면·스토리보드](docs/designs/prd/use-case.md) |
| 선택·재생·비교는 어떻게 조작하고 표시하는가? | [작업 공간과 시각 디자인](docs/designs/prd/workspace.md) |
| 어떤 모듈이 어떤 정보를 결정하는가? | [구성과 의존성](docs/designs/hld/components.md) · [콘텐츠와 기록](docs/designs/hld/data.md) |
| 장면은 어떻게 바뀌고 외부 AI가 무엇을 조회하고 조작하는가? | [시각화와 실행](docs/designs/hld/runtime.md) · [MCP 연동](docs/designs/hld/ai.md) |
| 같은 개념과 단원을 여러 과정에서 어떻게 쓰는가? | [콘텐츠 모델과 파일 구성](docs/designs/mld/content.md) · [목록 예시](content/catalog.yaml) |
| 계산과 연출을 어떻게 연결하는가? | [활동 계약과 사례](docs/designs/mld/activity.md) · [행렬 원본](content/transform/unit.yaml) · [의존성 역전 원본](docs/designs/mld/examples/inversion/unit.yaml) |
| 사람과 외부 AI가 어떻게 함께 고치는가? | [저작·검증·판본 관리](docs/designs/mld/authoring.md) |
| 원하는 연출 중간으로 어떻게 돌아가는가? | [장면과 실행의 연결](docs/designs/mld/engine.md) · [재생·분기·복원](docs/designs/mld/playback.md) · [엔진 기술 비교와 검증](docs/designs/prd/engine-tech.md) |
| 어떤 기술을 언제 도입하는가? | [기술 비교](docs/designs/prd/tech-analysis.md) |

일반 Markdown과 Mermaid로 읽거나 ArchScope에서 저장소를 열어 `hld.overview`부터 문서 참조를 따라간다. 예를 들어 `execution`의 정의에서 실행 흐름과 데이터 흐름을 찾아 같은 계산이 어디서 생성되고 저장되는지 대조할 수 있다. 운영 기준은 [운영 정책](docs/policies/governance.md)에서 찾는다.

1단계는 `prd.ux`에서 시작한다. `ux.learn`으로 화면 이동을 살피고 `prd.workspace`에서 조작별 FR을 확인한 뒤 `hld.runtime`과 `hld.data`에서 실행과 복귀 근거를 찾는다. 화면 그림은 해당 문단에 연결된 정적 SVG다.

2단계는 `mld.content`의 `content.model`에서 시작한다. `mld.activity`의 `activity.flow`는 입력과 관측의 이동을, `mld.authoring`의 `author.flow`는 초안에서 발행까지의 호출을 보여 준다. 5단계의 실행 원본은 content에 있고 의존성 역전은 설계 예시로 남겨 둔다.

3단계는 `hld.components`의 `structure.logical`에서 시작한다. `mld.engine`에서 장면과 수식의 대응을, `mld.playback`에서 실행과 연출 시간을 확인한다. `mld.activity`의 행렬 사례를 따라가며 `hld.ai`의 공유 결과와 `prd.engine-tech`의 검증 범위를 대조할 수 있다.
