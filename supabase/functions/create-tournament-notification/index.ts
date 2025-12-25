import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );

    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');
    const { data: { user } } = await supabaseClient.auth.getUser(token);

    if (!user) {
      throw new Error('Unauthorized');
    }

    // Check if user is admin
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .single();

    if (!profile?.is_admin) {
      throw new Error('Only admins can create notifications');
    }

    const { tournamentName, startTime } = await req.json();

    // Create notification
    const { data: notification, error: notifError } = await supabaseClient
      .from('notifications')
      .insert({
        title: `🏆 New Tournament: ${tournamentName}`,
        message: `A new tournament starts at ${new Date(startTime).toLocaleString()}. Register now to compete for cash prizes!`,
        type: 'tournament'
      })
      .select()
      .single();

    if (notifError) {
      throw notifError;
    }

    // Get all users
    const { data: allUsers } = await supabaseClient
      .from('profiles')
      .select('id');

    if (allUsers && allUsers.length > 0) {
      // Create user notifications
      const userNotifications = allUsers.map(user => ({
        user_id: user.id,
        notification_id: notification.id
      }));

      await supabaseClient
        .from('user_notifications')
        .insert(userNotifications);
    }

    return new Response(
      JSON.stringify({ success: true, notification }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});