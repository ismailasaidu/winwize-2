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

    const now = new Date().toISOString();
    console.log('🔄 Tournament lifecycle check at:', now);

    // ✅ 1. FIRST: Update "upcoming" tournaments to "in_progress" when start time is reached
    const { data: upcomingTournaments, error: upcomingError } = await supabaseAdmin
      .from('tournaments')
      .select('*')
      .eq('status', 'upcoming')
      .lte('start_time', now);

    if (upcomingError) {
      console.error('Error fetching upcoming tournaments:', upcomingError);
    } else if (upcomingTournaments && upcomingTournaments.length > 0) {
      console.log(`🎮 Starting ${upcomingTournaments.length} tournaments...`);
      
      for (const tournament of upcomingTournaments) {
        const { error: updateError } = await supabaseAdmin
          .from('tournaments')
          .update({ status: 'in_progress' })
          .eq('id', tournament.id);
        
        if (updateError) {
          console.error(`❌ Failed to start tournament ${tournament.id}:`, updateError);
        } else {
          console.log(`✅ Tournament "${tournament.title || tournament.name}" started at ${tournament.start_time}`);
        }
      }
    }

    // ✅ 2. THEN: Update "in_progress" tournaments to "ended" when end time is reached
    const { data: activeTournaments, error: activeError } = await supabaseAdmin
      .from('tournaments')
      .select('*')
      .eq('status', 'in_progress')
      .lte('end_time', now);

    if (activeError) {
      console.error('Error fetching active tournaments:', activeError);
    } else if (activeTournaments && activeTournaments.length > 0) {
      console.log(`🏁 Ending ${activeTournaments.length} tournaments...`);
      
      for (const tournament of activeTournaments) {
        const { error: endError } = await supabaseAdmin
          .from('tournaments')
          .update({ status: 'ended' })
          .eq('id', tournament.id);
        
        if (endError) {
          console.error(`❌ Failed to end tournament ${tournament.id}:`, endError);
        } else {
          console.log(`✅ Tournament "${tournament.title || tournament.name}" ended at ${tournament.end_time}`);

          // ✅ 3. Auto-determine winners when tournament ends
          try {
            const winnersResponse = await fetch(
              `${Deno.env.get('SUPABASE_URL')}/functions/v1/determine-single-tournament-winner`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${Deno.env.get('SUPABASE_ANON_KEY')}`,
                },
                body: JSON.stringify({ tournamentId: tournament.id }),
              }
            );

            if (winnersResponse.ok) {
              const winnersResult = await winnersResponse.json();
              console.log(`🏆 Winners determined for "${tournament.title || tournament.name}":`, winnersResult);
            } else {
              console.error(`❌ Winner determination failed for ${tournament.id}:`, await winnersResponse.text());
            }
          } catch (winnerError) {
            console.error(`❌ Error determining winners for "${tournament.title || tournament.name}":`, winnerError);
          }
        }
      }
    }

    // ✅ 4. FINALLY: Check tournaments that should be marked as "settled"
    const { data: endedTournaments } = await supabaseAdmin
      .from('tournaments')
      .select('*')
      .eq('status', 'ended');

    if (endedTournaments && endedTournaments.length > 0) {
      for (const tournament of endedTournaments) {
        // Check if winners have been determined and prizes distributed
        const { data: winners } = await supabaseAdmin
          .from('tournament_winners')
          .select('*')
          .eq('tournament_id', tournament.id);

        if (winners && winners.length > 0) {
          const { error: settleError } = await supabaseAdmin
            .from('tournaments')
            .update({ status: 'settled' })
            .eq('id', tournament.id);
          
          if (settleError) {
            console.error(`❌ Failed to settle tournament ${tournament.id}:`, settleError);
          } else {
            console.log(`💰 Tournament "${tournament.title || tournament.name}" settled with ${winners.length} winners`);
          }
        }
      }
    }

    const response = {
      success: true,
      message: 'Tournament lifecycle updated successfully',
      statistics: {
        tournaments_started: upcomingTournaments?.length || 0,
        tournaments_ended: activeTournaments?.length || 0,
        timestamp: now
      }
    };

    console.log('📊 Lifecycle update complete:', response.statistics);

    return new Response(
      JSON.stringify(response),
      { 
        status: 200,
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        } 
      }
    );

  } catch (error) {
    console.error('❌ Tournament lifecycle manager error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error.message,
        timestamp: new Date().toISOString()
      }),
      { 
        status: 200, 
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        } 
      }
    );
  }
});