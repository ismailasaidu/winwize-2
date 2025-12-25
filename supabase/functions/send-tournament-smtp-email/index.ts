import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface Recipient {
  email: string;
  name: string;
}

interface EmailRequest {
  tournamentId: string;
  tournamentTitle: string;
  startTime: string;
  entryFee: number;
  prizePool: number;
  emailType: 'announcement' | 'reminder' | 'winner';
  recipients?: Recipient[];
}

// Enhanced SMTP client with detailed logging
class SMTPClient {
  private conn: Deno.Conn | null = null;
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private writer: WritableStreamDefaultWriter<Uint8Array> | null = null;

  async connect(host: string, port: number): Promise<void> {
    console.log(`🔌 Attempting SMTP connection to ${host}:${port}...`);
    try {
      this.conn = await Deno.connect({ hostname: host, port });
      console.log(`✅ TCP connection established`);
      
      this.reader = this.conn.readable.getReader();
      this.writer = this.conn.writable.getWriter();
      
      // Read greeting
      const greeting = await this.readResponse();
      console.log(`📨 Server greeting: ${greeting}`);
      
      if (!greeting.startsWith('220')) {
        throw new Error(`Unexpected greeting: ${greeting}`);
      }
    } catch (error) {
      console.error(`❌ Connection failed:`, error);
      throw error;
    }
  }

  async startTLS(): Promise<void> {
    console.log(`🔐 Starting TLS handshake...`);
    try {
      await this.sendCommand('STARTTLS');
      const response = await this.readResponse();
      console.log(`📨 STARTTLS response: ${response}`);
      
      if (!response.startsWith('220')) {
        throw new Error(`STARTTLS failed: ${response}`);
      }

      // Upgrade to TLS
      if (this.conn) {
        const tlsConn = await Deno.startTls(this.conn, { hostname: 'smtp.gmail.com' });
        this.reader = tlsConn.readable.getReader();
        this.writer = tlsConn.writable.getWriter();
        console.log(`✅ TLS connection established`);
      }
    } catch (error) {
      console.error(`❌ TLS handshake failed:`, error);
      throw error;
    }
  }

  async authenticate(username: string, password: string): Promise<void> {
    console.log(`🔑 Authenticating as: ${username.substring(0, 3)}***`);
    try {
      await this.sendCommand('AUTH LOGIN');
      let response = await this.readResponse();
      console.log(`📨 AUTH LOGIN response: ${response}`);

      if (!response.startsWith('334')) {
        throw new Error(`AUTH LOGIN failed: ${response}`);
      }

      // Send username
      const encodedUsername = btoa(username);
      await this.sendCommand(encodedUsername);
      response = await this.readResponse();
      console.log(`📨 Username response: ${response}`);

      if (!response.startsWith('334')) {
        throw new Error(`Username rejected: ${response}`);
      }

      // Send password
      const encodedPassword = btoa(password);
      await this.sendCommand(encodedPassword);
      response = await this.readResponse();
      console.log(`📨 Password response: ${response}`);

      if (!response.startsWith('235')) {
        throw new Error(`Authentication failed: ${response}. Check your App Password!`);
      }
      
      console.log(`✅ Authentication successful`);
    } catch (error) {
      console.error(`❌ Authentication failed:`, error);
      throw error;
    }
  }

  async sendEmail(from: string, to: string, subject: string, html: string): Promise<void> {
    console.log(`📤 Preparing to send email to: ${to}`);
    try {
      // MAIL FROM
      await this.sendCommand(`MAIL FROM:<${from}>`);
      let response = await this.readResponse();
      console.log(`📨 MAIL FROM response: ${response}`);
      if (!response.startsWith('250')) {
        throw new Error(`MAIL FROM failed: ${response}`);
      }

      // RCPT TO
      await this.sendCommand(`RCPT TO:<${to}>`);
      response = await this.readResponse();
      console.log(`📨 RCPT TO response: ${response}`);
      if (!response.startsWith('250')) {
        throw new Error(`RCPT TO failed: ${response}. Email address might be invalid!`);
      }

      // DATA
      await this.sendCommand('DATA');
      response = await this.readResponse();
      console.log(`📨 DATA response: ${response}`);
      if (!response.startsWith('354')) {
        throw new Error(`DATA command failed: ${response}`);
      }

      // Email content
      const emailContent = [
        `From: WinWize <${from}>`,
        `To: ${to}`,
        `Subject: ${subject}`,
        `MIME-Version: 1.0`,
        `Content-Type: text/html; charset=UTF-8`,
        ``,
        html,
        `.`
      ].join('\r\n');

      await this.sendCommand(emailContent);
      response = await this.readResponse();
      console.log(`📨 Email delivery response: ${response}`);
      
      if (!response.startsWith('250')) {
        throw new Error(`Email delivery failed: ${response}`);
      }
      
      console.log(`✅ Email successfully delivered to ${to}`);
    } catch (error) {
      console.error(`❌ Email sending failed:`, error);
      throw error;
    }
  }

  async quit(): Promise<void> {
    try {
      await this.sendCommand('QUIT');
      await this.readResponse();
      console.log(`👋 SMTP connection closed`);
    } catch (error) {
      console.error(`⚠️ Error during QUIT:`, error);
    } finally {
      if (this.reader) await this.reader.cancel();
      if (this.writer) await this.writer.close();
      if (this.conn) this.conn.close();
    }
  }

  private async sendCommand(command: string): Promise<void> {
    if (!this.writer) throw new Error('Writer not initialized');
    const data = new TextEncoder().encode(command + '\r\n');
    await this.writer.write(data);
  }

  private async readResponse(): Promise<string> {
    if (!this.reader) throw new Error('Reader not initialized');
    const decoder = new TextDecoder();
    let response = '';
    
    while (true) {
      const { value, done } = await this.reader.read();
      if (done) break;
      
      response += decoder.decode(value, { stream: true });
      
      // Check if we have a complete response (ends with \r\n)
      if (response.includes('\r\n')) {
        break;
      }
    }
    
    return response.trim();
  }
}

function getEmailTemplate(data: EmailRequest): { subject: string; html: string } {
  const startDate = new Date(data.startTime).toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const subject = `🎮 ${data.tournamentTitle} - Join Now!`;
  
  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f4f4f4;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f4f4; padding: 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 20px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 28px;">🎮 WinWize Tournament</h1>
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="padding: 40px 30px;">
              <h2 style="color: #333333; margin: 0 0 20px 0; font-size: 24px;">${data.tournamentTitle}</h2>
              
              <p style="color: #666666; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
                Get ready for an exciting tournament! Test your knowledge and compete for amazing prizes.
              </p>
              
              <!-- Tournament Details -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin: 30px 0;">
                <tr>
                  <td style="padding: 15px; background-color: #f8f9fa; border-radius: 8px;">
                    <table width="100%" cellpadding="8" cellspacing="0">
                      <tr>
                        <td style="color: #666666; font-size: 14px;">📅 Start Time:</td>
                        <td style="color: #333333; font-size: 14px; font-weight: bold; text-align: right;">${startDate}</td>
                      </tr>
                      <tr>
                        <td style="color: #666666; font-size: 14px;">💰 Entry Fee:</td>
                        <td style="color: #333333; font-size: 14px; font-weight: bold; text-align: right;">₦${data.entryFee}</td>
                      </tr>
                      <tr>
                        <td style="color: #666666; font-size: 14px;">🏆 Prize Pool:</td>
                        <td style="color: #10b981; font-size: 16px; font-weight: bold; text-align: right;">₦${data.prizePool}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
              
              <!-- CTA Button -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin: 30px 0;">
                <tr>
                  <td align="center">
                    <a href="https://winwize.ng/tournaments" style="display: inline-block; padding: 16px 40px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #ffffff; text-decoration: none; border-radius: 8px; font-size: 16px; font-weight: bold;">Join Tournament Now</a>
                  </td>
                </tr>
              </table>
              
              <p style="color: #999999; font-size: 14px; line-height: 1.6; margin: 20px 0 0 0; text-align: center;">
                Don't miss out on this opportunity to showcase your skills and win big!
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="background-color: #f8f9fa; padding: 20px 30px; text-align: center; border-top: 1px solid #e5e7eb;">
              <p style="color: #999999; font-size: 12px; margin: 0;">
                © 2024 WinWize. All rights reserved.<br>
                <a href="https://winwize.ng" style="color: #667eea; text-decoration: none;">Visit our website</a>
              </p>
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

  try {
    console.log('📧 Tournament Email Function Called (Debug Mode)');
    
    // Get SMTP configuration
    const SMTP_HOST = Deno.env.get('SMTP_HOST');
    const SMTP_PORT = parseInt(Deno.env.get('SMTP_PORT') || '587');
    const SMTP_USER = Deno.env.get('SMTP_USER');
    const SMTP_PASS = Deno.env.get('SMTP_PASS');

    console.log('🔍 SMTP Configuration Check:');
    console.log(`   Host: ${SMTP_HOST ? '✅' : '❌'} (${SMTP_HOST})`);
    console.log(`   Port: ${SMTP_PORT ? '✅' : '❌'} (${SMTP_PORT})`);
    console.log(`   User: ${SMTP_USER ? '✅' : '❌'} (${SMTP_USER?.substring(0, 3)}***)`);
    console.log(`   Pass: ${SMTP_PASS ? '✅' : '❌'} (${SMTP_PASS ? '***' : 'missing'})`);

    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
      throw new Error('Missing SMTP configuration. Please set all SMTP secrets.');
    }

    const data: EmailRequest = await req.json();
    console.log(`📦 Request data:`, JSON.stringify(data, null, 2));

    let recipients: Recipient[] = [];
    
    if (data.recipients && data.recipients.length > 0) {
      recipients = data.recipients;
      console.log(`✅ Using ${recipients.length} provided recipients`);
    } else {
      throw new Error('No recipients provided');
    }

    const { subject, html } = getEmailTemplate(data);
    console.log(`📧 Email subject: ${subject}`);

    let successCount = 0;
    let failCount = 0;
    const errors: string[] = [];

    console.log(`📧 Starting to send emails to ${recipients.length} recipient(s)...`);
    console.log(`═══════════════════════════════════════════════════════`);

    for (const recipient of recipients) {
      console.log(`\n🎯 Processing recipient: ${recipient.email}`);
      const client = new SMTPClient();
      
      try {
        // Connect
        await client.connect(SMTP_HOST, SMTP_PORT);
        
        // Say EHLO
        await client.sendCommand(`EHLO ${SMTP_HOST}`);
        await client.readResponse();
        
        // Start TLS
        await client.startTLS();
        
        // Say EHLO again after TLS
        await client.sendCommand(`EHLO ${SMTP_HOST}`);
        await client.readResponse();
        
        // Authenticate
        await client.authenticate(SMTP_USER, SMTP_PASS);
        
        // Send email
        await client.sendEmail(SMTP_USER, recipient.email, subject, html);
        
        successCount++;
        console.log(`✅ SUCCESS: Email delivered to ${recipient.email}`);
        
      } catch (error) {
        failCount++;
        const errorMsg = error instanceof Error ? error.message : String(error);
        errors.push(`${recipient.email}: ${errorMsg}`);
        console.error(`❌ FAILED: ${recipient.email} - ${errorMsg}`);
      } finally {
        await client.quit();
      }
    }

    console.log(`\n═══════════════════════════════════════════════════════`);
    console.log(`📊 Final Results:`);
    console.log(`   ✅ Sent: ${successCount}`);
    console.log(`   ❌ Failed: ${failCount}`);
    if (errors.length > 0) {
      console.log(`   ⚠️ Errors:`, errors);
    }

    return new Response(
      JSON.stringify({
        success: successCount > 0,
        message: `Emails sent to ${successCount} recipient(s)${failCount > 0 ? `, ${failCount} failed` : ''}`,
        sent: successCount,
        failed: failCount,
        errors: errors.length > 0 ? errors : undefined
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200
      }
    );

  } catch (error) {
    console.error('❌ Fatal error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : String(error)
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500
      }
    );
  }
});