import { BrowserRouter } from "react-router-dom";
import { AppRoutes } from "./router";
import { useEffect } from "react";
import { supabase } from "./lib/supabase";

function App() {
  // Global tournament redirect logic - redirects users to waiting room 5 minutes before tournament
  useEffect(() => {
    let intervalId: NodeJS.Timeout;

    const checkTournamentRedirect = async () => {
      try {
        // Get current path
        const currentPath = window.location.pathname;
        
        // Skip redirect if user is on admin panel
        if (currentPath.startsWith('/admin')) {
          return;
        }

        // Skip redirect if already on tournament waiting page
        if (currentPath === '/tournament-waiting') {
          return;
        }

        // Skip redirect if on tournament game page
        if (currentPath === '/tournament-game') {
          return;
        }

        // Get current user
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // Get current time
        const now = new Date();

        // Check if user has joined any upcoming tournament
        const { data: upcomingTournaments } = await supabase
          .from('tournaments')
          .select('id, start_time, status')
          .eq('status', 'active')
          .gte('start_time', now.toISOString())
          .order('start_time', { ascending: true });

        if (!upcomingTournaments || upcomingTournaments.length === 0) return;

        // Check each tournament to see if user has joined
        for (const tournament of upcomingTournaments) {
          const { data: participation } = await supabase
            .from('tournament_participants')
            .select('id')
            .eq('tournament_id', tournament.id)
            .eq('user_id', user.id)
            .single();

          if (participation) {
            // Calculate time until tournament starts
            const startTime = new Date(tournament.start_time);
            const timeUntilStart = startTime.getTime() - now.getTime();
            const minutesUntilStart = Math.floor(timeUntilStart / (1000 * 60));

            // If 5 minutes or less until start, redirect to waiting room
            if (minutesUntilStart <= 5 && timeUntilStart > 0) {
              console.log('🚨 Tournament starting in', minutesUntilStart, 'minutes! Redirecting to waiting room...');
              window.location.href = `/tournament-waiting?tournamentId=${tournament.id}`;
              return;
            }
          }
        }
      } catch (error) {
        console.error('Error checking tournament redirect:', error);
      }
    };

    // Check immediately
    checkTournamentRedirect();

    // Check every 30 seconds
    intervalId = setInterval(checkTournamentRedirect, 30000);

    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, []);

  return (
    <BrowserRouter basename={__BASE_PATH__}>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
