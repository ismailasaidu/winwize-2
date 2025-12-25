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
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { tournamentId } = await req.json();

    if (!tournamentId) {
      return new Response(
        JSON.stringify({ error: 'Tournament ID is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get tournament details
    const { data: tournament, error: tournamentError } = await supabase
      .from('tournaments')
      .select('*')
      .eq('id', tournamentId)
      .single();

    if (tournamentError || !tournament) {
      return new Response(
        JSON.stringify({ error: 'Tournament not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get all participants with their results
    const { data: participants, error: participantsError } = await supabase
      .from('tournament_participants')
      .select('*')
      .eq('tournament_id', tournamentId)
      .eq('status', 'completed')
      .order('correct_answers', { ascending: false })
      .order('completion_time', { ascending: true });

    if (participantsError) {
      return new Response(
        JSON.stringify({ error: 'Failed to fetch participants' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!participants || participants.length === 0) {
      return new Response(
        JSON.stringify({ message: 'No completed participants found' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Sort participants by:
    // 1. Most correct answers (descending)
    // 2. Fastest completion time (ascending) - as tiebreaker
    const sortedParticipants = participants.sort((a, b) => {
      // First, compare correct answers (higher is better)
      if (b.correct_answers !== a.correct_answers) {
        return b.correct_answers - a.correct_answers;
      }
      
      // If tied on correct answers, compare completion time (lower is better)
      const timeA = a.completion_time || 999999;
      const timeB = b.completion_time || 999999;
      return timeA - timeB;
    });

    // Determine number of winners based on prize pool
    let numberOfWinners = 1;
    if (tournament.prize_pool_2 && tournament.prize_pool_2 > 0) {
      numberOfWinners = 2;
    }
    if (tournament.prize_pool_3 && tournament.prize_pool_3 > 0) {
      numberOfWinners = 3;
    }

    // Select top winners (limited by numberOfWinners)
    const winners = sortedParticipants.slice(0, numberOfWinners);

    // Clear existing winners for this tournament
    await supabase
      .from('tournament_winners')
      .delete()
      .eq('tournament_id', tournamentId);

    // Insert new winners
    const winnerInserts = winners.map((winner, index) => {
      const position = index + 1;
      let prizeAmount = 0;

      if (position === 1) prizeAmount = tournament.prize_pool_1 || 0;
      else if (position === 2) prizeAmount = tournament.prize_pool_2 || 0;
      else if (position === 3) prizeAmount = tournament.prize_pool_3 || 0;

      return {
        tournament_id: tournamentId,
        user_id: winner.user_id,
        position,
        prize_amount: prizeAmount,
        correct_answers: winner.correct_answers,
        completion_time: winner.completion_time,
      };
    });

    const { error: insertError } = await supabase
      .from('tournament_winners')
      .insert(winnerInserts);

    if (insertError) {
      return new Response(
        JSON.stringify({ error: 'Failed to insert winners', details: insertError }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Update tournament status to completed
    await supabase
      .from('tournaments')
      .update({ status: 'completed' })
      .eq('id', tournamentId);

    // Credit winners' wallets
    for (const winnerData of winnerInserts) {
      if (winnerData.prize_amount > 0) {
        // Get current balance
        const { data: profile } = await supabase
          .from('profiles')
          .select('wallet_balance')
          .eq('id', winnerData.user_id)
          .single();

        const currentBalance = profile?.wallet_balance || 0;
        const newBalance = currentBalance + winnerData.prize_amount;

        // Update wallet balance
        await supabase
          .from('profiles')
          .update({ wallet_balance: newBalance })
          .eq('id', winnerData.user_id);

        // Create transaction record
        await supabase
          .from('transactions')
          .insert({
            user_id: winnerData.user_id,
            type: 'tournament_win',
            amount: winnerData.prize_amount,
            description: `Tournament Prize - Position ${winnerData.position}`,
            status: 'completed',
          });

        // Send notification to winner
        await supabase
          .from('notifications')
          .insert({
            user_id: winnerData.user_id,
            title: '🏆 Congratulations! You Won!',
            message: `You placed ${winnerData.position}${winnerData.position === 1 ? 'st' : winnerData.position === 2 ? 'nd' : 'rd'} in the tournament and won ₦${winnerData.prize_amount.toLocaleString()}!`,
            type: 'tournament_win',
            tournament_id: tournamentId,
          });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `${winners.length} winner(s) determined successfully`,
        winners: winnerInserts,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error determining winners:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});