# EM² owner rollout on the existing Vercel project

This is a release checklist, not a production migration script. The first release assigns two fixed workspaces; it does not open self-service business provisioning.

| Workspace | Existing database ID | Owner sign-in setting |
| --- | --- | --- |
| Fork Goodness Baked | `live` | `WORKSPACE_OWNER_EMAIL` (Emma) |
| Juniper Table Catering (fictional) | `sample` | `DEMO_OWNER_EMAIL` (separate controlled mailbox) |

Existing authorised operators in `OWNER_EMAILS` retain Live unless explicitly removed during cutover. Do not include the demo address in that list. `PLATFORM_ADMIN_EMAILS` is a separate allowlist and does not itself grant access to either business. Review both old and new allowlists. Platform administration shows account and activity metadata only. A verified platform administrator lands at `/platform-admin` from the default login; an ordinary business owner lands in their assigned workspace. Set the designated super-admin address in private production configuration, not in the repository, and provision that identity through the restricted Clerk project.

## Release gates

1. Obtain approval of the staged changes and the actual invite copy and recipient before pushing, deploying or sending.
2. Use the existing EM² Vercel project and database. Connect a **production Clerk instance** to the actual production origin with email address + password and password recovery enabled, **restricted sign-ups** and the correct sign-in and sign-up routes. Add production Clerk keys, owner emails and the platform-admin allowlist. Do not use development/test keys for production.
3. Back up the database before cutover. Verify that the existing live workspace remains `live`, and the sample workspace contains only fictional data; preserve their rows. Do not copy live data into sample. If the sample row is missing, the normal initialiser creates synthetic fixtures. Existing legacy sample snapshots may be refreshed by the application's existing schema upgrade.
4. Verify behind preview protection with a separate test database and test Clerk accounts. Validate sign-in, password recovery, access to both assigned workspaces, no cross-workspace reads/writes, no demo email sends/uploads, and a forbidden platform-admin screen for ordinary owners. Confirm the public marketing website and enquiry intake still work.
5. After cutover, verify that signed-out visitors cannot reach live business data and that the operator can sign in. Only then create Emma’s time-limited Clerk invitation with automatic notification disabled, and insert the issued link into the approved EM² email using the renderer. The provider must validate the ticket; the app never stores or chooses a password. Send after approval, once, to the exact approved recipient. Use a separate controlled test address and invitation for Juniper. Never share a plaintext password in a message.
6. Do not roll back to an unprotected public owner workspace. If rollback would restore the legacy demo bypass, protect the owner routes at the hosting layer first.

Additional businesses need explicit tenant provisioning and scoped storage for email, public enquiries and other ancillary tables before self-service business signup can be offered. The two-workspace first release deliberately does not offer it.
