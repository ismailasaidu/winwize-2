import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Helper function to send email via SMTP
async function sendEmailViaSMTP(
  recipientEmail: string,
  recipientName: string,
  subject: string,
  htmlContent: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Read SMTP configuration
    const smtpHost = Deno.env.get("SMTP_HOST");
    const smtpPort = Deno.env.get("SMTP_PORT");
    const smtpUser = Deno.env.get("SMTP_USER");
    const smtpPass = Deno.env.get("SMTP_PASS");
    const smtpFrom = Deno.env.get("SMTP_FROM") || "WinWize <noreply@winwize.ng>";

    if (!smtpHost || !smtpPort || !smtpUser || !smtpPass) {
      throw new Error("SMTP configuration incomplete");
    }

    const hostname = smtpHost.trim();
    const port = parseInt(smtpPort);

    const conn = await Deno.connect({ hostname, port });

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    async function readResponse(): Promise<string> {
      const buffer = new Uint8Array(1024);
      const n = await conn.read(buffer);
      if (n === null) throw new Error("Connection closed");
      return decoder.decode(buffer.subarray(0, n));
    }

    async function sendCommand(command: string): Promise<string> {
      await conn.write(encoder.encode(command + "\r\n"));
      return await readResponse();
    }

    try {
      await readResponse(); // Server greeting
      await sendCommand(`EHLO ${hostname}`);
      await sendCommand("STARTTLS");

      const tlsConn = await Deno.startTls(conn, { hostname });

      async function readTlsResponse(): Promise<string> {
        const buffer = new Uint8Array(1024);
        const n = await tlsConn.read(buffer);
        if (n === null) throw new Error("Connection closed");
        return decoder.decode(buffer.subarray(0, n));
      }

      async function sendTlsCommand(command: string): Promise<string> {
        await tlsConn.write(encoder.encode(command + "\r\n"));
        return await readTlsResponse();
      }

      await sendTlsCommand(`EHLO ${hostname}`);

      const authString = `\0${smtpUser}\0${smtpPass}`;
      const authBase64 = btoa(authString);
      await sendTlsCommand(`AUTH PLAIN ${authBase64}`);

      await sendTlsCommand(`MAIL FROM:<${smtpUser}>`);
      await sendTlsCommand(`RCPT TO:<${recipientEmail}>`);
      await sendTlsCommand("DATA");

      const emailContent = `From: ${smtpFrom}
To: ${recipientEmail}
Subject: ${subject}
Content-Type: text/html; charset=utf-8

${htmlContent}
.`;

      await tlsConn.write(encoder.encode(emailContent + "\r\n.\r\n"));
      await readTlsResponse();
      await sendTlsCommand("QUIT");

      tlsConn.close();
      return { success: true };

    } catch (smtpError) {
      conn.close();
      throw smtpError;
    }

  } catch (error) {
    return { success: false, error: error.message };
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { tournamentId, emailType, recipients } = await req.json();

    console.log('📧 Sending tournament email:', { tournamentId, emailType, recipients });

    // Get tournament details
    const { data: tournament, error: tournamentError } = await supabaseClient
      .from('tournaments')
      .select('*')
      .eq('id', tournamentId)
      .single();

    if (tournamentError || !tournament) {
      throw new Error('Tournament not found');
    }

    // Determine recipients
    let userEmails = [];
    
    if (recipients === 'all') {
      const { data: allUsers } = await supabaseClient
        .from('profiles')
        .select('email, full_name')
        .not('email', 'is', null);
      userEmails = allUsers || [];
    } else if (recipients === 'registered') {
      const { data: participants } = await supabaseClient
        .from('tournament_participants')
        .select('user_id')
        .eq('tournament_id', tournamentId);
      
      if (participants && participants.length > 0) {
        const userIds = participants.map(p => p.user_id);
        const { data: users } = await supabaseClient
          .from('profiles')
          .select('email, full_name')
          .in('id', userIds)
          .not('email', 'is', null);
        userEmails = users || [];
      }
    }

    console.log(`📬 Found ${userEmails.length} recipients`);

    if (userEmails.length === 0) {
      return new Response(
        JSON.stringify({ 
          success: true,
          message: 'No recipients found',
          stats: { total: 0, success: 0, failed: 0 }
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Generate email content based on type
    let subject = '';
    let htmlContent = '';
    
    const startTime = new Date(tournament.start_time);
    const formattedStartTime = startTime.toLocaleString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

    const appUrl = Deno.env.get('APP_URL') || 'https://winwize.ng';

    if (emailType === 'announcement') {
      subject = `🏆 New Tournament: ${tournament.title}`;
      htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
    .prize { background: #4ade80; color: white; padding: 20px; text-align: center; border-radius: 10px; margin: 20px 0; font-size: 24px; font-weight: bold; }
    .details { background: white; padding: 20px; border-radius: 10px; margin: 20px 0; }
    .button { display: inline-block; background: #667eea; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
    .footer { text-align: center; color: #666; font-size: 12px; margin-top: 30px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🏆 New Tournament Alert!</h1>
      <h2>${tournament.title}</h2>
    </div>
    <div class="content">
      <p>Hello Champion! 👋</p>
      <p>An exciting new tournament has just been announced! Get ready to compete for amazing prizes!</p>
      
      <div class="prize">
        💰 Prize Pool: ₦${tournament.prize_pool.toLocaleString()}
      </div>
      
      <div class="details">
        <h3>📋 Tournament Details:</h3>
        <ul>
          <li><strong>Start Time:</strong> ${formattedStartTime}</li>
          <li><strong>Entry Fee:</strong> ₦${tournament.entry_fee.toLocaleString()}</li>
          <li><strong>Max Participants:</strong> ${tournament.max_participants}</li>
          <li><strong>Game Type:</strong> ${tournament.game_type === 'trivia' ? 'Trivia Quiz' : 'Word Puzzle'}</li>
          <li><strong>Questions:</strong> ${tournament.total_questions}</li>
          <li><strong>Time per Question:</strong> ${tournament.time_per_question} seconds</li>
        </ul>
      </div>
      
      <p>${tournament.description || 'Join now and show your skills!'}</p>
      
      <center>
        <a href="${appUrl}/dashboard" class="button">
          Register Now →
        </a>
      </center>
      
      <p style="margin-top: 30px; font-size: 14px; color: #666;">
        ⚡ Don't miss out! Spots are limited to ${tournament.max_participants} participants.
      </p>
    </div>
    <div class="footer">
      <p>You're receiving this email because you're a registered user.</p>
      <p>© 2024 WinWize. All rights reserved.</p>
    </div>
  </div>
</body>
</html>`;
    } else if (emailType === 'reminder_24h') {
      subject = `⏰ Tournament Starting in 24 Hours: ${tournament.title}`;
      htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #f59e0b 0%, #ef4444 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
    .countdown { background: #fbbf24; color: #78350f; padding: 20px; text-align: center; border-radius: 10px; margin: 20px 0; font-size: 28px; font-weight: bold; }
    .button { display: inline-block; background: #ef4444; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
    .tip { background: #dbeafe; border-left: 4px solid #3b82f6; padding: 15px; margin: 20px 0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>⏰ Tournament Starting Soon!</h1>
      <h2>${tournament.title}</h2>
    </div>
    <div class="content">
      <div class="countdown">
        ⏰ STARTS IN 24 HOURS!
      </div>
      
      <p>Hello Champion! 👋</p>
      <p>This is a friendly reminder that your tournament starts in just <strong>24 hours</strong>!</p>
      
      <div style="background: white; padding: 20px; border-radius: 10px; margin: 20px 0;">
        <h3>📅 Tournament Details:</h3>
        <ul>
          <li><strong>Start Time:</strong> ${formattedStartTime}</li>
          <li><strong>Prize Pool:</strong> ₦${tournament.prize_pool.toLocaleString()}</li>
          <li><strong>Entry Fee:</strong> ₦${tournament.entry_fee.toLocaleString()}</li>
        </ul>
      </div>
      
      <div class="tip">
        <strong>💡 Pro Tips:</strong>
        <ul>
          <li>Purchase lifelines before the tournament starts</li>
          <li>Be online 5 minutes before start time</li>
          <li>Ensure stable internet connection</li>
          <li>Have your device fully charged</li>
        </ul>
      </div>
      
      <center>
        <a href="${appUrl}/dashboard" class="button">
          View Tournament →
        </a>
      </center>
    </div>
  </div>
</body>
</html>`;
    } else if (emailType === 'reminder_1h') {
      subject = `🚨 Tournament Starting in 1 Hour: ${tournament.title}`;
      htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #dc2626 0%, #991b1b 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
    .urgent { background: #dc2626; color: white; padding: 20px; text-align: center; border-radius: 10px; margin: 20px 0; font-size: 32px; font-weight: bold; }
    .button { display: inline-block; background: #dc2626; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; font-size: 18px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🚨 FINAL REMINDER!</h1>
      <h2>${tournament.title}</h2>
    </div>
    <div class="content">
      <div class="urgent">
        ⏰ STARTS IN 1 HOUR!
      </div>
      
      <p style="font-size: 18px;"><strong>Get ready! Your tournament is starting very soon!</strong></p>
      
      <div style="background: #fee2e2; border: 2px solid #dc2626; padding: 20px; border-radius: 10px; margin: 20px 0;">
        <h3 style="color: #991b1b;">⚡ Action Required:</h3>
        <ul style="font-size: 16px;">
          <li>Be online and ready to play</li>
          <li>Check your lifelines inventory</li>
          <li>Ensure stable internet connection</li>
          <li>Join the waiting room 5 minutes early</li>
        </ul>
      </div>
      
      <div style="background: white; padding: 20px; border-radius: 10px; margin: 20px 0;">
        <p><strong>Start Time:</strong> ${formattedStartTime}</p>
        <p><strong>Prize Pool:</strong> ₦${tournament.prize_pool.toLocaleString()}</p>
      </div>
      
      <center>
        <a href="${appUrl}/dashboard" class="button">
          JOIN NOW →
        </a>
      </center>
      
      <p style="text-align: center; margin-top: 30px; font-size: 16px; color: #dc2626; font-weight: bold;">
        ⚠️ Don't be late! The tournament starts automatically at the scheduled time.
      </p>
    </div>
  </div>
</body>
</html>`;
    } else if (emailType === 'results') {
      subject = `🏆 Tournament Results: ${tournament.title}`;
      htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
    .button { display: inline-block; background: #10b981; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🏆 Tournament Completed!</h1>
      <h2>${tournament.title}</h2>
    </div>
    <div class="content">
      <p>Hello Champion! 👋</p>
      <p>The tournament has ended! Thank you for participating.</p>
      
      <div style="background: white; padding: 20px; border-radius: 10px; margin: 20px 0;">
        <h3>📊 Tournament Summary:</h3>
        <p>Winners have been determined and prizes have been distributed!</p>
      </div>
      
      <center>
        <a href="${appUrl}/leaderboard" class="button">
          View Leaderboard →
        </a>
      </center>
      
      <p style="margin-top: 30px; text-align: center;">
        🎮 Stay tuned for more exciting tournaments!
      </p>
    </div>
  </div>
</body>
</html>`;
    }

    // Send emails using SMTP
    let successCount = 0;
    let failCount = 0;
    const errors = [];

    console.log('📤 Starting to send emails via SMTP...');

    for (const user of userEmails) {
      const result = await sendEmailViaSMTP(
        user.email,
        user.full_name || 'Champion',
        subject,
        htmlContent
      );

      if (result.success) {
        successCount++;
        console.log(`✅ Email sent to ${user.email}`);
      } else {
        failCount++;
        errors.push({ email: user.email, error: result.error });
        console.error(`❌ Failed to send to ${user.email}:`, result.error);
      }

      // Small delay to avoid overwhelming SMTP server
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    console.log(`✅ Email sending complete: ${successCount} success, ${failCount} failed`);

    return new Response(
      JSON.stringify({ 
        success: true,
        message: `Tournament emails sent via SMTP`,
        stats: {
          total: userEmails.length,
          success: successCount,
          failed: failCount
        },
        errors: errors.length > 0 ? errors : undefined
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('❌ Error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error.message || 'Unknown error occurred'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});