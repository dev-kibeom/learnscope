---
design:
  id: prd.tech
  type: Product
  view: Technology Analysis
  status: active
  owner: LearnScope 프로젝트 소유자
  references: [prd.capability, hld.overview, hld.ai, mld.content, mld.authoring, prd.engine-tech]
---
# 로컬 학습 환경과 외부 연결 기술 비교

## 5단계 결정과 도입 시점

[오프라인 독립성과 추적성](capability.md)을 기준으로 아래와 같이 정했다. 뒤의 대안 비교는 선택 근거와 재검토 조건이다.

| 도입 | 기술과 역할 | 선택 근거와 부담 |
|---|---|---|
| 현재 | Electron 45, TypeScript 6, React 19·React DOM, 일반 CSS | Ubuntu 22.04 우선. Chromium과 한 언어로 호스트·UI·계산을 연결한다. Tauri의 Rust·WebView별 확인 비용을 피하는 대신 런타임을 함께 배포한다. 작은 화면은 React 상태와 CSS 변수로 충분하다. CSS Modules는 스타일 충돌이 늘 때 분리한다. Tailwind와 별도 상태 저장소는 보류한다 |
| 현재 | Node 24, npm 11, Vite 8·electron-vite 6, @electron/packager | 단일 앱의 개발 서버·호스트 감시와 번들, 현재 OS용 실행 폴더를 만든다. npm ci와 잠금 파일로 재현한다. pnpm workspace로 관리할 독립 패키지가 없다. Windows 네이티브 빌드·서명과 설치 프로그램은 별도 검증한다 |
| 현재 | SVG, KaTeX와 로컬 수식 글꼴 | 작은 좌표계의 객체·텍스트를 직접 다룬다. 한글은 시스템 글꼴이다. MathJax 등은 [표현 한계와 대안](engine-tech.md)에 따라 재검토한다 |
| 현재 | node:test, Playwright Core, Biome, @types/node·react·react-dom | 순수 함수와 실제 Electron UI를 분리해 검사한다. 브라우저 별도 설치 없이 프로세스 종료까지 확인한다. 타입 검사와 정적 분석·포맷을 나눈다 |
| 현재 | yaml, Zod, Marked | YAML 파싱과 형상·경로 진단을 분리한다. CSP에서 동적 코드를 만들지 않도록 Zod의 jitless를 사용한다. 읽기 전용 Markdown은 Marked 토큰에서 지원하는 문단·링크·강조만 React로 그리고 수식은 KaTeX로 보낸다. 원본 편집용 소스 토큰과 범용 코드 강조는 후속이다 |
| 현재 | TypeScript Web Worker, 자체 시간 평가, SQLite와 로컬 파일 | 짧은 실행 기록과 프레임을 독립적으로 탐색한다. Motion·GSAP에 계산 시계를 맡기지 않는다. 기록은 호스트의 node:sqlite를 먼저 적용해 별도 네이티브 빌드를 줄인다. Electron 내장 Node 24.24.0에서 DatabaseSync 제공을 확인했다. 실제 DB 이전·백업과 대량 저장 응답성은 도입 시 검증한다 |
| 후속 | MCP TypeScript SDK, Python 별도 프로세스, CodeMirror 6 검토 | 외부 세션 요청과 사용자 환경을 앱 시작에서 분리한다. 직접 편집이 필요할 때 원문 범위·한글 입력과 Monaco의 추가 자산 비용을 비교한다 |
| 후속 | Canvas 2D, PixiJS·Three.js | 조밀한 픽셀, 반복 도형, 3D 순으로 필요한 표시기만 시험한다. 지금은 D3의 축척·배치나 GPU 선택 인덱스를 관리할 필요가 없다 |

[ArchScope의 실제 구성](https://github.com/dev-kibeom/archscope/blob/df1a1612821f19389af9eaef3d67bf03d38a3fff/package.json)과 Node·npm, Electron/Vite, React, Biome, Playwright를 맞춰 빌드와 디버깅 경험을 공유한다. 해당 판본은 npm 실행과 별도 MCP 어댑터를 빌드하며 문서의 deb·NSIS 목표와 구분한다. [루트 내 파일 읽기와 판본 확인](https://github.com/dev-kibeom/archscope/blob/df1a1612821f19389af9eaef3d67bf03d38a3fff/src/main/files.ts), [인스턴스별 공유](https://github.com/dev-kibeom/archscope/blob/df1a1612821f19389af9eaef3d67bf03d38a3fff/src/main/bridge.ts)를 참고한다. LearnScope에는 그래프 편집·Mermaid 의존성을 옮기지 않고 계산 근거와 연출 위치를 별도로 공유한다.

현재 React·KaTeX와 Electron은 MIT, Packager는 BSD-2-Clause다. Vite가 번들 의존성 고지를 renderer/licenses.md에 만들고 Electron은 Chromium 고지를 동봉한다. 별도 복사하는 Pyodide는 MPL-2.0이며 out/practice/package.json에 판본과 원본 저장소가 있다. 외부 배포 전 Python 런타임·글꼴·콘텐츠·전이 의존성의 실제 배포 조건을 다시 확인한다.

### Ubuntu 22.04.5 x64 실측

- Node 24.16.0, npm 11.13.0에서 설치·빌드하고 Linux 실행 디렉터리는 du -sh 기준 277 MiB였다. 일반 빌드와 패키지에서 Playwright 오프라인 새로고침 후 순서 변경과 창 종료를 확인했다. [실제 패키지 화면](screens/desktop.png)에서 한글, 행렬과 좌표를 확인했다.
- 제품과 분리한 복사본에서 개발 서버의 Markdown 변경 반영을 확인했다. 760×700 창, 125% 확대에서 추가한 KaTeX 식의 R 영역을 측정하고 중심의 요소에 클릭 이벤트를 보내 SVG 도착점이 (−2,1)로 바뀌는 것을 개발·프로덕션 빌드에서 확인했다. 임의 원문이나 다중 행 조판의 검증은 아니다.
- 같은 실험에서 Float64Array 입력을 Worker로 전송해 송신 버퍼가 분리되고 (−2,1)이 돌아왔다. 개발 스택은 변환된 TS URL을 가리켰다. 임시 production sourcemap을 켜고 Worker 응답 줄의 번들 19행 28열을 Node SourceMap으로 원문 5행 32열에 대응시켰다. 현재 앱에는 이 실험 코드와 맵이 없다. 실제 사건별 소스 연결과 패키지에서의 복원은 MVP에서 확인한다.
- [이전 시간 평가 실험](engine-tech.md)을 재사용한다. 프레임 성능, 대규모 배열, 장시간 실행, 복합 수식, Windows, Tauri 비교, SQLite 저장, 실제 MCP와 Python 연동은 이번 측정에 포함하지 않았다.

## 첫 단원을 만드는 비용

| 선택지 | 얻는 것과 유지 비용 | 권고 |
|---|---|---|
| [Electron](https://www.electronjs.org/docs/latest/tutorial/process-model) | Chromium과 메인·렌더러 구조로 렌더링 환경을 맞추기 쉽다. 런타임 배포와 업데이트, 프로세스 간 API 관리 부담이 있다 | ArchScope의 데스크톱 구성 경험을 활용할 초기 셸로 채택 |
| [Tauri](https://v2.tauri.app/concept/architecture/) | 시스템 WebView를 활용해 번들 부담을 줄일 여지가 있다. Rust 경계와 OS별 수식·그래픽 검증 비용이 있다 | 설치 크기와 유휴 자원 차이가 유의미하면 우선순위 상향 |
| React + TypeScript / 직접 DOM | 패널과 선택 상태를 조합하고 계산 이벤트 타입을 공유하기 좋다. 매 프레임 컴포넌트 전체를 갱신하면 비용이 커진다. 단일 장면은 직접 DOM이 단순하다 | React는 화면 구성, TypeScript는 세션과 계산, 고빈도 그리기는 전용 표시기에 둔다 |
| [시각화·수식·연출](engine-tech.md) | 표시 기술의 비용과 검증 근거는 엔진 비교에서 관리한다 | 첫 단원은 SVG와 KaTeX를 쓴다 |
| 코드 표시 | 편집기는 워커와 언어 자산 배포가 추가된다 | 읽기 전용 강조로 시작하고 실제 편집 수요가 생기면 Monaco 비교 |
| [SQLite](https://www.sqlite.org/whentouse.html) / 파일 | 진도·판본·실험을 함께 조회하기에는 로컬 DB가 편하다. 스키마 변경과 백업 관리가 필요하다. 파일은 이식이 쉽지만 여러 색인 갱신이 복잡하다 | 콘텐츠는 파일, 개인 기록은 SQLite, 대형 결과는 별도 파일 |

## 계산과 외부 연결의 도입 시점

- **기본 계산**은 TypeScript 워커에서 실제 연산 중 단계와 의미 키를 내보낸다. 표시 소스와 실행 모듈을 같은 판본에서 준비한다. 별도 Python 설치 없이 첫 단원을 제공할 수 있으나 기존 과학 계산 코드의 직접 재사용은 제한된다.
- **Python 프로세스**는 실행별 초기 상태를 명확히 할 수 있다. 반면 시작 시간, 배열 전달, 패키지 배포가 부담이다. NumPy는 배열·행렬, SciPy는 수치 적분과 기준해 비교, SymPy는 기호 유도에 필요할 때 선택한다. 내부 단계가 보이지 않는 일괄 연산은 결과 검산에 쓰고 교육용 반복 과정과 구분한다.
- **[Jupyter Kernel](https://docs.jupyter.org/en/latest/projects/architecture/content-architecture.html)**은 셀과 변수 탐색에 유용하나 이전 실행의 숨은 상태와 커널 수명 관리가 추가된다. 반복 대화형 코드 실습이 필요해지면 새 커널에서 처음부터 재실행한 결과와 비교한다. 프로세스 분리만으로 임의 코드의 파일·네트워크 접근이 격리되지는 않는다. 편집형 예제는 [Pyodide](engine-tech.md#편집형-예제의-실행-환경)를 동봉하고 실행마다 새 Worker를 사용한다.
- **외부 연동**은 [MCP 서버](../hld/ai.md)로 한정한다. [ArchScope 로컬 검증](https://github.com/dev-kibeom/archscope/blob/df1a1612821f19389af9eaef3d67bf03d38a3fff/docs/designs/research/mcp.md)처럼 실행 중인 화면의 선택을 재사용한다. 별도 서버가 단원을 다시 읽으면 현재 연출과 실험을 동기화해야 한다. 로컬은 클라이언트가 시작한 표준 입출력 연결부를 실행 중 앱에 연결한다. 원격은 접근 가능한 MCP 전송 경로나 중계가 필요하므로 운영 비용과 인증 범위가 늘어난다.
- [ArchScope 원격 운영 기록](https://github.com/dev-kibeom/archscope/blob/df1a1612821f19389af9eaef3d67bf03d38a3fff/docs/chatgpt.md)에서 로컬 프록시 확인과 실제 계정의 도구 발견·이미지 판독은 별개였다. LearnScope도 두 경로에서 같은 선택을 조회하고 외부 클라이언트가 실제로 받은 식·단계와 이미지, 공유 종료 후 접근 여부를 대조한다. 로컬 연결이어도 클라이언트가 자료를 장치 밖으로 전달할 수 있다. 특정 터널이나 서비스의 지원 여부는 미리 가정하지 않는다.

## 선택을 바꿀 검증

1. 배포 크기나 호환성이 문제가 되면 같은 단원을 두 셸로 설치해 오프라인 기동, 설치 용량, 유휴 메모리, 한글과 수식 배치, 드래그부터 다음 표시까지의 지연 분포를 비교한다. 현재 선택은 Electron이며 배포 비용과 호환성 결과로 재판단한다.
2. 점·막대 수와 이미지 크기를 늘려 프레임 시간, 선택 오차, 이력 메모리와 되감기 지연을 측정한다. SVG에서 병목이 보이는 장면만 Canvas와 비교한다.
3. 앱 재시작과 단원 교체 후 저장본을 열고 입력·중간값·결과 차이를 확인한다. Python은 같은 실험의 새 프로세스와 반복 커널에서 수치 차이와 시작 시간을 비교한다.
4. 편집형 Python 예제는 학습자가 실행할 때만 시작하며 오프라인 표준 라이브러리 범위에서 처리한다. 원격 연결 서비스는 도입 시 결정한다.

## 콘텐츠 원본을 고르는 기준

FR-07·08의 직접 편집, 변경안 검토와 오프라인 재사용을 기준으로 한 권고다. 사람과 AI가 같은 작은 변경을 만들고 검토할 수 있는지를 비교했다. 도구별 생성 성공률은 측정하지 않았다.

| 후보 | 사람·AI의 작성과 Git 차이 | 검증·표현·재사용 비용 |
|---|---|---|
| Markdown + LaTeX | 문단과 수식을 바로 고치기 쉽다. 긴 줄을 다시 감으면 차이가 커진다 | 설명·유도 원문에 적합하다. 선택할 항과 데이터 연결은 별도로 지정한다 |
| YAML | 짧은 목록과 주석으로 조건을 설명하기 좋다. 들여쓰기와 문자열 자동 변환에 주의한다 | 객체·참조·초깃값을 구조로 검사한다. 문자열 ID를 명시하고 중복 키를 진단한다 |
| JSON | 생성 도구 간 교환이 쉽다. 긴 글의 이스케이프와 주석 부재는 직접 저작에 부담이다 | 구조 검증과 기존 데이터 수입에 적합하다. 같은 정의를 YAML과 이중 관리하지 않는다 |
| MDX | 글 속에 복잡한 예제를 넣기 쉽지만 컴포넌트 변경이 원문 차이로 퍼진다 | 화면 코드와 빌드 환경을 함께 해석해야 한다. 편집기가 임의 표현을 왕복 보존하기 어렵다 |
| Jupyter Notebook | Study의 이론·실습을 함께 읽기 좋다. 셀 ID와 출력 변경이 섞인다 | 필요한 글·입력·코드를 추출하고 숨은 상태 없이 검산한다. 출력은 근거 자료로만 구별한다 |
| Python · TypeScript | 복잡한 알고리즘을 함수로 작성하고 코드 차이를 검토한다 | 관측 계약과 실행 환경이 필요하다. 단순 설명 변경까지 빌드할 이유가 없다 |
| Mermaid · SVG | 관계 설명은 텍스트 차이가 작다. 생성 SVG의 좌표 차이는 검토하기 어렵다 | 정적 그림을 재사용한다. 관계 교체나 실행 연계가 필요하면 객체와 연결을 직접 정의한다 |
| 외부 데이터·미디어 | CSV는 행별 비교가 쉽다. 이미지·영상·3D 바이너리는 미리보기와 출처 차이가 필요하다 | 파일 판본, 단위와 누락을 검사한다. 대용량 파일은 코드 저장소의 이력 비용을 키운다 |

**권장 조합.** 짧은 수업은 YAML 안의 Markdown만으로 옮길 수 있다. 긴 설명·실험 코드·매체까지 한 파일에 넣으면 인용과 들여쓰기, 동시 편집 충돌이 늘어난다. 반대로 문장마다 나누면 이동·참조 비용이 커진다. [단원](../mld/content.md) 경계에서 YAML로 조합하고 긴 Markdown, 실행 모듈과 원본 자산만 분리한다. 장면은 기존 기능 이름과 데이터 연결만 선언한다. 범용 언어로 반복·조건·계산까지 정의하면 실행기와 디버깅 기능이 중복된다. 단원마다 앱을 만들면 선택·복귀·비교와 외부 조회를 다시 만들어야 한다.

| 위치 | 선택 근거와 전환 비용 |
|---|---|
| LearnScope 저장소 | 기본 예제와 계약을 같은 변경에서 검토하고 설치본에 포함한다. 독립 배포와 대형 자료 관리에는 부담이 있다 |
| 별도 콘텐츠 저장소 | 분야별 이력·배포 주기를 분리할 수 있다. 앱과 지원 형식·모듈 판본의 대응을 별도로 확인한다 |
| 로컬 폴더 | 설치 자료를 복제해 Git 없이 바로 편집한다. 백업과 공유는 해당 폴더 소유자가 맡는다 |

기본 자료는 첫 방식으로 시작하고 사용자 자료는 같은 구조의 로컬 폴더를 권한다. 규모가 커지면 독립 저장소를 로컬 루트로 열어도 참조 키를 유지한다. 대형 자산 배포·판본 보관 방식은 실제 크기와 재현 비용을 보고 결정한다. 형식 전환과 확장 정보 보존은 [저작 흐름](../mld/authoring.md)에서 검토한다.
