const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (match) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[match] ?? match));

/** Build an invite draft only. Issuance and sending are separate operator actions. */
export function workspaceWelcomeEmail(input: { business: string; givenName: string; email: string; setupUrl?: string; approvedSetupOrigin?: string }) {
  let setup: URL | undefined;
  if (input.setupUrl) {
    setup = new URL(input.setupUrl);
    if (setup.protocol !== "https:" || setup.username || setup.password || setup.origin !== input.approvedSetupOrigin)
      throw new Error("Invitation link is not on the approved EM² identity origin");
  }
  const e = escapeHtml;
  const subject = `Set up your EM² account for ${input.business}`;
  const intro = `Your ${input.business} workspace is ready in EM². Use the button below to set your password, then sign in with this email address.`;
  const reassurance = `Your existing work stays in the ${input.business} workspace.`;
  const footer = "If you weren’t expecting this invitation, you can ignore this email.";
  const button = setup
    ? `<a href="${e(setup.href)}" style="display:inline-block;background:#203440;color:#fff;padding:12px 19px;border-radius:6px;text-decoration:none;font-weight:bold">Set my password</a>`
    : '<span style="display:inline-block;background:#203440;color:#fff;padding:12px 19px;border-radius:6px;font-weight:bold">Set my password</span>';
  return {
    subject,
    text: [`Welcome to EM², ${input.givenName}.`, intro, `Sign-in email: ${input.email}`, setup ? `Set my password: ${setup.href}` : "Preview only: password button inactive.", reassurance, footer].join("\n\n"),
    html: `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:20px 10px;background:#f5f1e8;color:#203440;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:auto"><tr><td style="padding:20px 26px;background:#1d2d38;color:#f2e5c3;font:700 26px Georgia,serif">EM²<br><span style="font:11px Arial;letter-spacing:2px;color:#f2e5c3">CATERING PLATFORM</span></td></tr><tr><td style="padding:26px;background:#fffefa;font-size:15px;line-height:1.55"><p style="margin:0;color:#69552f;font-size:12px;font-weight:bold;letter-spacing:1px">WORKSPACE INVITATION</p><h1 style="font:700 29px Georgia,serif;margin:11px 0 16px">Welcome to EM², ${e(input.givenName)}.</h1><p>${e(intro)}</p><p style="padding:10px 13px;background:#f5f1e8"><strong>Sign-in email</strong><br>${e(input.email)}</p>${button}<p>${e(reassurance)}</p></td></tr><tr><td style="padding:15px 26px;border-top:1px solid #e3d7be;background:#f8f3e8;color:#5e5547;font-size:12px">${footer}</td></tr></table></body></html>`,
  };
}
