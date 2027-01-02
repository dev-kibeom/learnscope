---
design:
  id: mld.desktop
  type: MLD
  view: CDS
  status: active
  owner: LearnScope 프로젝트 소유자
  references: [prd.tech, prd.workspace, hld.overview, hld.components, hld.runtime, hld.data, hld.ai, mld.content, mld.engine, mld.playback, mld.authoring]
  describes: [learnscope, workspace, session, content, execution, presentation, records, authoring, assistant]
  defines:
    - {id: desktop.main, name: Electron 호스트, kind: implementation}
    - {id: desktop.ui, name: 화면과 표시기, kind: implementation}
    - {id: desktop.core, name: 학습 모델, kind: implementation}
    - {id: desktop.worker, name: 계산 워커, kind: implementation}
    - {id: desktop.bridge, name: MCP 연결부, kind: implementation}
  relations:
    - {from: desktop.main, type: implements, to: records}
    - {from: desktop.ui, type: implements, to: workspace}
    - {from: desktop.ui, type: implements, to: presentation}
    - {from: desktop.ui, type: implements, to: authoring}
    - {from: desktop.core, type: implements, to: session}
    - {from: desktop.core, type: implements, to: content}
    - {from: desktop.worker, type: implements, to: execution}
    - {from: desktop.bridge, type: implements, to: assistant}
    - {from: desktop.ui, type: dependsOn, to: desktop.core}
    - {from: desktop.worker, type: dependsOn, to: desktop.core}
---
# 데스크톱 구현과 모듈 경계

[논리 구성](../hld/components.md)을 단일 npm 프로젝트 안에서 실현한다. 위 관계에는 후속 구현도 포함한다. 5단계에서는 호스트, 기록, 콘텐츠 해석, 계산과 표시를 연결했다. 독립 배포할 단위가 생기기 전까지 패키지를 쪼개지 않는다. 기능별 코드를 모으고 외부 입출력만 가장자리에서 변환한다. UI를 거치지 않고 입력으로부터 결과를 재현할 수 있는 것이 의존 방향의 기준이다.

## 지금 실행되는 경로

1. [호스트](../../../src/main/index.ts)가 마지막 창 종료 처리를 등록하고 Electron 준비 후 격리된 BrowserWindow를 만든다. 개발 빌드만 Vite의 루프백 주소를 쓴다. 그 외에는 main 번들 기준 상대 경로로 renderer/index.html을 연다. 다른 문서로의 이동과 새 창은 사용하지 않는다. 초기 로드 실패는 오류를 출력하고 실패 코드로 종료한다.
2. [화면](../../../src/renderer/index.tsx)은 Vite가 포함한 [목록](../../../content/catalog.yaml), [지식](../../../src/core/knowledge.ts), [단원](../../../src/core/content.ts)을 [경로별로 연결](../../../src/core/library.ts)한다. [배치](../../../src/core/atlasLayout.ts)는 지식과 보기 수준으로 계산하며 [진입점](../../../src/core/navigation.ts)은 과목에서 과정·챕터로, 지식에서 역할별 방문·절로 역색인한다. 지도와 본문은 [지식 상세](../../../src/renderer/subjectInfo.tsx)를 공유한다. 지식 열람 중에는 현재 단원과 실행 컴포넌트를 유지한다. 세션의 재생 플래그를 내리고, 본문 안에서 독립적으로 자동 진행하는 활동은 [공용 재생 훅](../../../src/renderer/usePlayback.ts)으로 열람 상태를 구독한다. 새 활동도 재생 타이머의 수명과 Worker 요청의 수명을 분리한다. 홈에서 경로와 판본을 고르면 경로 항목별 세션을 연다. [기록 관리](../../../src/renderer/useBook.tsx)가 읽기 재시도, 저장과 종료 시 반영을 담당한다. YAML 구문 오류는 파일에, 잘못된 참조는 블록이나 실험에 표시한다. 독립 본문과 다른 단원은 유지한다.
3. [활동 선택](../../../src/renderer/lessonActivity.tsx)으로 열린 [행렬 실험 패널](../../../src/renderer/lab.tsx)이 [요청 관리](../../../src/renderer/useMatrixWorker.ts)를 통해 전용 [Worker](../../../src/worker/plane.ts)에 입력과 실행 ID를 보낸다. [계산 모듈](../../../src/core/matrix.ts)이 16건의 근거와 결과를 묶어 반환한다. 짧은 작업은 패널 수명 동안 Worker를 재사용하고 현재 요청과 다른 ID는 버린다. 계산 오류는 직전 결과와 구별해 알린다. 제출한 입력과 요청 ID를 세션에 보관해 패널을 다시 열 때 미완료 요청을 이어간다. 실행 취소와 A 복귀는 최신 요청을 해제한다. 완료된 기록을 열 때는 계산을 요청하지 않는다.
4. [세션 조회](../../../src/core/session.ts)는 단원과 블록, 선택, 기록 양쪽의 [표시 시점](../../../src/core/playback.ts)과 [행렬 장면](../../../src/core/matrixScene.ts), 현재 항과 코드 구간 번호를 조합한다. 코드 원문은 같은 빌드의 matrix.ts를 읽어 내적의 피연산자·곱·누적 구간을 찾는다. 사용자 조작은 같은 세션의 위치와 입력을 변경한다. 외부 전송과 AI 호출은 없다.
5. [preload](../../../src/preload/index.ts)는 격리된 창에 비동기 기록 읽기·저장과 종료 처리를 제공한다. [변경 수집](../../../src/core/records.ts)은 완료한 상태와 최신 상태를 구분한다. 연속 입력은 250ms 동안 새 입력이 없을 때 모아 보내고 명시적 실험 저장은 바로 요청한다. 재생 프레임마다 저장하지 않는다. 요청 중 변경은 앞선 저장 성공 후 최신 상태와의 차이만 순서대로 보낸다.
6. [호스트](../../../src/main/index.ts)는 주 프레임을 확인하고 [SQLite 기록](../../../src/main/records.ts)을 갱신한다. 정상 창 닫기 시 재생을 멈추고 진행 중 쓰기와 마지막 변경을 반영한 뒤 창을 해제한다. 읽기·쓰기 실패 시 원인과 재시도를 표시하며 종료 중 실패하면 미저장 내용을 버리고 종료할 수도 있다. 강제 프로세스 종료 시 마지막 커밋 이후 변경은 보장하지 않는다. [패키징](../../../scripts/package.mjs)은 out의 번들과 실행 메타데이터를 사용한다.

### 강화학습 통합

기존 목록, 블록, 세 모드, 공용 스케줄과 기록은 계산 종류에 독립적이다. 행렬의 입력 스키마와 고정된 실행 전체를 미리 구하는 방식은 앞 행동의 갱신으로 다음 분포가 달라지는 실습에 맞지 않는다. [격자 패널](../../../src/renderer/gridLab.tsx)은 [활동 계약](activity.md#grid-world의-한-행동)을 한 행동씩 소비한다. [환경](../../../src/core/grid.ts)은 위치·지도·행동에서 전이와 보상을 구한다. [학습 모듈](../../../src/core/qLearning.ts)이 선택, 갱신, 회차를 담당한다. [격자와 수식](../../../src/renderer/gridView.tsx), [지표](../../../src/renderer/gridMetrics.tsx)는 같은 세션을 읽는다. 다른 알고리즘도 전이를 재사용할 수 있다. 공용 실행기의 새 명령이나 미래 알고리즘용 인터페이스는 추가하지 않았다.

## 확장할 때의 책임과 수명

아래는 파일 편집, 장기 실행과 외부 연결까지 고려한 설계다. 현재 구현 범위는 위 실행 경로를 따른다.

| 구현과 수명 | 소유하는 상태와 협력 |
|---|---|
| src/main · 앱 | 파일·창·기록을 관리한다. 루트 선택부터 해제까지 열어 둔 파일 감시와 저장소를 소유한다. [데이터 배치](../hld/data.md)에 따라 요청 결과와 오류를 돌려준다 |
| src/preload · 문서 | 첫 파일 기능부터 contextBridge에 단원 열기·기록 저장 등 용도별 함수만 노출한다. 송신 프레임과 인자를 호스트가 확인한다. 임의 경로 읽기나 ipcRenderer 자체를 전달하지 않는다 |
| src/core · 단원과 세션 | 원문과 판본별 해석 결과, 실행별 관측과 위치 색인을 구분한다. [콘텐츠](content.md)의 참조 오류를 블록에 연결한다. 순수 TypeScript로 입력·선택·복귀 전이와 계산·연출 평가를 구현한다. React, Electron, DOM과 파일 경로에 의존하지 않는다 |
| src/renderer · 창과 패널 | 화면 명령을 세션에 전달하고 그 결과로 Worker 호출과 저장 요청을 수행한다. 같은 세션 상태를 본문과 확대 보기에 투영한다. 단원을 닫으면 구독·선택 영역과 프레임 예약을 해제한다 |
| src/worker · 실행 | Vite로 묶은 전용 Web Worker가 core의 계산 함수를 호출한다. 실행별 중단과 메모리 회수가 독립적이다. 초기 짧은 행렬 예제는 전체 기록을 받은 뒤 탐색한다 |
| 저작과 연결 · 후속 | renderer의 편집 패널이 기준 원문과 수정 구간을 소유하고 [별도 미리보기](authoring.md)를 닫아도 초안은 남긴다. src/mcp와 main은 [외부 연결](../hld/ai.md)을 명령과 응답으로 변환한다 |

### 비동기 경계

- 단일 IPC는 invoke/handle의 응답 대응을 쓴다. 여러 메시지에 걸치면 요청 ID와 세션 ID를 전달하고 실행에는 runId와 사건 순번을 붙인다. 시작 시 입력과 모듈 판본을 고정한다. 후보 요청은 최신 후보에만, 확정 응답은 해당 실행에만 반영한다. 활성 실행이 달라졌다면 현재 위치를 움직이지 않는다.
- Worker의 postMessage로 시작·관측 묶음·완료·실패를 교환한다. 중단은 구간 사이에 수신하고 완료한 범위를 남긴다. 전용 Worker를 직접 종료하면 수신한 범위까지만 남긴다. 완료·오류·중단 시 핸들러를 해제하고 종료한다. 실패는 마지막 유효 단계와 원인을 표시하고 새 입력으로 다시 실행한다. 재생 정지는 계산을 취소하지 않는다.
- 큰 배열은 형상·타입·범위와 함께 전송 전용 ArrayBuffer의 소유권을 넘긴다. 기록이 보유한 원본을 분리하지 않는다. 이미지는 필요한 타일이나 ImageBitmap만 전달하고 표시 후 닫는다. 파일 기반 결과는 호스트에 키로 구간을 요청한다.
- 후속 Python은 선택한 실행에서만 main이 자식 프로세스를 시작한다. 표준 입출력으로 실행 ID별 명령과 결과 메타데이터를, 별도 파일로 큰 배열을 전달한다. 비정상 종료는 그 실행의 실패로 처리한다. 환경 배포와 사용자 코드 격리는 별도 검증한다.
- 종료할 때 공유와 요청 수신을 끝내고 창별 작업과 자식 프로세스를 정리한다. 저장 중인 쓰기의 결과를 확인하고 감시·DB를 닫는다. 실패 시 [미저장 처리](../hld/data.md)를 따른다.

## 화면과 시간

[화면 설계](../prd/workspace.md)의 공통 틀은 경로, 패널 배치, 초점과 연결 상태를 맡는다. 홈·과정 탐색은 방문 키와 선택한 절을 넘기고 작업 공간은 목차, 본문 블록, 장면, 속성 검사, 코드와 타임라인을 조합한다. 행렬 기호와 격자는 활동 전용이다. 저작 화면은 같은 블록을 별도 세션으로 연다.

- React 지역 상태에 패널 폭·열림과 초점을 둔다. 세션에는 선택 ID, 입력, 실행 참조, 비교 양쪽의 위치와 복귀 스택을 둔다. 패널은 useSyncExternalStore로 필요한 상태만 구독한다. 사용자 변경과 외부 명령이 같은 전이를 사용한다. 기록 저장 성공 후에만 재개 목록에 반영한다.
- [장면 정의](engine.md)를 해석해 객체 ID별로 SVG 요소와 수식의 항 범위를 연결한다. 생성한 표식과 원문을 분리하고 글꼴 준비·크기·배율 변화 뒤 영역을 다시 측정한다. 화면 좌표는 SVG 역변환으로 옮긴다. 선택은 같은 ID로 되돌린다. Canvas나 Three.js에서도 이 대응과 접근 가능한 값 목록을 유지한다.
- [시간 평가](playback.md)는 사건과 연출 구간을 별도로 색인한다. 순차는 이전 종료에, 병렬은 공통 시작에 상대 시각을 더한다. 지정 위치에서 기준 장면과 완료 효과를 복원하고 진행 중인 효과만 지역 진행률로 보간한다. requestAnimationFrame은 해당 표시기의 일시적 좌표·강조와 시간 표시만 바꾼다. 일시정지와 직접 탐색은 세션에 위치를 반영한다. 실행 코드와 원문의 대응은 같은 빌드의 구간 키·소스 맵을 사용한다.
- [CSS](../../../src/renderer/style.css)는 테마별 역할 색과 한글 고딕, 제목 24/32·본문 16/26, 8 단위 여백을 쓴다. 렌더러는 테마 선택을 localStorage에 저장하고 문서의 color-scheme에 적용한다. 좁으면 속성을 아래로 옮긴다. 실선·점선과 기호, 키보드 초점과 선택을 구별한다. 후속 재생에는 동작 줄이기와 단계별 안내를 적용한다.

## 격자 실습의 지원 범위

Linux에서 PR #8의 첫 구현을 임시 Electron 프로필로 실행해 아래 비용을 측정했다. 한 변의 최소 2칸은 출발과 목표를 구별하기 위해 필요하다. 상한은 현재 구현의 대화형 실습 범위다. 장치에 따라 시간은 달라진다.

| 대상 | 관찰 및 기준 | 지원 범위 |
|---|---|---|
| 격자 | 원리 관찰에서 행동 가치와 전체 표를 열고 한 행동 클릭부터 레이아웃 조회까지 12회 측정했다. 20칸은 13~32ms, 25칸은 20~39ms, 40칸은 46~92ms였다. 20→40칸에서 DOM 노드는 약 1.5만→5.7만, GC 후 JS 힙은 13→31MiB였다. 60Hz 두 프레임인 약 33ms에 갱신하는 것을 목표로 했다. | 한 변 2~20칸 |
| 경로 | 출발을 막고 한 회차를 채운 후 방문에서 경로로 전환했다. SVG 표시까지 10만 걸음은 약 19ms, 25만은 43ms, 50만은 102ms였다. | 회차당 1~10만 걸음 |
| 완료 통계 | 기본 지도 고속 실행 후 그래프와 로컬 저장을 포함해 브라우저의 긴 작업을 관찰했다. 10만 회에서 약 109ms, 20만 회에서 234ms였다. 후자는 8배속 행동 간격 100ms의 두 배를 넘었다. GC 후 JS 힙은 각각 19, 29MiB였다. | 학습·평가 각각 한 실행의 누적 10만 회 |

변경 후 같은 방법에서 20칸은 14~34ms, 10만 걸음 경로는 약 23ms였다. 10만 회 고속 학습은 클릭부터 최종 회차 표시까지 약 0.83초, 긴 작업은 최대 112ms였다. 상한에서 저장 지연은 남는다. 이동 평균은 통계나 지표가 바뀔 때 계산하며 그래프는 표본 위치만 그린다. 향후 더 큰 범위가 필요하면 표의 가시 영역 렌더링과 통계 증분 저장을 먼저 검토한다.

설정 적용 전에 배열 크기, 정수 조건, 확률과 배율, 시드, 유한한 보상과 누계 표현 범위를 검사한다. 완료 통계의 남은 용량은 Worker 제출 전에 확인한다. 계산 중 수치 범위를 벗어나면 해당 명령의 사본을 버리고 이전 상태와 원인을 표시한다.

## Python 실행 경계

[빌드](../../../electron.vite.config.ts)가 Pyodide 모듈·Wasm·표준 라이브러리와 [실습 파일](../../../src/practice/)을 out/practice에 복사한다. Linux 빌드에서 약 13 MiB가 추가된다. main은 practice://local의 단일 파일 요청에 이 폴더의 자원만 응답한다. 실습 프레임과 Worker의 스크립트·연결은 같은 출처로 제한하고 Wasm 실행은 실습 쪽에 허용한다. 학습 원문은 OS Python이나 기록 IPC에서 실행하지 않는다.

[편집기](../../../src/renderer/pythonLab.tsx)는 현재 프레임과 출처를 확인한다. Worker는 새 인터프리터에서 소스를 실행하고 callPromising과 run_sync로 줄 사이에 대기한다. 오류 시 실습 파일의 행과 한국어 단서, Python 오류를 함께 보인다. 반복 출력이 계속 쌓이지 않도록 출력 버퍼는 8,192자까지 두고 긴 변수는 reprlib로 줄인다. 실행 시간이나 전체 메모리를 제한하는 장치는 없으며 큰 자료는 메모리를 소진할 수 있다.
