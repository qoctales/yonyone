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
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useQueryClient } from "@tanstack/react-query";

const offerSchema = z.object({
  message: z.string().min(10, "Message must be at least 10 characters."),
  bid_amount: z.coerce.number().min(1, "Bid amount must be at least 1 Yonit."),
});

type OfferFormValues = z.infer<typeof offerSchema>;

interface SubmitOfferProps {
  intentionId: string;
  selectionRound: number;
  isBiddingOpen: boolean;
  onSuccess?: () => void;
}

export function SubmitOffer({ intentionId, selectionRound, isBiddingOpen, onSuccess }: SubmitOfferProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const form = useForm<OfferFormValues>({
    resolver: zodResolver(offerSchema),
    defaultValues: {
      message: "",
      bid_amount: 10,
    },
  });

  async function onSubmit(values: OfferFormValues) {
    if (!user) {
      toast.error("You must be logged in to submit an offer.");
      return;
    }

    if (!isBiddingOpen) {
      toast.error("Market closed. This intention is no longer accepting offers.");
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Check active offers count (< 10)
      const { data: activeOffers, error: countError } = await supabase
        .from("offers")
        .select("id")
        .eq("responder_id", user.id)
        .in("status", ["Submitted", "Shortlisted"]);

      if (countError) throw countError;
      if (activeOffers && activeOffers.length >= 10) {
        throw new Error("You have reached the maximum limit of 10 active offers.");
      }

      // 2. Submit Offer via Atomic Escrow Transaction
      const { data: offerData, error: offerError } = await supabase.rpc(
        "submit_offer_with_bid",
        {
          p_intention_id: intentionId,
          p_bid_amount: values.bid_amount,
          p_message: values.message,
        }
      );

      if (offerError) {
        if (offerError.message.includes("UNIQUE constraint")) {
          throw new Error("You have already submitted an offer for this intention.");
        }
        throw offerError;
      }

      toast.success("Offer submitted successfully!");
      form.reset();
      queryClient.invalidateQueries({ queryKey: ["ranked_offers", intentionId] });
      if (onSuccess) onSuccess();

    } catch (error: any) {
      console.error("Submit offer error:", error);
      toast.error(error.message || "Failed to submit offer.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="bg-white dark:bg-zinc-900 p-6 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-800">
      <h3 className="text-xl font-bold mb-4 text-zinc-800 dark:text-zinc-200">Propose an Offer</h3>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="message"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Message</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Describe how you'd like to fulfill this intention..."
                    className="resize-none min-h-[100px]"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="bid_amount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Initial Bid (Yonits)</FormLabel>
                <FormControl>
                  <Input type="number" min="1" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button 
            type="submit" 
            disabled={isSubmitting || !isBiddingOpen} 
            className="w-full bg-indigo-500 hover:bg-indigo-600 text-white disabled:bg-zinc-300 disabled:text-zinc-500 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-600"
          >
            {isSubmitting ? "Submitting..." : "Submit Offer"}
          </Button>
        </form>
      </Form>
    </div>
  );
}
