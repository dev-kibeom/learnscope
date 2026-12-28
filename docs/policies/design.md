# 설계와 검증 기준

내부 문서와 PR은 한국어로 작성하고 식별자와 공식 명칭은 유지한다. 제품 요구, 관찰 근거, 제안, 미결정을 구별한다. 구현 파일 없이도 책임, 제약과 정상·예외 결과를 읽을 수 있게 한다.

| 판단 | 의미를 정의하는 곳 |
|---|---|
| 목적·범위·성공 | Product Definition |
| 관찰할 요구와 수락 조건 | Capability. Use Case는 해당 ID를 인용한다 |
| 기술 대안과 근거 | Technology Analysis |
| 경계와 공통 전략 | System Overview |
| 구성과 의존, 데이터 소유·이동, 시간 순서, 외부 교환 | 각각 Components, Data, Runtime, Communication |

설계 변경 시 영향받는 의미의 원본을 찾고 [공통 헤더와 관점별 본문](https://github.com/dev-kibeom/development-operations/blob/bd3ee8e08ef0dba72ae5e75796aab2135ef4b1d0/docs/templates/design-header.md)에서 필요한 항목을 조합한다. [연결 규격](https://github.com/dev-kibeom/development-operations/blob/bd3ee8e08ef0dba72ae5e75796aab2135ef4b1d0/docs/templates/design-information.md)에 따라 문서 첫머리의 design에 id, type, view(해당 시), status와 책임 주체를 적는다. 정의는 한 곳에 두고 references로 문서, describes로 구성을 연결한다. Mermaid 선언 다음 줄에 그림 ID와 목적을 적는다. 이동 시 ID를 보존하고 독립 복제 시 새로 부여한다.

관련 문서와 그림은 바뀐 의미만 갱신한다. 계약에서 기대 동작을 도출하고 구현 결과에 맞춰 요구를 완화하지 않는다. 도구나 양식을 이유로 새 동작 조건이나 산출물을 요구하지 않는다.
