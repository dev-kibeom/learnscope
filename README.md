# LearnScope

LearnScope는 다양한 분야의 개념과 작동 원리를 눈으로 살펴보고 본문에서 직접 실험하며 필요하면 외부 AI와 함께 탐구하는 로컬 우선 학습 플랫폼이다. 객체 사이의 의존 방향을 바꾸면 어떤 코드가 영향을 받을까? 행렬을 곱하는 순서를 바꾸면 점은 어디에 도착할까? 두 질문 모두 장면을 직접 바꾸고 전후를 대조하며 풀어 간다.

현재 **3단계 설계 초안**이다. 실행할 앱이나 설치할 패키지는 없다. [시스템 개요](docs/designs/hld/system-overview.md)에서 전체 흐름을 먼저 볼 수 있다.

| 질문 | 읽을 문서 |
|---|---|
| 누가 무엇을 배우며 어디까지 먼저 만드는가? | [제품 정의와 로드맵](docs/designs/prd/definition.md) · [요구사항과 수락 기준](docs/designs/prd/capability.md) |
| 학습자와 저작자는 어떤 화면을 오가는가? | [학습 흐름과 화면·스토리보드](docs/designs/prd/use-case.md) |
| 선택·재생·비교는 어떻게 조작하고 표시하는가? | [작업 공간과 시각 디자인](docs/designs/prd/workspace.md) |
| 어떤 모듈이 어떤 정보를 결정하는가? | [구성과 의존성](docs/designs/hld/components.md) · [콘텐츠와 기록](docs/designs/hld/data.md) |
| 장면은 어떻게 바뀌고 외부 AI가 무엇을 조회하고 조작하는가? | [시각화와 실행](docs/designs/hld/runtime.md) · [MCP 연동](docs/designs/hld/ai.md) |
| 같은 개념과 단원을 여러 과정에서 어떻게 쓰는가? | [콘텐츠 모델과 파일 구성](docs/designs/mld/content.md) · [목록 예시](docs/designs/mld/examples/catalog.yaml) |
| 계산과 연출을 어떻게 연결하는가? | [활동 계약과 사례](docs/designs/mld/activity.md) · [행렬 원본](docs/designs/mld/examples/transform/unit.yaml) · [의존성 역전 원본](docs/designs/mld/examples/inversion/unit.yaml) |
| 사람과 외부 AI가 어떻게 함께 고치는가? | [저작·검증·판본 관리](docs/designs/mld/authoring.md) |
| 원하는 연출 중간으로 어떻게 돌아가는가? | [장면과 실행의 연결](docs/designs/mld/engine.md) · [재생·분기·복원](docs/designs/mld/playback.md) · [엔진 기술 비교와 검증](docs/designs/prd/engine-tech.md) |
| 기술을 선택하려면 무엇을 확인해야 하는가? | [기술 비교](docs/designs/prd/tech-analysis.md) |

일반 Markdown과 Mermaid로 읽거나 ArchScope에서 저장소를 열어 `hld.overview`부터 문서 참조를 따라간다. 예를 들어 `execution`의 정의에서 실행 흐름과 데이터 흐름을 찾아 같은 계산이 어디서 생성되고 저장되는지 대조할 수 있다. 운영 기준은 [운영 정책](docs/policies/governance.md)에서 찾는다.

1단계는 `prd.ux`에서 시작한다. `ux.learn`으로 화면 이동을 살피고 `prd.workspace`에서 조작별 FR을 확인한 뒤 `hld.runtime`과 `hld.data`에서 실행과 복귀 근거를 찾는다. 화면 그림은 해당 문단에 연결된 정적 SVG다.

2단계는 `mld.content`의 `content.model`에서 시작한다. `mld.activity`의 `activity.flow`는 입력과 관측의 이동을, `mld.authoring`의 `author.flow`는 초안에서 발행까지의 호출을 보여 준다. 예시 파일은 형식 검토용이며 실행 가능한 패키지는 아니다.

3단계는 `hld.components`의 `structure.logical`에서 시작한다. `mld.engine`에서 장면과 수식의 대응을, `mld.playback`에서 실행과 연출 시간을 확인한다. `mld.activity`의 행렬 사례를 따라가며 `hld.ai`의 공유 결과와 `prd.engine-tech`의 검증 범위를 대조할 수 있다.
