import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { email } = await req.json();

    if (!email) {
      throw new Error("Email is required");
    }

    console.log("🔍 Processing password reset for:", email);
    
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Check if user exists
    const { data: user, error: userError } = await supabase
      .from("profiles")
      .select("id, email, full_name")
      .eq("email", email)
      .single();

    if (userError || !user) {
      console.log("❌ User not found");
      return new Response(
        JSON.stringify({ 
          success: false, 
          message: "If this email exists, a password reset link has been sent." 
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("✅ User found:", user.id);

    // Generate password reset link using Supabase Admin API
    console.log("🔑 Generating Supabase password reset link...");
    
    const siteUrl = Deno.env.get("VITE_SITE_URL") || "https://winwize.readdy.co";
    const redirectTo = `${siteUrl}/reset-password`;
    
    const { data: resetData, error: resetError } = await supabase.auth.admin.generateLink({
      type: 'recovery',
      email: email,
      options: {
        redirectTo: redirectTo
      }
    });

    if (resetError || !resetData) {
      console.error("❌ Failed to generate reset link:", resetError);
      throw new Error("Failed to generate password reset link");
    }

    const resetLink = resetData.properties.action_link;
    console.log("✅ Reset link generated successfully");

    // Read SMTP configuration
    console.log("📧 Reading SMTP configuration...");
    const smtpHost = Deno.env.get("SMTP_HOST");
    const smtpPort = Deno.env.get("SMTP_PORT");
    const smtpUser = Deno.env.get("SMTP_USER");
    const smtpPass = Deno.env.get("SMTP_PASS");
    const smtpFrom = Deno.env.get("SMTP_FROM");

    if (!smtpHost || !smtpPort || !smtpUser || !smtpPass || !smtpFrom) {
      const missing = [];
      if (!smtpHost) missing.push("SMTP_HOST");
      if (!smtpPort) missing.push("SMTP_PORT");
      if (!smtpUser) missing.push("SMTP_USER");
      if (!smtpPass) missing.push("SMTP_PASS");
      if (!smtpFrom) missing.push("SMTP_FROM");
      
      console.log("❌ SMTP configuration incomplete. Missing:", missing.join(", "));
      throw new Error(`SMTP configuration incomplete. Missing: ${missing.join(", ")}`);
    }

    console.log("✅ SMTP configuration validated");

    // Send email using SMTP
    console.log("📤 Connecting to SMTP server:", `${smtpHost}:${smtpPort}`);

    const hostname = smtpHost.trim();
    const port = parseInt(smtpPort);

    const conn = await Deno.connect({
      hostname,
      port,
    });

    console.log("✅ TCP connection established");

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    // Helper function to read SMTP response
    async function readResponse(): Promise<string> {
      const buffer = new Uint8Array(1024);
      const n = await conn.read(buffer);
      if (n === null) throw new Error("Connection closed");
      const response = decoder.decode(buffer.subarray(0, n));
      console.log("📨 Server:", response.trim());
      return response;
    }

    // Helper function to send SMTP command
    async function sendCommand(command: string): Promise<string> {
      console.log("📤 Client:", command.trim());
      await conn.write(encoder.encode(command + "\r\n"));
      return await readResponse();
    }

    try {
      // Read server greeting
      await readResponse();

      // EHLO
      await sendCommand(`EHLO ${hostname}`);

      // STARTTLS
      await sendCommand("STARTTLS");

      // Upgrade to TLS
      console.log("🔐 Upgrading to TLS...");
      const tlsConn = await Deno.startTls(conn, { hostname });
      console.log("✅ TLS connection established");

      // Re-define helper functions for TLS connection
      async function readTlsResponse(): Promise<string> {
        const buffer = new Uint8Array(1024);
        const n = await tlsConn.read(buffer);
        if (n === null) throw new Error("Connection closed");
        const response = decoder.decode(buffer.subarray(0, n));
        console.log("📨 Server:", response.trim());
        return response;
      }

      async function sendTlsCommand(command: string): Promise<string> {
        console.log("📤 Client:", command.includes("AUTH PLAIN") ? "AUTH PLAIN [credentials hidden]" : command.trim());
        await tlsConn.write(encoder.encode(command + "\r\n"));
        return await readTlsResponse();
      }

      // EHLO again after TLS
      await sendTlsCommand(`EHLO ${hostname}`);

      // AUTH PLAIN
      const authString = `\0${smtpUser}\0${smtpPass}`;
      const authBase64 = btoa(authString);
      await sendTlsCommand(`AUTH PLAIN ${authBase64}`);

      // MAIL FROM
      await sendTlsCommand(`MAIL FROM:<${smtpUser}>`);

      // RCPT TO
      await sendTlsCommand(`RCPT TO:<${email}>`);

      // DATA
      await sendTlsCommand("DATA");

      // Email content
      const emailContent = `From: ${smtpFrom}
To: ${email}
Subject: Reset Your WinWize Password
Content-Type: text/html; charset=utf-8

<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #2562EA 0%, #1E40AF 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
    .button { display: inline-block; background: #2562EA; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
    .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🎮 WinWize Password Reset</h1>
    </div>
    <div class="content">
      <p>Hello ${user.full_name || "there"},</p>
      <p>We received a request to reset your password. Click the button below to create a new password:</p>
      <p style="text-align: center;">
        <a href="${resetLink}" class="button">Reset Password</a>
      </p>
      <p>Or copy and paste this link into your browser:</p>
      <p style="word-break: break-all; color: #2562EA;">${resetLink}</p>
      <p><strong>This link will expire in 1 hour.</strong></p>
      <p>If you didn't request this password reset, you can safely ignore this email.</p>
      <p>Best regards,<br>The WinWize Team</p>
    </div>
    <div class="footer">
      <p>© 2024 WinWize. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
.`;

      await tlsConn.write(encoder.encode(emailContent + "\r\n.\r\n"));
      await readTlsResponse();

      // QUIT
      await sendTlsCommand("QUIT");

      tlsConn.close();
      console.log("✅ Email sent successfully");

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "Password reset email sent successfully" 
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );

    } catch (smtpError) {
      console.error("❌ SMTP Error:", smtpError);
      conn.close();
      throw smtpError;
    }

  } catch (error) {
    console.error("❌ Complete Error Details:", {
      message: error.message,
      name: error.name,
      stack: error.stack
    });

    return new Response(
      JSON.stringify({ 
        success: false, 
        message: error.message || "Failed to send password reset email" 
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});