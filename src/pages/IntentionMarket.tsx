import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatDistanceToNow } from "date-fns";
import { ArrowLeft, User as UserIcon, AlertCircle, Crown, Eye, MessageCircle, Flame, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SubmitOffer } from "@/components/offers/SubmitOffer";
import { IncreaseBid } from "@/components/offers/IncreaseBid";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ProfileDialog } from "@/components/profiles/ProfileDialog";
import { ReputationBadge } from "@/components/ReputationBadge";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { motion, AnimatePresence } from "framer-motion";

export default function IntentionMarket() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);

  // 1. Fetch Intention Details
  const { data: intention, isLoading: isLoadingIntention } = useQuery({
    queryKey: ["intention", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from("intentions")
        .select("*")
        .eq("id", id)
        .single();
      
      if (error) throw error;

      // Increment views count silently on fetch
      if (data) {
        supabase.from("intentions").update({ views_count: (data.views_count || 0) + 1 }).eq("id", id).then();
      }

      return data;
    },
    enabled: !!id,
  });

  // 2. Fetch Ranked Offers
  const { data: offers, isLoading: isLoadingOffers } = useQuery({
    queryKey: ["ranked_offers", id],
    queryFn: async () => {
      if (!id) return [];
      const { data, error } = await supabase
        .rpc("get_ranked_offers", { p_intention_id: id });
        
      if (error) throw error;
      return data; // already matches new signature returning bid_count
    },
    enabled: !!id,
  });

  // 2.5 Realtime Offers Subscription
  useEffect(() => {
    if (!id) return;

    const channel = supabase
      .channel('offers-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'offers',
          filter: `intention_id=eq.${id}`
        },
        (payload) => {
          // Optimistic Cache Update
          queryClient.setQueryData(["ranked_offers", id], (old: any[]) => {
            if (!old) return old;
            
            if (payload.eventType === 'INSERT') {
               // Eviter les doublons
               if (old.some(o => o.id === payload.new.id)) return old;
               
               // Nouvelle offre : on l'ajoute au début avec des valeurs par défaut
               return [{
                 ...payload.new,
                 highest_bid: 0,
                 bid_count: 0
               }, ...old];
            }
            
            if (payload.eventType === 'UPDATE') {
               return old.map(o => 
                 o.id === payload.new.id 
                 ? { ...o, ...payload.new } 
                 : o
               );
            }
            
            if (payload.eventType === 'DELETE') {
               return old.filter(o => o.id !== payload.old.id);
            }
            
            return old;
          });

          // Invalidate pour rafraichir complètement les données (comme les montants des bids) en arrière-plan
          queryClient.invalidateQueries({ queryKey: ["ranked_offers", id] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, queryClient]);

  // 3. Fetch Watchers Count via RPC
  const { data: watchersCount = 0 } = useQuery({
    queryKey: ["watchersCount", id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        "get_watchers_count",
        { p_intention_id: id! }
      );
      if (error) throw error;
      return data || 0;
    },
    enabled: !!id,
  });

  // 4. Watch Mutation
  const watchMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Must be logged in.");
      const { error } = await supabase
        .from("intention_watchers")
        .insert({ intention_id: id, user_id: user.id });
      if (error && error.code !== '23505') throw error; // Ignore duplicates nicely
    },
    onSuccess: () => {
      toast.success("You are now watching this intention!");
      queryClient.invalidateQueries({ queryKey: ["watchersCount", id] });
    },
    onError: (error: any) => {
      toast.error(error.message || "Could not watch intention.");
    }
  });

  // 5. Select Offer Mutation
  const selectOfferMutation = useMutation({
    mutationFn: async (offerId: string) => {
      const { error } = await supabase.rpc("select_offer", {
        p_offer_id: offerId,
        p_intention_id: id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Offer selected successfully!");
      queryClient.invalidateQueries({ queryKey: ["intention", id] });
      queryClient.invalidateQueries({ queryKey: ["ranked_offers", id] });
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to select offer.");
    }
  });

  // 6. Reopen Market Mutation
  const reopenMarketMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("reopen_market", {
        p_intention_id: id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Market reopened successfully! Bidding resumes.");
      queryClient.invalidateQueries({ queryKey: ["intention", id] });
      queryClient.invalidateQueries({ queryKey: ["ranked_offers", id] });
      // Would also clear local UI query data naturally via the query invalidation.
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to reopen market.");
    }
  });

  // 7. Withdraw Offer Mutation
  const withdrawMutation = useMutation({
    mutationFn: async (offerId: string) => {
      const { error } = await supabase
        .from("offers")
        .update({ status: "Withdrawn" })
        .eq("id", offerId)
        .eq("responder_id", user?.id || "");
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Offer successfully withdrawn.");
      queryClient.invalidateQueries({ queryKey: ["ranked_offers", id] });
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to withdraw offer.");
    }
  });


  if (isLoadingIntention || isLoadingOffers) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="animate-pulse space-y-4 w-full max-w-2xl">
            <div className="h-8 bg-zinc-200 dark:bg-zinc-800 rounded w-1/3"></div>
            <div className="h-32 bg-zinc-200 dark:bg-zinc-800 rounded w-full"></div>
            <div className="h-64 bg-zinc-200 dark:bg-zinc-800 rounded w-full"></div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  if (!intention) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col">
        <Navbar />
        <div className="flex-1 p-8 pt-24 text-center">
          <h2 className="text-2xl font-bold text-zinc-800 dark:text-zinc-200">Intention not found.</h2>
          <Button variant="link" onClick={() => navigate("/")} className="mt-4">Return Home</Button>
        </div>
      </div>
    );
  }

  // Active offers filter out withdrawn/rejected
  const activeOffers = offers?.filter(o => o.status !== "Withdrawn" && o.status !== "Rejected") || [];
  
  // Checking conditionals
  const isAuthor = user?.id === intention.author_id;
  const userExistingOffer = activeOffers.find(o => o.responder_id === user?.id);
  const timeRemaining = formatDistanceToNow(new Date(intention.expires_at), { addSuffix: false });
  const isBiddingOpenPhase = intention.status === 'Phase1_Market';

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col">
      <Navbar />
      
      <main className="flex-1 container max-w-4xl mx-auto py-8 px-4 pt-24 space-y-8">
        <div className="flex items-center justify-between mb-4">
          <Button variant="ghost" onClick={() => navigate("/")}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Feed
          </Button>

          {isAuthor && !isBiddingOpenPhase && (
             <Button 
               variant="outline" 
               className="bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
               onClick={() => reopenMarketMutation.mutate()}
               disabled={reopenMarketMutation.isPending}
             >
               Reopen Bidding
             </Button>
          )}

           {!isAuthor && (
             <Button variant="ghost" size="sm" onClick={() => watchMutation.mutate()} disabled={watchMutation.isPending}>
               <Eye className="w-4 h-4 mr-2" /> Watch this intention
             </Button>
           )}
        </div>

        {/* Intention Details Core */}
        <section className="bg-white dark:bg-zinc-900 rounded-2xl p-6 md:p-10 shadow-sm border border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center justify-between mb-6">
            <div className="flex gap-2">
              <Badge variant="outline" className="bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 border-indigo-200">
                {intention.category}
              </Badge>
              <Badge variant="secondary" className="bg-zinc-100 text-zinc-600">
                Round {intention.selection_round || 1}
              </Badge>
            </div>
            {isBiddingOpenPhase && (
              <span className="text-sm font-medium text-amber-600">Ends in {timeRemaining}</span>
            )}
          </div>

          <h1 className="text-2xl md:text-3xl font-medium text-zinc-900 dark:text-zinc-50 leading-snug mb-8">
            "{intention.text}"
          </h1>

          <div className="flex items-center gap-6 text-sm text-zinc-500">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4" />
              <span>{intention.views_count} Views</span>
            </div>
            <div className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4" />
              <span>{activeOffers.length} Offers</span>
            </div>
            <div className="flex items-center gap-2 text-zinc-400">
              <Eye className="w-4 h-4" />
              <span>{watchersCount} watchers</span>
            </div>
          </div>
        </section>

        {/* Bidding Area */}
        <div className="grid md:grid-cols-3 gap-8 items-start">
          
          {/* Main Offers List */}
          <div className="md:col-span-2 space-y-4">
            <h3 className="text-xl font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-2 mb-6">
              <Crown className="w-5 h-5 text-amber-500" />
              Top 30 ranked offers
            </h3>
            
            {activeOffers.length === 0 ? (
              <Alert className="bg-white dark:bg-zinc-900 border-dashed border-2">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>No offers yet</AlertTitle>
                <AlertDescription>
                  Be the first to respond to this intention!
                </AlertDescription>
              </Alert>
            ) : (
              <AnimatePresence mode="popLayout">
                {activeOffers.map((offer, index) => {
                  const isSelected = offer.status === "Selected";
                  const isOwner = offer.responder_id === user?.id;
                  
                  return (
                    <motion.div 
                      key={offer.id}
                      layout
                      initial={{ opacity: 0, y: -20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.3 }}
                      className={`p-5 rounded-xl border relative ${
                        isSelected ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20 dark:border-emerald-500 border-2' : 
                        isOwner ? 'border-indigo-300 bg-indigo-50/50 dark:bg-indigo-950/20 dark:border-indigo-800' : 
                        'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
                      }`}
                    >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center font-bold text-zinc-500">
                           #{index + 1}
                        </div>
                        <div 
                          className="cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/50 p-1 -ml-1 rounded transition-colors"
                          onClick={() => setSelectedProfileId(offer.responder_id)}
                        >
                          <div className="flex items-center gap-2">
                            <UserIcon className="w-4 h-4 text-zinc-400" />
                            <span className="font-semibold text-indigo-600 dark:text-indigo-400 underline decoration-indigo-200 dark:decoration-indigo-900 underline-offset-2">
                              {isOwner ? "You" : "View Profile"}
                            </span>
                          </div>
                          <span className="text-[11px] text-zinc-500 ml-6">
                            {formatDistanceToNow(new Date(offer.created_at), { addSuffix: true })}
                          </span>
                        </div>
                      </div>
                      
                      <div className="text-right flex flex-col items-end gap-1">
                        <ReputationBadge score={offer.reputation_score} totalRatings={offer.total_ratings} showText={false} />
                        <Badge variant="secondary" className="bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200 hover:bg-amber-100 flex items-center gap-1 mt-1">
                          <Flame className="w-3 h-3"/> Highest bid: {offer.highest_bid}
                        </Badge>
                        <span className="text-xs font-semibold text-zinc-500 flex items-center gap-1 mt-1">
                          <TrendingUp className="w-3 h-3" /> {offer.bid_count} bids
                        </span>
                      </div>
                    </div>

                    <p className="text-zinc-700 dark:text-zinc-300 mt-4 leading-relaxed">
                      "{offer.message}"
                    </p>

                    {/* Author Selection Actions */}
                    {isAuthor && !isSelected && isBiddingOpenPhase && (
                      <div className="mt-4 pt-4 border-t border-zinc-100 dark:border-zinc-800 flex justify-end">
                        <Button 
                          onClick={() => {
                            if (offer.reputation_score !== null && offer.reputation_score < 2.5) {
                               if(!confirm("WARNING: This user has a very low trust score (< 2.5). We strongly advise caution. Are you sure you want to proceed?")) return;
                            }
                            if(confirm("Are you sure you want to select this offer? It will lock bidding on this offer and highlight them.")) {
                              selectOfferMutation.mutate(offer.id);
                            }
                          }}
                          disabled={selectOfferMutation.isPending}
                          className="bg-emerald-500 hover:bg-emerald-600 text-white"
                        >
                          Select Offer
                        </Button>
                      </div>
                    )}
                    
                    {isAuthor && isSelected && (
                      <div className="mt-4 flex justify-end">
                         <span className="text-emerald-600 font-bold bg-emerald-100 px-3 py-1 rounded-full text-sm">
                           Winner Selected
                         </span>
                      </div>
                    )}

                    {/* Actions for the Offer Owner */}
                    {isOwner && (
                      <div className="mt-6 flex flex-col gap-2">
                        <IncreaseBid 
                          offerId={offer.id} 
                          intentionId={intention.id} 
                          currentHighestBid={offer.highest_bid} 
                          selectionRound={intention.selection_round || 1}
                          isBiddingOpen={isBiddingOpenPhase && !isSelected}
                        />

                        {!isSelected && isBiddingOpenPhase && (
                          <div className="flex justify-end mt-2">
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="text-rose-500 hover:text-rose-600 hover:bg-rose-50"
                              onClick={() => {
                                if(confirm("Are you sure you want to withdraw this offer?")) {
                                  withdrawMutation.mutate(offer.id);
                                }
                              }}
                              disabled={withdrawMutation.isPending}
                            >
                              Withdraw Offer
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                );
              })}
              </AnimatePresence>
            )}
          </div>

          {/* Submission Panel sidebar */}
          <div className="md:col-span-1 sticky top-24">
            {isAuthor ? (
                <div className="bg-rose-50 dark:bg-rose-950/30 p-6 rounded-xl border border-rose-100 dark:border-rose-900 border-dashed text-center">
                  <h4 className="font-bold text-rose-800 dark:text-rose-300 mb-2">Your Intention</h4>
                  <p className="text-sm text-rose-600/80 dark:text-rose-400">
                    You are viewing the market for your own intention. Selection unlocks in Phase 2. Select offers to match with responders!
                  </p>
                </div>
            ) : !isBiddingOpenPhase ? (
              <div className="bg-zinc-100 dark:bg-zinc-800/50 p-6 flex flex-col items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 text-center space-y-3">
                <AlertCircle className="w-8 h-8 text-zinc-400" />
                <p className="text-zinc-600 dark:text-zinc-400 font-medium">Market closed. This intention is no longer accepting offers.</p>
                <SubmitOffer intentionId={intention.id!} selectionRound={intention.selection_round || 1} isBiddingOpen={false} />
              </div>
            ) : userExistingOffer ? (
                <div className="bg-indigo-50 dark:bg-indigo-950/30 p-6 rounded-xl border border-indigo-100 dark:border-indigo-900 border-dashed text-center">
                  <h4 className="font-bold text-indigo-800 dark:text-indigo-300 mb-2">Offer active</h4>
                  <p className="text-sm text-indigo-600/80 dark:text-indigo-400">
                    You have successfully submitted your offer. Check your rank in the list to continue bidding!
                  </p>
                </div>
            ) : (
                <SubmitOffer intentionId={intention.id!} selectionRound={intention.selection_round || 1} isBiddingOpen={true} />
            )}
          </div>
          
        </div>
      </main>
      
      <ProfileDialog 
        userId={selectedProfileId} 
        isOpen={!!selectedProfileId} 
        onOpenChange={(open) => !open && setSelectedProfileId(null)} 
        spaceContext={intention?.category}
      />
      
      <Footer />
    </div>
  );
}
