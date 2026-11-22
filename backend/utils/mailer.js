const nodemailer = require('nodemailer');

let transporter;

function getSmtpTransport() {
  if (transporter) return transporter;

  const user = process.env.EMAIL_USER?.trim();
  const pass = process.env.EMAIL_PASS;
  const host = process.env.SMTP_HOST?.trim() || (user?.endsWith('@gmail.com') ? 'smtp.gmail.com' : '');
  if (!host || !user || !pass) return null;

  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS: !secure,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000
  });
  return transporter;
}

async function deliverMail(kind, message) {
  if (process.env.NODE_ENV === 'development' && process.env.EMAIL_SIMULATION === 'true') {
    return { status: 'simulated' };
  }

  const pass = process.env.EMAIL_PASS?.trim();
  const rawFrom = process.env.EMAIL_FROM?.trim() || '"EARIST SOPTracer" <no-reply@soptrace.ragetech.dev>';

  // Direct Brevo HTTPS REST API dispatch when a Brevo API key (xkeysib-...) is detected
  // This delivers transactional emails in <500ms without SMTP socket timeouts or port blocks
  if (pass?.startsWith('xkeysib-')) {
    try {
      const match = rawFrom.match(/(?:"?([^"]*)"?\s)?(?:<?(.+@[^>]+)>?)/);
      const senderName = match?.[1] || 'EARIST SOPTracer';
      const senderEmail = match?.[2] || 'no-reply@soptrace.ragetech.dev';

      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': pass,
          'content-type': 'application/json',
          'accept': 'application/json'
        },
        body: JSON.stringify({
          sender: { name: senderName, email: senderEmail },
          to: [{ email: message.to }],
          subject: message.subject,
          htmlContent: message.html
        })
      });

      if (res.ok) {
        console.log(`[MAILER] ${kind} email accepted by Brevo.`);
        return { status: 'accepted' };
      }
      console.warn(`[MAILER] ${kind} email rejected by Brevo (HTTP ${res.status}).`);
      return { status: 'failed' };
    } catch {
      console.warn(`[MAILER] ${kind} email could not reach Brevo.`);
      return { status: 'failed' };
    }
  }

  try {
    const smtp = getSmtpTransport();
    const user = process.env.EMAIL_USER?.trim();
    const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
    const from = process.env.EMAIL_FROM?.trim() ||
      (user?.endsWith('@gmail.com') && host === 'smtp.gmail.com' ? `"EARIST SOPTracer" <${user}>` : null);
    if (!smtp || !from) {
      console.warn(`[MAILER] ${kind} email unavailable. Check SMTP configuration.`);
      return { status: 'failed' };
    }

    const result = await smtp.sendMail({ from, ...message });
    if (result.accepted?.length) return { status: 'accepted' };
  } catch (error) {
    const code = typeof error.code === 'string' && /^[A-Z0-9_]+$/.test(error.code) ? error.code : 'SMTP_ERROR';
    console.warn(`[MAILER] ${kind} email failed (${code}).`);
    return { status: 'failed' };
  }

  console.warn(`[MAILER] ${kind} email was not accepted by the relay.`);
  return { status: 'failed' };
}

const sendOtpEmail = async (toEmail, otpCode, recipientName = 'Alumnus') => {

  const subject = `Your SOPTracer Verification Code: ${otpCode}`;

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 24px; color: #1e293b; }
        .card { max-width: 540px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.06); }
        .header { background: linear-gradient(135deg, #991b1b 0%, #7f1d1d 100%); padding: 32px 24px; text-align: center; color: #ffffff; }
        .header h1 { margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.5px; }
        .header p { margin: 6px 0 0; font-size: 13px; color: #fecaca; }
        .content { padding: 32px 28px; }
        .greeting { font-size: 16px; font-weight: 600; color: #0f172a; margin-bottom: 12px; }
        .text { font-size: 14px; line-height: 1.6; color: #475569; margin-bottom: 24px; }
        .otp-container { text-align: center; margin: 28px 0; }
        .otp-box { display: inline-block; background: #f8fafc; border: 2px dashed #991b1b; border-radius: 12px; padding: 16px 36px; letter-spacing: 8px; font-size: 32px; font-weight: 800; color: #991b1b; font-family: monospace; }
        .badge { display: inline-block; font-size: 12px; font-weight: 600; background: #fee2e2; color: #991b1b; padding: 4px 10px; border-radius: 999px; margin-top: 10px; }
        .footer { background: #f8fafc; padding: 20px 28px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="header">
          <h1>EARIST - SOPTracer</h1>
          <p>School of Opportunities & Professional Studies Alumni Network</p>
        </div>
        <div class="content">
          <div class="greeting">Hello, ${recipientName}!</div>
          <div class="text">
            Use the six-digit code below to verify the email address for your SOPTracer registration.
          </div>
          <div class="otp-container">
            <div class="otp-box">${otpCode}</div>
            <br/>
            <span class="badge">Valid for 10 minutes</span>
          </div>
          <div class="text" style="font-size: 13px; color: #64748b;">
            If you did not request this code, you can ignore this email. Do not share the code.
          </div>
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} Eulogio "Amang" Rodriguez Institute of Science and Technology. All rights reserved.
        </div>
      </div>
    </body>
    </html>
  `;

  return deliverMail('verification', { to: toEmail, subject, html: htmlContent });
};

const sendApprovalEmail = async (toEmail, recipientName, username) => {
  const clientUrl = process.env.CLIENT_URL || 'https://soptrace.ragetech.dev';
  const subject = 'Your EARIST SOPTracer Registration Has Been Approved!';

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 24px; color: #1e293b; }
        .card { max-width: 540px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.06); }
        .header { background: linear-gradient(135deg, #059669 0%, #047857 100%); padding: 32px 24px; text-align: center; color: #ffffff; }
        .header h1 { margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.5px; }
        .content { padding: 32px 28px; }
        .greeting { font-size: 16px; font-weight: 600; color: #0f172a; margin-bottom: 12px; }
        .text { font-size: 14px; line-height: 1.6; color: #475569; margin-bottom: 24px; }
        .btn { display: inline-block; background-color: #059669; color: #ffffff; padding: 12px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; }
        .footer { background: #f8fafc; padding: 20px 28px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="header">
          <h1>Registration Approved!</h1>
          <p style="color: #a7f3d0; margin: 6px 0 0; font-size: 13px;">EARIST School of Opportunities & Professional Studies</p>
        </div>
        <div class="content">
          <div class="greeting">Congratulations, ${recipientName}!</div>
          <div class="text">
            The EARIST SOP Administration has reviewed and <strong>approved</strong> your proof of affiliation.
            Your alumni account is now fully active.
          </div>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 14px 18px; border-radius: 8px; margin-bottom: 24px;">
            <span style="font-size: 12px; color: #64748b; display: block;">Username:</span>
            <strong style="font-size: 16px; color: #0f172a;">${username}</strong>
          </div>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${clientUrl}/login" class="btn">Sign In to SOPTracer</a>
          </div>
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} EARIST SOP Alumni Portal.
        </div>
      </div>
    </body>
    </html>
  `;

  return deliverMail('approval', { to: toEmail, subject, html: htmlContent });
};

const sendRejectionEmail = async (toEmail, recipientName, reason) => {
  const subject = 'Update on Your EARIST SOPTracer Registration';

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 24px; color: #1e293b; }
        .card { max-width: 540px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.06); }
        .header { background: linear-gradient(135deg, #b91c1c 0%, #991b1b 100%); padding: 32px 24px; text-align: center; color: #ffffff; }
        .header h1 { margin: 0; font-size: 20px; font-weight: 700; }
        .content { padding: 32px 28px; }
        .reason-box { background: #fef2f2; border-left: 4px solid #ef4444; padding: 14px 18px; border-radius: 4px; margin: 16px 0 24px; color: #991b1b; font-size: 14px; }
        .footer { background: #f8fafc; padding: 20px 28px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="header">
          <h1>Registration Verification Update</h1>
        </div>
        <div class="content">
          <p>Hello, ${recipientName},</p>
          <p>Thank you for submitting your application to the EARIST SOP Alumni Tracer Portal. During review of your proof of affiliation, the following issue was identified:</p>
          <div class="reason-box">
            <strong>Reason:</strong> ${reason || 'Proof document did not match institutional records or was illegible.'}
          </div>
          <p>If you believe this is in error, or if you wish to re-submit with an updated Certificate of Completion or Student ID, please register again with a clear document or contact the EARIST SOP Registrar.</p>
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} EARIST SOP Alumni Portal.
        </div>
      </div>
    </body>
    </html>
  `;

  return deliverMail('rejection', { to: toEmail, subject, html: htmlContent });
};

const sendPasswordResetEmail = async (toEmail, otpCode, recipientName = 'Alumnus') => {
  const subject = `Your SOPTracer Password Reset Code: ${otpCode}`;

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 24px; color: #1e293b; }
        .card { max-width: 540px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.06); }
        .header { background: linear-gradient(135deg, #b91c1c 0%, #7f1d1d 100%); padding: 32px 24px; text-align: center; color: #ffffff; }
        .header h1 { margin: 0; font-size: 22px; font-weight: 700; }
        .header p { margin: 6px 0 0; font-size: 13px; color: #fecaca; }
        .content { padding: 32px 28px; }
        .greeting { font-size: 16px; font-weight: 600; color: #0f172a; margin-bottom: 12px; }
        .text { font-size: 14px; line-height: 1.6; color: #475569; margin-bottom: 24px; }
        .otp-container { text-align: center; margin: 28px 0; }
        .otp-box { display: inline-block; background: #fef2f2; border: 2px dashed #b91c1c; border-radius: 12px; padding: 16px 36px; letter-spacing: 8px; font-size: 32px; font-weight: 800; color: #b91c1c; font-family: monospace; }
        .warning-box { background: #fffbeb; border-left: 4px solid #f59e0b; padding: 12px 16px; border-radius: 6px; font-size: 13px; color: #92400e; margin-top: 20px; }
        .footer { background: #f8fafc; padding: 20px 28px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="header">
          <h1>Password Reset Request</h1>
          <p>EARIST School of Opportunities & Professional Studies</p>
        </div>
        <div class="content">
          <div class="greeting">Hello, ${recipientName}!</div>
          <div class="text">
            We received a request to reset the password for your SOPTracer account.
            Use the 6-digit authorization code below to verify your identity and set a new password:
          </div>
          <div class="otp-container">
            <div class="otp-box">${otpCode}</div>
            <div style="margin-top: 10px; font-size: 12px; color: #64748b;">This code is valid for <strong>15 minutes</strong>.</div>
          </div>
          <div class="warning-box">
            <strong>Security Notice:</strong> If you did not request this password reset, please ignore this email. Your existing password will remain secure and unchanged.
          </div>
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} EARIST SOPTracer Platform. Confidential security dispatch.
        </div>
      </div>
    </body>
    </html>
  `;

  return deliverMail('password reset', { to: toEmail, subject, html: htmlContent });
};

const sendClaimApprovedEmail = (to) => deliverMail('account claim approval', {
  to,
  subject: 'Your SOPTracer account recovery was approved',
  html: '<p>SOP staff approved your proof and linked this email to your alumni record.</p><p>Open the SOPTracer alumni sign-in page, select <strong>Forgot password</strong>, and enter this email to set your password.</p>'
});

const sendClaimDeclinedEmail = (to, nextStep) => deliverMail('account recovery update', {
  to,
  subject: 'Update on your SOPTracer account recovery request',
  html: nextStep === 'register'
    ? '<p>SOP staff reviewed your request and could not match it to an existing alumni record.</p><p>Open the SOPTracer sign-in page and choose <strong>Register your Alumni Profile</strong>. If you believe you already have a record, contact the SOP office before registering.</p>'
    : '<p>SOP staff reviewed your request and could not link this email to an alumni record.</p><p>Contact the EARIST SOP office for help with your record.</p>'
});

module.exports = { sendOtpEmail, sendApprovalEmail, sendRejectionEmail, sendPasswordResetEmail, sendClaimApprovedEmail, sendClaimDeclinedEmail };

