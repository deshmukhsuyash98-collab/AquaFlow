const nodemailer = require('nodemailer');

const createTransporter = () => {
  if (process.env.MAIL_USER && process.env.MAIL_PASSWORD) {
    return nodemailer.createTransport({
      host: process.env.MAIL_HOST || 'smtp.gmail.com',
      port: process.env.MAIL_PORT ? parseInt(process.env.MAIL_PORT) : 587,
      secure: false, // true for 465, false for other ports
      auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASSWORD
      }
    });
  }
  return null;
};

const transporter = createTransporter();

async function sendMail({ to, subject, html, text }) {
  if (!transporter) {
    console.log(`[EmailService - Simulated] To: ${to} | Subject: ${subject}`);
    if (text) console.log(`[Email Content]: ${text}`);
    return true;
  }

  try {
    const info = await transporter.sendMail({
      from: `"AquaFlow" <${process.env.MAIL_USER}>`,
      to,
      subject,
      text,
      html
    });
    console.log(`[EmailService] Sent to ${to}: ${info.messageId}`);
    return true;
  } catch (error) {
    console.error(`[EmailService Error] Failed to send email to ${to}:`, error.message);
    return false;
  }
}

async function sendForgotPasswordOtpEmail(email, otpCode) {
  const subject = 'AquaFlow — Password Reset Verification Code';
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
      <h2 style="color: #0284c7;">AquaFlow Security Verification</h2>
      <p>Hello,</p>
      <p>You requested to reset your password. Use the following 6-digit verification code:</p>
      <div style="font-size: 28px; font-weight: bold; letter-spacing: 4px; color: #0369a1; padding: 12px 0;">
        ${otpCode}
      </div>
      <p style="color: #64748b; font-size: 14px;">This code will expire in 10 minutes. If you did not request this, please ignore this email.</p>
    </div>
  `;
  return sendMail({ to: email, subject, html, text: `Your AquaFlow password reset OTP is: ${otpCode}` });
}

async function sendPaymentReminderEmail(email, recipientName) {
  const subject = 'AquaFlow — Water Bill Payment Reminder';
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
      <h2 style="color: #0284c7;">Water Bill Payment Pending</h2>
      <p>Dear ${recipientName || 'Resident'},</p>
      <p>Your monthly water utility bill is pending payment. Please log into your AquaFlow account to view and settle your outstanding dues.</p>
      <p style="color: #64748b; font-size: 14px;">Thank you for contributing to smart, sustainable water conservation.</p>
    </div>
  `;
  return sendMail({ to: email, subject, html, text: `Dear ${recipientName}, your AquaFlow water bill is pending. Please log in to complete payment.` });
}

async function sendInvitationEmail(email, fullName, inviteUrl, colonyName, block, houseNumber) {
  const subject = 'Welcome to AquaFlow — Complete Your Resident Registration';
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
      <h2 style="color: #0284c7;">Welcome to AquaFlow!</h2>
      <p>Dear ${fullName},</p>
      <p>You have been invited by your Community Admin to join <strong>${colonyName || 'AquaFlow Community'}</strong> (${block || ''} - House ${houseNumber || ''}).</p>
      <p style="margin: 24px 0;">
        <a href="${inviteUrl}" style="background-color: #0284c7; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: bold;">
          Accept Invitation & Set Up Account
        </a>
      </p>
      <p style="color: #64748b; font-size: 14px;">Or copy and paste this link in your browser: <br>${inviteUrl}</p>
    </div>
  `;
  return sendMail({ to: email, subject, html, text: `Hello ${fullName}, you've been invited to join AquaFlow. Complete registration: ${inviteUrl}` });
}

module.exports = {
  sendMail,
  sendForgotPasswordOtpEmail,
  sendPaymentReminderEmail,
  sendInvitationEmail
};
