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

[논리 구성](../hld/components.md)을 단일 npm 프로젝트 안에서 실현한다. 위 관계에는 후속 구현도 포함한다. 현재는 호스트, 화면과 변환 함수만 있다. 독립 배포할 단위가 생기기 전까지 패키지를 쪼개지 않는다. 기능별 코드를 모으고 외부 입출력만 가장자리에서 변환한다. UI를 거치지 않고 입력으로부터 결과를 재현할 수 있는 것이 의존 방향의 기준이다.

## 지금 실행되는 경로

1. [호스트](../../../src/main/index.ts)가 마지막 창 종료 처리를 등록하고 Electron 준비 후 격리된 BrowserWindow를 만든다. 개발 빌드만 Vite의 루프백 주소를 쓴다. 그 외에는 main 번들 기준 상대 경로로 renderer/index.html을 연다. 다른 문서로의 이동과 새 창은 사용하지 않는다. 초기 로드 실패는 오류를 출력하고 실패 코드로 종료한다.
2. [React 진입점](../../../src/renderer/index.tsx)이 교재 한 문단과 예제를 연다. [기본 원문](../../../content/transform.md)은 빌드 시 문자열로 가져온다. 화면의 유일한 가변 입력은 순서다. [순수 함수](../../../src/transform.ts)의 두 좌표에서 SVG, 값 목록과 KaTeX 결과를 함께 만든다. 이 고정 예제에는 사건 수집이나 Worker, 영속 상태가 없다.
3. 창을 닫으면 문서와 상태가 해제되고 앱이 종료된다. preload, 사용자 파일 IPC, 상주 서버가 없다. [패키징](../../../scripts/package.mjs)은 out의 번들과 실행 메타데이터만 앱에 넣는다. main은 현재 Node 내장 모듈과 Electron만 사용한다. 추후 외부 런타임 의존성을 추가하면 번들에 포함하거나 해당 모듈을 함께 배포하고 패키지에서 다시 검증한다.

## MVP에서 책임이 늘어나는 위치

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

[화면 설계](../prd/workspace.md)의 공통 틀은 경로, 패널 배치, 초점과 연결 상태를 맡는다. 홈·과정 탐색은 단원 키를 넘기고 작업 공간은 목차, 본문 블록, 장면, 속성 검사, 코드와 타임라인을 조합한다. 행렬 기호와 격자는 활동 전용이다. 저작 화면은 같은 블록을 별도 세션으로 연다.

- React 지역 상태에 패널 폭·열림과 초점을 둔다. 세션에는 선택 ID, 입력, 실행 참조, 비교 양쪽의 위치와 복귀 스택을 둔다. 패널은 useSyncExternalStore로 필요한 상태만 구독한다. 사용자 변경과 외부 명령이 같은 전이를 사용한다. 기록 저장 성공 후에만 재개 목록에 반영한다.
- [장면 정의](engine.md)를 해석해 객체 ID별로 SVG 요소와 수식의 항 범위를 연결한다. 생성한 표식과 원문을 분리하고 글꼴 준비·크기·배율 변화 뒤 영역을 다시 측정한다. 화면 좌표는 SVG 역변환으로 옮긴다. 선택은 같은 ID로 되돌린다. Canvas나 Three.js에서도 이 대응과 접근 가능한 값 목록을 유지한다.
- [시간 평가](playback.md)는 사건과 연출 구간을 별도로 색인한다. 순차는 이전 종료에, 병렬은 공통 시작에 상대 시각을 더한다. 지정 위치에서 기준 장면과 완료 효과를 복원하고 진행 중인 효과만 지역 진행률로 보간한다. requestAnimationFrame은 해당 표시기의 일시적 좌표·강조와 시간 표시만 바꾼다. 일시정지와 직접 탐색은 세션에 위치를 반영한다. 실행 코드와 원문의 대응은 같은 빌드의 구간 키·소스 맵을 사용한다.
- [CSS](../../../src/renderer/style.css)는 시스템 테마별 역할 색과 한글 고딕, 제목 24/32·본문 16/26, 8 단위 여백을 쓴다. 좁으면 속성을 아래로 옮긴다. 실선·점선과 기호, 키보드 초점과 선택을 구별한다. 후속 재생에는 동작 줄이기와 단계별 안내를 적용한다.
