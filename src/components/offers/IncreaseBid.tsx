import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useQuery, useQueryClient } from "@tanstack/react-query";

const increaseBidSchema = z.object({
  bid_amount: z.coerce.number().min(1, "Bid increment must be at least 1 Yonit."),
});

type IncreaseBidFormValues = z.infer<typeof increaseBidSchema>;

interface IncreaseBidProps {
  offerId: string;
  intentionId: string;
  currentHighestBid: number;
  selectionRound: number;
  isBiddingOpen: boolean;
}

export function IncreaseBid({ offerId, intentionId, currentHighestBid, selectionRound, isBiddingOpen }: IncreaseBidProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Fetch the number of bids the user has placed in the current round for this offer
  const { data: userBidsThisRound = 0 } = useQuery({
    queryKey: ["user_bids_round", offerId, selectionRound],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("bids")
        .select("*", { count: "exact", head: true })
        .eq("offer_id", offerId)
        .eq("user_id", user?.id || "")
        .eq("round", selectionRound);
      
      if (error) throw error;
      return count || 0;
    },
    enabled: !!user?.id,
  });

  const remainingBids = Math.max(0, 3 - userBidsThisRound);

  const form = useForm<IncreaseBidFormValues>({
    resolver: zodResolver(increaseBidSchema),
    defaultValues: {
      bid_amount: currentHighestBid + 5,
    },
  });

  async function onSubmit(values: IncreaseBidFormValues) {
    if (!user) return;
    if (values.bid_amount <= currentHighestBid) {
      toast.error(`Your bid must be higher than the current highest bid of ${currentHighestBid}.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase.rpc("increase_bid_amount", {
         p_offer_id: offerId,
         p_new_bid_amount: values.bid_amount,
      });

      if (error) throw error;

      toast.success("Bid increased successfully!");
      form.reset({ bid_amount: values.bid_amount + 5 });
      queryClient.invalidateQueries({ queryKey: ["ranked_offers", intentionId] });
      queryClient.invalidateQueries({ queryKey: ["user_bids_round", offerId, selectionRound] });

    } catch (error: any) {
      console.error("Increase bid error:", error);
      toast.error(error.message || "Failed to increase bid.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mt-4 pt-4 border-t border-zinc-100 dark:border-zinc-800">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex items-end gap-3">
          <FormField
            control={form.control}
            name="bid_amount"
            render={({ field }) => (
              <FormItem className="flex-1">
                <FormLabel className="text-xs text-zinc-500">New Bid (Yonits)</FormLabel>
                <FormControl>
                  <Input type="number" min={currentHighestBid + 1} {...field} className="h-9" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button 
            type="submit" 
            size="sm"
            disabled={isSubmitting || remainingBids === 0 || !isBiddingOpen} 
            className="bg-emerald-500 hover:bg-emerald-600 text-white h-9"
          >
            {isSubmitting ? "Updating..." : "Increase Bid"}
          </Button>
        </form>
      </Form>
      <div className="text-xs text-zinc-500 mt-2">
        You have {remainingBids} bids remaining this round.
      </div>
    </div>
  );
}
