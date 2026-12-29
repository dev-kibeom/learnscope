import katex from "katex";
import { Lexer, type Token } from "marked";
import { Fragment, memo } from "react";

export const MathText = memo(function MathText({ tex }: { tex: string }) {
  try {
    const html = katex.renderToString(tex);
    // biome-ignore lint/security/noDangerouslySetInnerHtml: KaTeX with trust disabled
    return <span dangerouslySetInnerHTML={{ __html: html }} />;
  } catch (e) {
    return <mark>{String(e)}</mark>;
  }
});
export function Article({ text, go }: { text: string; go: (id: string) => void }) {
  function render(tokens: Token[]): React.ReactNode {
    return tokens.map((t, i) => {
      const key = t.raw + i;
      switch (t.type) {
        case "blockquote":
          return <blockquote key={key}>{render(t.tokens ?? [])}</blockquote>;
        case "paragraph":
          return <p key={key}>{render(t.tokens ?? [])}</p>;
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
  return render(Lexer.lex(text));
}
