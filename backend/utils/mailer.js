const nodemailer = require('nodemailer');

// Build transporter if credentials exist in .env
let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;

  const isPlaceholder = !user || !pass || 
    user.trim() === '' || 
    user.includes('your_email') || 
    user.includes('example.com') || 
    pass.includes('your_gmail_app_password');

  if (!isPlaceholder) {
    if (user.endsWith('@gmail.com') || (host && host.includes('gmail'))) {
      transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user, pass },
        tls: {
          rejectUnauthorized: false
        }
      });
    } else {
      transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
        tls: {
          rejectUnauthorized: false
        }
      });
    }
  }

  return transporter;
};

const getFromAddress = () => {
  const user = process.env.EMAIL_USER;
  if (user && user.endsWith('@gmail.com')) {
    return `"EARIST SOPTracer" <${user}>`;
  }
  return process.env.EMAIL_FROM || '"EARIST SOPTracer" <no-reply@soptracer.edu.ph>';
};

/**
 * Sends a 6-digit OTP email to the registered alumni.
 * Falls back to styled console logging if SMTP is not configured.
 * 
 * @param {string} toEmail - Recipient email address
 * @param {string} otpCode - 6-digit numeric verification code
 * @param {string} recipientName - First name of the recipient
 */
const sendOtpEmail = async (toEmail, otpCode, recipientName = 'Alumnus') => {
  const mailTransporter = getTransporter();

  const fromAddress = getFromAddress();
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
            Thank you for registering your profile with the EARIST SOP Alumni Tracer System.
            Please use the 6-digit verification code below to verify your email address and activate your account:
          </div>
          <div class="otp-container">
            <div class="otp-box">${otpCode}</div>
            <br/>
            <span class="badge">Valid for 10 minutes</span>
          </div>
          <div class="text" style="font-size: 13px; color: #64748b;">
            If you did not request this registration, please safely disregard this email. Do not share this code with anyone.
          </div>
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} Eulogio "Amang" Rodriguez Institute of Science and Technology. All rights reserved.
        </div>
      </div>
    </body>
    </html>
  `;

  if (mailTransporter) {
    try {
      const info = await mailTransporter.sendMail({
        from: fromAddress,
        to: toEmail,
        subject,
        html: htmlContent
      });
      console.log(`[MAILER] OTP email successfully dispatched to ${toEmail} (MessageId: ${info.messageId})`);
      return { success: true, messageId: info.messageId };
    } catch (err) {
      console.error(`[MAILER ERROR] Failed to send email via SMTP to ${toEmail}:`, err.message);
      // Fallback to console log so registration is not blocked during network/auth issues
      logSimulatedEmail(toEmail, otpCode, recipientName);
      return { success: false, error: err.message, fallback: true };
    }
  } else {
    logSimulatedEmail(toEmail, otpCode, recipientName);
    return { success: true, simulated: true };
  }
};

const logSimulatedEmail = (toEmail, otpCode, recipientName) => {
  console.log('\n================================================================');
  console.log('📧 [SOPTRACER EMAIL DISPATCH - DEV SIMULATION]');
  console.log(`Recipient:   ${recipientName} <${toEmail}>`);
  console.log(`Subject:     Your SOPTracer Verification Code: ${otpCode}`);
  console.log(`OTP Code:    >>> [ ${otpCode} ] <<<`);
  console.log('Valid for:   10 minutes');
  console.log('Note:        Configure EMAIL_USER and EMAIL_PASS in .env to send real emails.');
  console.log('================================================================\n');
};

const sendApprovalEmail = async (toEmail, recipientName, username) => {
  const mailTransporter = getTransporter();
  const fromAddress = getFromAddress();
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

  if (mailTransporter) {
    try {
      await mailTransporter.sendMail({ from: fromAddress, to: toEmail, subject, html: htmlContent });
      console.log(`[MAILER] Approval email dispatched to ${toEmail}`);
    } catch (err) {
      console.error(`[MAILER] Failed to send approval email: ${err.message}`);
    }
  } else {
    console.log(`📧 [MAILER SIMULATION] Approval notification sent to ${recipientName} <${toEmail}>`);
  }
};

const sendRejectionEmail = async (toEmail, recipientName, reason) => {
  const mailTransporter = getTransporter();
  const fromAddress = getFromAddress();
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

  if (mailTransporter) {
    try {
      await mailTransporter.sendMail({ from: fromAddress, to: toEmail, subject, html: htmlContent });
      console.log(`[MAILER] Rejection notice dispatched to ${toEmail}`);
    } catch (err) {
      console.error(`[MAILER] Failed to send rejection notice: ${err.message}`);
    }
  } else {
    console.log(`📧 [MAILER SIMULATION] Rejection notice sent to ${recipientName} <${toEmail}>`);
  }
};

/**
 * Sends a 6-digit Password Reset OTP email.
 */
const sendPasswordResetEmail = async (toEmail, otpCode, recipientName = 'Alumnus') => {
  const mailTransporter = getTransporter();
  const fromAddress = getFromAddress();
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

  if (mailTransporter) {
    try {
      const info = await mailTransporter.sendMail({
        from: fromAddress,
        to: toEmail,
        subject,
        html: htmlContent
      });
      console.log(`[MAILER] Password reset email dispatched to ${toEmail} (MessageId: ${info.messageId})`);
      return { success: true, messageId: info.messageId };
    } catch (err) {
      console.error(`[MAILER ERROR] Failed to send reset email to ${toEmail}:`, err.message);
      logSimulatedResetEmail(toEmail, otpCode, recipientName);
      return { success: false, error: err.message, fallback: true };
    }
  } else {
    logSimulatedResetEmail(toEmail, otpCode, recipientName);
    return { success: true, simulated: true };
  }
};

const logSimulatedResetEmail = (toEmail, otpCode, recipientName) => {
  console.log('\n================================================================');
  console.log('🔑 [SOPTRACER PASSWORD RESET - DEV SIMULATION]');
  console.log(`Recipient:   ${recipientName} <${toEmail}>`);
  console.log(`Reset Code:  >>> [ ${otpCode} ] <<<`);
  console.log('Valid for:   15 minutes');
  console.log('================================================================\n');
};

module.exports = { sendOtpEmail, sendApprovalEmail, sendRejectionEmail, sendPasswordResetEmail };

