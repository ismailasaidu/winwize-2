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
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { tournamentName, startTime, tournamentId, prizePool } = await req.json();

    // Get ALL users
    const { data: allUsers, error: usersError } = await supabaseClient
      .from('profiles')
      .select('id, email, full_name');

    if (usersError) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: usersError.message 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create notification
    const { data: notification, error: notifError } = await supabaseClient
      .from('notifications')
      .insert({
        title: `🏆 New Tournament: ${tournamentName}`,
        message: `A new tournament is starting soon! Prize Pool: ₦${prizePool}. Join now and compete for cash prizes!`,
        type: 'tournament',
        tournament_id: tournamentId
      })
      .select()
      .single();

    if (notifError) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: notifError.message 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Send notification to ALL users
    if (allUsers && allUsers.length > 0) {
      const userNotifications = allUsers.map(user => ({
        user_id: user.id,
        notification_id: notification.id,
        read: false
      }));

      await supabaseClient
        .from('user_notifications')
        .insert(userNotifications);
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Notifications sent to all users',
        userCount: allUsers?.length || 0
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error.message || 'Unknown error occurred'
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
