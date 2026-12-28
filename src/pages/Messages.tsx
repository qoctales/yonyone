import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatDistanceToNow } from "date-fns";
import { MessageSquare, ArrowLeft, User as UserIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { ProfileDialog } from "@/components/profiles/ProfileDialog";

export default function MessagesScreen() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);

  const { data: conversations, isLoading } = useQuery({
    queryKey: ["conversations", user?.id],
    queryFn: async () => {
      const [{ data: convs, error: convError }, { data: unreads, error: countError }] = await Promise.all([
        supabase.rpc("get_user_conversations"),
        supabase
          .from("notifications")
          .select("metadata->>conversation_id, id")
          .eq("user_id", user?.id || "")
          .eq("is_read", false)
      ]);

      if (convError) throw convError;
      if (countError) throw countError;

      // In the database 'metadata' was changed to 'entity_id' for routing natively in Phase 5
      const { data: directUnreads } = await supabase
        .from("notifications")
        .select("entity_id")
        .eq("user_id", user?.id || "")
        .in("event_type", ['new_message', 'first_message_received'])
        .eq("is_read", false);

      // Group unread counts explicitly pointing to distinct conversations
      const unreadMap = (directUnreads || []).reduce((acc: Record<string, number>, notif) => {
          if (notif.entity_id) {
            acc[notif.entity_id] = (acc[notif.entity_id] || 0) + 1;
          }
          return acc;
      }, {});

      return (convs || []).map(c => ({
          ...c,
          unread_count: unreadMap[c.id] || 0
      }));
    },
    enabled: !!user,
  });

  // Realtime subscription ensuring Conversation unread counts snap locally
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`rt-convs-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, () => {
         queryClient.invalidateQueries({ queryKey: ["conversations", user.id] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, queryClient]);

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col">
      <Navbar />
      
      <main className="flex-1 container max-w-2xl mx-auto py-8 px-4 pt-24 space-y-6">
        <div className="flex items-center gap-4 mb-8">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-indigo-500" />
            Messages
          </h1>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse flex items-center gap-4 p-4 rounded-xl bg-zinc-100 dark:bg-zinc-900 h-24"></div>
            ))}
          </div>
        ) : !conversations || conversations.length === 0 ? (
          <div className="text-center py-20 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800">
            <MessageSquare className="w-12 h-12 text-zinc-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-zinc-900 dark:text-zinc-100 mb-1">No active conversations</h3>
            <p className="text-zinc-500 text-sm">Conversations start automatically when an offer is selected.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {conversations.map((conv) => (
              <button
                key={conv.id}
                onClick={() => navigate(`/messages/${conv.id}`)}
                className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start gap-4 relative ${
                   conv.unread_count > 0 
                   ? 'bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-800 shadow-sm' 
                   : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:border-indigo-300'
                }`}
              >
                <div 
                  className="w-12 h-12 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center flex-shrink-0 cursor-pointer hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors z-10"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedProfileId(conv.partner_id);
                  }}
                >
                  <UserIcon className="w-6 h-6 text-zinc-400 hover:text-indigo-500" />
                </div>
                
                <div className="flex-1 min-w-0 pr-2">
                  <div className="flex items-baseline justify-between mb-1">
                    <h4 className="font-bold text-zinc-900 dark:text-zinc-100 truncate text-base">
                      {conv.partner_name || "Anonymous User"}
                    </h4>
                    {conv.last_message_time && (
                      <span className="text-xs text-zinc-500 flex-shrink-0 ml-2">
                        {formatDistanceToNow(new Date(conv.last_message_time), { addSuffix: true })}
                      </span>
                    )}
                  </div>
                  
                  <p className="text-xs font-semibold text-indigo-500 truncate mb-1.5 uppercase tracking-wider">
                    {conv.intention_text}
                  </p>
                  
                  <p className={`text-sm truncate ${conv.unread_count > 0 ? 'text-zinc-900 dark:text-white font-bold' : (!conv.first_message_sent ? 'text-amber-600/90 font-medium' : 'text-zinc-600 dark:text-zinc-400')}`}>
                    {conv.last_message 
                      ? conv.last_message 
                      : !conv.first_message_sent 
                        ? "Waiting to initiate..." 
                        : "No messages yet"}
                  </p>
                </div>
                
                {conv.unread_count > 0 && (
                   <div className="absolute top-4 right-4 bg-indigo-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {conv.unread_count}
                   </div>
                )}
              </button>
            ))}
          </div>
        )}
      </main>

      <ProfileDialog 
        userId={selectedProfileId} 
        isOpen={!!selectedProfileId} 
        onOpenChange={(open) => !open && setSelectedProfileId(null)} 
      />

      <Footer />
    </div>
  );
}
