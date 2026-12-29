import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Block } from "../core/content";
import { MathText } from "./text";
import "./python.css";

type Result = {
  line?: number;
  counts?: number[];
  variables?: Record<string, string>;
  output?: string;
  error?: string;
  done?: boolean;
};
const origin = "practice://local";

type Props = {
  example: NonNullable<Block["python"]>;
  source: string;
  edit: (code: string) => void;
};
export function PythonLab({ title, ...props }: Props & { title?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="history code-reading" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>코드 읽기 · {title ?? "Python"}</summary>
      {open && <Editor {...props} />}
    </details>
  );
}
function Editor({ example, source, edit }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const [start, setStart] = useState<{ step: boolean }>();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>();
  const line = result?.line;
  const lines = source.split("\n");
  const current = line ? lines[line - 1] : "";
  useEffect(() => {
    function receive(event: MessageEvent<Result>) {
      if (!frame.current || event.source !== frame.current.contentWindow || event.origin !== origin)
        return;
      setBusy(false);
      setResult(event.data);
      if (event.data.done || event.data.error) setStart(undefined);
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);
  useLayoutEffect(() => {
    const el = editor.current;
    if (!el || !line) return;
    const top = (line - 1) * 24;
    if (top < el.scrollTop || top + 48 > el.scrollTop + el.clientHeight)
      el.scrollTop = top - el.clientHeight / 2;
  }, [line]);
  function stop() {
    setStart(undefined);
    setBusy(false);
    setResult(undefined);
  }
  function run(step: boolean) {
    setBusy(true);
    if (start) frame.current?.contentWindow?.postMessage({ step }, origin);
    else {
      setResult(undefined);
      setStart({ step });
    }
  }
  const values = result?.variables ?? {};
  const labels = example.bars?.labels ?? [];
  const bars = result?.counts ?? [];
  const activeNames = new Set(current?.match(/[\p{L}_][\p{L}_0-9]*/gu));
  return (
    <section className="python">
      <small>PYTHON · 코드 실습</small>
      {example.note && <p>{example.note}</p>}
      <h2>{example.task}</h2>
      <div className="row">
        <button type="button" className="primary" disabled={busy} onClick={() => run(false)}>
          {start ? "끝까지 실행" : "실행"}
        </button>
        <button type="button" disabled={busy} onClick={() => run(true)}>
          한 줄 실행
        </button>
        {start && (
          <button type="button" onClick={stop}>
            중지
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            stop();
            edit(example.source);
          }}
        >
          예제 초기화
        </button>
        <small role="status">
          {busy
            ? "실행 중…"
            : result?.error
              ? "오류"
              : result?.done
                ? "실행 완료"
                : start
                  ? "일시정지"
                  : "코드를 수정할 수 있습니다."}{" "}
          {line && `· ${line}행`}
        </small>
      </div>
      {start && (
        <iframe
          ref={frame}
          title="Python 실행 환경"
          hidden
          src={`${origin}/index.html`}
          onLoad={() =>
            frame.current?.contentWindow?.postMessage(
              { ...start, source, bars: example.bars },
              origin,
            )
          }
        />
      )}
      <div className="python-panes">
        <div>
          <textarea
            ref={editor}
            spellCheck={false}
            wrap="off"
            rows={Math.max(5, Math.min(16, lines.length))}
            aria-label="Python 코드"
            value={source}
            style={
              line
                ? {
                    backgroundImage: "linear-gradient(var(--tint),var(--tint))",
                    backgroundPosition: `0 ${10 + (line - 1) * 24}px`,
                  }
                : undefined
            }
            onChange={(e) => {
              stop();
              edit(e.target.value);
            }}
          />
          <small>편집하면 실행이 중지됩니다. 변경한 코드는 이 절에 자동 저장됩니다.</small>
        </div>
        <div>
          <b>수식과 변수</b>
          <dl>
            {Array.from(new Set([...Object.keys(example.symbols), ...Object.keys(values)])).map(
              (name) => (
                <div key={name} data-active={activeNames.has(name)}>
                  <dt>
                    {Object.hasOwn(example.symbols, name) && (
                      <MathText tex={example.symbols[name]} />
                    )}{" "}
                    <code>{name}</code>
                  </dt>
                  <dd>{Object.hasOwn(values, name) ? values[name] : "—"}</dd>
                </div>
              ),
            )}
          </dl>
        </div>
      </div>
      <b>실행 결과</b>
      <pre>
        {result?.output || (result ? "출력 없음" : "실행하면 print 결과가 여기에 표시됩니다.")}
      </pre>
      {result?.error && <p role="alert">{result.error}</p>}
      {bars.map((n, i) => (
        <div className="row" key={labels[i]}>
          {labels[i]} <meter min={0} max={Math.max(...bars, 1)} value={n} />
          {n}회
        </div>
      ))}
    </section>
  );
}
