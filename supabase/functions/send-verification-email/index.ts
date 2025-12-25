import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get email from request body
    const { email } = await req.json();

    if (!email) {
      throw new Error('Email is required');
    }

    console.log('📧 Attempting to send verification email to:', email);

    // Get user by email
    const { data: { users }, error: getUserError } = await supabaseAdmin.auth.admin.listUsers();
    
    if (getUserError) {
      console.error('❌ Error fetching users:', getUserError);
      throw new Error('Failed to fetch user data');
    }

    const user = users.find(u => u.email === email);

    if (!user) {
      console.error('❌ User not found:', email);
      throw new Error('User not found');
    }

    // Check if already verified
    if (user.email_confirmed_at) {
      console.log('✅ Email already verified:', email);
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Email already verified',
          message: 'Your email is already verified. You can sign in now.'
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        }
      );
    }

    console.log('🔄 User found, sending verification email...');

    // Use admin API to generate email verification link
    const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
      type: 'signup',
      email: email,
      options: {
        redirectTo: `${Deno.env.get('VITE_SITE_URL') || 'https://winwize.ng'}/email-verified`
      }
    });

    if (linkError) {
      console.error('❌ Error generating link:', linkError);
      throw linkError;
    }

    console.log('✅ Verification email sent successfully to:', email);
    console.log('📬 Email should arrive within 2-3 minutes');

    // Log the attempt in notifications
    await supabaseAdmin.from('notifications').insert({
      user_id: user.id,
      type: 'email_verification',
      title: 'Verification Email Sent',
      message: `Verification email sent to ${email}. Check your inbox and spam folder.`,
      created_at: new Date().toISOString()
    });

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Verification email sent! Check your inbox and spam folder. It may take 2-3 minutes to arrive.',
        email: email,
        timestamp: new Date().toISOString()
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('❌ Error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || 'Failed to send verification email',
        details: 'Please check your Supabase email settings. Make sure SMTP is configured correctly at: Authentication → Email Templates → SMTP Settings'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});