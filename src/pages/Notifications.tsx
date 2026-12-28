import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatDistanceToNow } from "date-fns";
import { Bell, ArrowLeft, MessageSquare, Flame, CheckCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

export default function NotificationsScreen() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user?.id || "")
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // 2. Realtime Sync: Merge inserts and updates into React Query Cache
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`real-notifications-ui-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*", // Listen to INSERT and UPDATE
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          // Instead of invalidating, statically update the cache for instant snappiness
          queryClient.setQueryData(["notifications", user.id], (oldData: any[]) => {
            if (!oldData) return [];
            
            if (payload.eventType === 'INSERT') {
              // Prepend new notification intelligently
              // Avoid duplicates if somehow already exists
              if (!oldData.find(n => n.id === payload.new.id)) {
                return [payload.new, ...oldData];
              }
              return oldData;
            } else if (payload.eventType === 'UPDATE') {
              // Update state (like is_read boolean)
              return oldData.map(n => n.id === payload.new.id ? payload.new : n);
            }
            return oldData;
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, queryClient]);

  // 3. Mark as read Mutation (Optimistic Update)
  const markAsReadMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", id)
        .eq("user_id", user?.id || "");
      if (error) throw error;
    },
    onMutate: async (id: string) => {
      // Cancel any outgoing refetches so they don't overwrite our optimistic update
      await queryClient.cancelQueries({ queryKey: ["notifications", user?.id] });
      await queryClient.cancelQueries({ queryKey: ["unread_notifications_count", user?.id] });

      // Snapshot the previous value
      const previousNotifications = queryClient.getQueryData(["notifications", user?.id]);

      // Optimistically update to the new value instantly
      queryClient.setQueryData(["notifications", user?.id], (old: any[] | undefined) => {
          return old?.map(notif => notif.id === id ? { ...notif, is_read: true } : notif) ?? [];
      });

      // Optimistically decrement count
      queryClient.setQueryData(["unread_notifications_count", user?.id], (old: number | undefined) => {
          return old ? Math.max(0, old - 1) : 0;
      });

      return { previousNotifications };
    },
    onError: (err, newTodo, context) => {
      // Rollback on failure
      if (context?.previousNotifications) {
         queryClient.setQueryData(["notifications", user?.id], context.previousNotifications);
      }
    },
    // Don't invalidate on success as we rely on the optimistic update + realtime channel for perf
  });

  const handleNotificationClick = (notif: any) => {
    // Optimistically mark as read
    if (!notif.is_read) {
        markAsReadMutation.mutate(notif.id);
    }
    
    // Routing logic based on existing event_type and entity_id columns natively
    if ((notif.event_type === 'new_message' || notif.event_type === 'first_message_received') && notif.entity_id) {
        navigate(`/messages/${notif.entity_id}`);
    } else if (notif.entity_id) {
        // Fallback or generic notification mapping to intentions or explicit entities
        // Example: outbid or offer_selected maps back cleanly
        // This leverages existing entity definitions strictly locally.
        if (notif.event_type === 'offer_selected' || notif.event_type === 'offer_shortlisted' || notif.event_type === 'outbid') {
           navigate(`/intentions/${notif.entity_id}`);
        }
    }
  };

  const getIcon = (type: string) => {
      switch(type) {
          case 'first_message_received':
          case 'new_message':
              return <MessageSquare className="w-5 h-5 text-indigo-500" />;
          case 'outbid':
              return <Flame className="w-5 h-5 text-rose-500" />;
          case 'offer_selected':
              return <CheckCircle className="w-5 h-5 text-emerald-500" />;
          case 'offer_shortlisted':
              return <ShieldCheck className="w-5 h-5 text-amber-500" />;
          default:
              return <Bell className="w-5 h-5 text-zinc-400" />;
      }
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col">
      <Navbar />
      
      <main className="flex-1 container max-w-2xl mx-auto py-8 px-4 pt-24 space-y-6">
        <div className="flex items-center gap-4 mb-2">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Bell className="w-6 h-6 text-indigo-500" />
            Notifications
          </h1>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="animate-pulse flex items-center gap-4 p-4 rounded-xl bg-zinc-100 dark:bg-zinc-900 h-24"></div>
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="text-center py-20 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800">
            <Bell className="w-12 h-12 text-zinc-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-zinc-900 dark:text-zinc-100 mb-1">No notifications yet</h3>
            <p className="text-zinc-500 text-sm">We'll let you know when something important happens.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((notif) => (
              <button
                key={notif.id}
                onClick={() => handleNotificationClick(notif)}
                className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start gap-4 ${
                    notif.is_read 
                    ? 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 opacity-85' 
                    : 'bg-white dark:bg-zinc-800 border-indigo-200 dark:border-indigo-800 shadow-sm'
                }`}
              >
                <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${notif.is_read ? 'bg-zinc-100 dark:bg-zinc-800' : 'bg-white dark:bg-black shadow-sm'}`}>
                  {getIcon(notif.event_type)}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between mb-1">
                    <h4 className={`text-sm truncate ${notif.is_read ? 'text-zinc-700 dark:text-zinc-300 font-medium' : 'text-zinc-900 dark:text-zinc-100 font-bold'}`}>
                      {notif.title}
                    </h4>
                    <span className="text-xs text-zinc-500 flex-shrink-0 ml-2">
                      {formatDistanceToNow(new Date(notif.created_at), { addSuffix: true })}
                    </span>
                  </div>
                  
                  <p className={`text-sm leading-snug ${notif.is_read ? 'text-zinc-500' : 'text-zinc-600 dark:text-zinc-400'}`}>
                    {notif.body}
                  </p>
                </div>
                
                {!notif.is_read && (
                    <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 mt-2 flex-shrink-0" />
                )}
              </button>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
