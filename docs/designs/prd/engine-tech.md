---
design:
  id: prd.engine-tech
  type: Product
  view: Technology Analysis
  status: draft
  owner: LearnScope 프로젝트 소유자
  references: [prd.tech, prd.capability, prd.definition, mld.engine, mld.playback, mld.activity, mld.desktop]
  describes: [execution, presentation, workspace, session]
---
# 시각화와 계산 기술의 선택 근거

[첫 단원](definition.md)은 오프라인에서 한 항을 고르고 조건을 바꾼 뒤 그 근거로 돌아와야 한다. **SVG와 로컬 수식 조판, 작은 계산 워커, 위치로 평가하는 연출**을 MVP에 적용한다. [도입 시점과 셸 결정](tech-analysis.md)을 따른다. 아래 비용은 구현과 배포 관점의 예상이다. 라이선스는 링크한 프로젝트 본체 기준이며 실제 배포 판본의 글꼴·자산·전이 의존성과 서비스 계약은 별도 확인 대상이다.

## 실제 학습 환경에서 가져올 것

| 사례와 근거 | 표현·상호작용과 성능 특성 | 플랫폼·도입 비용과 판단 |
|---|---|---|
| [Manim의 항 대응 구현](https://github.com/ManimCommunity/manim/blob/main/manim/animation/transform_matching_parts.py)과 [예제](https://docs.manim.community/en/stable/reference/manim.animation.transform_matching_parts.TransformMatchingTex.html) | TeX 문자열이 같은 부분을 변환한다. 사전 렌더한 영상은 재생이 단순하나 입력 변경 후 다시 생성해야 한다 | Python과 TeX 환경, [MIT](https://github.com/ManimCommunity/manim/blob/main/LICENSE). 대응·분해 연출을 참고하고 같은 모양의 역할은 별도 기록한다 |
| [GeoGebra Apps API](https://geogebra.github.io/docs/reference/en/GeoGebra_Apps_API/) | 구성 객체를 변경하고 갱신을 구독한다. 도형 의존 계산을 재사용할 수 있으나 별도 세션과 양방향 동기화가 든다 | 웹 삽입과 [상업적 이용 별도 조건](https://www.geogebra.org/license). 직접 조작 사례로 참조 |
| [Desmos 계산기 API](https://www.desmos.com/api/v1.12/docs/index.html) | 식·점·뷰포트를 조작하고 변화를 관찰한다. 그래프 표본화를 맡길 수 있으나 세부 계산 사건은 따로 만들어야 한다 | 웹 스크립트와 API 키, 서비스 이용 및 오프라인 재배포 조건 확인 필요. 로컬 기본 기능 의존에서 제외 |
| [VisuAlgo 정렬](https://visualgo.net/en/sorting) | 막대 변화와 의사코드·재생 위치를 같이 읽는다. 작은 배열의 사건 설명에 적합하고 긴 기록의 탐색 비용은 별도 검토한다 | [사이트 이용 안내](https://visualgo.net/register)에 따라 웹 사용과 복제·변형을 구별한다. 상호작용만 참고한다 |
| [Jupyter와 ipywidgets](https://ipywidgets.readthedocs.io/en/stable/examples/Using%20Interact.html) | 함수 인자와 슬라이더, 연속 변경과 수동 실행을 연결한다. 고비용 호출은 커널 왕복과 대기가 생긴다 | 브라우저와 커널 설치·상태 초기화가 필요하다. [위젯 BSD-3-Clause](https://github.com/jupyter-widgets/ipywidgets/blob/main/LICENSE). 코드 실습 후보 |

## 표시와 연출

브라우저 표준 API는 별도 라이브러리 배포 없이 호스트 구현을 쓴다. 같은 장면의 선택·글꼴·이미지 추출을 실제 대상 WebView에서 비교해야 한다.

| 후보 | 표현 및 조작 | 비용과 적용 시점 |
|---|---|---|
| [SVG](https://developer.mozilla.org/en-US/docs/Web/SVG) | 벡터·텍스트와 객체별 DOM 이벤트 | 작은 격자와 축에 우선 적용한다. 노드가 늘면 스타일·배치 비용을 잰다 |
| [Canvas 2D](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API) | 픽셀과 경로 일괄 그리기 | 영상과 조밀한 점 후보. 선택 인덱스·키보드 대체 표현·해상도별 다시 그리기가 필요하다 |
| [WebGL](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API) | GPU 버퍼와 셰이더로 대량 도형·3D 처리 | 드라이버 차이, 컨텍스트 손실과 선택값 읽기 비용이 있다. 장면 라이브러리부터 비교한다 |
| [WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API) | 계산과 그리기 파이프라인을 함께 구성할 수 있다 | 호스트·어댑터 지원, 셰이더와 장치 복구·수치 검산 부담이 크다. 복사 포함 이득이 관측될 때 검토한다 |
| [D3의 키 기반 결합](https://d3js.org/d3-selection/joining) · [ISC](https://github.com/d3/d3/blob/main/LICENSE) | 데이터별 추가·변경·제거, 축과 척도 | 웹 차트에 부분 도입한다. 동일 DOM을 화면 프레임워크와 동시에 소유하지 않는다 |
| [PixiJS](https://pixijs.com/8.x/guides/concepts/performance-tips) · [MIT](https://github.com/pixijs/pixijs/blob/dev/LICENSE) | 반복 스프라이트와 이벤트, 일괄 그리기 | 대규모 2D 후보. 텍스트 재생성·필터·선택 영역과 GPU 텍스처 비용이 있다 |
| [Three.js](https://threejs.org/manual/en/cleanup.html) · [MIT](https://github.com/mrdoob/three.js/blob/dev/LICENSE) | 3D 장면·카메라·광선 선택 | 공간 단원 후보. 모델 좌표 변환과 기하·재질·텍스처 해제 책임이 남는다 |
| [Web Animations](https://developer.mozilla.org/en-US/docs/Web/API/Animation/currentTime) | 현재 시간을 지정해 DOM 효과 탐색 | 단순 투명도·이동 후보. Canvas와 설명은 공통 위치에서 따로 평가한다 |
| [Motion](https://motion.dev/docs/animate) · [코어 MIT](https://github.com/motiondivision/motion/blob/main/LICENSE.md) | 웹 요소·SVG·수치의 순차와 중첩 전환 | 공통 전환이 늘 때 비교한다. 보간기와 세션의 시계가 어긋나지 않게 직접 이동을 시험한다 |
| [GSAP Timeline](https://gsap.com/docs/v3/GSAP/Timeline/) · [자체 무상 약관](https://gsap.com/community/standard-license/) | 라벨·상대 배치·중첩과 탐색 | 복잡한 저작에는 유리하다. 저작 도구 배포 조건 및 시간선 생성·폐기와 역탐색 시 부수효과를 검토한다 |

### 수식 선택의 기준

[KaTeX](https://katex.org/docs/supported.html)는 HTML 조판과 명시적 표식이 가능하다([MIT](https://github.com/KaTeX/KaTeX/blob/main/LICENSE)). 첫 단원의 짧은 식을 로컬 글꼴과 함께 시험한다. [MathJax](https://docs.mathjax.org/en/latest/output/index.html)는 웹에서 CommonHTML과 SVG를 비교할 수 있다([Apache-2.0](https://github.com/mathjax/MathJax/blob/master/LICENSE)). 지원 수식·접근성·벡터 출력에 차이가 있으면 로드·재조판 시간과 선택 영역을 같은 식으로 비교한다.

렌더링 트리는 실제 글자 위치를 알려 주지만 버전과 줄바꿈에 민감하다. 원문에 역할을 명시하면 저작 비용이 조금 늘어도 반복 항과 실행 근거를 유지한다. [SymPy](https://docs.sympy.org/latest/tutorials/intro-tutorial/calculus.html)는 미분과 식 검산에 유용하지만 정규화로 원래 항 순서가 달라질 수 있다. 따라서 의미는 [항 대응](../mld/engine.md)이 소유하고 조판 결과는 위치, 기호 모듈은 수학적 근거로 사용한다.

## 계산과 유지 비용

- 제공 모듈과 [워커의 버퍼 전송](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects)은 웹 셸에서 배포가 단순하다. 소유권을 넘긴 버퍼를 이전 화면이 다시 사용할 수 없으므로 표시 중인 자료의 수명과 인계 시점을 정한다.
- Python 프로세스는 [NumPy matmul](https://numpy.org/doc/stable/reference/generated/numpy.matmul.html)과 [SciPy solve_ivp](https://docs.scipy.org/doc/scipy/reference/generated/scipy.integrate.solve_ivp.html)의 벡터 연산·적분·사건 탐지를 활용한다. [NumPy](https://numpy.org/doc/stable/license.html), [SciPy](https://github.com/scipy/scipy/blob/main/LICENSE.txt), [SymPy](https://github.com/sympy/sympy/blob/master/LICENSE)는 BSD 계열이다. OS별 바이너리, 시작·복사와 환경 고정 비용 때문에 첫 행렬 단원에서는 검산에 우선 쓴다.
- [OpenCV filter2D](https://docs.opencv.org/4.x/d4/d86/group__imgproc__filter.html)는 상관을 수행한다([4.5 이상 Apache-2.0](https://opencv.org/license/)). [PyTorch 자동미분](https://docs.pytorch.org/docs/stable/notes/autograd.html)은 역방향 그래프를 활용한다([BSD 계열 및 포함 코드 고지](https://github.com/pytorch/pytorch/blob/main/LICENSE)). 네이티브 패키지·가속기 호환과 대형 중간값 보관 비용을 감안해 [별도 교육용 실행](../mld/playback.md)과 필요한 출력만 대조한다.

## 측정 계획과 자원 수명

목표는 드래그할 때 손을 따라 후보가 움직이고, 항을 왕복할 때 같은 근거가 보이며, 새 단원을 반복해 열어도 이전 장면의 자원이 쌓이지 않는 것이다. 현재 기기별 실측 기준선은 없다.

| 부하 | 병목 가설과 대응 | 비교할 관측 |
|---|---|---|
| 수식·그래픽 다수 | 원문·스타일·글꼴별 조판 캐시, 바뀐 값 슬롯과 강조만 갱신 | 최초 표시와 반복 선택의 지연, 영역 오차 |
| 수천 원소·점 | 보이는 범위만 배치, 정적 축 분리, 밀집 구간 집계와 원소 역조회 | 같은 선택에서 SVG·Canvas·일괄 그리기의 프레임 시간과 누락 |
| 큰 관계 그래프 | CPU 배치를 워커로 옮기고 변경 이웃과 보이는 선만 갱신 | 노드 이동부터 연결 갱신까지 지연과 선택 일치 |
| 고해상도 영상 | 변경 타일과 경계만 계산, GPU 업로드·읽기 최소화 | 원본 픽셀 검산과 전송 포함 시간·최대 메모리 |
| 긴 적분 | 계산과 표시 빈도 분리, 저장점 간격별 재구성 | 먼 위치 탐색 지연과 저장 바이트 |
| 신경망·텐서 | 층별 요약과 선택 절편만 화면에 전달 | 구간 요청량, CPU·GPU 메모리와 원본 대조 |
| 3D | 메시 공유, 변경 변환만 갱신, 시야 밖 제외 | 시점 회전과 선택 지연, 장면 닫기 전후 자원 |
| 동시 비교 | 공통 자산만 공유하고 실행별 관측과 카메라 분리 | 단일 대비 두 화면의 지연과 서로 다른 위치 혼입 여부 |

화면 상태에는 선택과 구간 참조를 둔다. 매 프레임 전체 이력을 복사하면 배열 크기에 비례해 할당과 정리 비용이 늘고 입력이 밀린다. CPU는 사건·정렬·선택과 필요한 배치를, GPU는 반복 그리기와 검산된 병렬 처리 후보를 맡는다. 판본·실행·구간·표시 설정 중 결과에 영향을 주는 키로 캐시한다. 패널을 닫으면 구독·애니메이션을 해제하고 마지막 사용자가 떠난 버퍼·텍스처·작업자를 정리한다. 재생성 가능한 캐시와 저장한 관측은 수명이 다르다.

동일 기기·셸·해상도에서 첫 로드와 반복 사용을 나누고 같은 입력 경로를 재생한다. 입력→후보 표시, 확정→실제 결과, 탐색→첫 일치 장면의 중앙값·상위 지연, 프레임 간격 분포와 최대 메모리를 기록한다. 관찰자가 놓친 조작·끊긴 설명과 대조해 목표를 정한다. 수치는 실행 제한으로 쓰지 않는다.

## 임시 검증에서 확인한 범위

제품과 분리한 임시 스크립트로 [원본](../../../content/transform/unit.yaml)을 읽었다. 재검증 시 아래 조건과 기대값을 사용한다.

1. Python 별도 프로세스에서 네 cases와 p=(1,3)을 각각 오른쪽 행렬부터 행·열 순으로 누적했다. 두 변환 각각 NumPy matmul과 일치했고 네 expect를 만족했다. 마지막 조건의 최종점은 (−3,2)였다. 기본 여덟 사건에서 같은 누적 소스 줄과 서로 다른 순번을 확인했다. Python 예제의 줄 확인이며 배포한 TypeScript의 소스 맵 검증은 남는다.
2. 다섯 실행 × 여덟 사건 × 세 cues × 시작·절반·끝에서 순차로 유지한 표시 합을 역순 직접 평가와 대조했다. 360개 위치에서 표시 합·열별 항·combine 피연산자와 진행률이 일치했다. write 끝에서만 합을 바꿨다. 장면 픽셀과 실제 재생 속도는 측정하지 않았다.
3. Node 24와 KaTeX 0.16.47, jsdom 26에서 row의 두 조각과 x+x의 두 출현을 원문 순서로 구분했다. 생성한 htmlClass 명령만 허용해 HTML 출력에서 네 대상이 각각 한 영역으로 조회됐다. 실험은 통제된 입력을 썼다. 외부 원문의 임의 HTML을 허용하는 근거가 아니다. 중첩·매크로·개행·폰트 변경과 실제 클릭·이동은 대상 셸에서 검증해야 한다.

Ubuntu 데스크톱의 첫 검증 결과는 [기술 결정](tech-analysis.md)에 기록한다. 독립 프로세스 계산 성공만으로 화면 반응성이나 취소·복구·GPU 호환성을 판단할 수 없다.

## 편집형 예제의 실행 환경

FR-14에는 npm으로 고정한 [Pyodide](https://github.com/pyodide/pyodide) 314.0.8을 사용한다. 별도 OS Python 설치와 로컬 커널 관리 없이 오프라인에서 실제 Python 문법과 줄 추적을 지원한다. 실행마다 Wasm 초기화 비용이 들고 브라우저의 JS Promise Integration에 의존한다. 장면과 고속 실험은 기존 TypeScript 연산을 유지한다. [실행 경계](../mld/desktop.md#python-실행-경계)를 참조한다.
