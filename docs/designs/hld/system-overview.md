---
design:
  id: hld.overview
  type: HLD
  view: System Overview
  status: draft
  owner: LearnScope 프로젝트 소유자
  references: [prd.definition, prd.capability, prd.ux, prd.tech, hld.components, hld.data, hld.runtime, hld.ai, mld.content, mld.activity, mld.authoring, mld.desktop]
  describes: [learnscope]
---
# LearnScope System Overview

## 목적과 시스템 경계

LearnScope는 개념과 구조, 관계와 작동 원리, 계산 과정을 직접 탐구하고 외부 AI와 함께 이해를 넓히는 로컬 우선 인터랙티브 학습 플랫폼이다. 학습자는 증명의 근거와 메시지 순서를 따라가고 개발자는 설계 변경의 영향이나 두 실행이 갈린 지점을 조사한다. 저작자는 설명과 장면, 실험을 조합해 새 단원을 만든다. [제품 범위](../prd/definition.md)와 [사용 흐름](../prd/use-case.md)이 이 경험의 기준이다.

아래 화살표는 시스템 경계를 넘는 상호작용이다. 본문의 예제, 확대 관찰, 자유 실험은 한 학습 세션의 같은 장면을 사용한다. 기본 과정과 계산은 설치한 앱과 로컬 자료만으로 동작한다.

```mermaid
flowchart LR
%% design: {id: context.learnscope, kind: diagram, describes: [learnscope]}
    Learner[학습자] <-->|조작과 관찰| App[LearnScope]
    Author[저작자] <-->|편집과 미리보기| App
    App <-->|단원과 개인 기록| Disk[로컬 파일 시스템]
    App <-->|공유 맥락과 장면 · 조작과 초안 요청 및 결과| Host[외부 MCP 클라이언트]
    Learner <-->|대화| Host
    Author <-->|보완 요청| Host
```

Study는 참고 자료이며 ArchScope는 설계 탐색 도구다. 둘 다 실행 경계 밖에 있다. LearnScope는 학습과 저작을 담당하고 외부 클라이언트가 대화와 모델 호출을 관리한다.

## 구성과 실행 환경

데스크톱 설치물에 화면, 호스트, 기본 단원·수식 글꼴과 계산 모듈을 함께 둔다. 아래는 MVP와 후속 기능을 포함한 배치다. 실선은 로컬 학습의 기본 경로, 점선은 활동에 따라 쓰는 기능이다. [논리 구성](components.md)은 프로세스와 독립적으로 책임과 의존을 결정한다.

```mermaid
flowchart TB
%% design: {id: deploy.desktop, kind: diagram, describes: [workspace, session, content, execution, presentation, records, authoring, assistant]}
    subgraph Desktop[개인 PC]
        subgraph UI[화면 프로세스]
            W[학습 화면과 편집기] <--> S[세션]
            S --> V[장면과 수식 표시]
        end
        S <-.->|계산 요청과 단계| Worker[계산 워커]
        S <-->|내용 조회와 기록| H[앱 호스트]
        H --> Pack[번들 및 사용자 콘텐츠]
        H <--> DB[개인 기록과 실험 파일]
        H -.-> Py[선택 Python 프로세스]
        H <-.-> AI[외부 학습 연동 · MCP 서버]
    end
    AI <-.-> External[로컬 또는 원격 MCP 클라이언트]
```

호스트는 파일 접근과 외부 연결을 맡고 화면은 해석된 단원과 세션을 다룬다. 계산이 길어져도 화면이 조작을 받도록 워커를 분리한다. Python이 필요한 단원은 호스트를 통해 별도 실행기를 사용한다. 설치물 갱신과 사용자 저작물·기록의 수명은 분리한다. Ubuntu 22.04에서 Electron을 우선 사용한다. [기술 결정](../prd/tech-analysis.md)과 [현재 구현 및 확장 위치](../mld/desktop.md)를 구분한다.

## 한 단원이 학습 경험이 되는 과정

이 그림은 데이터가 바뀌는 순서를 보여 준다. 구체적인 저장 책임은 [데이터 설계](data.md)에 있다.

```mermaid
sequenceDiagram
%% design: {id: flow.lesson, kind: logicFlow, describes: [authoring, content, session, execution, presentation, records, assistant]}
    participant A as 저작
    participant C as 콘텐츠
    participant S as 학습 세션
    participant E as 계산
    participant W as 화면
    participant V as 표시
    participant D as 기록
    participant I as 외부 학습 연동
    participant X as 외부 클라이언트
    opt 저작 시
        A->>C: 검증한 단원 발행
    end
    S->>C: 경로에서 단원 열기
    C-->>S: 판본과 설명, 장면과 활동 정의
    W->>S: 선택, 단계 이동 또는 조건 변경
    S->>S: 본문 위치와 연출 순서, 조작한 관계 반영
    opt 계산이 필요한 활동
        S->>E: 초기 입력 또는 바꾼 조건
        E-->>S: 단계별 값과 근거
    end
    S-->>W: 현재 장면과 선택
    W->>V: 화면에 표현
    opt 기록할 때
        S->>D: 복습 위치 또는 실험 저장
    end
    opt 외부 연동
        X->>I: 선택 근거 조회
        I->>S: 공유 범위의 현재 상태
        S-->>I: 단원과 선택 및 관찰 위치
        I-->>X: 공유한 근거
        X->>I: 단계 이동
        I->>S: 동일한 학습 조작 요청
        S-->>W: 변경된 위치와 요청 출처
        S-->>I: 적용 위치 또는 오류
        I-->>X: 처리 결과
    end
```

- 학습할 때는 발행된 단원부터 연다. 저작 중에는 같은 해석기와 별도 학습 세션으로 초안을 미리 보고 발행 전까지 기존 참조를 유지한다.
- [시각화와 실행](runtime.md)에서 세션은 저작한 설명과 사용자 조작을 연결한다. 실행값이 필요한 부분은 계산 결과를 받아 표시한다. 재생 위치를 바꿔도 원래 계산값은 유지된다.
- [외부 학습 연동](ai.md)은 공유한 시점의 값을 사용한다. 연결 실패 시에도 [기본 학습과 실험](../prd/capability.md)을 계속한다.

## 확장 원칙

3-0단계에서 지식·과정·단원의 변경 주기는 서로 다르다. 기존 콘텐츠 해석기에서 ID로 참조를 해석하고 화면용 역색인을 만든다. 지식 조회는 세션을 열지 않는다. 실제 방문을 선택하면 기존 실행기와 저장 경로를 사용한다. 독립 저작을 위해 별도의 실행 서비스나 지식별 강의 사본을 두지 않는다.

같은 객체를 구조도와 동작 순서에서 함께 가리킬 수 있다. 행렬 단원에서 쓰는 선택과 비교를 의존 관계, 프로토콜 사건, 수치 궤적과 3D 장면에도 적용한다. 개념은 경로에 독립적이며 개인 기록은 발행 원본을 바꾸지 않는다. 이 두 경계를 유지하면 새 과정과 저작 방식이 추가되어도 기존 실험의 의미를 보존할 수 있다.

[콘텐츠 원본](../mld/content.md)은 과정과 단원을 독립적으로 연결한다. [저작](../mld/authoring.md)은 초안과 발행본을 관리하고 [활동 계약](../mld/activity.md)을 통해 학습과 같은 해석·관찰 경로로 검토한다.
