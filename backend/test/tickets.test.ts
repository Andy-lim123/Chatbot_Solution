import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { createApp } from "../src/app.js";
import { createMemoryDatabase, type Database } from "../src/db/database.js";
import { runMigrations } from "../src/db/migrate.js";
import { testConfig } from "./helpers.js";

let database: Database;
let app: Express;

beforeEach(async () => {
  database = createMemoryDatabase();
  await runMigrations(database);
  app = await createApp({
    config: testConfig({ adminDevToken: "testing" }),
    database,
  });
});

afterEach(async () => {
  await database.close();
});

async function createSession(message = "I need help") {
  const response = await request(app)
    .post("/api/chat")
    .send({ message })
    .expect(200);
  return {
    sessionId: response.body.sessionId as string,
    sessionToken: response.body.sessionToken as string,
  };
}

describe("tickets", () => {
  it("supports assignment, two-way replies and resolution", async () => {
    const session = await createSession();
    const response = await request(app)
      .post("/api/tickets")
      .send({
        ...session,
        subject: "Account problem",
        issue: "I cannot access my account. I have not shared a password.",
        transcriptConsent: false,
      })
      .expect(201);
    expect(response.body.ticket.status).toBe("open");

    const replies = await request(app)
      .get(`/api/tickets/${response.body.ticket.id}/replies`)
      .set("X-Session-Id", session.sessionId)
      .set("X-Session-Token", session.sessionToken)
      .expect(200);
    expect(replies.body.ticket.id).toBe(response.body.ticket.id);
    expect(replies.body.replies).toEqual([]);
    const path = "/api/admin/tickets/" + response.body.ticket.id;
    const auth = { "X-Admin-Token": "testing" };
    await request(app)
      .post(path + "/reply")
      .set(auth)
      .send({ body: "Can I help?" })
      .expect(200);
    const inbox = await request(app)
      .get("/api/admin/dashboard")
      .set(auth)
      .expect(200);
    expect(inbox.body.tickets[0]).toMatchObject({
      status: "assigned",
      assigned_to: inbox.body.actor,
      transcript: null,
      replies: ["agent: Can I help?"],
    });
    const thread = "/api/tickets/" + response.body.ticket.id + "/replies";
    await request(app)
      .post(thread)
      .send({ ...session, body: "Yes" })
      .expect(200);
    const updated = await request(app)
      .get(thread)
      .set({
        "X-Session-Id": session.sessionId,
        "X-Session-Token": session.sessionToken,
      })
      .expect(200);
    expect(updated.body.replies.map((r: { body: string }) => r.body)).toEqual([
      "Can I help?",
      "Yes",
    ]);
    await request(app)
      .post(path + "/status")
      .set(auth)
      .send({ body: "resolved" })
      .expect(200);
    await request(app)
      .post(thread)
      .send({ ...session, body: "Closed" })
      .expect(404);
    await request(app).delete(path).expect(403);
    await request(app).delete(path).set(auth).expect(200, { deleted: 1 });
    expect(
      (await database.query("select id from ticket_replies")).rowCount,
    ).toBe(0);
  });

  it("clears only previously resolved tickets, including those outside the dashboard list", async () => {
    const { sessionId } = await createSession();
    const auth = { "X-Admin-Token": "testing" };
    const api = request(app);
    await database.query(
      `insert into tickets(id,session_id,subject,issue,delivery_state,status)
      select gen_random_uuid(),$1,'test','issue','pending',
        case when i=1 then 'open' when i=2 then 'assigned' else 'resolved' end
      from generate_series(1,54) i`,
      [sessionId],
    );
    const { body } = await api
      .get("/api/admin/dashboard")
      .set(auth)
      .expect(200);
    expect(body.resolvedCount).toBe(52);
    for (const t of body.tickets.filter(
      (t: { status: string }) => t.status !== "resolved",
    ))
      await api
        .delete("/api/admin/tickets/" + t.id)
        .set(auth)
        .expect(409);
    const path =
      "/api/admin/tickets/resolved?through=" +
      encodeURIComponent(body.resolvedThrough);
    await api.delete(path).expect(403);
    await api.delete(path).set(auth).expect(200, { deleted: 52 });
    expect((await database.query("select id from tickets")).rowCount).toBe(2);
  });

  it("prevents another session or an invalid token from reading a ticket", async () => {
    const owner = await createSession("Owner question");
    const other = await createSession("Other visitor");
    const created = await request(app)
      .post("/api/tickets")
      .send({
        ...owner,
        subject: "Private support issue",
        issue: "Owner-only details",
      })
      .expect(201);
    const ticketId = created.body.ticket.id as string;

    const otherSession = await request(app)
      .get(`/api/tickets/${ticketId}/replies`)
      .set("X-Session-Id", other.sessionId)
      .set("X-Session-Token", other.sessionToken)
      .expect(404);
    expect(otherSession.body.error.code).toBe("TICKET_NOT_FOUND");

    await request(app)
      .get(`/api/tickets/${ticketId}/replies`)
      .set("X-Session-Id", owner.sessionId)
      .set("X-Session-Token", "f".repeat(64))
      .expect(401);
  });

  it("rejects ticket creation without valid session credentials", async () => {
    const session = await createSession();
    await request(app)
      .post("/api/tickets")
      .send({
        sessionId: session.sessionId,
        sessionToken: "0".repeat(64),
        subject: "Test",
        issue: "Should not be created",
      })
      .expect(401);
    const tickets = await database.query<{ count: number }>(
      "SELECT COUNT(*)::int AS count FROM tickets",
    );
    expect(tickets.rows[0]?.count).toBe(0);
  });
});
