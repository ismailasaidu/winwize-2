import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log('🏆 Processing completed tournaments...');

    // Get all ended tournaments
    const { data: tournaments, error: tournamentsError } = await supabase
      .from('tournaments')
      .select('*')
      .eq('status', 'ended')
      .order('start_time', { ascending: false });

    if (tournamentsError) throw tournamentsError;

    console.log(`📊 Found ${tournaments?.length || 0} ended tournaments`);

    let processedCount = 0;
    let winnersAddedCount = 0;

    for (const tournament of tournaments || []) {
      console.log(`\n🎮 Processing: ${tournament.title} (ID: ${tournament.id})`);

      // Check if winners already exist for this tournament
      const { data: existingWinners, error: checkError } = await supabase
        .from('tournament_winners')
        .select('id')
        .eq('tournament_id', tournament.id);

      if (checkError) {
        console.error(`❌ Error checking winners for ${tournament.title}:`, checkError);
        continue;
      }

      if (existingWinners && existingWinners.length > 0) {
        console.log(`✅ Winners already recorded (${existingWinners.length}), skipping...`);
        continue;
      }

      // Get all participants who completed the tournament
      const { data: participants, error: participantsError } = await supabase
        .from('tournament_participants')
        .select('*')
        .eq('tournament_id', tournament.id)
        .eq('has_completed', true)
        .order('final_score', { ascending: false })
        .order('time_taken', { ascending: true });

      if (participantsError) {
        console.error(`❌ Error fetching participants:`, participantsError);
        continue;
      }

      if (!participants || participants.length === 0) {
        console.log(`⚠️ No completed participants found`);
        continue;
      }

      console.log(`👥 Found ${participants.length} completed participants`);

      // Filter participants with at least 1 correct answer
      const qualifiedParticipants = participants.filter(p => (p.correct_answers || 0) > 0);

      if (qualifiedParticipants.length === 0) {
        console.log(`⚠️ No qualified participants (all scored 0)`);
        continue;
      }

      console.log(`✅ ${qualifiedParticipants.length} qualified participants`);

      // Determine number of winners
      const numberOfWinners = Math.min(
        tournament.number_of_winners || 1,
        qualifiedParticipants.length
      );

      console.log(`🏆 Awarding prizes to top ${numberOfWinners} winners`);

      // Calculate prize distribution
      const prizePool = tournament.prize_pool || 0;
      const winners = qualifiedParticipants.slice(0, numberOfWinners);

      for (let i = 0; i < winners.length; i++) {
        const participant = winners[i];
        const position = i + 1;

        // Calculate prize based on position
        let prizeAmount = 0;
        if (numberOfWinners === 1) {
          prizeAmount = prizePool;
        } else if (numberOfWinners === 2) {
          prizeAmount = position === 1 ? prizePool * 0.6 : prizePool * 0.4;
        } else if (numberOfWinners === 3) {
          if (position === 1) prizeAmount = prizePool * 0.5;
          else if (position === 2) prizeAmount = prizePool * 0.3;
          else prizeAmount = prizePool * 0.2;
        } else {
          prizeAmount = prizePool / numberOfWinners;
        }

        prizeAmount = Math.floor(prizeAmount);

        console.log(`💰 Position ${position}: User ${participant.user_id} - ₦${prizeAmount}`);

        // Get user's current balances
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('total_winnings, wallet_balance')
          .eq('id', participant.user_id)
          .single();

        if (profileError) {
          console.error(`❌ Error fetching profile:`, profileError);
          continue;
        }

        const currentTotalWinnings = Number(profile?.total_winnings) || 0;
        const currentWalletBalance = Number(profile?.wallet_balance) || 0;
        const newTotalWinnings = currentTotalWinnings + prizeAmount;
        const newWalletBalance = currentWalletBalance + prizeAmount;

        // Update user's balances
        const { error: updateError } = await supabase
          .from('profiles')
          .update({
            total_winnings: newTotalWinnings,
            wallet_balance: newWalletBalance
          })
          .eq('id', participant.user_id);

        if (updateError) {
          console.error(`❌ Error updating balance:`, updateError);
          continue;
        }

        console.log(`✅ Updated wallet: ₦${currentWalletBalance} → ₦${newWalletBalance}`);
        console.log(`✅ Updated total_winnings: ₦${currentTotalWinnings} → ₦${newTotalWinnings}`);

        // Insert into tournament_winners
        const { error: winnerError } = await supabase
          .from('tournament_winners')
          .insert({
            tournament_id: tournament.id,
            user_id: participant.user_id,
            position: position,
            prize_amount: prizeAmount,
            score: participant.final_score || 0,
            time_taken: participant.time_taken || 0,
            correct_answers: participant.correct_answers || 0,
            created_at: new Date().toISOString()
          });

        if (winnerError) {
          console.error(`❌ Error inserting winner:`, winnerError);
          continue;
        }

        console.log(`✅ Winner recorded in leaderboard`);

        // Create transaction record
        const { error: transactionError } = await supabase
          .from('transactions')
          .insert({
            user_id: participant.user_id,
            type: 'tournament_win',
            amount: prizeAmount,
            status: 'completed',
            description: `🏆 Tournament Prize - ${position === 1 ? '1st' : position === 2 ? '2nd' : position === 3 ? '3rd' : position + 'th'} Place: ${tournament.title}`,
            reference: `tournament_${tournament.id}_prize_${position}_${Date.now()}`,
            created_at: new Date().toISOString()
          });

        if (transactionError) {
          console.error(`⚠️ Error creating transaction:`, transactionError);
        } else {
          console.log(`✅ Transaction recorded`);
        }

        winnersAddedCount++;
      }

      processedCount++;
      console.log(`✅ Tournament processed: ${winners.length} winners added`);
    }

    console.log(`\n🎉 Processing complete!`);
    console.log(`📊 Tournaments processed: ${processedCount}`);
    console.log(`🏆 Total winners added: ${winnersAddedCount}`);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Completed tournaments processed successfully',
        tournamentsProcessed: processedCount,
        winnersAdded: winnersAddedCount
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error: any) {
    console.error('❌ Error processing tournaments:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});