# EM² password-account rollout

Deploy on the existing `em2-meals` Vercel project at `https://em2-meals.vercel.app`. Better Auth runs inside the app. There is no external identity account or custom domain. Standalone Vercel never uses guest or embedded-header sign-in.

| Access | Existing database row | Private production setting |
| --- | --- | --- |
| Fork Goodness Baked | `live` | `WORKSPACE_OWNER_EMAIL` |
| Juniper Table Catering (fictional) | `sample` | `DEMO_OWNER_EMAIL` |
| Platform super admin | No business role implied | `PLATFORM_ADMIN_EMAILS` |

An existing production owner in `OWNER_EMAILS` keeps live access once provisioned. The separate demo address must not be an owner or administrator. Platform admins land on the platform dashboard via the normal sign-in. Do not put account addresses or secrets in GitHub. No open registration.

1. Configure production with a strong generated `BETTER_AUTH_SECRET`, exact HTTPS `BETTER_AUTH_URL`, account addresses, existing `DATABASE_URL`, and existing verified mail sender. Do not place production credentials in Preview. Use disposable PostgreSQL and captured messages for end-to-end tests.
2. Use `node scripts/em2-account-operation.mjs plan` with verified target credentials. The migration must only affect new `em2_auth_*` tables. Record the existing live/sample row IDs and revisions before and after; do not read or copy live customer data into the demo. Run the same command with `migrate` to apply.
3. Run `node scripts/em2-account-operation.mjs provision admin` and, when confirmed, `provision owner` or `provision demo`. This creates accounts without passwords or emails. Account setup emails are an explicit separate action: `send admin`, `send owner`, or `send demo`. Never intercept a real password or activation link. A user can also choose Forgot password to request the same mailbox-only flow. Each setup link expires after an hour and is consumed when used.
4. Stage production without changing the public alias. Verify the password screens, account routing, demo segregation and stability of the pre-existing workspace records. Confirm the verified sender and show the actual draft before external delivery. Confirm the invite recipient and scope. Check authenticated access before asking customers to migrate.
5. Never revert to an unprotected owner workspace. Preserve the previous deployment ID and protect owner routes at the hosting layer before any rollback that would reopen demo access.

## Two-account trial without transactional email

Set `EM2_MANUAL_ACCOUNTS=1` in production. Leave the demo login unconfigured; its existing sample business data is not deleted. Issue a one-time setup link only for each pending verified recipient via the local operator tool:

`node scripts/em2-account-operation.mjs issue-private-link admin <new-private-output-file>`

Use `owner` for the customer account. Send each link only to its intended recipient in a verified private channel. Never put links in logs, an issue, or a shared workspace. The link expires in one hour; issuing a replacement invalidates the earlier one. Public self-service recovery is disabled until a mail provider is configured. For later recovery, use the contact-admin path and re-verify the recipient before making any account changes.
