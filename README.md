# LearnScope

LearnScope는 다양한 분야의 개념과 작동 원리를 눈으로 살펴보고 본문에서 직접 실험하며 필요하면 외부 AI와 함께 탐구하는 로컬 우선 학습 플랫폼이다. 객체 사이의 의존 방향을 바꾸면 어떤 코드가 영향을 받을까? 행렬을 곱하는 순서를 바꾸면 점은 어디에 도착할까? 두 질문 모두 장면을 직접 바꾸고 전후를 대조하며 풀어 간다.

## 설치와 실행

Ubuntu 22.04 데스크톱에서 Node.js 24와 npm 11을 사용한다. nvm 사용자는 저장소에서 `nvm install`로 [.nvmrc](.nvmrc)의 버전을 선택할 수 있다.

```sh
npm ci
npm run dev
```

첫 설치에는 npm 레지스트리와 Electron 바이너리 다운로드 또는 캐시가 필요하다. 개발 모드는 127.0.0.1의 Vite 서버와 앱을 함께 시작한다. 화면 변경 시 새로고침하고 main 변경 시 앱을 재시작한다. 현재 파일 접근용 preload가 없어 electron-vite가 `preload config is missing`을 출력한다. 별도 환경 변수나 Python, 계정, AI 연결은 필요 없다.

4단계 앱에서는 확대와 회전 순서를 바꿔 같은 점이 어디로 가는지 수식과 그림으로 확인할 수 있다. 아직 선택을 저장하지 않는다.

![Ubuntu용 패키지에서 실행한 행렬 변환 화면](docs/designs/prd/screens/desktop.png)

### 개발과 검증

- Linux는 로그인한 그래픽 세션과 GTK 3, NSS, ALSA, GBM, 한글 글꼴이 필요하다. Ubuntu 22.04에서 빠진 경우 `sudo apt install libgtk-3-0 libnss3 libasound2 libgbm1 fonts-noto-cjk`로 설치한다. 전역 npm 도구는 필요 없다.
- `npm run typecheck`는 TypeScript, `npm run check`는 Biome 검사, `npm run format`은 포맷을 적용한다.
- `npm run test:unit`은 화면 없이 계산을 검사한다. `npm test`는 단위 검사 후 빌드하고 임시 프로필로 실제 창을 열어 오프라인 새로고침, 수식·좌표 변경과 종료를 확인한다. `npm run test:desktop`은 기존 빌드를 사용한다.
- `npm run build` 후 `npm start`로 out의 프로덕션 빌드를 연다. 개발 모드 사용 후에는 다시 빌드한다.
- `npm run package`는 다시 빌드하고 현재 플랫폼의 release 하위 실행 폴더를 교체한다. 최초 패키징에도 Electron 다운로드가 필요할 수 있다. Linux x64에서는 폴더 전체를 유지하고 `./release/LearnScope-linux-x64/LearnScope`를 실행한다. 개발 서버나 네트워크가 필요 없다. Windows x64에서는 같은 npm 명령으로 LearnScope-win32-x64 아래 LearnScope.exe를 만드는 구성이며 검증 전이다.

패키지 검사와 선택적 화면 저장은 Linux에서 다음과 같이 실행한다.

```sh
LEARNSCOPE_BINARY="$PWD/release/LearnScope-linux-x64/LearnScope" SHOT=/tmp/learnscope.png npm run test:desktop
```

한글·수식 글꼴, 배율별 잘림, 어두운 테마와 키보드 초점은 실제 창에서도 살핀다. MVP에서는 알려진 해와 사건 순서, 순차 재생과 임의 복원 일치, 입력 교체 후 늦은 응답을 순수 모델에서 검사한다. 실제 파일로 참조 오류·외부 편집 보존을, 데스크톱에서 선택·복귀와 저장 후 재개를 확인한다.

## 설계 찾기

4단계는 [기술 결정과 검증](docs/designs/prd/tech-analysis.md), [시스템 개요](docs/designs/hld/system-overview.md), [구현 모듈과 실행 경계](docs/designs/mld/desktop.md) 순으로 읽는다. ArchScope에서 `mld.desktop`의 implements를 따라 논리 책임을 찾을 수 있다.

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
| 어떤 기술을 언제 도입하는가? | [기술 비교](docs/designs/prd/tech-analysis.md) |

일반 Markdown과 Mermaid로 읽거나 ArchScope에서 저장소를 열어 `hld.overview`부터 문서 참조를 따라간다. 예를 들어 `execution`의 정의에서 실행 흐름과 데이터 흐름을 찾아 같은 계산이 어디서 생성되고 저장되는지 대조할 수 있다. 운영 기준은 [운영 정책](docs/policies/governance.md)에서 찾는다.

1단계는 `prd.ux`에서 시작한다. `ux.learn`으로 화면 이동을 살피고 `prd.workspace`에서 조작별 FR을 확인한 뒤 `hld.runtime`과 `hld.data`에서 실행과 복귀 근거를 찾는다. 화면 그림은 해당 문단에 연결된 정적 SVG다.

2단계는 `mld.content`의 `content.model`에서 시작한다. `mld.activity`의 `activity.flow`는 입력과 관측의 이동을, `mld.authoring`의 `author.flow`는 초안에서 발행까지의 호출을 보여 준다. 예시 파일은 형식 검토용이며 실행 가능한 패키지는 아니다.

3단계는 `hld.components`의 `structure.logical`에서 시작한다. `mld.engine`에서 장면과 수식의 대응을, `mld.playback`에서 실행과 연출 시간을 확인한다. `mld.activity`의 행렬 사례를 따라가며 `hld.ai`의 공유 결과와 `prd.engine-tech`의 검증 범위를 대조할 수 있다.
