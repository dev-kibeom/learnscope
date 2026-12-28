---
design:
  id: prd.definition
  type: Product
  view: Definition
  status: draft
  owner: LearnScope 프로젝트 소유자
  references: [prd.capability, prd.ux, prd.tech]
---
# LearnScope 제품 정의와 로드맵

책에서 행렬 곱을 계산하고 별도 프로그램에서 회전한 도형을 봐도, 어느 항이 어느 좌표에 영향을 줬는지는 학습자가 다시 맞춰야 한다. LearnScope는 **예측하고, 직접 바꾸고, 결과가 달라진 첫 단계를 찾는** 개인 학습 플랫폼이다. 복습할 때도 당시의 질문과 실험을 함께 연다.

## 사용자와 제품 경계

처음 배우는 사람은 선수 개념을 오가며 원리를 익힌다. 구현을 검토하는 개발자는 중간값과 코드로 자신의 예측을 검산한다. 같은 사람이 저작자로 전환해 반례나 다른 분야의 응용을 추가할 수 있다.

| 영역 | 제공 가치와 책임 | 다른 영역과의 관계 |
|---|---|---|
| Learning Platform | 탐색, 설명 열람, 실행·조작·비교, 질문과 개인 복습 | 콘텐츠 정의를 해석해 경험과 기록을 만든다. 저작 미리보기도 같은 실행 경로를 쓴다 |
| Learning Contents | 독립적인 과정, 이론과 근거, 실험·코드·사례·이해 확인 | 학습 목표와 관찰할 현상을 정의한다. 개인별 결과는 포함하지 않는다 |
| Authoring Environment | 학습 단위 조합, 수정, 검증, 새 버전 발행 | 기존 개념과 시각 요소를 참조하고 플랫폼에서 확인한 초안을 콘텐츠로 돌려준다 |

AI는 세 영역을 돕는다. 기본 학습은 로컬에서 독립적으로 완결한다. 초기 범위에서 강의 판매, 다인 수업 운영, 원격 동기화, 실물 로봇 제어는 제외한다. [세부 요구](capability.md)와 [화면 흐름](use-case.md)을 기준으로 학습 결과와 사용성을 평가한다.

## Study에서 가져올 학습 방식

[Study의 목적별 경로](https://github.com/dev-kibeom/study/blob/ff4f915efb2dcc6d15a55f16f395247ac75fc34f/README.md)는 같은 원리를 다른 문제에서 다시 만나는 사례다. 다음 자료는 관찰 근거이며 이번에 코드나 자산을 가져오지 않았다.

- [수학의 합성곱](https://github.com/dev-kibeom/study/blob/ff4f915efb2dcc6d15a55f16f395247ac75fc34f/mathematics/11-transforms-and-signals/02-convolution.ipynb)의 뒤집기와 [영상 필터 실습](https://github.com/dev-kibeom/study/blob/ff4f915efb2dcc6d15a55f16f395247ac75fc34f/artificial-intelligence/02-deep-learning/pytorch/06-image-classification/01-convolution.ipynb)의 창별 가중합을 연결한다. 비대칭 필터를 선택해 두 관례의 차이를 직접 확인하게 한다.
- [공구 목표 계산](https://github.com/dev-kibeom/study/blob/ff4f915efb2dcc6d15a55f16f395247ac75fc34f/mathematics/05-geometry/18-coordinate-transformation-practice.ipynb)의 두 시점과 단일 오차 실험을 응용한다. 학습자가 카메라 각도 하나를 바꾸고 추정 위치 차이를 근사값과 대조한다.

재사용할 때는 필요한 이론·코드·예제만 출처와 이용 조건을 확인해 독립 단위로 편집한다. Study 경로, 셀 실행 순서, 동기화나 호환 계약에 기대지 않는다.

## 권장 출시 순서와 성공 판단

1. **MVP — 변환 순서가 왜 중요한가.** 로컬 데스크톱에서 2×2 행렬 두 개와 점을 다룬다. 짧은 설명과 질문, 행·열 곱의 누적, 실제 계산 코드의 해당 구간, 격자와 점을 연결한다. 점 이동과 계수 변경, 순서 교환, 시간 제어, A/B 저장 및 복귀를 제공한다. 작은 목차와 관련 내적 설명으로 탐색을 검증한다. FR-01~05, NFR-01~03을 이 단원에 적용한다. 학습자가 앱을 다시 열어 두 결과가 갈린 이유를 한 계산 항과 좌표로 설명하면 첫 목표를 달성한다.
2. **다른 문제로 전이.** 정렬과 경사하강법을 추가한다. 사건 단위와 반복 궤적을 같은 조작으로 탐색하고 두 경로에서 공통 개념을 복습한다. 지식 지도와 개인 기록을 넓힌다.
3. **실험 해석과 확장.** 영상 필터와 3D 기구학으로 대용량·공간 표현을 검증한다. 실제 Python 실습과 선택적 AI 설명을 연결해 특정 출력의 근거를 물을 수 있게 한다.
4. **직접 만들기.** 기존 단원을 변형해 새 질문과 실험을 만들고 AI 제안도 미리보기에서 비교한다. 발행한 단원을 다른 경로에서 재사용한다.

첫 단원은 작은 정확한 예제로 수식과 그림의 불일치를 발견하기 쉽다는 가정에 기반한다. 임의 코드 편집, 범용 저작기, AI, 3D는 첫 경험에 필요하지 않다. [기술 검증](tech-analysis.md)과 사용자 관찰에 따라 후속 순서를 조정한다.
