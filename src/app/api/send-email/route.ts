import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { psychologists } from "@/lib/psychologists";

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
			html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#333;max-width:600px">
<p><strong>Poruka za:</strong> ${escapeHtml(recipient.name)}<br>
<strong>Ime:</strong> ${escapeHtml(senderName)}<br>
<strong>Email:</strong> ${escapeHtml(from)}</p>
<p>${escapeHtml(message).replace(/\r?\n/g, "<br>")}</p>
<p style="color:#64748b;font-size:13px">Za odgovor klijentu kliknite „Odgovori“ (Reply).</p>
</div>`,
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
