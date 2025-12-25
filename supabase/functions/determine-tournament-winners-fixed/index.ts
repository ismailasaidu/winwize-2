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

    const { tournamentId } = await req.json();

    if (!tournamentId) {
      return new Response(
        JSON.stringify({ success: false, error: 'Tournament ID is required' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    console.log('🏆 Determining winners for tournament:', tournamentId);

    // Get tournament details
    const { data: tournament, error: tournamentError } = await supabaseAdmin
      .from('tournaments')
      .select('*')
      .eq('id', tournamentId)
      .single();

    if (tournamentError || !tournament) {
      console.error('❌ Tournament not found:', tournamentError);
      return new Response(
        JSON.stringify({ success: false, error: 'Tournament not found' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 404 }
      );
    }

    console.log('📊 Tournament Details:');
    console.log('  - Title:', tournament.title || tournament.name);
    console.log('  - Prize Pool:', tournament.prize_pool);
    console.log('  - Number of Winners:', tournament.number_of_winners);

    // ✅ CRITICAL FIX: Get ALL participants who completed with AT LEAST 1 CORRECT ANSWER
    // Ranked by: 1. Most correct answers - DESCENDING, 2. Fastest completion time - ASCENDING
    const { data: participants, error: participantsError } = await supabaseAdmin
      .from('tournament_participants')
      .select('user_id, correct_answers, wrong_answers, final_score, time_taken, has_completed')
      .eq('tournament_id', tournamentId)
      .eq('has_completed', true)
      .gt('correct_answers', 0) // ✅ MUST HAVE AT LEAST 1 CORRECT ANSWER
      .order('correct_answers', { ascending: false }) // ✅ Sort by correct_answers
      .order('time_taken', { ascending: true });

    if (participantsError) {
      console.error('❌ Error fetching participants:', participantsError);
      return new Response(
        JSON.stringify({ success: false, error: 'Failed to fetch participants' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      );
    }

    console.log('👥 Qualified Participants (with correct answers):');
    participants?.forEach((p, i) => {
      console.log(`  ${i + 1}. User: ${p.user_id.substring(0, 8)}... - Correct: ${p.correct_answers} - Time: ${p.time_taken}s`);
    });

    if (!participants || participants.length === 0) {
      console.log('⚠️ No participants with correct answers found');
      
      // Update tournament status to settled (no winners)
      await supabaseAdmin
        .from('tournaments')
        .update({ status: 'settled' })
        .eq('id', tournamentId);

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'No participants qualified (must have at least 1 correct answer)',
          winners: []
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    console.log(`✅ Found ${participants.length} qualified participants (with correct answers)`);

    // ✅ CRITICAL FIX: If only ONE player qualified, they win if they got at least 1 correct answer
    if (participants.length === 1) {
      const singlePlayer = participants[0];
      
      console.log('🎉 Single qualified player won!');
      console.log('  - Correct answers:', singlePlayer.correct_answers);
      console.log('  - Time taken:', singlePlayer.time_taken);
      
      const prizeAmount = tournament.prize_pool || 0;
      
      const { data: existingWinner } = await supabaseAdmin
        .from('tournament_winners')
        .select('id')
        .eq('tournament_id', tournamentId)
        .eq('user_id', singlePlayer.user_id)
        .single();

      if (!existingWinner) {
        const { error: winnerError } = await supabaseAdmin
          .from('tournament_winners')
          .insert({
            tournament_id: tournamentId,
            user_id: singlePlayer.user_id,
            position: 1,
            prize_amount: prizeAmount,
            final_score: singlePlayer.correct_answers, // ✅ Use correct_answers
            score: singlePlayer.correct_answers,
            correct_answers: singlePlayer.correct_answers,
            time_taken: singlePlayer.time_taken
          });

        if (winnerError) {
          console.error('❌ Error inserting single winner:', winnerError);
        } else {
          // Add prize to wallet_balance AND total_winnings
          const { data: profile } = await supabaseAdmin
            .from('profiles')
            .select('wallet_balance, total_winnings')
            .eq('id', singlePlayer.user_id)
            .single();

          if (profile) {
            const newWalletBalance = (profile.wallet_balance || 0) + prizeAmount;
            const newTotalWinnings = (profile.total_winnings || 0) + prizeAmount;
            
            await supabaseAdmin
              .from('profiles')
              .update({ 
                wallet_balance: newWalletBalance,
                total_winnings: newTotalWinnings 
              })
              .eq('id', singlePlayer.user_id);

            await supabaseAdmin.from('transactions').insert({
              user_id: singlePlayer.user_id,
              type: 'tournament_prize',
              amount: prizeAmount,
              status: 'completed',
              description: `Prize for ${tournament.title || tournament.name} - Winner (Solo)`,
              reference: `PRIZE_${tournamentId}_${singlePlayer.user_id}_${Date.now()}`
            });

            console.log(`✅ Single winner prize added to wallet: ₦${prizeAmount}`);
          }
        }
      }

      await supabaseAdmin
        .from('tournaments')
        .update({ status: 'settled' })
        .eq('id', tournamentId);

      return new Response(
        JSON.stringify({
          success: true,
          message: 'Single player won the tournament',
          winners: [{
            position: 1,
            user_id: singlePlayer.user_id,
            prize_amount: prizeAmount,
            correct_answers: singlePlayer.correct_answers,
            time_taken: singlePlayer.time_taken
          }],
          total_participants: 1
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    // Multiple qualified participants - distribute prizes
    let prizeDistribution: { position: number; percentage: number }[] = [];
    try {
      prizeDistribution = typeof tournament.prize_distribution === 'string'
        ? JSON.parse(tournament.prize_distribution)
        : tournament.prize_distribution || [];
    } catch (e) {
      console.error('❌ Error parsing prize distribution:', e);
      prizeDistribution = [
        { position: 1, percentage: 50 },
        { position: 2, percentage: 30 },
        { position: 3, percentage: 20 }
      ];
    }

    const winners = [];
    const prizePool = tournament.prize_pool || 0;

    for (let i = 0; i < Math.min(participants.length, prizeDistribution.length); i++) {
      const participant = participants[i];
      const prizeConfig = prizeDistribution[i];
      const prizeAmount = Math.floor((prizePool * prizeConfig.percentage) / 100);

      console.log(`🏆 Winner #${i + 1}:`, {
        userId: participant.user_id.substring(0, 8) + '...',
        correctAnswers: participant.correct_answers,
        time: participant.time_taken,
        prize: prizeAmount
      });

      const { data: existingWinner } = await supabaseAdmin
        .from('tournament_winners')
        .select('id')
        .eq('tournament_id', tournamentId)
        .eq('user_id', participant.user_id)
        .single();

      if (!existingWinner) {
        const { error: winnerError } = await supabaseAdmin
          .from('tournament_winners')
          .insert({
            tournament_id: tournamentId,
            user_id: participant.user_id,
            position: i + 1,
            prize_amount: prizeAmount,
            final_score: participant.correct_answers, // ✅ Use correct_answers
            score: participant.correct_answers,
            correct_answers: participant.correct_answers,
            time_taken: participant.time_taken
          });

        if (winnerError) {
          console.error(`❌ Error inserting winner #${i + 1}:`, winnerError);
        } else {
          // Add prize to wallet_balance AND total_winnings
          const { data: profile } = await supabaseAdmin
            .from('profiles')
            .select('wallet_balance, total_winnings')
            .eq('id', participant.user_id)
            .single();

          if (profile) {
            const newWalletBalance = (profile.wallet_balance || 0) + prizeAmount;
            const newTotalWinnings = (profile.total_winnings || 0) + prizeAmount;
            
            await supabaseAdmin
              .from('profiles')
              .update({ 
                wallet_balance: newWalletBalance,
                total_winnings: newTotalWinnings 
              })
              .eq('id', participant.user_id);

            await supabaseAdmin.from('transactions').insert({
              user_id: participant.user_id,
              type: 'tournament_prize',
              amount: prizeAmount,
              status: 'completed',
              description: `Prize for ${tournament.title || tournament.name} - Position ${i + 1}`,
              reference: `PRIZE_${tournamentId}_${participant.user_id}_${Date.now()}`
            });

            console.log(`✅ Winner #${i + 1} prize added to wallet: ₦${prizeAmount}`);
          }
        }
      }

      winners.push({
        position: i + 1,
        user_id: participant.user_id,
        prize_amount: prizeAmount,
        correct_answers: participant.correct_answers,
        time_taken: participant.time_taken
      });
    }

    await supabaseAdmin
      .from('tournaments')
      .update({ status: 'settled' })
      .eq('id', tournamentId);

    console.log(`✅ Tournament settled with ${winners.length} winners`);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Winners determined successfully`,
        winners: winners,
        total_participants: participants.length
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );

  } catch (error) {
    console.error('❌ Error determining winners:', error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});