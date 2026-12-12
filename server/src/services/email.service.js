import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export async function sendNotificationEmail(recipients, subject, text) {
  if (!env.brevo.apiKey || !env.brevo.senderEmail || !recipients.length) return false;
  try {
    const batches = [];
    for (let index = 0; index < recipients.length; index += 50)
      batches.push(recipients.slice(index, index + 50));
    await Promise.all(
      batches.map(async (batch) => {
        const response = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            accept: 'application/json',
            'api-key': env.brevo.apiKey,
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            sender: { email: env.brevo.senderEmail, name: env.brevo.senderName },
            to: batch.map(({ email, name }) => ({ email, name })),
            subject,
            textContent: text,
          }),
          signal: AbortSignal.timeout(8_000),
        });
        if (!response.ok) throw new Error(`Brevo returned HTTP ${response.status}`);
      }),
    );
    return true;
  } catch (error) {
    logger.error({ err: error }, 'Notification email delivery failed');
    return false;
  }
}
