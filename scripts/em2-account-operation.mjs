import { build } from "esbuild";
import { getMigrations } from "better-auth/db/migration";
import { mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

await mkdir(".sites-runtime", {recursive:true});
const entry=resolve(".sites-runtime/em2-account-operation.mjs");
await build({entryPoints:["lib/em2-auth.ts"],outfile:entry,bundle:true,packages:"external",platform:"node",format:"esm"});
const { em2Accounts, provisionAccount, sendSetupOrReset, accountMetadata, issueInitialSetupLink }=await import(pathToFileURL(entry).href);
const [action, which] = process.argv.slice(2);
const { auth, pool }=em2Accounts();
try {
  if (action === "plan" || action === "migrate") {
    const migration=await getMigrations(auth.options);
    // Better Auth compiles an up-to-date schema to a bare ";", which is not a change.
    const sql=(await migration.compileMigrations()).replace(/^[\s;]+$/, "");
    if (sql.trim() && (!/em2_auth_/i.test(sql) || /drop\s|truncate\s|workspaces|team_members/i.test(sql)))
      throw Error("Refusing non-auth schema changes");
    if (action === "plan") console.log(sql || "EM² account schema is current");
    else { await migration.runMigrations(); console.log("EM² account schema migrated"); }
  } else if (action === "provision" || action === "status" || action === "send" || action === "issue-private-link") {
    const setting={admin:"PLATFORM_ADMIN_EMAILS", owner:"WORKSPACE_OWNER_EMAIL", demo:"DEMO_OWNER_EMAIL"}[which];
    const email=setting && process.env[setting]?.trim().toLowerCase();
    if (!email || email.includes(",")) throw Error("Configure one dedicated address for that role first");
    if (action === "provision") console.log(await provisionAccount(email, {admin:"Platform administrator",owner:"Emma",demo:"Juniper Table Catering"}[which]));
    else if (action === "status") {
      const account=await accountMetadata(email);
      console.log(account ? (account.emailVerified ? "password set" : "awaiting password setup") : "not provisioned");
    } else if (action === "issue-private-link") {
      const file = process.argv[4];
      if (!file || process.env.EM2_MANUAL_ACCOUNTS !== "1" || which === "demo") throw Error("Specify manual mode and a private output file for admin or owner");
      await writeFile(file, "", { mode:0o600, flag:"wx" });
      try { await writeFile(file, await issueInitialSetupLink(email), { mode:0o600 }); }
      catch (error) { throw error; }
      console.log("One-time setup link prepared without sending email");
    } else {
      const account=await accountMetadata(email);
      if (!account || account.emailVerified) throw Error("Only unactivated accounts may be sent a first-password email here");
      await sendSetupOrReset(email);
      console.log("Setup email accepted");
    }
  } else throw Error("Specify plan, migrate, provision, status, issue-private-link or send");
} finally { await pool.end(); }
