import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    console.log('🔄 Fetching tournament questions...');

    // Get tournament ID from request
    const { tournamentId } = await req.json();

    if (!tournamentId) {
      console.error('❌ No tournament ID provided');
      return new Response(
        JSON.stringify({ success: false, error: 'Tournament ID is required' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('📊 Tournament ID:', tournamentId);

    // Create Supabase client with SERVICE ROLE (bypasses RLS)
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // ✅ CRITICAL FIX: Query BOTH game_questions AND number_of_questions
    const { data: tournament, error: tournamentError } = await supabase
      .from('tournaments')
      .select('game_questions, number_of_questions')
      .eq('id', tournamentId)
      .single();

    if (tournamentError) {
      console.error('❌ Error fetching tournament:', tournamentError);
      return new Response(
        JSON.stringify({ success: false, error: tournamentError.message }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ✅ CRITICAL FIX: Use game_questions FIRST (what admin sets), fallback to number_of_questions
    const gameQuestionCount = tournament?.game_questions || tournament?.number_of_questions || 10;
    
    console.log('🎯 ===== QUESTION CONFIGURATION =====');
    console.log('📊 game_questions field:', tournament?.game_questions);
    console.log('📊 number_of_questions field:', tournament?.number_of_questions);
    console.log('📊 USING Game Questions (players will answer):', gameQuestionCount);

    // Fetch ALL tournament questions using service role (bypasses RLS)
    const { data: allQuestions, error } = await supabase
      .from('tournament_questions')
      .select('*')
      .eq('tournament_id', tournamentId)
      .order('question_order', { ascending: true });

    if (error) {
      console.error('❌ Error fetching questions:', error);
      return new Response(
        JSON.stringify({ success: false, error: error.message }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!allQuestions || allQuestions.length === 0) {
      console.error('❌ No questions found for tournament:', tournamentId);
      return new Response(
        JSON.stringify({ success: false, error: 'No questions found for this tournament' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('📊 Total questions in database:', allQuestions.length);

    // ✅ CRITICAL FIX: Shuffle ALL questions FIRST (so each user gets different order)
    const shuffledQuestions = [...allQuestions].sort(() => Math.random() - 0.5);
    console.log('🔀 Questions shuffled for random order');

    // ✅ NEW FIX: Return ALL questions (game questions + extras for skip lifeline)
    // The frontend will handle showing only game_questions, but keep extras available for skip
    const questionsToReturn = shuffledQuestions;
    
    console.log('✅ ===== RETURNING QUESTIONS =====');
    console.log('✅ Total questions returned:', questionsToReturn.length);
    console.log('📊 Game questions (what players answer):', gameQuestionCount);
    console.log('📦 Extra questions (for skip lifeline):', questionsToReturn.length - gameQuestionCount);
    console.log('🎯 Players will answer', gameQuestionCount, 'questions');
    console.log('🎯 Skip lifeline can pull from', questionsToReturn.length - gameQuestionCount, 'extra questions');

    return new Response(
      JSON.stringify({ 
        success: true, 
        questions: questionsToReturn,
        totalQuestions: allQuestions.length,
        gameQuestions: gameQuestionCount,
        extraQuestions: allQuestions.length - gameQuestionCount
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('❌ Critical error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || 'Internal server error' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});