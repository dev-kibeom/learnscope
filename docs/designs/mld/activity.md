---
design:
  id: mld.activity
  type: MLD
  view: ICD
  status: draft
  owner: LearnScope 프로젝트 소유자
  references: [mld.content, hld.components, hld.data, hld.runtime, prd.workspace, prd.capability, mld.engine, mld.playback, hld.ai]
  describes: [content, session, execution, presentation, workspace]
  relations:
    - {id: activity.inputs, from: session, type: dataFlow, to: execution, label: 적용할 실험 조건}
    - {id: activity.state, from: session, type: dataFlow, to: workspace, label: 선택 근거와 장면 상태}
    - {id: activity.draw, from: workspace, type: dataFlow, to: presentation, label: 표시할 객체와 강조 근거}
---
# 콘텐츠가 요청하는 관찰과 연출

FR-02~04·09~12를 위한 공유 계약안이다. [본문·원리 관찰·실험](../prd/workspace.md)은 같은 단원에서 같은 예제의 장면, 실험 조건과 선택을 공유한다. 읽던 문단과 확대 상태는 별도로 돌아갈 수 있다. 아래는 실제로 구현된 기능 목록이 아니며 [장면 구성](engine.md)과 [시간 제어](playback.md)가 이 계약을 소비한다.

```mermaid
flowchart LR
%% design: {id: activity.flow, kind: diagram, describes: [content, session, execution, workspace, presentation], shows: [data.lesson, activity.inputs, data.steps, activity.state, activity.draw]}
    C[콘텐츠 해석] -->|단원과 연결| S[세션]
    S -->|계산할 때만 조건 전달| E[계산 실행]
    E -->|실제 사건과 값| S
    S -->|선택과 장면 상태| W[학습 화면]
    W -->|객체와 근거| V[연동 표시]
```

## 활동에 따라 주고받을 정보

| 저작자가 제공하는 내용 | 해석과 소비 | 관찰할 결과 |
|---|---|---|
| scenes의 객체 종류·속성·관계 양끝, 의미와 방향 | 같은 장면을 여는 블록은 객체 키를 공유한다. 서로 다른 장면은 공통 입력이나 같은 관측을 명시적으로 참조한다 | 그래프와 표가 한 궤적을 표시하고 장면을 넘겨도 같은 반복을 선택한다 |
| actions의 조작 대상과 효과 | 선택은 초점, 연결 교체는 세션의 관계 차이, 입력 변경은 실험 조건에 반영한다. 드래그와 수치 입력은 같은 입력 키를 쓴다 | 초기화는 원래 관계·초깃값으로, 취소는 이전 변경 전으로 돌아간다 |
| experiment의 module, inputs, observe, compare, cases | 모듈이 선언한 타입·형상·단위와 관측 목록에 대조한다. 각 사례는 초기 조건에서 set만 교체한다. expect는 검산에만 쓴다 | A와 B의 실제 조건과 결과를 같은 의미의 열과 정렬 키로 대조한다 |
| trace의 사건 종류, 항·객체·소스 구간 대응, cues의 설명과 강조 순서 | 실행은 적용 조건과 실행 ID를 받아 순번·관측값·실제 소스 위치를 내보낸다. 세션은 기록 하나에 연출 위치를 더한다 | 같은 사건의 다른 연출로 이동해도 새 계산을 만들지 않는다 |
| steps의 유도·증명과 uses의 근거, 저작한 사건 전후 상태 | 설명 순서와 선택만으로 읽는다. 시범 사건과 실제 로그는 출처를 구별한다 | 정의나 이전 줄을 열고 돌아온다. 실행이 없는 설명에는 실행 ID가 없다 |

## 행렬 예시를 따라 읽기

[본문](../../../content/transform/intro.md)과 [단원](../../../content/transform/unit.yaml)은 plane을 공유한다. 블록의 scene으로 같은 그림을 다시 쓰고 experiment로 order를 인용한다. 5단계는 한 단원의 한 계산 장면을 지원한다. 다음의 공통 규격 중 이 장면에 필요한 부분을 구현했다.

- inputs의 p, S, R, sequence는 모듈에서 형상과 순서를 검사한다. 초기값과 cases의 set으로 입력을 만든다. 잘못된 예제는 해당 키에 진단을 남기고 다른 예제를 유지한다.
- objects에서 grid는 두 기저의 상, point는 p·middle·final 중 bind한 좌표, polygon은 고정 좌표 또는 p로 만든 꼭짓점, axisProjection은 accumulate.sum에 연결된다. P는 입력, Q와 Z는 실제 중간점과 도착점의 안내 표식이다. 이동하는 v와 투영은 현재 표시 위치다.
- trace.terms의 두 LaTeX 조각에서 {a}와 {b}에 계수와 성분을 채운다. 선택은 같은 번호의 사건을 가리킨다. steps의 고정 유도는 기본값 설명이다. 연결된 event를 누르면 현재 조건의 계산을 연다.
- [여섯 컷](../prd/workspace.md)의 별도 illustration 대신 실제 합성 계산을 1~8로 둔다. C₁₂를 선택하면 3·4의 두 항에서 행과 열을 고르고 원소를 복사해 곱과 합을 만든다. C의 둘째 열은 세로 기저의 도착점이다. p의 y만 3으로 변경해도 이 계수는 −1이고 14번째 사건의 곱은 −3으로 바뀐다.
- cues 순서와 text, focus, effects의 길이와 상대 시작은 [시간 평가](playback.md)를 따른다. highlight와 copyToTerm은 coefficient·component에, reveal은 product에, write는 sum에, transform은 grid에 쓴다. transform 전용 cue는 12·16에서 두 좌표가 모두 완성될 때 재생한다.

### 실행 A와 조작

**제공 모듈 plane.apply@1에 요구하는 근거.** 입력은 무차원 열벡터 p와 두 행렬, 곱의 표기 순서다. RS면 S부터, SR이면 R부터 적용한다. 각 변환에서 첫 행부터 열 순으로 두 항을 더하고 행마다 합을 0에서 시작한다. middle과 final은 각 변환이 끝난 2성분 벡터다. 격자는 같은 순서로 기저에 적용한 변환을 보여 준다. 계수 변경 후에는 고정된 기본값 유도와 현재 조건을 구분한다.

accumulate는 한 항을 더한 사건이다. 내부 pass 0은 합성, 1과 2는 두 번의 점 변환이다. row와 column은 결과 칸의 0 기반 위치이고 k는 내적의 항이다. 벡터의 결과 열은 항상 하나다. 실행 ID와 사건 순번으로 같은 소스 줄의 회차를 구별한다. 실제 소스와 각 항의 coefficient, component, before, product, sum을 함께 표시한다.

| 기본 실행 위치 | 관측과 선택 |
|---|---|
| 1~8 | RS의 각 칸에 두 항을 더해 [[0,−1],[2,0]]을 얻는다 |
| 9~12 | S의 두 행을 p에 적용한다. 부분합은 2, 2, 0, 1이다. 기저가 (2,0)과 (0,1)로 이동한다 |
| 13~14 | R의 첫 행과 (2,1)에서 0×2 다음 (−1)×1이다. 두 번째 항을 선택하면 14의 인수와 실행 줄이 연결된다 |
| 14 안에서 | combine 중에는 실제 합 −1과 표시 합 0을 구분한다. write가 끝나면 x 투영이 −1로 바뀐다 |
| 15~16 | y의 합은 2, 2다. 두 기저가 (0,2)와 (−1,0)으로 회전한다 |

A를 고정하고 순서를 바꾸면 B는 (−1,1)을 거쳐 (−2,1)에 닿는다. A와 B를 같은 시각으로 보거나 A의 위치를 따로 정한다. 두 실행을 저장해 다시 열면 기록에서 장면을 읽는다. 재계산은 현재 입력에 새 ID를 부여한다. uniform과 uniformSwap은 모두 (−2,2)를 만든다.

## 계산 없는 변경과 분야별 적용

[의존성 역전 원본](examples/inversion/unit.yaml)은 before와 after에서 같은 객체를 참조한다. 설명을 읽는 것만으로 관계가 바뀌지 않는다. invert를 적용하면 direct가 사라지고 abstractUse와 conforms가 생긴다. stable은 그대로다. 초기화하면 두 원래 선이 돌아온다. 이 비교에는 실행기·가짜 시간축·저장 실험이 필요 없다.

짝수 합의 증명에서도 실행기가 필요 없다. 정수 m,n에 대해 2m+2n=2(m+n)을 보이고 마지막 줄에서 정수 덧셈의 닫힘과 짝수 정의로 이동한다.

## 아홉 사례의 조작과 시간 제어

위 값과 [수치 검산 기준](../hld/runtime.md)을 바탕으로 한 설계 대조다. 아래에서 전용이라고 한 부분은 공통 장면과 재생만으로 얻을 수 없는 기능이다.

| 사례 | 계산과 조작 | 연출·탐색과 재사용 한계 |
|---|---|---|
| 행렬 | 원소 편집과 두 행렬 순서 변경, 벡터 누적 | 셀 복제와 기저 변환, 사건과 연출 독립 이동. 합성 유도는 별도 프리셋 |
| 합성함수 | x²를 sin에 넣고 점 이동으로 값과 도함수 계산 | [치환과 곱](engine.md)을 설명 단계별로 연결하고 접선을 갱신한다. 기호 유도 자동화는 별도 |
| 정렬 | [3,1,2]를 바꾸며 버블 정렬의 비교와 교환을 따로 기록한다 | 막대와 변수·실행 줄을 사건별로 따라간다. 중복값도 원소 키로 이동한다 |
| 경사하강·역전파 | 가중치·학습률 편집. y=wx, 손실 y²/2, x=2, w=1이면 역방향 기여는 2×2=4 | 순전파 → 국소 미분 → 누적 → 갱신을 반복 안에서 연다. 그래프와 식은 공유하고 큰 층의 절편 조회가 필요하다 |
| 영상 | 보폭 1, 패딩 없는 한 채널에서 커널을 바꾸고 출력 픽셀에서 원본 창을 찾는다 | 채널과 창 이동, 내적 연출 재사용. 픽셀 선택 순서와 일괄 호출의 실행 순서는 독립적이다 |
| 의존성 역전 | port를 드러내고 invert로 관계를 교체한다 | 기존 선 삭제 표시와 새 선 등장을 전후 비교한다. 계산 시계 없이 구조 변경을 취소한다 |
| PLC와 로봇 | 모의 신호를 고르고 송신과 수신 전후 상태를 읽는다 | 신호선과 상태표를 저작 사건 순서로 탐색한다. 완료 송신과 PLC 관찰을 분리한다. 조건 분기에는 상태 전이 모듈이 필요하며 장비 제어는 제외한다 |
| 순기구학 | 관절각 변경으로 부모부터 변환을 누적한다 | 프레임별 축을 강조하고 자세별로 비교한다. 3D 선택과 카메라는 전용이다 |
| 물리 | 자유낙하의 적분 간격과 초기 속도를 바꾼다 | 궤적과 표를 모의 초로 맞춘다. 명시적 Euler에서 간격 0.5초면 1초 변위 2.45m, 해석해 4.9m다. 재개에는 적분 상태가 필요하다 |
