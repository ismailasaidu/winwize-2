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

    const { tournamentId } = await req.json();

    // 🔒 CRITICAL FIX: Check if winners already determined
    console.log('🔍 Checking if winners already determined for tournament:', tournamentId);
    
    const { data: tournamentCheck, error: checkError } = await supabaseClient
      .from('tournaments')
      .select('winners_determined, title')
      .eq('id', tournamentId)
      .single();

    if (checkError) {
      console.error('❌ Error checking tournament:', checkError);
      throw checkError;
    }

    if (tournamentCheck?.winners_determined === true) {
      console.log('⚠️ WINNERS ALREADY DETERMINED - Skipping duplicate determination');
      console.log('Tournament:', tournamentCheck.title);
      return new Response(
        JSON.stringify({ 
          success: false,
          message: 'Winners have already been determined for this tournament',
          alreadyProcessed: true
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    console.log('✅ Winners not yet determined - Proceeding with determination');

    // Get tournament details
    const { data: tournament, error: tournamentError } = await supabaseClient
      .from('tournaments')
      .select('*')
      .eq('id', tournamentId)
      .single();

    if (tournamentError) throw tournamentError;

    // Get all participants' results - ORDER BY correct answers DESC, then completion time ASC
    const { data: results, error: resultsError } = await supabaseClient
      .from('quiz_results')
      .select('*, profiles(full_name, email)')
      .eq('tournament_id', tournamentId)
      .eq('completed', true)
      .gt('correct_answers', 0)
      .order('correct_answers', { ascending: false })
      .order('completion_time', { ascending: true });

    if (resultsError) throw resultsError;

    console.log('🏆 ===== WINNER DETERMINATION =====');
    console.log('📊 Total qualified participants (with at least 1 correct):', results?.length || 0);
    console.log('🎯 Prize slots available:', tournament.prize_distribution?.length || 0);
    console.log('✅ Rule: Players with 0 correct answers are DISQUALIFIED');

    if (!results || results.length === 0) {
      console.log('⚠️ No qualified participants found (all had 0 correct answers)');
      
      // 🔒 CRITICAL: Still set flag even if no winners
      await supabaseClient
        .from('tournaments')
        .update({ 
          winners_determined: true,
          status: 'completed'
        })
        .eq('id', tournamentId);
      
      return new Response(
        JSON.stringify({ 
          error: 'No qualified participants found. All players must answer at least 1 question correctly to win.',
          qualifiedCount: 0
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    // Determine winners based on prize distribution
    const prizeDistribution = tournament.prize_distribution || [];
    const winners = [];

    const winnersToAward = Math.min(prizeDistribution.length, results.length);
    console.log('🎖️ Awarding prizes to top', winnersToAward, 'qualified participants');

    for (let i = 0; i < winnersToAward; i++) {
      const result = results[i];
      const prize = prizeDistribution[i];

      console.log(`🏅 Winner ${i + 1}: User ${result.user_id} - ${result.correct_answers} correct, ${result.completion_time}s`);

      const { data: winner, error: winnerError } = await supabaseClient
        .from('tournament_winners')
        .insert({
          tournament_id: tournamentId,
          user_id: result.user_id,
          position: prize.position,
          score: result.correct_answers,
          completion_time: result.completion_time,
          prize_amount: prize.amount,
          paid_out: tournament.auto_payout || false
        })
        .select()
        .single();

      if (!winnerError && winner) {
        winners.push(winner);

        if (tournament.auto_payout) {
          const { data: profile } = await supabaseClient
            .from('profiles')
            .select('total_winnings')
            .eq('id', result.user_id)
            .single();

          if (profile) {
            await supabaseClient
              .from('profiles')
              .update({ 
                total_winnings: (profile.total_winnings || 0) + prize.amount 
              })
              .eq('id', result.user_id);

            await supabaseClient
              .from('transactions')
              .insert({
                user_id: result.user_id,
                type: 'tournament_win',
                amount: prize.amount,
                description: `Tournament Win - ${tournament.title} (Position ${prize.position})`,
                status: 'completed',
                reference: `TOURNAMENT_WIN_${tournamentId}_${result.user_id}`
              });
          }
        }

        await supabaseClient
          .from('notifications')
          .insert({
            title: `🎉 Congratulations! You won Position ${prize.position}!`,
            message: `You've won ₦${prize.amount} in ${tournament.title}. ${tournament.auto_payout ? 'Prize has been credited to your account.' : 'Prize will be paid out soon.'}`,
            type: 'tournament_win',
            tournament_id: tournamentId
          });
      }
    }

    // 🔒 CRITICAL FIX: Mark tournament as winners determined
    console.log('🔒 Setting winners_determined flag to TRUE');
    
    const { error: updateError } = await supabaseClient
      .from('tournaments')
      .update({ 
        winners_determined: true,
        status: 'completed'
      })
      .eq('id', tournamentId);

    if (updateError) {
      console.error('❌ Error setting winners_determined flag:', updateError);
    } else {
      console.log('✅ winners_determined flag set successfully');
    }

    console.log('🎉 Winner determination complete!');

    return new Response(
      JSON.stringify({ 
        success: true, 
        winners,
        qualifiedParticipants: results.length,
        totalPrizeSlots: prizeDistribution.length,
        message: `${winners.length} winners determined successfully (${results.length} qualified participants)`
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    );
  }
});