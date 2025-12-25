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
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { tournamentId } = await req.json();

    if (!tournamentId) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Tournament ID is required' 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('🏆 Determining winner for tournament:', tournamentId);

    // Get tournament details
    const { data: tournament, error: tournamentError } = await supabase
      .from('tournaments')
      .select('*')
      .eq('id', tournamentId)
      .single();

    if (tournamentError || !tournament) {
      console.error('❌ Tournament not found:', tournamentError);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Tournament not found' 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('✅ Tournament found:', tournament.title || tournament.name);

    // ✅ CRITICAL FIX: Get all participants who COMPLETED the tournament
    const { data: participants, error: participantsError } = await supabase
      .from('tournament_participants')
      .select('*')
      .eq('tournament_id', tournamentId)
      .eq('has_completed', true);

    if (participantsError) {
      console.error('❌ Failed to fetch participants:', participantsError);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Failed to fetch participants' 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!participants || participants.length === 0) {
      console.log('⚠️ No participants completed the tournament');
      return new Response(
        JSON.stringify({ 
          success: false, 
          message: 'No participants completed the tournament' 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`📊 Found ${participants.length} participants who completed the tournament`);
    console.log('📋 Participant details:', JSON.stringify(participants.map(p => ({
      user_id: p.user_id,
      final_score: p.final_score,
      time_taken: p.time_taken,
      has_completed: p.has_completed
    }))));

    // ✅ CRITICAL FIX: Filter participants with at least 1 correct answer
    const qualifiedParticipants = participants.filter(p => {
      const score = p.final_score || 0;
      console.log(`   User ${p.user_id}: score = ${score}, qualified = ${score >= 1}`);
      return score >= 1;
    });

    if (qualifiedParticipants.length === 0) {
      console.log('⚠️ No participants qualified (need at least 1 correct answer)');
      return new Response(
        JSON.stringify({ 
          success: false, 
          message: 'No participants qualified for winning (need at least 1 correct answer)' 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`✅ ${qualifiedParticipants.length} participants qualified with at least 1 correct answer`);

    // ✅ Sort qualified participants by correct answers (DESC) then by time_taken (ASC)
    const sortedParticipants = qualifiedParticipants.sort((a, b) => {
      // First compare by final_score (correct answers)
      if (b.final_score !== a.final_score) {
        return b.final_score - a.final_score;
      }
      // If scores are equal, compare by time_taken (faster is better)
      return a.time_taken - b.time_taken;
    });

    const winner = sortedParticipants[0];

    console.log('🏆 Winner determined:', {
      user_id: winner.user_id,
      final_score: winner.final_score,
      time_taken: winner.time_taken,
      prize: tournament.prize_pool
    });

    // ✅ CRITICAL: Check if winner already exists BEFORE creating new record
    const { data: existingWinner } = await supabase
      .from('tournament_winners')
      .select('id, prize_amount')
      .eq('tournament_id', tournamentId)
      .eq('user_id', winner.user_id)
      .single();

    if (existingWinner) {
      console.log('⚠️ Winner already determined for this user');
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Winner already determined',
          winner: {
            user_id: winner.user_id,
            correct_answers: winner.final_score,
            completion_time: winner.time_taken,
            prize_amount: existingWinner.prize_amount
          }
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ✅ Insert winner record
    const { error: winnerError } = await supabase
      .from('tournament_winners')
      .insert({
        tournament_id: tournamentId,
        user_id: winner.user_id,
        position: 1,
        prize_amount: tournament.prize_pool,
        correct_answers: winner.final_score,
        completion_time: winner.time_taken
      });

    if (winnerError) {
      console.error('❌ Failed to insert winner:', winnerError);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Failed to insert winner: ' + winnerError.message 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('✅ Winner record created successfully');

    // ✅ Update winner's balance with actual money
    const { data: profile } = await supabase
      .from('profiles')
      .select('total_winnings')
      .eq('id', winner.user_id)
      .single();

    const currentWinnings = profile?.total_winnings || 0;
    const newBalance = currentWinnings + tournament.prize_pool;

    console.log(`💰 Updating winner balance: ₦${currentWinnings} + ₦${tournament.prize_pool} = ₦${newBalance}`);

    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        total_winnings: newBalance
      })
      .eq('id', winner.user_id);

    if (updateError) {
      console.error('❌ Failed to update winner balance:', updateError);
    } else {
      console.log(`✅ Winner balance updated: ₦${currentWinnings} → ₦${newBalance}`);
    }

    // Create transaction record
    await supabase
      .from('transactions')
      .insert({
        user_id: winner.user_id,
        type: 'tournament_win',
        amount: tournament.prize_pool,
        status: 'completed',
        description: `Won ${tournament.title || tournament.name} - 1st Place`
      });

    console.log('✅ Transaction record created');

    // ✅ Update leaderboard for top 10 participants
    const top10 = sortedParticipants.slice(0, 10);
    for (const participant of top10) {
      const { data: userProfile } = await supabase
        .from('profiles')
        .select('full_name, total_winnings')
        .eq('id', participant.user_id)
        .single();

      if (userProfile) {
        const { data: existingEntry } = await supabase
          .from('leaderboard')
          .select('id, total_score')
          .eq('user_id', participant.user_id)
          .single();

        const scoreToAdd = participant.final_score * 100;

        if (existingEntry) {
          await supabase
            .from('leaderboard')
            .update({
              total_score: existingEntry.total_score + scoreToAdd,
              total_winnings: userProfile.total_winnings
            })
            .eq('id', existingEntry.id);
        } else {
          await supabase
            .from('leaderboard')
            .insert({
              user_id: participant.user_id,
              username: userProfile.full_name || 'Anonymous',
              total_score: scoreToAdd,
              total_winnings: userProfile.total_winnings,
              games_played: 1
            });
        }
      }
    }

    console.log('✅ Leaderboard updated for top 10 participants');

    // Update tournament status
    await supabase
      .from('tournaments')
      .update({ status: 'completed' })
      .eq('id', tournamentId);

    console.log('✅ Tournament status updated to completed');

    // Send notification to winner
    await supabase
      .from('notifications')
      .insert({
        user_id: winner.user_id,
        title: '🏆 Congratulations! You Won!',
        message: `You won ${tournament.title || tournament.name} and earned ₦${tournament.prize_pool.toLocaleString()}!`,
        type: 'tournament_win',
        tournament_id: tournamentId
      });

    console.log('✅ Winner notification sent');

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Winner determined successfully',
        winner: {
          user_id: winner.user_id,
          correct_answers: winner.final_score,
          completion_time: winner.time_taken,
          prize_amount: tournament.prize_pool
        }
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
      { 
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});