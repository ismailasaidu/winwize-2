import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface EmailRecipient {
  email: string;
  name: string;
}

interface EmailRequest {
  tournamentId: string;
  tournamentTitle: string;
  startTime: string;
  entryFee: number;
  prizePool: number;
  emailType: 'announcement' | 'reminder' | 'starting_soon';
  recipients?: EmailRecipient[];
}

async function sendRawSMTPEmail(
  to: string,
  toName: string,
  subject: string,
  htmlContent: string,
  smtpConfig: { host: string; port: number; user: string; pass: string }
): Promise<{ success: boolean; error?: string; logs: string[] }> {
  const logs: string[] = [];
  
  try {
    logs.push(`🔌 Attempting SMTP connection to ${smtpConfig.host}:${smtpConfig.port}...`);
    
    const conn = await Deno.connect({
      hostname: smtpConfig.host,
      port: smtpConfig.port,
    });
    
    logs.push('✅ TCP connection established');

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    async function readResponse(): Promise<string> {
      const buffer = new Uint8Array(4096);
      const n = await conn.read(buffer);
      if (n === null) throw new Error('Connection closed');
      const response = decoder.decode(buffer.subarray(0, n));
      logs.push(`📨 Server response: ${response.trim()}`);
      return response;
    }

    async function sendCommand(command: string): Promise<string> {
      logs.push(`📤 Sending: ${command.replace(smtpConfig.pass, '***')}`);
      await conn.write(encoder.encode(command + '\r\n'));
      return await readResponse();
    }

    // Read greeting
    const greeting = await readResponse();
    if (!greeting.startsWith('220')) {
      throw new Error(`Unexpected greeting: ${greeting}`);
    }

    // EHLO
    await sendCommand(`EHLO ${smtpConfig.host}`);

    // STARTTLS
    logs.push('🔐 Starting TLS handshake...');
    const tlsResponse = await sendCommand('STARTTLS');
    if (!tlsResponse.startsWith('220')) {
      throw new Error(`STARTTLS failed: ${tlsResponse}`);
    }

    // Upgrade to TLS
    const tlsConn = await Deno.startTls(conn, { hostname: smtpConfig.host });
    logs.push('✅ TLS connection established');

    async function readTlsResponse(): Promise<string> {
      const buffer = new Uint8Array(4096);
      const n = await tlsConn.read(buffer);
      if (n === null) throw new Error('Connection closed');
      const response = decoder.decode(buffer.subarray(0, n));
      logs.push(`📨 Server response: ${response.trim()}`);
      return response;
    }

    async function sendTlsCommand(command: string): Promise<string> {
      logs.push(`📤 Sending: ${command.replace(smtpConfig.pass, '***')}`);
      await tlsConn.write(encoder.encode(command + '\r\n'));
      return await readTlsResponse();
    }

    // EHLO again after TLS
    await sendTlsCommand(`EHLO ${smtpConfig.host}`);

    // AUTH LOGIN
    logs.push(`🔑 Authenticating as: ${smtpConfig.user.substring(0, 3)}***`);
    const authResponse = await sendTlsCommand('AUTH LOGIN');
    if (!authResponse.startsWith('334')) {
      throw new Error(`AUTH LOGIN failed: ${authResponse}`);
    }

    // Send username
    const usernameB64 = btoa(smtpConfig.user);
    const userResponse = await sendTlsCommand(usernameB64);
    if (!userResponse.startsWith('334')) {
      throw new Error(`Username rejected: ${userResponse}`);
    }

    // Send password
    const passwordB64 = btoa(smtpConfig.pass);
    const passResponse = await sendTlsCommand(passwordB64);
    if (!passResponse.startsWith('235')) {
      throw new Error(`Authentication failed: ${passResponse}`);
    }
    logs.push('✅ Authentication successful');

    // MAIL FROM
    logs.push(`📤 Preparing to send email to: ${to}`);
    const mailFromResponse = await sendTlsCommand(`MAIL FROM:<${smtpConfig.user}>`);
    if (!mailFromResponse.startsWith('250')) {
      throw new Error(`MAIL FROM failed: ${mailFromResponse}`);
    }

    // RCPT TO
    const rcptToResponse = await sendTlsCommand(`RCPT TO:<${to}>`);
    if (!rcptToResponse.startsWith('250')) {
      throw new Error(`RCPT TO failed: ${rcptToResponse}`);
    }

    // DATA
    const dataResponse = await sendTlsCommand('DATA');
    if (!dataResponse.startsWith('354')) {
      throw new Error(`DATA command failed: ${dataResponse}`);
    }

    // Send email content
    const emailContent = [
      `From: WinWize <${smtpConfig.user}>`,
      `To: ${toName} <${to}>`,
      `Subject: ${subject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=UTF-8',
      '',
      htmlContent,
      '.',
    ].join('\r\n');

    const sendResponse = await sendTlsCommand(emailContent);
    if (!sendResponse.startsWith('250')) {
      throw new Error(`Email delivery failed: ${sendResponse}`);
    }

    logs.push(`✅ SUCCESS: Email delivered to ${to}`);

    // QUIT
    await sendTlsCommand('QUIT');
    logs.push('👋 SMTP connection closed');
    
    tlsConn.close();

    return { success: true, logs };
  } catch (error) {
    logs.push(`❌ ERROR: ${error.message}`);
    return { success: false, error: error.message, logs };
  }
}

function generateEmailHTML(
  tournamentTitle: string,
  startTime: string,
  entryFee: number,
  prizePool: number,
  emailType: string
): { subject: string; html: string } {
  const formattedDate = new Date(startTime).toLocaleString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  let subject = '';
  let heading = '';
  let message = '';

  switch (emailType) {
    case 'announcement':
      subject = `🎮 New Tournament: ${tournamentTitle}`;
      heading = 'New Tournament Announced!';
      message = `We're excited to announce a new tournament: <strong>${tournamentTitle}</strong>. Join now and compete for amazing prizes!`;
      break;
    case 'reminder':
      subject = `⏰ Reminder: ${tournamentTitle} starts soon!`;
      heading = 'Tournament Starting Soon!';
      message = `Don't forget! <strong>${tournamentTitle}</strong> is starting soon. Make sure you're ready to compete!`;
      break;
    case 'starting_soon':
      subject = `🚀 ${tournamentTitle} is starting now!`;
      heading = 'Tournament Starting Now!';
      message = `<strong>${tournamentTitle}</strong> is about to begin! Join now before it's too late!`;
      break;
    default:
      subject = `🎮 Tournament Update: ${tournamentTitle}`;
      heading = 'Tournament Update';
      message = `There's an update about <strong>${tournamentTitle}</strong>. Check it out!`;
  }

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
  <table role="presentation" style="width: 100%; border-collapse: collapse;">
    <tr>
      <td align="center" style="padding: 40px 0;">
        <table role="presentation" style="width: 600px; max-width: 100%; border-collapse: collapse; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          <!-- Header -->
          <tr>
            <td style="padding: 40px 40px 30px; text-align: center; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 12px 12px 0 0;">
              <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: bold;">🏆 WinWize</h1>
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="padding: 40px;">
              <h2 style="margin: 0 0 20px; color: #1a1a1a; font-size: 24px; font-weight: bold;">${heading}</h2>
              <p style="margin: 0 0 20px; color: #4a5568; font-size: 16px; line-height: 1.6;">${message}</p>
              
              <!-- Tournament Details -->
              <table role="presentation" style="width: 100%; border-collapse: collapse; margin: 30px 0; background-color: #f7fafc; border-radius: 8px; padding: 20px;">
                <tr>
                  <td style="padding: 10px 20px;">
                    <p style="margin: 0; color: #718096; font-size: 14px; font-weight: 600;">Tournament Name</p>
                    <p style="margin: 5px 0 0; color: #1a1a1a; font-size: 16px; font-weight: bold;">${tournamentTitle}</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 10px 20px;">
                    <p style="margin: 0; color: #718096; font-size: 14px; font-weight: 600;">Start Time</p>
                    <p style="margin: 5px 0 0; color: #1a1a1a; font-size: 16px;">${formattedDate}</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 10px 20px;">
                    <p style="margin: 0; color: #718096; font-size: 14px; font-weight: 600;">Entry Fee</p>
                    <p style="margin: 5px 0 0; color: #1a1a1a; font-size: 16px; font-weight: bold;">₦${entryFee.toLocaleString()}</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 10px 20px;">
                    <p style="margin: 0; color: #718096; font-size: 14px; font-weight: 600;">Prize Pool</p>
                    <p style="margin: 5px 0 0; color: #10b981; font-size: 20px; font-weight: bold;">₦${prizePool.toLocaleString()}</p>
                  </td>
                </tr>
              </table>
              
              <!-- CTA Button -->
              <table role="presentation" style="width: 100%; border-collapse: collapse; margin: 30px 0;">
                <tr>
                  <td align="center">
                    <a href="https://winwize.ng/tournaments" style="display: inline-block; padding: 16px 40px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #ffffff; text-decoration: none; border-radius: 8px; font-size: 16px; font-weight: bold; box-shadow: 0 4px 6px rgba(102, 126, 234, 0.3);">Join Tournament</a>
                  </td>
                </tr>
              </table>
              
              <p style="margin: 20px 0 0; color: #718096; font-size: 14px; line-height: 1.6;">Good luck and may the best player win! 🎮</p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 30px 40px; text-align: center; background-color: #f7fafc; border-radius: 0 0 12px 12px;">
              <p style="margin: 0 0 10px; color: #718096; font-size: 14px;">© 2024 WinWize. All rights reserved.</p>
              <p style="margin: 0; color: #a0aec0; font-size: 12px;">You're receiving this email because you're a registered WinWize player.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  return { subject, html };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const logs: string[] = [];
  
  try {
    logs.push('📧 Tournament Email Function Called (Debug Mode)');
    
    const smtpHost = Deno.env.get('SMTP_HOST');
    const smtpPort = parseInt(Deno.env.get('SMTP_PORT') || '587');
    const smtpUser = Deno.env.get('SMTP_USER');
    const smtpPass = Deno.env.get('SMTP_PASS');

    logs.push('🔍 SMTP Configuration Check:');
    logs.push(`   Host: ${smtpHost ? '✅' : '❌'} (${smtpHost || 'missing'})`);
    logs.push(`   Port: ${smtpPort ? '✅' : '❌'} (${smtpPort})`);
    logs.push(`   User: ${smtpUser ? '✅' : '❌'} (${smtpUser ? smtpUser.substring(0, 3) + '***' : 'missing'})`);
    logs.push(`   Pass: ${smtpPass ? '✅' : '❌'} (${smtpPass ? '***' : 'missing'})`);

    if (!smtpHost || !smtpUser || !smtpPass) {
      logs.push('❌ Missing SMTP configuration');
      return new Response(
        JSON.stringify({
          success: false,
          message: 'SMTP configuration incomplete',
          logs,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      );
    }

    const requestData: EmailRequest = await req.json();
    const { tournamentTitle, startTime, entryFee, prizePool, emailType, recipients } = requestData;

    if (!recipients || recipients.length === 0) {
      logs.push('❌ No recipients provided');
      return new Response(
        JSON.stringify({
          success: false,
          message: 'No recipients provided',
          logs,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    logs.push(`✅ Using ${recipients.length} provided recipients`);
    logs.push(`📧 Starting to send emails to ${recipients.length} recipient(s)...`);

    const { subject, html } = generateEmailHTML(tournamentTitle, startTime, entryFee, prizePool, emailType);

    let sentCount = 0;
    let failedCount = 0;
    const errors: string[] = [];

    for (const recipient of recipients) {
      logs.push('═══════════════════════════════════════════════════════');
      logs.push(`🎯 Processing recipient: ${recipient.email}`);
      
      const result = await sendRawSMTPEmail(
        recipient.email,
        recipient.name,
        subject,
        html,
        { host: smtpHost, port: smtpPort, user: smtpUser, pass: smtpPass }
      );

      logs.push(...result.logs);

      if (result.success) {
        sentCount++;
      } else {
        failedCount++;
        errors.push(`${recipient.email}: ${result.error}`);
      }
    }

    logs.push('═══════════════════════════════════════════════════════');
    logs.push('📊 Final Results:');
    logs.push(`   ✅ Sent: ${sentCount}`);
    logs.push(`   ❌ Failed: ${failedCount}`);

    return new Response(
      JSON.stringify({
        success: sentCount > 0,
        message: `Emails sent to ${sentCount} recipient(s)${failedCount > 0 ? `, ${failedCount} failed` : ''}`,
        sent: sentCount,
        failed: failedCount,
        errors: errors.length > 0 ? errors : undefined,
        logs,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    logs.push(`❌ Fatal error: ${error.message}`);
    return new Response(
      JSON.stringify({
        success: false,
        message: error.message,
        logs,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
