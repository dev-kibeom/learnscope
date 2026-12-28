# 운영 책임과 변경 권한

LearnScope는 [development-operations](https://github.com/dev-kibeom/development-operations/tree/bd3ee8e08ef0dba72ae5e75796aab2135ef4b1d0)의 Governance, 설계·소유권, Git, 검증·자체 검토·인계 원칙을 아래와 연결 문서 범위로 채택한다. [ArchScope](https://github.com/dev-kibeom/archscope/tree/df1a1612821f19389af9eaef3d67bf03d38a3fff)의 작업별 진입 방식도 참고했다. 외부 정책 변경은 자동 적용되지 않는다.

제품 범위와 아키텍처의 최종 결정은 프로젝트 소유자에게 있다. 수행자는 요청 안에서 방법 선택, 수정, 검증과 자체 검토를 진행한다. 기존 결정과 실제 충돌하거나 범위가 달라지는 부분은 영향과 선택지를 제시한다. 테스트 결과나 병합만으로 제품 결정을 추론하지 않는다.

- AGENTS는 에이전트 안내를, 이 정책은 권한과 Git 기준을, [설계 정책](design.md)은 의미별 원본을 정한다. [변경 절차](procedures/change.md)는 수행 방법을 다룬다. 양식과 도구는 판단을 보조한다.
- 통합 기준은 main이다. 초기 빈 기준선 이후 변경은 단기 브랜치로 제안한다. 작업 유형은 feat, refact, fix, docs, test, chore 중 골라 `docs/learnscope-product-foundation`처럼 소문자와 하이픈으로 범위를 표현한다.
- 별도 지시가 없으면 검토한 변경을 로컬 커밋으로 전달한다. 원격 게시와 PR은 요청 범위에서 수행한다. 병합은 해당 PR에 대한 명시적 지시가 있을 때만 검토한 head, 대상과 적용 조건을 확인하고 수행한다.
