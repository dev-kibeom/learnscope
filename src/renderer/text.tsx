import katex from "katex";
import { Lexer, type Token, type Tokens } from "marked";
import { Fragment, memo } from "react";

import { EnvironmentFilm, EstimateFilm, JourneyFilm, RouteFilm } from "./gridAnimations";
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
export function Article({ text, go }: { text: string | Token[]; go: (id: string) => void }) {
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
          if (role === "정의" || role === "수식" || role === "핵심") {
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
            if (image.href === "grid:environment")
              return <EnvironmentFilm key={key} caption={image.text} />;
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
                .map((s: string, j: number) => (j % 2 ? <MathText key={s} tex={s} /> : s))}
            </Fragment>
          );
        default:
          return t.raw;
      }
    });
  }
  return render(typeof text === "string" ? Lexer.lex(text) : text);
}
