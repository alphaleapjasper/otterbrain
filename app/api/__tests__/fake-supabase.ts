/**
 * Minimal in-memory stand-in for the parts of the Supabase client the routes use:
 * from(table).select/insert/update/delete with eq/not/order/limit, single/maybeSingle, and rpc.
 */
type Row = Record<string, unknown>;

export interface FakeDb {
  tables: Record<string, Row[]>;
  rpc: Record<string, (args: Row) => unknown>;
}

export function fakeSupabase(db: FakeDb) {
  return {
    rpc: async (name: string, args: Row) => ({ data: db.rpc[name]?.(args) ?? null, error: null }),
    from(table: string) {
      db.tables[table] ??= [];
      const rows = db.tables[table];
      const filters: ((r: Row) => boolean)[] = [];
      let mode: "select" | "insert" | "update" | "delete" = "select";
      let payload: Row | null = null;
      let inserted: Row[] = [];

      const run = (): Row[] => {
        const matched = rows.filter((r) => filters.every((f) => f(r)));
        if (mode === "update" && payload) for (const r of matched) Object.assign(r, payload);
        if (mode === "delete") db.tables[table] = rows.filter((r) => !matched.includes(r));
        return mode === "insert" ? inserted : matched;
      };

      const builder = {
        select: () => builder,
        upsert: (v: Row | Row[], opts?: { onConflict?: string; ignoreDuplicates?: boolean }) => {
          mode = "insert";
          const keys = opts?.onConflict?.split(",") ?? null;
          inserted = [];
          for (const one of Array.isArray(v) ? v : [v]) {
            const row: Row = { id: crypto.randomUUID(), ...one };
            if (keys && rows.some((r) => keys.every((k) => r[k] === row[k]))) continue;
            rows.push(row);
            inserted.push(row);
          }
          return builder;
        },
        insert: (v: Row) => {
          mode = "insert";
          const row: Row = { id: crypto.randomUUID(), ...v };
          const dupe =
            (table === "quiz_answers" && rows.some((r) => r.quiz_id === row.quiz_id && r.question_id === row.question_id)) ||
            (table === "game_states" && rows.some((r) => r.user_id === row.user_id)) ||
            (table === "paper_marks" && rows.some((r) => r.attempt_id === row.attempt_id && r.q === row.q));
          if (!dupe) rows.push(row);
          inserted = dupe ? [] : [row];
          (builder as { _error?: unknown })._error = dupe ? { code: "23505", message: "duplicate" } : null;
          return builder;
        },
        update: (v: Row) => {
          mode = "update";
          payload = v;
          return builder;
        },
        delete: () => {
          mode = "delete";
          return builder;
        },
        eq: (k: string, v: unknown) => {
          filters.push((r) => r[k] === v);
          return builder;
        },
        not: (k: string, _op: string, v: unknown) => {
          filters.push((r) => r[k] !== v && r[k] !== undefined);
          return builder;
        },
        is: (k: string, v: unknown) => {
          filters.push((r) => (r[k] ?? null) === v);
          return builder;
        },
        lte: (k: string, v: string) => {
          filters.push((r) => String(r[k]) <= v);
          return builder;
        },
        order: () => builder,
        limit: () => builder,
        single: async () => {
          const r = run();
          return r[0] ? { data: r[0], error: null } : { data: null, error: { message: "not found" } };
        },
        maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
        then: (resolve: (v: { data: Row[]; error: unknown }) => unknown) =>
          Promise.resolve(resolve({ data: run(), error: (builder as { _error?: unknown })._error ?? null })),
      };
      return builder;
    },
  };
}
