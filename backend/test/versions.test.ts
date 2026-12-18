import { readFile } from "node:fs/promises";
import { it, expect, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createMemoryDatabase } from "../src/db/database.js";
import { runMigrations } from "../src/db/migrate.js";
import { testConfig } from "./helpers.js";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

it("isolates version changes and rejects unauthorized edits", async () => {
  const database = createMemoryDatabase(),
    localStorageDir = await mkdtemp(join(tmpdir(), "kb-"));
  try {
    await runMigrations(database);
    const config = testConfig({
      crawlAllowedOrigins: ["https://example.invalid"],
      adminDevToken: "test-only",
      aiMode: "demo-rag",
      localStorageDir,
    });
    const api = request(await createApp({ database, config }));
    const root = "/api/admin/knowledge/",
      docs = root + "documents",
      auth = { "X-Admin-Token": "test-only" };
    await api.get(docs).expect(403);
    await api.get("/api/admin/dashboard").set(auth).expect(200);
    await api
      .post(docs)
      .set(auth)
      .send({ url: "https://127.0.0.1/private" })
      .expect(400);
    const upload = async (path: string, n: number) =>
      (
        await api
          .post(path)
          .set(auth)
          .field("title", "Refunds")
          .field("canonicalKey", "refunds")
          .attach(
            "file",
            Buffer.from(
              "Refund policy allows refunds within " +
                n +
                " days of purchase. Contact support with a receipt to request your refund.",
            ),
            "policy.txt",
          )
          .expect(200)
      ).body;
    const a = await upload(docs, 10),
      d = docs + "/" + a.documentId;
    const index = async (job: string) =>
      expect(
        (
          await api
            .get(root + "jobs/" + job)
            .set(auth)
            .expect(200)
        ).body.status,
      ).toBe("succeeded");
    const ask = async () =>
      (
        await api
          .post("/api/chat")
          .send({ message: "Refund policy" })
          .expect(200)
      ).body;
    await api
      .post(d + "/activate")
      .set(auth)
      .send(a)
      .expect(409);
    await index(a.jobId);
    await api
      .post(d + "/activate")
      .set(auth)
      .send(a)
      .expect(200);
    expect((await upload(d + "/versions", 10)).duplicate).toBe(true);
    const b = await upload(d + "/versions", 20);
    expect((await ask()).answer).toContain("10 days");
    await index(b.jobId);
    await api
      .post(d + "/activate")
      .set(auth)
      .send(b)
      .expect(200);
    expect((await ask()).answer).toContain("20 days");
    await api
      .post(d + "/versions")
      .set(auth)
      .attach("file", Buffer.from(""), "empty.txt")
      .expect(422);
    expect((await ask()).answer).toContain("20 days");
    await api
      .post(d + "/rollback")
      .set(auth)
      .send(a)
      .expect(200);
    expect((await ask()).answer).toContain("10 days");
    await api
      .post(d + "/archive")
      .set(auth)
      .expect(200);
    expect((await ask()).citations).toEqual([]);
    await api.delete(d).set(auth).expect(200);
    const pdf = await api
      .post(docs)
      .set(auth)
      .field("title", "Handbook")
      .field("canonicalKey", "handbook")
      .attach("file", "seed/output/kalsada-handbook.pdf")
      .expect(200);
    let status = "queued";
    for (let i = 0; i < 100 && status === "queued"; i++)
      status = (await api.get(root + "jobs/" + pdf.body.jobId).set(auth)).body
        .status;
    expect(status).toBe("succeeded");
    await api
      .post(docs + "/" + pdf.body.documentId + "/activate")
      .set(auth)
      .send(pdf.body)
      .expect(200);
    const answer = await api
      .post("/api/chat")
      .send({ message: "Kalsada gangs hideout tiers" })
      .expect(200);
    expect(answer.body.citations[0].versionId).toBe(pdf.body.versionId);
    const html = await readFile("seed/output/knowledge.html", "utf8");
    const mock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(html, { headers: { "content-type": "text/html" } }),
      );
    try {
      const page = await api
        .post(docs)
        .set(auth)
        .send({
          url: "https://example.invalid/knowledge",
          title: "Website",
          canonicalKey: "website",
        })
        .expect(200);
      let state = "queued";
      for (let i = 0; i < 100 && state === "queued"; i++)
        state = (await api.get(root + "jobs/" + page.body.jobId).set(auth)).body
          .status;
      expect(state).toBe("succeeded");
    } finally {
      mock.mockRestore();
    }
  } finally {
    await database.close();
    await rm(localStorageDir, { recursive: true, force: true });
  }
}, 30000);
