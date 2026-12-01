const pageSize = 50;

export class GameArchive {
  constructor(ctx) {
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS games (seq INTEGER PRIMARY KEY, room TEXT UNIQUE NOT NULL, record TEXT NOT NULL)");
  }

  async fetch(request) {
    if (request.method === "PUT") {
      const record = await request.text();
      const room = new URL(request.url).pathname.slice(1);
      this.sql.exec("INSERT OR IGNORE INTO games (room, record) VALUES (?, ?)", room, record);
      return new Response(null, { status: 204 });
    }
    const after = Number(new URL(request.url).searchParams.get("after") || 0);
    const rows = this.sql.exec(
      "SELECT seq, record FROM games WHERE seq > ? ORDER BY seq LIMIT ?",
      after, pageSize + 1,
    ).toArray();
    const more = rows.length > pageSize;
    if (more) rows.pop();
    return Response.json({
      records: rows.map(({ record }) => JSON.parse(record)),
      next: more ? rows.at(-1).seq : null,
    }, { headers: { "Cache-Control": "no-store" } });
  }
}
