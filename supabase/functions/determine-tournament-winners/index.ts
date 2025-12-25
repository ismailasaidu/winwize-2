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
    const { tournamentId } = await req.json();

    if (!tournamentId) {
      return new Response(
        JSON.stringify({ success: false, error: 'Tournament ID is required' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    if (!supabaseServiceKey) {
      return new Response(
        JSON.stringify({ success: false, error: 'Service configuration error' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get tournament details
    const { data: tournament, error: tournamentError } = await supabase
      .from('tournaments')
      .select('*')
      .eq('id', tournamentId)
      .maybeSingle();

    if (tournamentError || !tournament) {
      return new Response(
        JSON.stringify({ success: false, error: 'Tournament not found', details: tournamentError?.message }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if winners already determined
    if (tournament.winners_determined) {
      return new Response(
        JSON.stringify({ success: false, error: 'Winners already determined for this tournament' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get all participants who completed the tournament
    // RANKING: correct_answers DESC (most correct first), completion_time ASC (fastest first)
    const { data: participants, error: participantsError } = await supabase
      .from('tournament_participants')
      .select(`
        user_id,
        correct_answers,
        completion_time,
        final_score,
        has_completed,
        profiles(full_name, email)
      `)
      .eq('tournament_id', tournamentId)
      .eq('has_completed', true)
      .order('correct_answers', { ascending: false })
      .order('completion_time', { ascending: true });

    if (participantsError) {
      return new Response(
        JSON.stringify({ success: false, error: 'Failed to fetch participants', details: participantsError.message }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Even if only 1 participant, they can win if they answered at least 1 question correctly
    if (!participants || participants.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'No participants completed this tournament' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`📊 Found ${participants.length} participants who completed the tournament`);

    // Filter participants who answered at least 1 question correctly
    const eligibleParticipants = participants.filter(p => (p.correct_answers || 0) > 0);

    if (eligibleParticipants.length === 0) {
      console.log('⚠️ No participants answered any questions correctly');
      
      // Update tournament status to ended (no winners)
      await supabase
        .from('tournaments')
        .update({ 
          status: 'ended',
          winners_determined: true 
        })
        .eq('id', tournamentId);

      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'No participants answered any questions correctly. Tournament ended with no winners.' 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`✅ ${eligibleParticipants.length} eligible participants (answered at least 1 question correctly)`);

    // Get prize distribution from tournament
    const prizeDistribution = tournament.prize_distribution || [
      { position: 1, percentage: 50 },
      { position: 2, percentage: 30 },
      { position: 3, percentage: 20 }
    ];

    // Determine number of winners based on prize distribution
    const numberOfWinners = Math.min(prizeDistribution.length, eligibleParticipants.length);
    const topParticipants = eligibleParticipants.slice(0, numberOfWinners);

    const totalPrize = tournament.prize_pool || 0;
    const winners = [];
    const winnerInserts = [];

    for (let i = 0; i < topParticipants.length; i++) {
      const participant = topParticipants[i];
      const position = i + 1;
      
      const prizeConfig = prizeDistribution.find((p: any) => p.position === position);
      const percentage = prizeConfig?.percentage || 0;
      const prizeAmount = (totalPrize * percentage) / 100;

      const winner = {
        tournament_id: tournamentId,
        user_id: participant.user_id,
        position: position,
        score: participant.final_score || participant.correct_answers,
        prize_amount: prizeAmount,
        correct_answers: participant.correct_answers,
        completion_time: participant.completion_time
      };

      winners.push({
        ...winner,
        user_name: participant.profiles?.full_name,
        user_email: participant.profiles?.email
      });

      winnerInserts.push(winner);
    }

    console.log(`🏆 Determined ${winners.length} winners`);

    // Insert winners
    const { error: winnersError } = await supabase
      .from('tournament_winners')
      .insert(winnerInserts);

    if (winnersError) {
      return new Response(
        JSON.stringify({ success: false, error: 'Failed to record winners', details: winnersError.message }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Update tournament status to 'ended'
    const { error: updateError } = await supabase
      .from('tournaments')
      .update({ 
        status: 'ended',
        winners_determined: true 
      })
      .eq('id', tournamentId);

    if (updateError) {
      console.error('Failed to update tournament status:', updateError);
    }

    // Auto-payout winners - Credit to wallet immediately
    for (const winner of winnerInserts) {
      await processWinnerPayout(supabase, winner, tournament);
    }

    // Update leaderboard for all winners
    for (const winner of winnerInserts) {
      await updateLeaderboard(supabase, winner);
    }

    // Send notifications to losers (participants who didn't win)
    const loserIds = participants
      .filter(p => !winnerInserts.find(w => w.user_id === p.user_id))
      .map(p => p.user_id);

    for (const loserId of loserIds) {
      await sendLoserNotification(supabase, loserId, tournament);
    }

    console.log(`✅ Tournament winners determined and paid out successfully`);

    return new Response(
      JSON.stringify({
        success: true,
        tournament: tournament.title || tournament.name,
        winners: winners,
        totalPrize: totalPrize,
        rankingMethod: 'Correct answers first (DESC), then speed (ASC)',
        message: `${winners.length} winner(s) determined and paid out successfully`
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error determining winners:', error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || 'Unknown error occurred' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function processWinnerPayout(supabase: any, winner: any, tournament: any) {
  try {
    console.log(`💰 Processing payout for winner: ${winner.user_id}, amount: ₦${winner.prize_amount}`);

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('total_winnings')
      .eq('id', winner.user_id)
      .maybeSingle();

    if (profileError) {
      console.error('Failed to fetch winner profile:', profileError);
      return;
    }

    const currentBalance = profile?.total_winnings || 0;
    const newBalance = currentBalance + winner.prize_amount;

    // Update winner's balance - INSTANT CREDIT
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ total_winnings: newBalance })
      .eq('id', winner.user_id);

    if (updateError) {
      console.error('Failed to update winner balance:', updateError);
      return;
    }

    console.log(`✅ Winner balance updated: ₦${currentBalance} → ₦${newBalance}`);

    // Record transaction
    const reference = `TOURNAMENT_WIN_${tournament.id}_${winner.user_id}_${Date.now()}`;
    
    const { error: transactionError } = await supabase
      .from('transactions')
      .insert({
        user_id: winner.user_id,
        type: 'tournament_win',
        amount: winner.prize_amount,
        description: `Tournament prize - ${tournament.title || tournament.name} (Position ${winner.position})`,
        status: 'completed',
        reference: reference,
        tournament_id: tournament.id
      });

    if (transactionError) {
      console.error('Failed to record transaction:', transactionError);
    }

    // Mark winner as paid out
    const { error: payoutError } = await supabase
      .from('tournament_winners')
      .update({ 
        paid_out: true, 
        payout_reference: reference 
      })
      .eq('tournament_id', winner.tournament_id)
      .eq('user_id', winner.user_id);

    if (payoutError) {
      console.error('Failed to mark winner as paid out:', payoutError);
    }

    // Send winner notification with celebration
    await sendWinnerNotification(supabase, winner, tournament);

    console.log(`🎉 Payout complete for winner: ${winner.user_id}`);

  } catch (error) {
    console.error('Error processing payout for winner:', error);
  }
}

async function sendWinnerNotification(supabase: any, winner: any, tournament: any) {
  try {
    const positionText = getPositionText(winner.position);
    const positionEmoji = winner.position === 1 ? '🥇' : winner.position === 2 ? '🥈' : '🥉';
    
    const { data: notification, error: notifError } = await supabase
      .from('notifications')
      .insert({
        title: `${positionEmoji} CONGRATULATIONS! You Won ${positionText}!`,
        message: `🎉 Amazing performance! You finished ${positionText} in "${tournament.title || tournament.name}" and won ₦${winner.prize_amount.toLocaleString()}!\n\n✅ The prize has been added to your wallet and is ready to withdraw.\n\n🏆 You answered ${winner.correct_answers} questions correctly in ${winner.completion_time} seconds!`,
        type: 'success'
      })
      .select()
      .maybeSingle();

    if (notifError || !notification) {
      console.error('Failed to create winner notification:', notifError);
      return;
    }

    await supabase
      .from('user_notifications')
      .insert({
        user_id: winner.user_id,
        notification_id: notification.id
      });

    console.log(`✅ Winner notification sent to ${winner.user_id}`);

  } catch (error) {
    console.error('Error sending winner notification:', error);
  }
}

async function sendLoserNotification(supabase: any, userId: string, tournament: any) {
  try {
    const { data: notification, error: notifError } = await supabase
      .from('notifications')
      .insert({
        title: `Tournament Completed`,
        message: `Thank you for participating in "${tournament.title || tournament.name}"! 💪\n\nWhile you didn't place in the top positions this time, every game makes you stronger! Keep practicing and join our next tournament for another chance to win big! 🎯\n\n🔥 Winners are determined by correct answers and speed - practice makes perfect!`,
        type: 'info'
      })
      .select()
      .maybeSingle();

    if (notifError || !notification) {
      console.error('Failed to create loser notification:', notifError);
      return;
    }

    await supabase
      .from('user_notifications')
      .insert({
        user_id: userId,
        notification_id: notification.id
      });

  } catch (error) {
    console.error('Error sending loser notification:', error);
  }
}

async function updateLeaderboard(supabase: any, winner: any) {
  try {
    console.log(`📊 Updating leaderboard for winner: ${winner.user_id}`);

    // Get user profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, total_winnings')
      .eq('id', winner.user_id)
      .single();

    if (!profile) {
      console.error('Failed to fetch profile for leaderboard update');
      return;
    }

    // Check if user already has a leaderboard entry
    const { data: existingEntry } = await supabase
      .from('leaderboard')
      .select('id, total_score, games_played')
      .eq('user_id', winner.user_id)
      .single();

    const scoreToAdd = winner.correct_answers * 100; // 100 points per correct answer

    if (existingEntry) {
      // Update existing entry
      await supabase
        .from('leaderboard')
        .update({
          total_score: existingEntry.total_score + scoreToAdd,
          total_winnings: profile.total_winnings,
          games_played: existingEntry.games_played + 1
        })
        .eq('id', existingEntry.id);
      
      console.log(`✅ Leaderboard updated for ${winner.user_id}: +${scoreToAdd} points`);
    } else {
      // Create new entry
      await supabase
        .from('leaderboard')
        .insert({
          user_id: winner.user_id,
          username: profile.full_name || 'Anonymous',
          total_score: scoreToAdd,
          total_winnings: profile.total_winnings,
          games_played: 1
        });
      
      console.log(`✅ Leaderboard entry created for ${winner.user_id}: ${scoreToAdd} points`);
    }

  } catch (error) {
    console.error('Error updating leaderboard:', error);
  }
}

function getPositionText(position: number): string {
  switch (position) {
    case 1: return '1st Place';
    case 2: return '2nd Place';
    case 3: return '3rd Place';
    default: return `${position}th Place`;
  }
}