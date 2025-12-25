import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Simple SMTP client that doesn't use streams
class SimpleSMTPClient {
  private conn: Deno.Conn | null = null;
  private buffer: Uint8Array = new Uint8Array(0);

  async connect(hostname: string, port: number): Promise<void> {
    console.log(`🔌 Connecting to ${hostname}:${port}...`);
    this.conn = await Deno.connect({ hostname, port });
    console.log('✅ TCP connection established');
    
    // Read server greeting
    const greeting = await this.readLine();
    console.log('📨 Server greeting:', greeting);
    
    if (!greeting.startsWith('220')) {
      throw new Error(`Unexpected greeting: ${greeting}`);
    }
  }

  async upgradeToTLS(hostname: string): Promise<void> {
    if (!this.conn) throw new Error('Not connected');
    
    console.log('🔐 Sending STARTTLS command...');
    await this.writeLine('STARTTLS');
    
    const response = await this.readLine();
    console.log('📨 STARTTLS response:', response);
    
    if (!response.startsWith('220')) {
      throw new Error(`STARTTLS failed: ${response}`);
    }

    console.log('🔐 Starting TLS handshake...');
    
    // Clear buffer before TLS upgrade
    this.buffer = new Uint8Array(0);
    
    // Upgrade to TLS - the old connection becomes invalid after this
    const tlsConn = await Deno.startTls(this.conn, { 
      hostname,
      caCerts: [] // Accept any certificate
    });
    
    // Replace the connection
    this.conn = tlsConn;
    console.log('✅ TLS connection established');
  }

  async authenticate(username: string, password: string): Promise<void> {
    if (!this.conn) throw new Error('Not connected');
    
    // EHLO
    await this.writeLine(`EHLO ${username.split('@')[1]}`);
    let response = await this.readMultiLine();
    console.log('📨 EHLO response:', response[0]);
    
    // AUTH LOGIN
    await this.writeLine('AUTH LOGIN');
    response = await this.readMultiLine();
    
    if (!response[0].startsWith('334')) {
      throw new Error(`AUTH LOGIN failed: ${response[0]}`);
    }
    
    // Send username
    await this.writeLine(btoa(username));
    response = await this.readMultiLine();
    
    if (!response[0].startsWith('334')) {
      throw new Error(`Username rejected: ${response[0]}`);
    }
    
    // Send password
    await this.writeLine(btoa(password));
    response = await this.readMultiLine();
    
    if (!response[0].startsWith('235')) {
      throw new Error(`Authentication failed: ${response[0]}`);
    }
    
    console.log('✅ Authenticated successfully');
  }

  async sendEmail(from: string, to: string, subject: string, body: string): Promise<void> {
    if (!this.conn) throw new Error('Not connected');
    
    // MAIL FROM
    await this.writeLine(`MAIL FROM:<${from}>`);
    let response = await this.readMultiLine();
    if (!response[0].startsWith('250')) {
      throw new Error(`MAIL FROM failed: ${response[0]}`);
    }
    
    // RCPT TO
    await this.writeLine(`RCPT TO:<${to}>`);
    response = await this.readMultiLine();
    if (!response[0].startsWith('250')) {
      throw new Error(`RCPT TO failed: ${response[0]}`);
    }
    
    // DATA
    await this.writeLine('DATA');
    response = await this.readMultiLine();
    if (!response[0].startsWith('354')) {
      throw new Error(`DATA failed: ${response[0]}`);
    }
    
    // Send email content
    const emailContent = [
      `From: WinWize <${from}>`,
      `To: ${to}`,
      `Subject: ${subject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=UTF-8',
      '',
      body,
      '.'
    ].join('\r\n');
    
    await this.writeLine(emailContent);
    response = await this.readMultiLine();
    
    if (!response[0].startsWith('250')) {
      throw new Error(`Email send failed: ${response[0]}`);
    }
    
    console.log(`✅ Email sent to ${to}`);
  }

  async quit(): Promise<void> {
    if (!this.conn) return;
    
    try {
      await this.writeLine('QUIT');
      await this.readMultiLine();
    } catch (error) {
      console.log('⚠️ Error during QUIT:', error.message);
    }
  }

  async close(): Promise<void> {
    if (this.conn) {
      try {
        this.conn.close();
      } catch (error) {
        console.log('⚠️ Error closing connection:', error.message);
      }
      this.conn = null;
    }
  }

  private async writeLine(line: string): Promise<void> {
    if (!this.conn) throw new Error('Not connected');
    
    const data = new TextEncoder().encode(line + '\r\n');
    await this.conn.write(data);
  }

  private async readLine(): Promise<string> {
    if (!this.conn) throw new Error('Not connected');
    
    while (true) {
      // Check if we have a complete line in the buffer
      const newlineIndex = this.buffer.indexOf(10); // \n
      if (newlineIndex !== -1) {
        const line = this.buffer.slice(0, newlineIndex + 1);
        this.buffer = this.buffer.slice(newlineIndex + 1);
        return new TextDecoder().decode(line).trim();
      }
      
      // Read more data
      const chunk = new Uint8Array(1024);
      const bytesRead = await this.conn.read(chunk);
      
      if (bytesRead === null) {
        throw new Error('Connection closed');
      }
      
      // Append to buffer
      const newBuffer = new Uint8Array(this.buffer.length + bytesRead);
      newBuffer.set(this.buffer);
      newBuffer.set(chunk.slice(0, bytesRead), this.buffer.length);
      this.buffer = newBuffer;
    }
  }

  private async readMultiLine(): Promise<string[]> {
    const lines: string[] = [];
    
    while (true) {
      const line = await this.readLine();
      lines.push(line);
      
      // Check if this is the last line (format: "250 Message" or "250-Message")
      if (line.length >= 4 && line[3] === ' ') {
        break;
      }
    }
    
    return lines;
  }
}

function generateEmailHTML(
  recipientName: string,
  tournamentTitle: string,
  startTime: string,
  entryFee: number,
  prizePool: number,
  emailType: string,
  winners?: Array<{ rank: number; name: string; prize: number }>
): string {
  const formattedDate = new Date(startTime).toLocaleString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  // Tournament Results Email
  if (emailType === 'results' && winners && winners.length > 0) {
    const winnersRows = winners.map(w => `
      <tr>
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
          <span style="display: inline-block; width: 30px; height: 30px; line-height: 30px; text-align: center; border-radius: 50%; font-weight: bold; ${
            w.rank === 1 ? 'background: #FFD700; color: #000;' :
            w.rank === 2 ? 'background: #C0C0C0; color: #000;' :
            w.rank === 3 ? 'background: #CD7F32; color: #fff;' :
            'background: #e0e0e0; color: #333;'
          }">
            ${w.rank}
          </span>
        </td>
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;"><strong>${w.name}</strong></td>
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: right; color: #10b981; font-weight: bold;">₦${w.prize.toLocaleString()}</td>
      </tr>
    `).join('');

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
    .summary-box { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
    .winners-table { width: 100%; border-collapse: collapse; margin: 20px 0; background: white; border-radius: 8px; overflow: hidden; }
    .winners-table th { background: #667eea; color: white; padding: 12px; text-align: left; }
    .button { display: inline-block; padding: 12px 30px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
    .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1 style="margin: 0;">🏆 Tournament Results</h1>
      <p style="font-size: 18px; margin: 10px 0 0 0;">${tournamentTitle}</p>
    </div>
    <div class="content">
      <p>Hi ${recipientName},</p>
      
      <p>The <strong>${tournamentTitle}</strong> has concluded! Here are the final results:</p>

      <div class="summary-box">
        <h3 style="margin-top: 0; color: #667eea;">🎯 Tournament Summary</h3>
        <p style="margin: 5px 0;"><strong>Entry Fee:</strong> ₦${entryFee.toLocaleString()}</p>
        <p style="margin: 5px 0;"><strong>Total Prize Pool:</strong> ₦${prizePool.toLocaleString()}</p>
      </div>

      <h3 style="color: #667eea;">🏅 Winners</h3>
      <table class="winners-table">
        <thead>
          <tr>
            <th>Rank</th>
            <th>Player</th>
            <th style="text-align: right;">Prize</th>
          </tr>
        </thead>
        <tbody>
          ${winnersRows}
        </tbody>
      </table>

      <p style="margin-top: 30px;">Congratulations to all the winners! 🎉</p>
      
      <p>Think you can win the next tournament? Join now and compete for amazing prizes!</p>

      <div style="text-align: center;">
        <a href="https://winwize.ng/dashboard" class="button">View Upcoming Tournaments</a>
      </div>
    </div>
    <div class="footer">
      <p>WinWize - Play Smart, Win Big! 🎮</p>
      <p>support@winwize.ng</p>
    </div>
  </div>
</body>
</html>
    `;
  }

  // Announcement or Reminder Email
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #14B8A6 0%, #0D9488 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
    .content { background: #ffffff; padding: 30px; border: 1px solid #e5e7eb; }
    .details { background: #f9fafb; padding: 20px; border-radius: 8px; margin: 20px 0; }
    .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #e5e7eb; }
    .cta-button { display: inline-block; background: #14B8A6; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; margin: 20px 0; font-weight: bold; }
    .footer { text-align: center; padding: 20px; color: #6b7280; font-size: 14px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🎮 ${tournamentTitle}</h1>
      <p>Get Ready for an Epic Gaming Experience!</p>
    </div>
    
    <div class="content">
      <p>Hello ${recipientName},</p>
      
      ${emailType === 'announcement' ? `
        <p>We're excited to announce a new tournament on WinWize! This is your chance to showcase your skills and win amazing prizes.</p>
      ` : `
        <p>This is a reminder that the tournament you registered for is starting soon. Make sure you're ready!</p>
      `}
      
      <div class="details">
        <h3>Tournament Details</h3>
        <div class="detail-row">
          <span><strong>📅 Start Time:</strong></span>
          <span>${formattedDate}</span>
        </div>
        <div class="detail-row">
          <span><strong>💰 Entry Fee:</strong></span>
          <span>₦${entryFee}</span>
        </div>
        <div class="detail-row">
          <span><strong>🏆 Prize Pool:</strong></span>
          <span>₦${prizePool}</span>
        </div>
      </div>
      
      <p><strong>How to Join:</strong></p>
      <ol>
        <li>Log in to your WinWize account</li>
        <li>Navigate to the Tournaments section</li>
        <li>Find "${tournamentTitle}" and click "Join Tournament"</li>
        <li>Complete the entry fee payment</li>
        <li>Get ready to compete!</li>
      </ol>
      
      <center>
        <a href="https://winwize.ng/categories" class="cta-button">Join Tournament Now</a>
      </center>
      
      <p><strong>Good luck and may the best player win! 🎯</strong></p>
    </div>
    
    <div class="footer">
      <p>© 2024 WinWize. All rights reserved.</p>
      <p>You're receiving this email because you're a registered WinWize user.</p>
    </div>
  </div>
</body>
</html>
  `;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const {
      tournamentId,
      tournamentTitle,
      startTime,
      entryFee,
      prizePool,
      emailType = 'announcement',
      recipients,
      winners
    } = await req.json();

    console.log('═══════════════════════════════════════════════════════');
    console.log('📦 Request data:', JSON.stringify({ tournamentId, tournamentTitle, startTime, entryFee, prizePool, emailType, recipientCount: recipients?.length, winnersCount: winners?.length }));

    // Get SMTP credentials from environment
    const smtpHost = Deno.env.get('SMTP_HOST');
    const smtpPort = parseInt(Deno.env.get('SMTP_PORT') || '587');
    const smtpUser = Deno.env.get('SMTP_USER');
    const smtpPass = Deno.env.get('SMTP_PASS');

    console.log('🔍 SMTP Configuration Check:');
    console.log('Host:', smtpHost ? '✅' : '❌');
    console.log('Port:', smtpPort ? '✅' : '❌', `(${smtpPort})`);
    console.log('User:', smtpUser ? '✅' : '❌', smtpUser ? `(${smtpUser.substring(0, 3)}***)` : '');
    console.log('Pass:', smtpPass ? '✅' : '❌');

    if (!smtpHost || !smtpUser || !smtpPass) {
      throw new Error('Missing SMTP configuration');
    }

    const recipientList = recipients || [];
    console.log(`✅ Using ${recipientList.length} provided recipients`);

    const subject = emailType === 'results' 
      ? `🏆 ${tournamentTitle} - Tournament Results!`
      : `🎮 ${tournamentTitle} - ${emailType === 'announcement' ? 'Join Now!' : 'Starting Soon!'}`;
    console.log('📧 Email subject:', subject);

    console.log(`📧 Starting to send emails to ${recipientList.length} recipient(s)...`);

    const results = {
      sent: [] as string[],
      failed: [] as { email: string; error: string }[]
    };

    // Send to each recipient
    for (const recipient of recipientList) {
      const client = new SimpleSMTPClient();
      
      try {
        console.log(`🎯 Processing recipient: ${recipient.email}`);
        
        // Connect
        await client.connect(smtpHost, smtpPort);
        
        // Upgrade to TLS
        await client.upgradeToTLS(smtpHost);
        
        // Authenticate
        await client.authenticate(smtpUser, smtpPass);
        
        // Generate email HTML
        const emailHTML = generateEmailHTML(
          recipient.name || 'Player',
          tournamentTitle,
          startTime,
          entryFee,
          prizePool,
          emailType,
          winners
        );
        
        // Send email
        await client.sendEmail(smtpUser, recipient.email, subject, emailHTML);
        
        results.sent.push(recipient.email);
        console.log(`✅ SUCCESS: Email delivered to ${recipient.email}`);
        
      } catch (error) {
        console.error(`❌ FAILED: ${recipient.email} -`, error.message);
        results.failed.push({
          email: recipient.email,
          error: error.message
        });
      } finally {
        // Always quit and close
        await client.quit();
        await client.close();
      }
    }

    console.log(`📊 Results: ✅ ${results.sent.length} sent, ❌ ${results.failed.length} failed`);

    return new Response(
      JSON.stringify({
        success: true,
        results,
        message: `Sent ${results.sent.length} emails, ${results.failed.length} failed`
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('❌ Fatal error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
        stack: error.stack
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});