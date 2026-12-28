# LearnScope

행렬의 곱셈 순서를 바꾸면 화면의 점은 왜 다른 곳에 도착할까? LearnScope는 사용자가 직접 입력을 바꾸고, 수식의 한 항과 코드의 한 줄이 그림에 남긴 결과를 따라가는 개인 학습용 데스크톱 플랫폼이다.

현재 **0단계 설계 초안**이다. 실행할 앱이나 설치할 패키지는 없다. [시스템 개요](docs/designs/hld/system-overview.md)에서 전체 흐름을 먼저 볼 수 있다.

| 질문 | 읽을 문서 |
|---|---|
| 누가 무엇을 배우며 어디까지 먼저 만드는가? | [제품 정의와 로드맵](docs/designs/prd/definition.md) · [요구사항과 수락 기준](docs/designs/prd/capability.md) |
| 학습자와 저작자는 어떤 화면을 오가는가? | [작업 공간과 시나리오](docs/designs/prd/use-case.md) |
| 어떤 모듈이 어떤 정보를 결정하는가? | [구성과 의존성](docs/designs/hld/components.md) · [콘텐츠와 기록](docs/designs/hld/data.md) |
| 계산을 어떻게 재생하고 AI와 공유하는가? | [실행과 재현](docs/designs/hld/runtime.md) · [AI 연동](docs/designs/hld/ai.md) |
| 기술을 선택하려면 무엇을 확인해야 하는가? | [기술 비교](docs/designs/prd/tech-analysis.md) |

일반 Markdown과 Mermaid로 읽거나 ArchScope에서 저장소를 열어 `hld.overview`부터 문서 참조를 따라간다. 예를 들어 `execution`의 정의에서 실행 흐름과 데이터 흐름을 찾아 같은 계산이 어디서 생성되고 저장되는지 대조할 수 있다. 운영 기준은 [AGENTS.md](AGENTS.md)에서 찾는다.
