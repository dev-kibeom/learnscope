import { createContext, useContext, useLayoutEffect, useState } from "react";

export const KnowledgeOpen = createContext(false);

// 본문 안의 각 재생기는 독립적으로 시작하고 지식 열람 시 함께 멈춘다.
export function usePlayback() {
  const inspecting = useContext(KnowledgeOpen);
  const [playing, play] = useState(false);
  useLayoutEffect(() => {
    if (inspecting) play(false);
  }, [inspecting]);
  return [playing && !inspecting, play] as const;
}
