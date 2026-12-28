---
design:
  id: hld.overview
  type: HLD
  view: System Overview
  status: draft
  owner: LearnScope 프로젝트 소유자
  references: [prd.definition, prd.capability, prd.ux, prd.tech, hld.components, hld.data, hld.runtime, hld.ai]
  describes: [learnscope]
---
# LearnScope System Overview

## 목적과 시스템 경계

LearnScope는 개인이 한 개념의 수학적 의미와 실제 계산을 같은 화면에서 검증하는 로컬 우선 학습 환경이다. 학습자는 도형을 끌어 변환을 예측하고 개발자는 어느 코드 단계에서 두 결과가 갈렸는지 조사한다. 저작자는 같은 실험의 조건과 질문을 바꿔 새 단원을 만든다. [제품 범위](../prd/definition.md)와 [사용 흐름](../prd/use-case.md)이 이 경험의 기준이다.

아래 화살표는 시스템 경계를 넘는 상호작용이다. 기본 과정과 계산은 설치한 앱과 로컬 자료만으로 동작한다.

```mermaid
flowchart LR
%% design: {id: context.learnscope, kind: diagram, describes: [learnscope]}
    Learner[학습자] <-->|조작과 관찰| App[LearnScope]
    Author[저작자] <-->|편집과 미리보기| App
    App <-->|단원과 개인 기록| Disk[로컬 파일 시스템]
    App <-->|선택한 맥락과 제안| Host[외부 MCP 클라이언트]
    App <-->|선택적 질의| Model[로컬 또는 원격 AI 모델]
```

Study는 참고 자료이며 ArchScope는 설계 탐색 도구다. 둘 다 실행 경계 밖에 있다. 모델 운영과 외부 AI 클라이언트의 세션 관리는 해당 제공자가 담당한다.

## 구성과 실행 환경

데스크톱 설치물에 화면, 호스트, 기본 단원·폰트와 계산 모듈을 함께 둔다. 아래는 배치 제안이다. 실선은 로컬에서 항상 쓰는 경로, 점선은 선택 기능이다. [논리 구성](components.md)은 프로세스와 독립적으로 책임과 의존을 결정한다.

```mermaid
flowchart TB
%% design: {id: deploy.desktop, kind: diagram, describes: [workspace, session, content, execution, presentation, records, authoring, assistant]}
    subgraph Desktop[개인 PC]
        subgraph UI[화면 프로세스]
            W[학습 화면과 편집기] <--> S[세션]
            S --> V[장면과 수식 표시]
        end
        S <-->|계산 요청과 단계| Worker[계산 워커]
        S <-->|내용 조회와 기록| H[앱 호스트]
        H --> Pack[번들 및 사용자 콘텐츠]
        H <--> DB[개인 기록과 실험 파일]
        H -.-> Py[선택 Python 프로세스]
        H -.-> AI[AI 연결부]
    end
    AI -.-> External[MCP 호스트 또는 모델]
```

호스트는 파일 접근과 외부 연결을 맡고 화면은 해석된 단원과 세션을 다룬다. 계산이 길어져도 화면이 조작을 받도록 워커를 분리한다. Python이 필요한 단원은 호스트를 통해 별도 실행기를 사용한다. 설치물 갱신과 사용자 저작물·기록의 수명은 분리한다. 지원 OS와 셸은 [기술 비교](../prd/tech-analysis.md)의 검증 대상으로 남긴다.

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
    participant I as AI 연결
    opt 저작 시
        A->>C: 검증한 단원 발행
    end
    S->>C: 경로에서 단원 열기
    C-->>S: 버전과 설명, 실험 정의
    S->>E: 초기 입력 또는 바꾼 조건
    E-->>S: 단계별 값과 근거
    S-->>W: 현재 단계와 선택
    W->>V: 화면에 표현
    S->>D: 실험과 복습 위치 저장
    opt 맥락 질문
        I->>S: 질문에 선택한 범위 조회
        S-->>I: 단계와 비교값
        I-->>W: 근거가 연결된 설명 또는 변경안
    end
```

- 학습할 때는 발행된 단원부터 연다. 저작 중에는 같은 해석기와 실행기에 초안을 보내고 발행 전까지 기존 참조를 유지한다.
- [실행과 재현](runtime.md)은 입력에서 계산 상태를 만들고 재생은 그중 볼 위치를 정한다. 화면이나 AI가 계산의 근거를 다시 만들어 내지 않는다.
- [AI 연결](ai.md)은 공유한 시점의 값을 사용한다. 연결 실패 시에도 [기본 학습과 실험](../prd/capability.md)을 계속한다.

## 확장 원칙

행렬 단원에서 시작해 정렬의 사건, 수치 궤적, 영상과 3D 장면으로 넓힌다. 분야별 계산과 표현은 달라도 같은 실행의 같은 단계에 연결한다. 개념은 경로에 독립적이며 개인 기록은 발행 원본을 바꾸지 않는다. 이 두 경계를 유지하면 새 과정과 저작 방식이 추가되어도 기존 실험의 의미를 보존할 수 있다.
