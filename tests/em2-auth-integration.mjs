import assert from "node:assert/strict";
import { getMigrations } from "better-auth/db/migration";
import { build } from "esbuild";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { mkdir } from "node:fs/promises";
if (!/^postgres:\/\/[^/]+@127\.0\.0\.1:\d+\/em2_auth_test$/.test(process.env.EM2_AUTH_DATABASE_URL ?? ""))
  throw new Error("This test requires an isolated localhost DB");
process.env.BETTER_AUTH_URL="http://127.0.0.1:40731";
process.env.BETTER_AUTH_SECRET="placeholder-local-fixture-only-a1b2c3d4e5f6g7h8";
process.env.RESEND_API_KEY="local-fixture-never-sent";
process.env.EMAIL_FROM="accounts@example.test";
process.env.AUTH_MODE="password";
await mkdir(".sites-runtime",{recursive:true});
const code=resolve(".sites-runtime/auth-http.mjs");
await build({stdin:{contents:'export {GET,POST} from "./app/api/auth/[...all]/route.ts"; export * from "./lib/em2-auth";',resolveDir:process.cwd()},outfile:code,bundle:true,packages:"external",platform:"node",format:"esm"});
const {GET, POST, em2Accounts, provisionAccount, sendSetupOrReset, accountMetadata, issueInitialSetupLink}=await import(pathToFileURL(code).href);
const {pool,auth}=em2Accounts();
const msg=[];
globalThis.fetch=async (url,options) => {
  assert.equal(url,"https://api.resend.com/emails");
  msg.push(JSON.parse(options.body));
  return Response.json({id:"test-mail"});
};
const origin=process.env.BETTER_AUTH_URL;
const address="superadmin@example.test";
const pass="Tester-long-password-2026!";
async function route(path, body, extra={}) {
  const method=body?"POST":"GET";
  const req=new Request(origin+"/api/auth/"+path,{
    method, headers:{origin,"content-type":"application/json", ...extra},
    ...(body?{body:JSON.stringify(body)}:{}),
  });
  return (body?POST:GET)(req,{params:Promise.resolve({all:path.split("?")[0].split("/")})});
}
function tokenLink(i) { return msg[i].text.match(/http:\/\/\S+/)[0]; }
try {
  const migration=await getMigrations(auth.options);
  assert.match(await migration.compileMigrations(),/em2_auth_user/);
  await migration.runMigrations();
  assert.equal((await route("sign-up/email",{name:"Outside",email:"outside@example.test",password:pass})).status,404);
  assert.equal((await route("admin/create-user",{name:"Outside",email:"outside@example.test"})).status,404);
  assert.equal((await route("sign-in/email",{email:address,password:pass},{origin:"https://other.example"})).status,403);
  assert.equal(await provisionAccount(address,"Super admin"),"created");
  assert.equal(await provisionAccount(address,"Super admin"),"exists");
  assert.equal((await accountMetadata(address)).emailVerified,false);
  await sendSetupOrReset(address);
  assert.deepEqual(msg[0].to,[address]);
  const gate=await route(tokenLink(0).split("/api/auth/")[1]);
  assert.equal(gate.status,302);
  const token=new URL(gate.headers.get("location")).searchParams.get("token");
  assert.ok(token);
  assert.equal((await route("reset-password",{token,newPassword:pass})).status,200);
  assert.equal((await accountMetadata(address)).emailVerified,true);
  assert.equal((await route("reset-password",{token,newPassword:pass})).status,400);
  const sign=await route("sign-in/email",{email:address,password:pass});
  assert.equal(sign.status,200);
  const cookie=sign.headers.getSetCookie().map(s=>s.split(";")[0]).join("; ");
  assert.ok(cookie);
  assert.equal((await auth.api.getSession({headers:new Headers({cookie})})).user.email,address);
  assert.ok((await accountMetadata(address)).last_sign_in);
  assert.equal((await route("request-password-reset",{email:"nobody@example.test",redirectTo:"/reset-password"})).status,200);
  assert.equal(msg.length,1);
  assert.equal((await route("request-password-reset",{email:address,redirectTo:"/reset-password"})).status,200);
  const gate2=await route(tokenLink(1).split("/api/auth/")[1]);
  const token2=new URL(gate2.headers.get("location")).searchParams.get("token");
  const updated=pass+"-updated";
  assert.equal((await route("reset-password",{token:token2,newPassword:updated})).status,200);
  assert.equal(await auth.api.getSession({headers:new Headers({cookie})}),null);
  const sign2=await route("sign-in/email",{email:address,password:updated});
  assert.equal(sign2.status,200);
  const cookie2=sign2.headers.getSetCookie().map(s=>s.split(";")[0]).join("; ");
  assert.equal((await route("sign-out",{}, {cookie:cookie2})).status,200);
  assert.equal(await auth.api.getSession({headers:new Headers({cookie:cookie2})}),null);
  process.env.EM2_MANUAL_ACCOUNTS="1";
  const emma="emma@example.test";
  await provisionAccount(emma,"Emma");
  const mailBefore=msg.length;
  assert.equal((await route("request-password-reset",{email:emma,redirectTo:"/reset-password"})).status,404);
  const previous=await issueInitialSetupLink(emma);
  const latest=await issueInitialSetupLink(emma);
  const expired=await route(previous.split("/api/auth/")[1]);
  assert.match(expired.headers.get("location"),/INVALID_TOKEN/);
  const manual=(await route(latest.split("/api/auth/")[1])).headers.get("location");
  const manualToken=new URL(manual).searchParams.get("token");
  assert.equal((await route("reset-password",{token:manualToken,newPassword:pass})).status,200);
  assert.equal((await route("reset-password",{token:manualToken,newPassword:pass})).status,400);
  assert.equal((await route("sign-in/email",{email:emma,password:pass})).status,200);
  assert.equal(msg.length,mailBefore);
  await assert.rejects(issueInitialSetupLink(emma), /not awaiting setup/);
  console.log("PASS: PostgreSQL migration, private provisioning, mailbox-only activation, one-use links, session revocation, logout, closed signup and generic recovery.");
} finally { await pool.end(); }
