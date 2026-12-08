/**
 * Lightweight transactional email helper (fetch-based, zero extra SDK).
 * Configure EMAIL_API_KEY and EMAIL_FROM for production delivery (e.g. Resend).
 */
export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ sent: boolean }> {
  const apiKey = process.env.EMAIL_API_KEY;
  const from = process.env.EMAIL_FROM || "noreply@yumeverse.local";
  if (!apiKey) {
    return { sent: false };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from,
        to: params.to,
        subject: params.subject,
        text: params.text,
      }),
    });
    return { sent: res.ok };
  } catch {
    return { sent: false };
  }
}
