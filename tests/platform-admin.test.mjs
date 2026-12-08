import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

const account = (email, status = "verified", fields = {}) => ({
  firstName: "Platform operator",
  primaryEmailAddress: { emailAddress: email, verification: { status } },
  lastSignInAt: null,
  ...fields,
});

let authReads = 0;
let signedInUser = null;
let ownerQueries = [];
let dbQuery = null;
let clerkFailure = false;

const originalEnv = { ...process.env };
const clerk = {
  currentUser: async () => { authReads++; return signedInUser; },
  clerkClient: async () => ({
    users: { getUserList: async (query) => {
      ownerQueries.push(query.emailAddress);
      if (clerkFailure) throw new Error("fixture Clerk unavailable");
      return { data: query.emailAddress[0] === "owner@example.test"
        ? [account("owner@example.test", "verified", { lastSignInAt: 1 })]
        : [account("partial-demo@example.test")] };
    } },
  }),
};
const db = {
  getDb: () => ({
    prepare: (sql) => ({
      bind: (...ids) => ({
        all: async () => {
          dbQuery = { sql, ids };
          return { results: [{ id: "live", revision: 8, updated_at: "2026-12-08T10:00:00Z" }] };
        },
      }),
    }),
  }),
};
globalThis.__EM2_PLATFORM_DASHBOARD_FIXTURE__ = { clerk, db };
const compiled = await build({
  stdin: { contents: 'export * from "./lib/platform-admin";', resolveDir: process.cwd() },
  bundle: true, platform: "node", format: "esm", write: false,
  plugins: [{
    name: "platform-admin-fixture",
    setup(b) {
      b.onResolve({ filter: /^(@clerk\/nextjs\/server|@\/db)$/ }, ({ path }) =>
        ({ path: path === "@/db" ? "db" : "clerk", namespace: "fixture" }));
      b.onLoad({ filter: /.*/, namespace: "fixture" }, ({ path }) => ({
        contents: `const fixture = globalThis.__EM2_PLATFORM_DASHBOARD_FIXTURE__.${path};
          export const { ${path === "db" ? "getDb" : "currentUser, clerkClient"} } = fixture;`,
      }));
    },
  }],
});
const { platformAdmin, listPlatformBusinesses } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].contents).toString("base64")}`
);
test.after(() => {
  process.env = originalEnv;
  delete globalThis.__EM2_PLATFORM_DASHBOARD_FIXTURE__;
});

test("never accepts demo and never loads identity without an explicit platform allowlist", async () => {
  process.env.AUTH_MODE = "demo";
  process.env.PLATFORM_ADMIN_EMAILS = "ops@example.test";
  signedInUser = account("ops@example.test");
  assert.equal(await platformAdmin(), null);
  process.env.AUTH_MODE = "clerk";
  delete process.env.PLATFORM_ADMIN_EMAILS;
  assert.equal(await platformAdmin(), null);
  assert.equal(authReads, 0);
});

test("requires the verified, enabled primary email of a signed-in allowlisted admin", async () => {
  process.env.AUTH_MODE = "clerk";
  process.env.PLATFORM_ADMIN_EMAILS = " OPS@EXAMPLE.TEST ";
  for (const user of [null, account("owner@example.test"), account("ops@example.test", "unverified"),
    account("ops@example.test", "verified", { banned: true }), account("ops@example.test", "verified", { locked: true })]) {
    signedInUser = user;
    assert.equal(await platformAdmin(), null);
  }
  signedInUser = account("ops@example.test");
  assert.deepEqual(await platformAdmin(), { name: "Platform operator" });
});

test("looks up only configured owners and activity metadata, never workspace business records", async () => {
  process.env.WORKSPACE_OWNER_EMAIL = "owner@example.test";
  process.env.DEMO_OWNER_EMAIL = "demo@example.test";
  ownerQueries = [];
  const businesses = await listPlatformBusinesses();
  assert.deepEqual(ownerQueries, [["owner@example.test"], ["demo@example.test"]]);
  assert.equal(dbQuery.sql, "SELECT id, revision, updated_at FROM workspaces WHERE id IN (?, ?)");
  assert.deepEqual(dbQuery.ids, ["live", "sample"]);
  assert.deepEqual(businesses.map(({ signup, revision }) => ({ signup, revision })), [
    { signup: "Signed in", revision: 8 },
    { signup: "Not registered", revision: null },
  ]);
});

test("distinguishes unconfigured or unverified lookup from a real signup", async () => {
  delete process.env.DEMO_OWNER_EMAIL;
  clerkFailure = true;
  const businesses = await listPlatformBusinesses();
  assert.deepEqual(businesses.map(({ signup }) => signup), ["Status unverified", "Not configured"]);
});
