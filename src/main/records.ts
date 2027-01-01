import { DatabaseSync } from "node:sqlite";
import { assemble, type Book, type Change, changes } from "../core/records.ts";

export function openRecords(path: string) {
  const db = new DatabaseSync(path);
  const seen = new Map<string, string>();
  function transaction(work: () => void) {
    db.exec("BEGIN IMMEDIATE");
    try {
      work();
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  try {
    transaction(() => {
      if (db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='items'").get())
        return;
      db.exec("CREATE TABLE items (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
      if (
        !db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='notebook'").get()
      )
        return;
      // 이전 단일 행은 원본 그대로 보존하고 새 테이블과 한 트랜잭션에서 옮긴다.
      const legacy = db.prepare("SELECT body FROM notebook WHERE id=1").get();
      if (legacy) {
        const book: Book = JSON.parse(String(legacy.body));
        const insert = db.prepare("INSERT INTO items VALUES(?,?)");
        for (const { path, value } of changes({ sessions: {} }, book))
          insert.run(JSON.stringify(path), JSON.stringify(value));
      }
    });
  } catch (error) {
    db.close();
    throw error;
  }
  const get = db.prepare("SELECT value FROM items WHERE key=?");
  const put = db.prepare("INSERT OR REPLACE INTO items VALUES(?,?)");
  const remove = db.prepare("DELETE FROM items WHERE key=?");
  function read() {
    seen.clear();
    const rows = db.prepare("SELECT key,value FROM items").all();
    return assemble(
      rows.map(({ key, value }) => {
        seen.set(String(key), String(value));
        return { path: JSON.parse(String(key)), value: JSON.parse(String(value)) };
      }),
    );
  }
  const conflicts = new Map<string, unknown>();
  function save(batch: Change[], overwrite = false) {
    const entries = batch.map(({ path, value }) => ({
      path,
      key: JSON.stringify(path),
      body: JSON.stringify(value),
    }));
    transaction(() => {
      for (const { path, key, body } of entries) {
        const current = get.get(key)?.value;
        if (
          path.length > 1 &&
          path[1] !== "openedAt" &&
          current !== seen.get(key) &&
          current !== body &&
          !(overwrite && conflicts.has(key) && current === conflicts.get(key))
        ) {
          conflicts.set(key, current);
          throw Error(`다른 창에서 변경한 항목 · ${path.join(" / ")}`);
        }
        if (body === undefined) remove.run(key);
        else put.run(key, body);
      }
    });
    conflicts.clear();
    for (const { key, body } of entries) {
      if (body === undefined) seen.delete(key);
      else seen.set(key, body);
    }
  }
  return { read, save, close: () => db.close() };
}
