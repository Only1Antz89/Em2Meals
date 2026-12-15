import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

let signedIn = null;
let queried = [];
let failed = false;
let authReads = 0;
const fixture = {
  identity: { getChatGPTUser: async () => { authReads++; return signedIn; } },
  accounts: { accountsReady: () => true, accountMetadata: async (email) => {
    queried.push(email);
    if (failed) throw Error("Fixture unavailable");
    return email === "owner@example.test" ? {emailVerified:true, last_sign_in:new Date(1)} : null;
  } },
  db: { getDb: () => ({prepare: (sql) => {
    assert.equal(sql, "SELECT id, revision, updated_at FROM workspaces WHERE id IN (?, ?)");
    return {bind: (...ids) => { assert.deepEqual(ids, ["live","sample"]); return { all:async () => ({results:[{id:"live",revision:8,updated_at:"2026-12-08"}]}) }; }};
  }}) },
};
globalThis.__EM2_PLATFORM_DASHBOARD_FIXTURE__ = fixture;
const result = await build({
  stdin: { contents:'export * from "./lib/platform-admin";', resolveDir:process.cwd() },
  bundle:true, platform:"node", format:"esm", write:false,
  plugins:[{name:"platform-accounts-fixture",setup(b){
    b.onResolve({filter:/^(@\/app\/chatgpt-auth|\.\/em2-auth|@\/db)$/}, ({path}) => ({
      path:path === "@/db" ? "db" : path === "./em2-auth" ? "accounts" : "identity", namespace:"f",
    }));
    b.onLoad({filter:/.*/,namespace:"f"}, ({path})=>({
      contents:`export const { ${{db:"getDb",accounts:"accountsReady, accountMetadata",identity:"getChatGPTUser"}[path]} } = globalThis.__EM2_PLATFORM_DASHBOARD_FIXTURE__.${path};`,
    }));
  }}],
});
const { platformAdmin, listPlatformBusinesses } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].contents).toString("base64")}`);
test("platform role requires standalone auth and configured verified identity", async () => {
  process.env.AUTH_MODE = "demo";
  process.env.PLATFORM_ADMIN_EMAILS = " OPS@EXAMPLE.TEST ";
  assert.equal(await platformAdmin(), null);
  assert.equal(authReads,0);
  process.env.AUTH_MODE = "password";
  for (const user of [null,{email:"owner@example.test"}]) {
    signedIn=user; assert.equal(await platformAdmin(), null);
  }
  signedIn={email:"ops@example.test",displayName:"Operator"};
  assert.deepEqual(await platformAdmin(), {name:"Operator"});
  delete process.env.PLATFORM_ADMIN_EMAILS;
  assert.equal(await platformAdmin(), null);
});
test("platform overview reads only the two configured owner accounts and activity", async () => {
  process.env.WORKSPACE_OWNER_EMAIL="owner@example.test";
  process.env.DEMO_OWNER_EMAIL="demo@example.test";
  const rows=await listPlatformBusinesses();
  assert.deepEqual(queried, ["owner@example.test","demo@example.test"]);
  assert.deepEqual(rows.map(({signup,revision})=>[signup,revision]), [["Signed in",8],["Not registered",null]]);
  failed=true;
  delete process.env.DEMO_OWNER_EMAIL;
  assert.deepEqual((await listPlatformBusinesses()).map(r=>r.signup),["Status unverified","Not configured"]);
});
