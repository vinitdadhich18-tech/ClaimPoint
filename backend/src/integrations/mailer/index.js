import nodemailer from 'nodemailer';
import { logger } from '../../utils/logger.js';

let transporter = null;

function getSmtpTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  return transporter;
}

function maskEmail(email) {
  const [local, domain] = String(email || '').split('@');
  if (!domain) return '[redacted]';
  return `${local.slice(0, 1)}***@${domain}`;
}

export async function sendEmail({ to, subject, text }) {
  const driver = process.env.MAIL_DRIVER || 'console';

  if (driver === 'console') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('MAIL_DRIVER=console is not allowed in production');
    }
    logger.info('MOCK Mailer (console)', { to: maskEmail(to), subject });
    return { status: 'sent', driver: 'console' };
  }

  const mail = getSmtpTransporter();
  try {
    await mail.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to,
      subject,
      text,
    });
    logger.info('SMTP email sent', { to: maskEmail(to), subject });
    return { status: 'sent', driver: 'smtp' };
  } catch (err) {
    logger.error('SMTP email failed', {
      to: maskEmail(to),
      subject,
      error: err.message,
    });
    throw err;
  }
}
