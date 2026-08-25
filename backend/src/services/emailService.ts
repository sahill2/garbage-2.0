import nodemailer from 'nodemailer';

let transporterPromise: Promise<nodemailer.Transporter> | null = null;
let isEthereal = false;

const maskEmail = (email: string) => {
  const parts = email.split('@');
  if (parts.length !== 2) return email;
  const namePart = parts[0];
  const domainPart = parts[1];
  if (namePart.length <= 2) {
    return `${namePart}****@${domainPart}`;
  }
  return `${namePart[0]}****${namePart[namePart.length - 1]}@${domainPart}`;
};

const initTransporter = async (): Promise<nodemailer.Transporter> => {
  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || '587');
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;

  const isPlaceholder = !host || !user || !pass || user.includes('your_gmail_address') || pass.includes('your_gmail_app_password');

  let transporter: nodemailer.Transporter;

  if (!isPlaceholder) {
    isEthereal = false;
    console.log('[Email] Configuring transport using SMTP host:', host);
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass }
    });
  } else {
    // If SMTP is missing or placeholder, check if we can fall back to Ethereal for dev/testing
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Email service is not configured.');
    }

    isEthereal = true;
    console.log('[Email] SMTP credentials not configured. Creating Ethereal Email test account for development...');
    try {
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: testAccount.smtp.host,
        port: testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass
        }
      });
    } catch (err) {
      console.warn('[Email] Failed to create Ethereal account. Using JSON transport simulator:', err);
      transporter = nodemailer.createTransport({
        jsonTransport: true
      });
    }
  }

  // Safe connection check
  console.log('[Email] Verifying SMTP connection...');
  try {
    await transporter.verify();
    console.log('[Email] SMTP connection verified');
  } catch (err: any) {
    const safeError = err instanceof Error ? err.message : String(err);
    console.error(`[Email] SMTP connection failed: ${safeError}`);
    throw new Error(`SMTP connection verification failed: ${safeError}`);
  }

  return transporter;
};

const getTransporter = (): Promise<nodemailer.Transporter> => {
  if (!transporterPromise) {
    transporterPromise = initTransporter().catch((err) => {
      transporterPromise = null;
      throw err;
    });
  }
  return transporterPromise;
};

interface SendMailOptions {
  to: string;
  subject: string;
  html: string;
}

export const sendEmail = async (options: SendMailOptions): Promise<void> => {
  const transporter = await getTransporter();
  const from = process.env.SMTP_FROM || '"EcoRoute AI" <no-reply@ecoroute.gov.in>';

  const mailOptions = {
    from,
    to: options.to,
    subject: options.subject,
    html: options.html
  };

  const maskedEmail = maskEmail(options.to);
  console.log(`[Email] Sending verification email to ${maskedEmail}`);

  try {
    const info = await transporter.sendMail(mailOptions);
    if (isEthereal) {
      const previewUrl = nodemailer.getTestMessageUrl(info);
      console.log(`\n======================================================================`);
      console.log(`✉️  [Ethereal Email Simulator] Verification email sent to ${options.to}`);
      console.log(`🔗  Preview URL: ${previewUrl}`);
      console.log(`======================================================================\n`);
    } else if ((transporter as any).options.jsonTransport) {
      console.log(`\n======================================================================`);
      console.log(`✉️  [Offline Email Simulator] Message sent to ${options.to}`);
      console.log(`📄  Content:`, info.message);
      console.log(`======================================================================\n`);
    } else {
      console.log(`[Email] Verification email accepted by SMTP`);
    }
  } catch (error: any) {
    const safeError = error instanceof Error ? error.message : String(error);
    console.error(`[Email] Failed to send email to ${maskedEmail}: ${safeError}`);
    throw new Error(`Email delivery submission failed: ${safeError}`);
  }
};

export const getOTPTemplate = (otp: string): string => {
  return `
    <div style="background-color: #020617; color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; padding: 40px; border-radius: 24px; max-width: 550px; margin: 0 auto; border: 1px solid #1e293b; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.3);">
      <div style="text-align: center; margin-bottom: 28px;">
        <div style="display: inline-flex; align-items: center; gap: 8px; background-color: rgba(16, 185, 129, 0.1); color: #34d399; font-weight: 800; font-size: 11px; letter-spacing: 1.5px; padding: 8px 18px; border-radius: 9999px; border: 1px solid rgba(16, 185, 129, 0.2); text-transform: uppercase;">
          ♻️ EcoRoute AI &bull; Citizen Portal Email Verification
        </div>
      </div>
      
      <h2 style="color: #ffffff; text-align: center; font-size: 24px; font-weight: 800; margin-top: 0; margin-bottom: 12px; letter-spacing: -0.5px;">EcoRoute AI</h2>
      <p style="color: #94a3b8; font-size: 14px; line-height: 1.6; text-align: center; margin-bottom: 28px;">
        Citizen Portal Email Verification
      </p>
      
      <p style="color: #94a3b8; font-size: 14px; line-height: 1.6; text-align: center; margin-bottom: 8px;">
        Your verification code is:
      </p>
      
      <div style="text-align: center; margin: 24px 0;">
        <span style="display: inline-block; background-color: #0f172a; color: #10b981; font-size: 38px; font-weight: 800; letter-spacing: 8px; padding: 14px 36px; border-radius: 16px; border: 1px solid rgba(16, 185, 129, 0.4); box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), inset 0 2px 4px 0 rgba(0, 0, 0, 0.06); font-family: monospace;">
          ${otp}
        </span>
      </div>
      
      <p style="color: #f43f5e; font-size: 13px; text-align: center; font-weight: 700; margin-top: 0; margin-bottom: 28px;">
        This code expires in 5 minutes.
      </p>
      
      <hr style="border: 0; border-top: 1px solid #1e293b; margin: 28px 0;" />
      
      <p style="color: #64748b; font-size: 11px; line-height: 1.5; text-align: center; margin: 0;">
        If you did not request this verification, you can ignore this email.
      </p>
    </div>
  `;
};

