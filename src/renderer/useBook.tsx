import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Lesson } from "../core/content";
import {
  assemble,
  type Book,
  type Change,
  changes,
  mergeGridIntro,
  type SaveStatus,
  writer,
} from "../core/records";

declare global {
  interface Window {
    records: {
      read: () => Promise<Book>;
      save: (batch: Change[], overwrite: boolean) => Promise<void>;
      onClose: (fn: () => Promise<boolean>) => void;
      discardAndClose: () => void;
    };
  }
}
function mergeIntroRecords(book: Book, routes: Routes): Book {
  const sessions = { ...book.sessions };
  for (const route of routes) {
    const saved = sessions[route.id];
    if (route.lesson.key === "rl.grid@1" && saved) sessions[route.id] = mergeGridIntro(saved);
  }
  return { ...book, sessions };
}

type Routes = { id: string; lesson: Lesson }[];
export function useBook(
  initial: Book,
  readError: string | undefined,
  routes: Routes,
  playing: boolean,
  play: (v: boolean) => void,
) {
  const [book, setBook] = useState(() =>
    readError ? initial : mergeIntroRecords(initial, routes),
  );
  const [statusInfo, notify] = useState<SaveStatus>({ pending: false });
  const [loadFailure, setLoadFailure] = useState(readError);
  const [store, setStore] = useState(() => writer(initial, window.records.save, notify));
  const latest = useRef(book);
  async function retryRead() {
    try {
      const loaded = await window.records.read();
      setStore(writer(loaded, window.records.save, notify));
      setBook(
        assemble(
          changes(initial, latest.current),
          mergeIntroRecords(structuredClone(loaded), routes),
        ),
      );
      setLoadFailure(undefined);
    } catch (e) {
      setLoadFailure(String(e));
    }
  }
  useLayoutEffect(() => {
    latest.current = book;
    if (!loadFailure) store.stage(book, playing);
  }, [store, book, playing, loadFailure]);
  const [closeFailed, setCloseFailed] = useState(false);
  const closing = useRef(async () => true);
  useLayoutEffect(() => {
    closing.current = async () => {
      flushSync(() => play(false));
      const ok = loadFailure ? latest.current === initial : !store.dirty || (await store.flush());
      if (!ok) setCloseFailed(true);
      return ok;
    };
  }, [store, loadFailure, initial, play]);
  useLayoutEffect(() => {
    window.records.onClose(() => closing.current());
    function beforeUnload() {
      void closing.current();
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, []);
  const discard = closeFailed && (
    <button type="button" onClick={() => window.records.discardAndClose()}>
      저장하지 않고 종료
    </button>
  );
  const status = loadFailure ? (
    <mark>
      {discard}기록 읽기 실패 · {loadFailure}
      <button type="button" onClick={retryRead}>
        다시 읽기
      </button>
    </mark>
  ) : statusInfo.error ? (
    <mark>
      {discard}미저장 · {statusInfo.error}
      <button type="button" onClick={() => store.flush(true)}>
        {statusInfo.error.includes("다른 창") ? "내 변경으로 다시 저장" : "저장 재시도"}
      </button>
    </mark>
  ) : (
    <small>{playing ? "재생 중" : statusInfo.pending ? "저장 중…" : "로컬 저장됨"}</small>
  );

  return { book, setBook, status };
}
