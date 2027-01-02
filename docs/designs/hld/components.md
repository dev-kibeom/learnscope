---
design:
  id: hld.components
  type: HLD
  view: Components
  status: draft
  owner: LearnScope 프로젝트 소유자
  references: [prd.capability, mld.activity, mld.engine]
  defines:
    - {id: learnscope, name: LearnScope, kind: logical, primaryFigure: context.learnscope}
    - {id: workspace, name: 학습 화면, kind: logical, parent: learnscope}
    - {id: session, name: 학습 세션, kind: logical, parent: learnscope}
    - {id: content, name: 콘텐츠 해석, kind: logical, parent: learnscope}
    - {id: execution, name: 계산 실행, kind: logical, parent: learnscope, primaryFigure: flow.run}
    - {id: presentation, name: 연동 표시, kind: logical, parent: learnscope}
    - {id: records, name: 개인 기록, kind: logical, parent: learnscope}
    - {id: authoring, name: 저작, kind: logical, parent: learnscope}
    - {id: assistant, name: 외부 학습 연동, kind: logical, parent: learnscope}
  relations:
    - {from: workspace, type: dependsOn, to: session}
    - {from: workspace, type: dependsOn, to: presentation}
    - {from: session, type: dependsOn, to: content}
    - {from: session, type: dependsOn, to: execution}
    - {from: session, type: dependsOn, to: records}
    - {from: authoring, type: dependsOn, to: content}
    - {from: authoring, type: dependsOn, to: session}
    - {from: assistant, type: dependsOn, to: session}
    - {from: assistant, type: dependsOn, to: presentation}
    - {from: assistant, type: dependsOn, to: authoring}
---
# 논리 구성과 의존성

[사용자 요구](../prd/capability.md)를 담당하는 논리 단위다. 화살표는 기능을 필요로 하는 쪽에서 계약을 제공하는 쪽으로 향한다. 호출 순서나 배포 단위와 구별한다.

```mermaid
flowchart TD
%% design: {id: structure.logical, kind: diagram, describes: [workspace, session, content, execution, presentation, records, authoring, assistant]}
    W[학습 화면] --> S[학습 세션]
    W --> V[연동 표시]
    I[외부 학습 연동] --> A[저작]
    I --> S
    I -->|장면 이미지| V
    A --> C[콘텐츠 해석]
    A --> S
    S --> C
    S -->|계산 활동에서 사용| E[계산 실행]
    S --> D[개인 기록]
```

| 구성 | 결정하는 것 | 경계 |
|---|---|---|
| 학습 화면 `workspace` | 패널 구성, 클릭·키보드·드래그를 의미 있는 명령으로 변환 | 도형 좌표를 계산 정답으로 쓰지 않는다 |
| 학습 세션 `session` | 활성 단원, 선택과 관계 변경, 본문 위치와 연출 순서, 비교 대상과 복귀, 필요한 재생·실행 요청 | 해석된 정의를 소비하며 원본 편집은 저작이 담당한다 |
| 콘텐츠 해석 `content` | 지식·과정·단원 ID 해석, 판본 구성과 참조 진단, 과목별 과정과 지식별 진입점 역조회 | 챕터 순서는 과정에서, 절 순서와 활용 맥락은 단원에서 읽는다 |
| 계산 실행 `execution` | 입력 적용, 실제 연산, 단계·시간·변수와 출처 생성 | 화면 갱신 주기를 모른다 |
| 연동 표시 `presentation` | 전달받은 상태를 구조도, 관계선, 사건 순서, 설명 연출, 수식 강조, 코드 범위와 도형으로 표현 | 선택 가능한 객체 ID를 화면에 돌려준다 |
| 개인 기록 `records` | 진도·메모·실험 저장과 조회 | 저장 성공과 현재 화면 상태를 구분한다 |
| 저작 `authoring` | 초안 편집, 요소 조합, 검증 결과 반영과 판본 발행 | 미리보기는 별도 학습 세션으로 열어 개인 진도를 섞지 않는다 |
| 외부 학습 연동 `assistant` | MCP 서버로서 공유 범위 적용, 맥락·장면 제공, 요청과 처리 결과 변환 | 세션의 조회·조작, 표시기의 장면 출력, 저작의 초안 계약을 이용한다 |

세션은 선택 상태를 게시하고 화면이 그 값을 표시기에 넘긴다. 외부 학습 연동은 기존 ID를 유지한다. 조회 시 같은 상태와 그 상태를 그린 장면을 사용한다. 외부 조작도 세션에 전달하고 계산기나 기록에 직접 쓰지 않는다. 대화는 외부 클라이언트에 남는다.

분야 확장은 먼저 단원의 기존 표시 요소와 입력을 조합한다. 세션의 실행기 의존은 계산 기능을 위한 것이다. 구조를 읽거나 설명을 넘길 때는 콘텐츠 해석 결과와 사용자 선택만으로 표시할 수 있다. 새로운 연산이 필요할 때 계산 모듈이 관찰 가능한 단계와 값의 의미를 선언한다. 새 표현이 필요하면 표시기가 그 값을 객체로 투영한다. 선택·비교와 필요한 시간 제어·저장을 공유한다. 독립 배포 플러그인 규격은 실제 중복을 확인한 뒤 결정한다.

## 기존 기능을 조합할 때의 개발 경계

[활동에 필요한 입력과 관측](../mld/activity.md)이 제공되는지를 기준으로 판단한다. 아래 예는 확장 수준을 비교하며 MVP에 모든 요소를 포함하지 않는다.

| 수준 | 예시 | 바뀌는 곳 |
|---|---|---|
| 1. 설명·사례 재사용 | 내적 설명 포함, 새 유도와 확인 문제 추가 | 원본만 편집 |
| 2. 제공 기능 조합 | 행렬·벡터와 축·격자에 점 이동 연결, 함수 그래프에 공통 수치 입력 연결, 노드와 선 교체 | 해당 객체와 조작이 있으면 정의와 입력만 편집 |
| 3. 새 계산 | 다른 정렬법이 기존 배열·코드 위치와 비교·교환 사건을 제공 | 계산 모듈 코드와 관측 선언 추가. 지원하는 실행 방식 안에서는 표시기 유지 |
| 4. 새 표현·조작 | 픽셀 창 선택, 3D 프레임 전환 | 표시기와 화면 조작 추가. 기존 입력·선택·기록을 재사용 |
| 5. 플랫폼 확장 | 새 언어 실행 환경이나 분산된 사건 시계의 비교 도입 | 실행 환경, 세션·기록과 외부 교환에 미치는 영향을 함께 설계 |
