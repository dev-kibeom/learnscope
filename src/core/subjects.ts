// 대표 과목 보기에서는 분야별 앞 세 과목을 표시한다.
export const subjects: Record<
  string,
  { field: string; summary: string; before?: string[]; related?: string[]; applications?: string[] }
> = {
  선형대수: {
    field: "수학",
    summary: "벡터와 행렬로 공간의 변환을 표현하고 연립방정식을 풉니다.",
    applications: ["기구학"],
  },
  미적분학: { field: "수학", summary: "변화율과 누적량으로 함수의 움직임과 넓이를 설명합니다." },
  확률론: {
    field: "수학",
    summary: "불확실한 사건을 확률변수와 분포로 나타내고 관측에 따라 예측을 갱신합니다.",
  },
  통계학: {
    field: "수학",
    summary: "표본으로 모집단의 특성을 추정하고 가설을 검토합니다.",
    before: ["확률론"],
    applications: ["머신러닝"],
  },
  이산수학: {
    field: "수학",
    summary: "집합, 논리, 조합과 그래프로 셀 수 있는 구조를 다룹니다.",
    applications: ["라우팅"],
  },
  수치해석: {
    field: "수학",
    summary: "컴퓨터로 방정식의 근과 적분값을 근사하고 오차를 평가합니다.",
    before: ["선형대수", "미적분학"],
    related: ["최적화"],
  },
  최적화: {
    field: "수학",
    summary: "제약을 만족하면서 목적함수를 최소화하거나 최대화하는 해를 찾습니다.",
    before: ["미적분학", "선형대수"],
    applications: ["머신러닝", "경로 계획"],
  },
  미분방정식: {
    field: "수학",
    summary: "현재 상태와 변화율의 관계로 시간에 따른 상태 변화를 예측합니다.",
    before: ["미적분학"],
    related: ["수치해석"],
  },
  기하학: {
    field: "수학",
    summary: "점, 직선, 곡면 사이의 거리와 각도, 투영을 탐구합니다.",
    related: ["선형대수"],
  },

  자료구조: {
    field: "컴퓨터 과학",
    summary: "배열, 트리와 그래프에 데이터를 저장하고 탐색하는 비용을 비교합니다.",
    before: ["이산수학"],
  },
  알고리즘: {
    field: "컴퓨터 과학",
    summary: "문제를 단계별로 푸는 방법을 설계하고 정확성과 효율을 분석합니다.",
    before: ["자료구조"],
    applications: ["경로 계획", "라우팅"],
  },
  운영체제: {
    field: "컴퓨터 과학",
    summary: "프로세스에 CPU와 메모리를 배분하고 장치와 파일을 관리합니다.",
    before: ["컴퓨터 구조"],
    related: ["네트워크 기초"],
  },
  "컴퓨터 구조": {
    field: "컴퓨터 과학",
    summary: "프로세서가 명령을 실행하고 메모리와 데이터를 주고받는 과정을 살펴봅니다.",
  },
  데이터베이스: {
    field: "컴퓨터 과학",
    summary: "데이터를 모델링하고 쿼리와 트랜잭션으로 일관성 있게 관리합니다.",
    before: ["자료구조"],
    related: ["분산 시스템"],
  },
  컴파일러: {
    field: "컴퓨터 과학",
    summary: "소스 코드를 분석해 중간 표현과 실행 명령으로 변환합니다.",
    before: ["자료구조", "컴퓨터 구조"],
  },
  "소프트웨어 공학": {
    field: "컴퓨터 과학",
    summary: "요구사항을 설계로 옮기고 테스트와 변경 관리로 품질을 유지합니다.",
    related: ["데이터베이스"],
    applications: ["로봇 운영체제"],
  },

  강화학습: {
    field: "AI",
    summary: "환경과 상호작용하며 장기 보상을 높이는 행동 정책을 학습합니다.",
    before: ["확률론", "선형대수", "최적화"],
    related: ["머신러닝", "제어공학"],
    applications: ["로봇 지능"],
  },
  머신러닝: {
    field: "AI",
    summary: "데이터에서 규칙을 학습하고 새 사례에 대한 예측을 평가합니다.",
    before: ["선형대수", "확률론"],
  },
  딥러닝: {
    field: "AI",
    summary: "여러 층의 신경망이 입력에서 유용한 표현을 학습하는 과정을 다룹니다.",
    before: ["머신러닝"],
    applications: ["객체 인식", "자연어 처리"],
  },
  "자연어 처리": {
    field: "AI",
    summary: "문장을 토큰과 벡터로 표현하고 의미를 분석하거나 문장을 생성합니다.",
    related: ["생성형 AI"],
  },
  "생성형 AI": {
    field: "AI",
    summary: "데이터 분포를 학습한 모델로 새로운 글이나 이미지를 생성합니다.",
    before: ["딥러닝", "확률론"],
  },
  "지식 표현": {
    field: "AI",
    summary: "개체와 관계, 규칙을 논리식이나 지식 그래프로 표현합니다.",
    before: ["이산수학"],
  },
  "탐색과 추론": {
    field: "AI",
    summary: "가능한 상태를 탐색하거나 알려진 사실과 규칙에서 결론을 도출합니다.",
    before: ["알고리즘"],
    related: ["지식 표현"],
    applications: ["경로 계획"],
  },

  "이미지의 기하": {
    field: "컴퓨터 비전",
    summary: "좌표 변환으로 이미지의 이동, 회전과 축척 변화를 설명합니다.",
    before: ["기하학"],
  },
  "객체 인식": {
    field: "컴퓨터 비전",
    summary: "영상에서 물체의 종류를 판별하고 위치를 찾습니다.",
    related: ["특징 추출"],
    applications: ["로봇 지능"],
  },
  "3D 비전": {
    field: "컴퓨터 비전",
    summary: "여러 시점의 영상과 깊이 정보로 공간의 형태와 위치를 복원합니다.",
    before: ["카메라 모델", "선형대수"],
    related: ["특징 추출"],
  },
  "디지털 영상처리": {
    field: "컴퓨터 비전",
    summary: "픽셀과 주변 밝기값을 이용해 잡음을 줄이고 경계를 강조합니다.",
    related: ["이미지의 기하"],
  },
  "카메라 모델": {
    field: "컴퓨터 비전",
    summary: "공간의 점이 렌즈를 거쳐 영상 좌표로 투영되는 원리를 배웁니다.",
    before: ["이미지의 기하", "선형대수"],
  },
  "특징 추출": {
    field: "컴퓨터 비전",
    summary: "시점이나 조명이 달라져도 비교할 수 있는 특징점과 기술자를 구합니다.",
    before: ["디지털 영상처리"],
  },
  "영상 추적": {
    field: "컴퓨터 비전",
    summary: "연속된 프레임에서 같은 대상의 위치와 움직임을 추정합니다.",
    before: ["디지털 영상처리"],
    related: ["객체 인식", "센서 융합"],
  },

  "네트워크 기초": {
    field: "네트워크",
    summary: "장치가 주소와 프로토콜을 이용해 패킷을 주고받는 과정을 이해합니다.",
  },
  "TCP/IP": {
    field: "네트워크",
    summary: "IP의 패킷 전달과 TCP의 순서 보장, 재전송과 흐름 제어를 살펴봅니다.",
    before: ["네트워크 기초"],
  },
  "분산 시스템": {
    field: "네트워크",
    summary: "여러 컴퓨터가 메시지를 교환하며 작업과 데이터를 일관되게 관리하는 방법을 배웁니다.",
    before: ["운영체제", "TCP/IP"],
    applications: ["로봇 운영체제"],
  },
  라우팅: {
    field: "네트워크",
    summary: "패킷이 목적지에 도달하도록 경로를 선택하고 갱신합니다.",
    before: ["TCP/IP"],
  },
  "무선 통신": {
    field: "네트워크",
    summary: "전파로 신호를 전송하고 여러 장치가 채널을 공유하는 방법을 배웁니다.",
    related: ["네트워크 기초"],
    applications: ["산업용 네트워크"],
  },
  "네트워크 보안": {
    field: "네트워크",
    summary: "통신 상대를 인증하고 전송 중인 데이터와 네트워크 접근을 보호합니다.",
    before: ["TCP/IP"],
  },
  "산업용 네트워크": {
    field: "네트워크",
    summary: "센서와 제어기 사이의 통신 주기와 지연이 제어에 미치는 영향을 살펴봅니다.",
    before: ["네트워크 기초"],
    related: ["제어공학"],
  },

  SLAM: {
    field: "로보틱스",
    summary:
      "동시적 위치 추정 및 지도 작성 기법으로 주변 지도를 만들면서 로봇 자신의 위치를 추정합니다.",
    before: ["선형대수", "확률론", "3D 비전"],
    related: ["센서 융합", "경로 계획"],
  },
  제어공학: {
    field: "로보틱스",
    summary: "목표와 측정값의 차이를 이용해 시스템의 움직임을 조절합니다.",
    before: ["미분방정식"],
    related: ["동역학"],
  },
  "로봇 지능": {
    field: "로보틱스",
    summary: "인지와 계획, 학습을 결합해 상황에 맞는 로봇 행동을 결정합니다.",
    related: ["SLAM", "경로 계획", "제어공학"],
  },
  기구학: {
    field: "로보틱스",
    summary: "관절의 움직임과 로봇 끝단의 위치 및 자세 사이의 관계를 계산합니다.",
    before: ["기하학"],
  },
  동역학: {
    field: "로보틱스",
    summary: "힘과 토크가 로봇의 가속도와 운동에 미치는 영향을 분석합니다.",
    before: ["기구학", "미분방정식"],
  },
  "센서 융합": {
    field: "로보틱스",
    summary: "서로 다른 센서의 관측과 불확실성을 결합해 상태를 추정합니다.",
    before: ["확률론", "선형대수"],
  },
  "경로 계획": {
    field: "로보틱스",
    summary: "장애물과 이동 제약을 고려해 목표까지의 경로를 찾습니다.",
    related: ["기구학"],
  },
  "로봇 운영체제": {
    field: "로보틱스",
    summary: "ROS의 노드와 메시지를 이용해 센서, 인지, 제어 프로그램을 연결합니다.",
    before: ["운영체제"],
    related: ["센서 융합"],
  },
};

export type Link = {
  from: string;
  to: string;
  kind: "선수 지식" | "관련 과목" | "응용 분야" | "공통 학습 자료";
};
export const links: Link[] = [];
for (const [name, subject] of Object.entries(subjects)) {
  for (const from of subject.before ?? []) links.push({ from, to: name, kind: "선수 지식" });
  for (const to of subject.related ?? []) links.push({ from: name, to, kind: "관련 과목" });
  for (const to of subject.applications ?? []) links.push({ from: name, to, kind: "응용 분야" });
}

export function subjectLinks(routes: { subject: string; lesson: object }[]) {
  const result = links.slice();
  for (const [i, a] of routes.entries()) {
    for (const b of routes.slice(i + 1)) {
      if (
        a.subject !== b.subject &&
        subjects[a.subject] &&
        subjects[b.subject] &&
        a.lesson === b.lesson
      )
        result.push({ from: a.subject, to: b.subject, kind: "공통 학습 자료" });
    }
  }
  return result;
}

export function relation(link: Link, name: string) {
  if (link.to === name && link.kind === "응용 분야") return "활용하는 지식";
  if (link.from === name && link.kind === "선수 지식") return "후속 과목";
  return link.kind;
}
