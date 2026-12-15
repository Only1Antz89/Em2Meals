import { intailliumEmailLogo } from "./intaillium-email-logo";

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (match) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[match] ?? match));

/** Build an invite draft only. Issuance and sending are separate operator actions. */
export function workspaceWelcomeEmail(input: { business: string; givenName: string; email: string; setupUrl?: string; approvedSetupOrigin?: string; now?: Date; replacement?: boolean }) {
  let setup: URL | undefined;
  if (input.setupUrl) {
    setup = new URL(input.setupUrl);
    if (setup.protocol !== "https:" || setup.username || setup.password || setup.origin !== input.approvedSetupOrigin)
      throw new Error("Invitation link is not on the approved EM² identity origin");
  }
  const e = escapeHtml;
  const subject = `Set up your EM² account for ${input.business}`;
  const intro = `Your ${input.business} workspace is ready. Set your password to get started.`;
  const replacement = input.replacement && setup
    ? `Here’s a fresh link to set your password for your ${input.business} workspace in EM².`
    : "";
  const completion = `Once you’ve set it, sign in using ${input.email}. Your existing workspace and recipes are unchanged.`;
  const footer = "If you received this email in error, please disregard and delete it. Do not forward this message or use its links.";
  const year = (input.now ?? new Date()).getUTCFullYear();
  const copyright = `© ${year > 2025 ? `2025–${year}` : "2025"} IntAillium Ltd. All rights reserved.`;
  const logoCid = "intaillium@em2";
  const companySite = "https://intaillium.com/";
  const button = setup
    ? `<a href="${e(setup.href)}" style="display:inline-block;background:#1d2d38;color:#fff;padding:12px 18px;border-radius:4px;text-decoration:none;font-size:14px;font-weight:600">Set my password</a>`
    : '<span style="display:inline-block;background:#1d2d38;color:#fff;padding:12px 18px;border-radius:4px;font-size:14px;font-weight:600">Set my password</span>';
  return {
    subject,
    inlineImages: [{ filename: "intaillium.png", base64: intailliumEmailLogo, contentType: "image/png", cid: logoCid }],
    text: replacement && setup ? [`Hi ${input.givenName},`, `${replacement} Set my password: ${setup.href}`, completion, "Thanks,\nIntAillium Support", footer, copyright].join("\n\n") : [`Welcome to EM², ${input.givenName}.`, intro, `Sign-in email: ${input.email}`, setup ? `Set my password: ${setup.href}` : "Preview only: password button inactive.", "EM² is a product of IntAillium Ltd.", footer, copyright, companySite].join("\n\n"),
    html: `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:22px 12px;background:#f7f5ef;color:#1d2d38;font-family:Arial,Helvetica,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:auto;background:#fffefb;border:1px solid #d9dcd4;border-radius:9px;overflow:hidden"><tr><td bgcolor="#1d2e38" style="padding:23px 31px 24px;border-bottom:2px solid #c3a965;background:#1d2e38;color:#fff4db"><table width="100%" role="presentation" cellspacing="0" cellpadding="0"><tr><td valign="middle"><div style="font:500 37px/1 Georgia,'Times New Roman',serif;letter-spacing:-.035em">Em<span style="font-size:28px;vertical-align:6px">²</span></div><div style="padding-top:6px;font:bold 9px Arial,Helvetica,sans-serif;letter-spacing:.17em;color:#dce4e5">CATERING PLATFORM</div></td><td valign="middle" align="right" style="font:bold 9px Arial,Helvetica,sans-serif;letter-spacing:.15em;color:#efdaa2">ACCOUNT SETUP</td></tr></table></td></tr><tr><td style="padding:31px 31px 32px;font-size:15px;line-height:1.55">
<p style="margin:0 0 10px;color:#76612f;font:700 10px/1.45 Arial,Helvetica,sans-serif;letter-spacing:.17em;text-transform:uppercase">${e(input.business)}</p>
<h1 style="font:400 38px/1.1 Georgia,'Times New Roman',serif;letter-spacing:-.027em;margin:0 0 13px;color:#1d2d38">${replacement ? `Hi ${e(input.givenName)},` : `Welcome to EM², ${e(input.givenName)}.`}</h1>
<p style="margin:0 0 21px;color:#394c55">${replacement ? e(replacement) : "Set a password to access your catering workspace."}</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #e4dac3;margin:0 0 20px"><tr><td style="padding-top:12px;color:#1d2d38;font-size:14px;line-height:1.5;overflow-wrap:anywhere"><span style="color:#76612f;font-size:10px;font-weight:700;letter-spacing:.12em">SIGN-IN EMAIL</span><br>${e(input.email)}</td></tr></table>${button}${replacement ? `<p>${e(completion)}</p><p>Thanks,<br>IntAillium Support</p>` : ""}</td></tr><tr><td bgcolor="#ffffff" style="padding:12px 31px;border-top:1px solid #dbe4ed;color:#495c75;font-size:11px;line-height:1.45"><strong style="color:#21334c">EM² is a product of IntAillium Ltd.</strong><br>${footer}<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:8px;border-top:1px solid #dbe4ed"><tr><td style="padding:7px 0 0;font-size:10px;color:#495c75">${copyright}</td><td align="right" width="112" style="padding:7px 0 0"><a href="${companySite}" aria-label="IntAillium website"><img src="cid:${logoCid}" width="106" alt="IntAillium" style="display:block;border:0;max-width:100%;height:auto"></a></td></tr></table></td></tr></table></body></html>`,
  };
}
