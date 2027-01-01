import katex from "katex";
import { Lexer, type Token, type Tokens } from "marked";
import { Fragment, memo, type ReactNode, useId, useRef, useState } from "react";

import type { Definition, Lesson } from "../core/content";
import { EstimateFilm, JourneyFilm, RouteFilm } from "./gridAnimations";
import { FirstChoice, StartComparison } from "./valueFigures";

export const MathText = memo(function MathText({ tex }: { tex: string }) {
  try {
    const html = katex.renderToString(tex);
    // biome-ignore lint/security/noDangerouslySetInnerHtml: KaTeX with trust disabled
    return <span dangerouslySetInnerHTML={{ __html: html }} />;
  } catch (e) {
    return <mark>{String(e)}</mark>;
  }
});
function Term({
  word,
  definition,
  learned,
  toggle,
  go,
}: {
  word: string;
  definition: Definition;
  learned: boolean;
  toggle: (word: string) => void;
  go: (id: string) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const card = useRef<HTMLSpanElement>(null);
  function preview(source: HTMLButtonElement) {
    if (!document.querySelector(".term-card[data-pinned]:popover-open"))
      card.current?.showPopover({ source });
  }
  function dismiss() {
    const el = card.current;
    if (el && !el.dataset.pinned && !el.matches(":focus-within")) el.hidePopover();
  }
  return (
    <span
      role="none"
      onMouseLeave={dismiss}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) dismiss();
      }}
    >
      <button
        type="button"
        className="term"
        data-learned={learned}
        popoverTarget={id}
        aria-label={`${word} 정의`}
        aria-describedby={id}
        onMouseEnter={(e) => preview(e.currentTarget)}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible")) preview(e.currentTarget);
        }}
        onClick={(e) => {
          e.preventDefault();
          const el = card.current;
          if (!el) return;
          if (el.dataset.pinned) el.hidePopover();
          else {
            el.showPopover({ source: e.currentTarget });
            el.dataset.pinned = "true";
          }
        }}
      >
        {word}
      </button>
      <span
        id={id}
        ref={card}
        popover="auto"
        className="term-card lesson-note"
        data-note="정의"
        onBeforeToggle={(e) => {
          setOpen(e.newState === "open");
          if (e.newState === "closed") delete e.currentTarget.dataset.pinned;
        }}
      >
        {open && (
          <>
            <span className="term-label">정의</span> <Article text={definition.tokens} go={go} />
            <button
              type="button"
              className="link"
              popoverTarget={id}
              popoverTargetAction="hide"
              onClick={() => go(definition.block)}
            >
              처음 배운 곳 → {definition.section}
            </button>
            <button
              type="button"
              className="term-progress"
              aria-pressed={learned}
              popoverTarget={id}
              popoverTargetAction="hide"
              onClick={() => toggle(word)}
            >
              {learned ? "✓ 학습 완료 해제" : "학습 완료"}
            </button>
          </>
        )}
      </span>
    </span>
  );
}

// Match compound terms before their parts, keeping Korean particles outside the button.
export function termRenderer(
  glossary: Lesson["glossary"],
  go: (id: string) => void,
  learned: ReadonlySet<string>,
  toggle: (word: string) => void,
) {
  if (!glossary.size) return (text?: string) => text;
  const words = [...glossary.keys()].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(
    `(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
    "u",
  );
  return (text?: string) =>
    text?.split(pattern).map((word, index) => {
      const key = word + index;
      const definition = glossary.get(word);
      return definition ? (
        <Term
          key={key}
          word={word}
          definition={definition}
          go={go}
          learned={learned.has(word)}
          toggle={toggle}
        />
      ) : (
        word
      );
    });
}

export function Article({
  text,
  go,
  terms = (s) => s,
}: {
  text: string | Token[];
  go: (id: string) => void;
  terms?: (text: string) => ReactNode;
}) {
  function render(tokens: Token[]): React.ReactNode {
    return tokens.map((t, i) => {
      const key = t.raw + i;
      switch (t.type) {
        case "table": {
          const table = t as Tokens.Table;
          return (
            <table key={key} className="article-table">
              <thead>
                <tr>
                  {table.header.map((cell) => (
                    <th scope="col" key={cell.text}>
                      {render(cell.tokens)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row) => (
                  <tr key={row[0].text}>
                    {row.map((cell, j) => (
                      <td key={table.header[j].text}>{render(cell.tokens)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          );
        }
        case "blockquote": {
          const body = t.tokens ?? [];
          const first = body[0];
          const label = first?.type === "paragraph" && first.tokens?.[0];
          const role = label && label.type === "strong" ? label.text : undefined;
          if (role === "정의" || role === "수식" || role === "핵심" || role === "실습 안내") {
            return (
              <div key={key} className="lesson-note" data-note={role}>
                {render(body)}
              </div>
            );
          }
          return (
            <blockquote key={key} className={role === "Q" ? "lesson-note" : undefined}>
              {render(body)}
            </blockquote>
          );
        }
        case "paragraph": {
          const [image] = t.tokens ?? [];
          if (t.tokens?.length === 1 && image.type === "image") {
            if (image.href === "grid:discount") return <RouteFilm key={key} caption={image.text} />;
            if (image.href === "grid:journey")
              return <JourneyFilm key={key} caption={image.text} />;
            if (image.href === "grid:estimates")
              return <EstimateFilm key={key} caption={image.text} />;
            if (image.href === "grid:bellman")
              return <RouteFilm key={key} caption={image.text} reverse />;
            if (image.href === "grid:starts")
              return <StartComparison key={key} caption={image.text} />;
            if (image.href === "grid:first-choice")
              return <FirstChoice key={key} caption={image.text} />;
          }
          return <p key={key}>{render(t.tokens ?? [])}</p>;
        }
        case "heading":
          return <h3 key={key}>{render(t.tokens ?? [])}</h3>;
        case "strong":
          return <b key={key}>{render(t.tokens ?? [])}</b>;
        case "em":
          return <em key={key}>{render(t.tokens ?? [])}</em>;
        case "link":
          if (t.href === "define") return <Fragment key={key}>{render(t.tokens ?? [])}</Fragment>;
          if (t.href === "term") return <Fragment key={key}>{terms(t.text)}</Fragment>;
          return (
            <button
              type="button"
              key={key}
              className="link"
              onClick={() => go(t.href.split("#")[1])}
            >
              {t.text}
            </button>
          );
        case "text":
          return (
            <Fragment key={key}>
              {t.text
                .split("$")
                .map((s: string, j: number) => (j % 2 ? <MathText key={s} tex={s} /> : terms(s)))}
            </Fragment>
          );
        default:
          return t.raw;
      }
    });
  }
  return render(typeof text === "string" ? Lexer.lex(text) : text);
}
