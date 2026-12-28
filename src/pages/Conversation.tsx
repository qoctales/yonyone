import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatDistanceToNow, format } from "date-fns";
import { ArrowLeft, Send, AlertCircle, ShieldCheck, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import Navbar from "@/components/Navbar";
import { ReputationBadge } from "@/components/ReputationBadge";

export default function ConversationScreen() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [inputText, setInputText] = useState("");
  const scrollViewRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();
  const typingChannelRef = useRef<any>(null);
  const [partnerTyping, setPartnerTyping] = useState(false);

  // 1. Fetch Conversation Context securely natively parsing who is user_1
  const { data: conversation, isLoading: isLoadingConv } = useQuery({
    queryKey: ["conversation", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from("conversations")
        .select(`*, intentions(text, author_id)`)
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  // 1.5 Fetch associated Meeting for this conversation
  const { data: meeting } = useQuery({
    queryKey: ["meeting_for_conv", conversation?.intention_id],
    queryFn: async () => {
      if (!conversation?.intention_id) return null;
      const { data, error } = await supabase
        .from("meetings")
        .select("id, status")
        .eq("intention_id", conversation.intention_id)
        .single();
      if (error && error.code !== 'PGRST116') throw error;
      return data;
    },
    enabled: !!conversation?.intention_id,
  });

  const partnerId = conversation ? (user?.id === conversation.user_1 ? conversation.user_2 : conversation.user_1) : null;
  const { data: partnerProfile } = useQuery({
    queryKey: ["profile", partnerId],
    queryFn: async () => {
      if (!partnerId) return null;
      const { data, error } = await supabase.from("profiles").select("*").eq("id", partnerId).single();
      if (error) throw error;
      return data;
    },
    enabled: !!partnerId,
  });

  // 2. Fetch Messages
  const { data: messages = [], isLoading: isLoadingMessages } = useQuery({
    queryKey: ["messages", id],
    queryFn: async () => {
      if (!id) return [];
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", id)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  // 3. Subscription to Realtime additions to messages
  useEffect(() => {
    if (!id) return;

    const channel = supabase
      .channel(`realtime_messages_${id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${id}`,
        },
        (payload) => {
          // Immediately invalidate so react query grabs the freshest timestamp/row data cleanly
          queryClient.invalidateQueries({ queryKey: ["messages", id] });
          // Also invalidate conversation to pick up updated `first_message_sent` potentially
          queryClient.invalidateQueries({ queryKey: ["conversation", id] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, queryClient]);

  // 3b. Typing Indicator Presence Subscription
  useEffect(() => {
    if (!id || !user) return;
    const room = supabase.channel(`typing:${id}`, {
      config: { presence: { key: user.id } }
    });

    room.on('presence', { event: 'sync' }, () => {
      const state = room.presenceState();
      let isOtherTyping = false;
      for (const [key, presences] of Object.entries(state)) {
        if (key !== user.id && (presences[0] as any)?.typing) {
          isOtherTyping = true;
          break;
        }
      }
      setPartnerTyping(isOtherTyping);
    }).subscribe();

    typingChannelRef.current = room;
    return () => { room.unsubscribe(); }
  }, [id, user]);

  // Autoscroll correctly.
  useEffect(() => {
    scrollViewRef.current?.scrollTo({
      top: scrollViewRef.current.scrollHeight,
      behavior: "smooth"
    });
  }, [messages]);


  // 4. Send Message Mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (text: string) => {
      if (!user) throw new Error("Not logged in");
      const { error } = await supabase.from("messages").insert({
        conversation_id: id!,
        sender_id: user.id,
        message: text,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setInputText("");
      queryClient.invalidateQueries({ queryKey: ["messages", id] });
      queryClient.invalidateQueries({ queryKey: ["conversation", id] });
    },
    onError: (error: any) => {
      toast.error(error.message || "Could not send message.");
    }
  });

  const handleTyping = (text: string) => {
    setInputText(text);
    
    // Broadcast typing slightly delayed
    if (typingChannelRef.current) {
        typingChannelRef.current.track({ typing: true, user_id: user?.id });
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
           typingChannelRef.current?.track({ typing: false, user_id: user?.id });
        }, 2000);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputText.trim()) {
      sendMessageMutation.mutate(inputText.trim());
      // Clear typing immediately on send
      if (typingChannelRef.current) typingChannelRef.current.track({ typing: false, user_id: user?.id });
    }
  };

  if (isLoadingConv || isLoadingMessages) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col pt-24 items-center">
         <div className="animate-pulse w-full max-w-2xl h-96 bg-zinc-100 rounded-2xl"></div>
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <p className="text-zinc-500">Conversation not found or unauthorized.</p>
      </div>
    );
  }

  // CORE LOGIC: Female First Constraints Evaluated locally for UI reactivity
  const isIntentionCreator = user?.id === conversation.user_1;
  const canSendMessage = conversation.first_message_sent || isIntentionCreator;

  return (
    <div className="flex flex-col h-screen bg-zinc-50 dark:bg-zinc-950">
      <Navbar />
      
      {/* Header element overlaying chat */}
      <div className="pt-20 px-4 md:px-8 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm z-10 sticky top-0">
         <div className="max-w-3xl mx-auto flex items-center justify-between py-4">
           <div className="flex items-center gap-4">
             <Button variant="ghost" size="icon" onClick={() => navigate("/messages")} className="-ml-2">
                <ArrowLeft className="w-5 h-5" />
             </Button>
             <div>
                <h2 className="font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                   {partnerProfile?.username || "Message Room"}
                   {partnerProfile?.is_verified && <ShieldCheck className="w-4 h-4 text-emerald-500" />}
                   {partnerProfile && (
                     <ReputationBadge score={partnerProfile.reputation_score} totalRatings={partnerProfile.total_ratings} showText={false} />
                   )}
                </h2>
                <p className="text-xs text-zinc-500 truncate max-w-[200px] md:max-w-md">
                   "{conversation.intentions?.text}"
                </p>
             </div>
           </div>

           {meeting && (
              <Button 
                 onClick={() => navigate(`/meetings/${meeting.id}`)} 
                 variant="outline" 
                 size="sm" 
                 className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200"
              >
                <QrCode className="w-4 h-4 mr-2 hidden sm:block" /> 
                {meeting.status === 'pending' ? 'Start Meeting' : 'View Meeting'}
              </Button>
           )}
         </div>
         
         {!conversation.first_message_sent && isIntentionCreator && (
            <div className="max-w-3xl mx-auto bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900 px-4 py-3 rounded-lg flex items-start gap-3 mb-4">
               <AlertCircle className="w-5 h-5 text-indigo-600 mt-0.5" />
               <div className="text-sm text-indigo-800 dark:text-indigo-300">
                 <strong>Female-first interaction mapping enabled.</strong> <br/>
                 The responder cannot write until you send the first message. You have the power to initiate.
               </div>
            </div>
         )}
      </div>

      {/* Messages Scroll Area */}
      <main ref={scrollViewRef} className="flex-1 overflow-y-auto p-4 md:p-8">
         <div className="max-w-3xl mx-auto space-y-6 flex flex-col">
            
            {messages.length === 0 && (
               <div className="text-center py-20 text-zinc-400 text-sm">
                  {isIntentionCreator 
                    ? "Start the conversation by sending a message below." 
                    : "The intention owner must message you first."}
               </div>
            )}

            <AnimatePresence initial={false}>
            {messages.map((msg, index) => {
              const isMine = msg.sender_id === user?.id;
              const isLast = index === messages.length - 1;
              return (
                <motion.div 
                   key={msg.id} 
                   initial={{ opacity: 0, y: 15 }}
                   animate={{ opacity: 1, y: 0 }}
                   className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} max-w-[85%] ${isMine ? 'self-end' : 'self-start'}`}
                >
                   <div 
                     className={`px-4 py-3 rounded-2xl ${
                        isMine 
                        ? 'bg-indigo-500 text-white rounded-br-none shadow-sm' 
                        : 'bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 rounded-bl-none shadow-sm'
                     }`}
                   >
                     {msg.message}
                   </div>
                   <div className="flex items-center gap-1 mt-1 px-1">
                     <span className="text-[10px] text-zinc-400">
                       {format(new Date(msg.created_at), "h:mm a")}
                     </span>
                     {isMine && isLast && (
                       <span className="text-[10.5px] text-indigo-500 dark:text-indigo-400 font-medium ml-1">
                          ✓ Seen
                       </span>
                     )}
                   </div>
                </motion.div>
              );
            })}
            
            {partnerTyping && (
                <motion.div 
                   initial={{ opacity: 0, scale: 0.9, y: 10 }}
                   animate={{ opacity: 1, scale: 1, y: 0 }}
                   exit={{ opacity: 0, scale: 0.9, y: 10 }}
                   className="self-start px-4 py-3 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-2xl rounded-bl-none text-zinc-500 text-sm flex items-center shadow-sm"
                >
                   <span className="flex gap-1 items-center justify-center">
                      <motion.span animate={{y: [0,-4,0]}} transition={{repeat: Infinity, duration: 0.6, delay: 0}} className="w-1.5 h-1.5 bg-zinc-400 rounded-full"/>
                      <motion.span animate={{y: [0,-4,0]}} transition={{repeat: Infinity, duration: 0.6, delay: 0.2}} className="w-1.5 h-1.5 bg-zinc-400 rounded-full"/>
                      <motion.span animate={{y: [0,-4,0]}} transition={{repeat: Infinity, duration: 0.6, delay: 0.4}} className="w-1.5 h-1.5 bg-zinc-400 rounded-full"/>
                   </span>
                </motion.div>
            )}
            </AnimatePresence>
         </div>
      </main>

      {/* Input Form Footer */}
      <div className="bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 p-4">
         <div className="max-w-3xl mx-auto">
           {canSendMessage ? (
              <form onSubmit={handleSend} className="flex items-end gap-3">
                 <Input 
                   value={inputText}
                   onChange={(e) => handleTyping(e.target.value)}
                   placeholder="Type a message..."
                   className="rounded-full bg-zinc-100 dark:bg-zinc-800 border-transparent focus-visible:ring-indigo-500"
                   disabled={sendMessageMutation.isPending}
                 />
                 <Button 
                   type="submit" 
                   disabled={!inputText.trim() || sendMessageMutation.isPending}
                   className="rounded-full w-10 h-10 p-0 flex-shrink-0 bg-indigo-500 hover:bg-indigo-600"
                 >
                   <Send className="w-4 h-4" />
                 </Button>
              </form>
           ) : (
              <div className="bg-zinc-100 dark:bg-zinc-800 rounded-xl p-4 text-center text-sm text-zinc-500 font-medium">
                 Waiting for the intention creator to start the conversation...
              </div>
           )}
         </div>
      </div>
    </div>
  );
}
