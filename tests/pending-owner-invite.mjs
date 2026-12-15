import assert from "node:assert/strict";
import { getMigrations } from "better-auth/db/migration";
import { build } from "esbuild";
import { mkdir } from "node:fs/promises";
if (!/^postgres:\/\/[^/]+@127\.0\.0\.1:\d+\/em2_auth_test$/.test(process.env.EM2_AUTH_DATABASE_URL ?? ""))
  throw Error("Isolated localhost test DB required");
Object.assign(process.env,{
  BETTER_AUTH_URL:"https://em2.example.test",BETTER_AUTH_SECRET:"fixture-do-not-use-this-in-production-1234",AUTH_MODE:"password",
  EM2_MANUAL_ACCOUNTS:"1",RESEND_API_KEY:"fixture",WORKSPACE_OWNER_EMAIL:"owner@example.test",
  EM2_PENDING_OWNER_PREVIOUS_EMAIL:"typo@example.test",PLATFORM_ADMIN_EMAILS:"super@example.test",DEMO_OWNER_EMAIL:"demo@example.test",
});
await mkdir(".sites-runtime",{recursive:true});
await build({
  stdin:{contents:`export * from "./lib/em2-auth";export {POST} from "./app/api/platform-admin/owner-invite/route";export { ownerInviteSettings } from "./lib/platform-owner-invite";`,resolveDir:process.cwd()},
  outfile:".sites-runtime/owner-invite-test.mjs",bundle:true,packages:"external",platform:"node",format:"esm",
  plugins:[{name:"identity-fixture",setup(b){
    b.onResolve({filter:/^@\/app\/chatgpt-auth$/},()=>({path:"identity",namespace:"fixture"}));
    b.onLoad({filter:/.*/,namespace:"fixture"},()=>({contents:"export const getChatGPTUser=async()=>globalThis.fixtureIdentity;"}));
  }}],
});
const {em2Accounts,issueInitialSetupLink,provisionAccount,accountMetadata,ownerInviteSettings,POST}=await import("../.sites-runtime/owner-invite-test.mjs");
const {auth,pool}=em2Accounts();
const mail=[];
globalThis.fetch=async(url,options)=>{
  assert.equal(url,"https://api.resend.com/emails");
  mail.push(JSON.parse(options.body));
  return Response.json({id:"fixture-mail-accepted"});
};
const origin=process.env.BETTER_AUTH_URL;
const call=(email, providedOrigin=origin)=>POST(new Request(origin+"/api/platform-admin/owner-invite",{
  method:"POST",headers:{origin:providedOrigin,"content-type":"application/json"},body:JSON.stringify({email})
}));
const old="typo@example.test", target="owner@example.test";
try {
  await (await getMigrations(auth.options)).runMigrations();
  await provisionAccount(old,"Emma");
  const original = await accountMetadata(old);
  const oldLink=await issueInitialSetupLink(old);
  assert.equal((await call(target)).status,404);
  globalThis.fixtureIdentity={ email:target };
  assert.equal((await call(target)).status,404);
  globalThis.fixtureIdentity={ email:"super@example.test" };
  assert.equal((await call(target,"https://other.example.test")).status,403);
  assert.equal((await call("attacker@example.test")).status,503);
  assert.equal((await accountMetadata(old)).id,original.id);
  const both=await Promise.all([call(target),call(target)]);
  const outcomes=await Promise.all(both.map(r=>r.json()));
  assert.deepEqual(outcomes.map(o=>o.result).sort(),["accepted","link_outstanding"]);
  assert.equal(await accountMetadata(old),null);
  assert.equal((await accountMetadata(target)).id,original.id);
  assert.equal((await accountMetadata(target)).emailVerified,false);
  assert.equal(mail.length,1);
  assert.deepEqual(mail[0].to,[target]);
  assert.equal(mail[0].from,"support@intaillium.com");
  assert.doesNotMatch(JSON.stringify(outcomes),/reset-password|fixture-mail-accepted/);
  const obsolete=await auth.handler(new Request(oldLink));
  assert.match(obsolete.headers.get("location"),/INVALID_TOKEN/);
  const fresh=mail[0].text.match(/https:\/\/em2\.example\.test\/api\/auth\/reset-password\/\S+/)[0];
  const gate=await auth.handler(new Request(fresh));
  const token=new URL(gate.headers.get("location")).searchParams.get("token");
  const password="Local-fixture-long-password";
  assert.ok(token);
  const change=()=>auth.handler(new Request(origin+"/api/auth/reset-password",{
    method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify({token,newPassword:password}),
  }));
  assert.equal((await change()).status,200);
  assert.equal((await change()).status,400);
  assert.equal((await accountMetadata(target)).emailVerified,true);
  assert.equal((await call(target)).status,409);
  assert.equal(mail.length,1);
  process.env.WORKSPACE_OWNER_EMAIL="demo@example.test";
  assert.equal(ownerInviteSettings(),null);
  process.env.WORKSPACE_OWNER_EMAIL="super@example.test";
  assert.equal(ownerInviteSettings(),null);
  console.log("PASS: super-admin and origin enforcement, exact owner identity, atomic correction, previous link revocation, single send, one-use setup, active owner exclusion");
} finally { await pool.end(); }
