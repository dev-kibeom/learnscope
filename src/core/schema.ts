import { z } from "zod";

// Electron의 CSP는 런타임 코드 생성을 허용하지 않는다. 스키마 생성 전에 설정한다.
z.config({ jitless: true });

export { z };

export const identifier = z.string().regex(/^[^\s/@]+$/);
