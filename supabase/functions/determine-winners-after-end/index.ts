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

    console.log('🏆 ===== DETERMINE WINNERS AFTER TOURNAMENT END =====');
    console.log('⏰ Current time:', new Date().toISOString());

    // ✅ Get all tournaments that have ended but winners not determined yet
    const now = new Date().toISOString();
    
    const { data: tournaments, error: tournamentsError } = await supabase
      .from('tournaments')
      .select('*')
      .eq('status', 'ended')
      .eq('winners_determined', false)
      .lt('end_time', now)
      .order('end_time', { ascending: true });

    if (tournamentsError) {
      console.error('❌ Error fetching tournaments:', tournamentsError);
      throw tournamentsError;
    }

    if (!tournaments || tournaments.length === 0) {
      console.log('✅ No tournaments need winner determination');
      return new Response(
        JSON.stringify({
          success: true,
          message: 'No tournaments need processing',
          tournamentsProcessed: 0
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        }
      );
    }

    console.log(`📊 Found ${tournaments.length} tournaments to process`);

    let processedCount = 0;
    let winnersAddedCount = 0;
    const results: any[] = [];

    for (const tournament of tournaments) {
      console.log(`\n🎮 ===== PROCESSING: ${tournament.title} =====`);
      console.log(`📅 Tournament ID: ${tournament.id}`);
      console.log(`⏰ End time: ${tournament.end_time}`);

      try {
        // ✅ CRITICAL: Double-check winners_determined flag
        const { data: currentTournament } = await supabase
          .from('tournaments')
          .select('winners_determined')
          .eq('id', tournament.id)
          .single();

        if (currentTournament?.winners_determined === true) {
          console.log('⚠️ Winners already determined (race condition avoided)');
          continue;
        }

        // ✅ Get all participants who completed the tournament
        const { data: participants, error: participantsError } = await supabase
          .from('tournament_participants')
          .select('*')
          .eq('tournament_id', tournament.id)
          .eq('has_completed', true)
          .order('correct_answers', { ascending: false })
          .order('time_taken', { ascending: true });

        if (participantsError) {
          console.error(`❌ Error fetching participants:`, participantsError);
          results.push({
            tournamentId: tournament.id,
            success: false,
            error: 'Failed to fetch participants'
          });
          continue;
        }

        if (!participants || participants.length === 0) {
          console.log(`⚠️ No completed participants found`);
          
          // ✅ Mark as determined even with no participants
          await supabase
            .from('tournaments')
            .update({ winners_determined: true })
            .eq('id', tournament.id);
          
          results.push({
            tournamentId: tournament.id,
            success: true,
            winnersAdded: 0,
            message: 'No participants'
          });
          continue;
        }

        console.log(`👥 Found ${participants.length} completed participants`);

        // ✅ Filter participants with at least 1 correct answer
        const qualifiedParticipants = participants.filter(p => (p.correct_answers || 0) > 0);

        if (qualifiedParticipants.length === 0) {
          console.log(`⚠️ No qualified participants (all scored 0)`);
          
          // ✅ Mark as determined
          await supabase
            .from('tournaments')
            .update({ winners_determined: true })
            .eq('id', tournament.id);
          
          results.push({
            tournamentId: tournament.id,
            success: true,
            winnersAdded: 0,
            message: 'No qualified participants'
          });
          continue;
        }

        console.log(`✅ ${qualifiedParticipants.length} qualified participants`);

        // ✅ Determine number of winners
        const numberOfWinners = Math.min(
          tournament.number_of_winners || 1,
          qualifiedParticipants.length
        );

        console.log(`🏆 Awarding prizes to top ${numberOfWinners} winners`);

        // ✅ Calculate prize distribution
        const prizePool = tournament.prize_pool || 0;
        const winners = qualifiedParticipants.slice(0, numberOfWinners);

        const winnersData: any[] = [];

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
          console.log(`   Score: ${participant.correct_answers}/${tournament.game_questions || tournament.number_of_questions}`);
          console.log(`   Time: ${participant.time_taken}s`);

          // ✅ Get user's current balances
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

          // ✅ Update user's balances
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

          console.log(`✅ Wallet: ₦${currentWalletBalance} → ₦${newWalletBalance}`);

          // ✅ Insert into tournament_winners
          const { error: winnerError } = await supabase
            .from('tournament_winners')
            .insert({
              tournament_id: tournament.id,
              user_id: participant.user_id,
              position: position,
              prize_amount: prizeAmount,
              score: participant.correct_answers || 0,
              time_taken: participant.time_taken || 0,
              correct_answers: participant.correct_answers || 0,
              created_at: new Date().toISOString()
            });

          if (winnerError) {
            console.error(`❌ Error inserting winner:`, winnerError);
            continue;
          }

          // ✅ Create transaction record
          await supabase
            .from('transactions')
            .insert({
              user_id: participant.user_id,
              type: 'tournament_win',
              amount: prizeAmount,
              status: 'completed',
              description: `🏆 ${tournament.title} - ${position === 1 ? '1st' : position === 2 ? '2nd' : position === 3 ? '3rd' : position + 'th'} Place`,
              reference: `tournament_${tournament.id}_prize_${position}_${Date.now()}`,
              created_at: new Date().toISOString()
            });

          winnersData.push({
            position,
            userId: participant.user_id,
            prize: prizeAmount,
            score: participant.correct_answers
          });

          winnersAddedCount++;
        }

        // ✅ CRITICAL: Mark winners as determined
        const { error: updateTournamentError } = await supabase
          .from('tournaments')
          .update({ winners_determined: true })
          .eq('id', tournament.id);

        if (updateTournamentError) {
          console.error(`❌ Error updating tournament:`, updateTournamentError);
        } else {
          console.log(`✅ Tournament marked as winners_determined = true`);
        }

        processedCount++;
        
        results.push({
          tournamentId: tournament.id,
          tournamentTitle: tournament.title,
          success: true,
          winnersAdded: winners.length,
          winners: winnersData
        });

        console.log(`✅ Tournament processed successfully!`);

      } catch (error: any) {
        console.error(`❌ Error processing tournament ${tournament.id}:`, error);
        results.push({
          tournamentId: tournament.id,
          success: false,
          error: error.message
        });
      }
    }

    console.log(`\n🎉 ===== PROCESSING COMPLETE =====`);
    console.log(`📊 Tournaments processed: ${processedCount}`);
    console.log(`🏆 Total winners added: ${winnersAddedCount}`);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Winners determined successfully',
        tournamentsProcessed: processedCount,
        winnersAdded: winnersAddedCount,
        results: results
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error: any) {
    console.error('❌ CRITICAL ERROR:', error);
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