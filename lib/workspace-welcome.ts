import { intailliumEmailLogo } from "./intaillium-email-logo";

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (match) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[match] ?? match));

/** Build an invite draft only. Issuance and sending are separate operator actions. */
export function workspaceWelcomeEmail(input: { business: string; givenName: string; email: string; setupUrl?: string; approvedSetupOrigin?: string; now?: Date }) {
  let setup: URL | undefined;
  if (input.setupUrl) {
    setup = new URL(input.setupUrl);
    if (setup.protocol !== "https:" || setup.username || setup.password || setup.origin !== input.approvedSetupOrigin)
      throw new Error("Invitation link is not on the approved EM² identity origin");
  }
  const e = escapeHtml;
  const subject = `Set up your EM² account for ${input.business}`;
  const intro = `Your ${input.business} workspace is ready. Set your password to get started.`;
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
    text: [`Welcome to EM², ${input.givenName}.`, intro, `Sign-in email: ${input.email}`, setup ? `Set my password: ${setup.href}` : "Preview only: password button inactive.", "EM² is a product of IntAillium Ltd.", footer, copyright, companySite].join("\n\n"),
    html: `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:20px 12px;background:#f6f4ef;color:#1d2d38;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:552px;margin:auto;background:#fff;border:1px solid #e8e3d9"><tr><td style="padding:25px 28px 16px;color:#1d2d38;font:700 26px/1 Georgia,serif">EM²</td></tr><tr><td style="padding:18px 28px 29px;font-size:15px;line-height:1.55"><h1 style="font:400 33px/1.13 Georgia,serif;margin:0 0 13px;color:#1d2d38">Welcome to EM², ${e(input.givenName)}.</h1><p style="margin:0 0 18px;color:#46535a">${e(intro)}</p><p style="margin:0 0 19px;color:#1d2d38;font-size:14px;overflow-wrap:anywhere"><span style="color:#5f676b;font-size:11px">SIGN-IN EMAIL</span><br>${e(input.email)}</p>${button}</td></tr><tr><td bgcolor="#ffffff" style="padding:12px 28px;border-top:1px solid #dbe4ed;color:#495c75;font-size:11px;line-height:1.45"><strong style="color:#21334c">EM² is a product of IntAillium Ltd.</strong><br>${footer}<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:8px;border-top:1px solid #dbe4ed"><tr><td style="padding:7px 0 0;font-size:10px;color:#495c75">${copyright}</td><td align="right" width="112" style="padding:7px 0 0"><a href="${companySite}" aria-label="IntAillium website"><img src="cid:${logoCid}" width="106" alt="IntAillium" style="display:block;border:0;max-width:100%;height:auto"></a></td></tr></table></td></tr></table></body></html>`,
  };
}
