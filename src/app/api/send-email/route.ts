import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { psychologists } from "@/lib/psychologists";
import { isRateLimited } from "@/lib/rateLimit";

const DEFAULT_FROM = "HarmonijaVita sajt <kontakt@harmonijavita.com>";
const EMAIL_REGEX = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
const MAX_NAME = 100;
const MAX_EMAIL = 254;
const MAX_MESSAGE = 5000;

const asText = (value: unknown) =>
	typeof value === "string" ? value.trim() : "";

const escapeHtml = (value: string) =>
	value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");

const renderHtml = (inquiry: {
	recipientName: string;
	senderName: string;
	from: string;
	message: string;
}) => {
	const recipientName = escapeHtml(inquiry.recipientName);
	const senderName = escapeHtml(inquiry.senderName);
	const from = escapeHtml(inquiry.from);
	const mailto = `mailto:${encodeURIComponent(inquiry.from)}`;
	const message = escapeHtml(inquiry.message).replace(/\r?\n/g, "<br>");

	// Email clients need table layout and inline styles.
	return `<!DOCTYPE html>
<html lang="sr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
</head>
<body style="margin:0;padding:0;background-color:#f1efea;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1efea;">
<tr>
<td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#2f3a2f;">
<tr>
<td style="background-color:#4a624a;padding:28px 32px;">
<p style="margin:0 0 6px;font-size:14px;color:#e3e2dd;">HarmonijaVita</p>
<h1 style="margin:0;font-size:22px;line-height:1.3;color:#ffffff;">Novi upit sa sajta</h1>
</td>
</tr>
<tr>
<td style="padding:28px 32px 8px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:15px;line-height:1.5;">
<tr>
<td width="110" valign="top" style="padding:10px 0;color:#667066;border-bottom:1px solid #e3e2dd;">Poruka za</td>
<td valign="top" style="padding:10px 0;font-weight:bold;border-bottom:1px solid #e3e2dd;word-break:break-word;">${recipientName}</td>
</tr>
<tr>
<td width="110" valign="top" style="padding:10px 0;color:#667066;border-bottom:1px solid #e3e2dd;">Ime</td>
<td valign="top" style="padding:10px 0;font-weight:bold;border-bottom:1px solid #e3e2dd;word-break:break-word;">${senderName}</td>
</tr>
<tr>
<td width="110" valign="top" style="padding:10px 0;color:#667066;border-bottom:1px solid #e3e2dd;">Email</td>
<td valign="top" style="padding:10px 0;font-weight:bold;border-bottom:1px solid #e3e2dd;word-break:break-word;"><a href="${mailto}" style="color:#38622c;">${from}</a></td>
</tr>
</table>
</td>
</tr>
<tr>
<td style="padding:20px 32px 8px;">
<p style="margin:0 0 8px;font-size:15px;color:#667066;">Poruka</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr>
<td style="background-color:#f1efea;border-radius:8px;padding:18px 20px;font-size:16px;line-height:1.6;word-break:break-word;">${message}</td>
</tr>
</table>
</td>
</tr>
<tr>
<td style="padding:20px 32px 32px;">
<table role="presentation" cellpadding="0" cellspacing="0">
<tr>
<td style="background-color:#38622c;border-radius:8px;">
<a href="${mailto}" style="display:inline-block;padding:13px 24px;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;">Odgovori klijentu</a>
</td>
</tr>
</table>
<p style="margin:16px 0 0;font-size:13px;line-height:1.5;color:#667066;">Možete i da kliknete „Odgovori“ (Reply) u svom mejlu, odgovor ide direktno klijentu.</p>
</td>
</tr>
</table>
</td>
</tr>
</table>
</body>
</html>`;
};

const badRequest = (error: string) =>
	NextResponse.json({ error }, { status: 400 });

export async function POST(request: NextRequest) {
	let body: Record<string, unknown> | null;
	try {
		body = await request.json();
	} catch {
		return badRequest("Neispravan zahtev");
	}

	// The browser only picks who to contact; the address is looked up here so
	// the form cannot be used to send mail to arbitrary recipients.
	const recipient = psychologists.find((p) => p.id === body?.psychologistId);
	const senderName = asText(body?.senderName).replace(/\s+/g, " ");
	const from = asText(body?.from);
	const message = asText(body?.message);

	if (!recipient || !senderName || !from || !message) {
		return badRequest("Unesite sva obavezna polja");
	}
	if (from.length > MAX_EMAIL || !EMAIL_REGEX.test(from)) {
		return badRequest("Neispravna email adresa");
	}
	if (senderName.length > MAX_NAME || message.length > MAX_MESSAGE) {
		return badRequest("Ime ili poruka su predugački");
	}

	// Hidden field that people never see. Answer with an error, not a fake
	// success, so a real inquiry is never lost silently.
	if (asText(body?.hvExtra)) {
		console.warn("Contact form: blocked by the hidden field");
		return badRequest("Slanje poruke nije uspelo. Molimo pokušajte ponovo.");
	}

	const ip =
		request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
	if (isRateLimited(ip)) {
		console.warn("Contact form: rate limit reached");
		return NextResponse.json(
			{ error: "Poslali ste previše poruka. Pokušajte ponovo za 10 minuta." },
			{ status: 429 }
		);
	}

	const apiKey = process.env.RESEND_API_KEY;
	if (!apiKey) {
		console.error("Contact form: RESEND_API_KEY is not set");
		return NextResponse.json(
			{ error: "Slanje poruke nije uspelo" },
			{ status: 500 }
		);
	}

	try {
		// Resend reports API failures in `error` instead of throwing.
		const { data, error } = await new Resend(apiKey).emails.send({
			from: process.env.CONTACT_FROM || DEFAULT_FROM,
			to: recipient.email,
			bcc: process.env.CONTACT_BCC || undefined,
			replyTo: from,
			subject: `Novi upit sa sajta HarmonijaVita – ${senderName}`,
			text: `Poruka za: ${recipient.name}\nIme: ${senderName}\nEmail: ${from}\n\n${message}\n\nZa odgovor klijentu kliknite „Odgovori“ (Reply).`,
			html: renderHtml({ recipientName: recipient.name, senderName, from, message }),
		});

		if (error) {
			throw new Error(`${error.name}: ${error.message}`);
		}

		return NextResponse.json({ success: true, messageId: data?.id });
	} catch (error) {
		console.error("Contact form: sending failed:", error);
		return NextResponse.json(
			{ error: "Slanje poruke nije uspelo" },
			{ status: 502 }
		);
	}
}
