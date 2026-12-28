import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { addHours } from "date-fns";
import { Database } from "@/integrations/supabase/types";

type IntentionCategory = Database["public"]["Enums"]["intention_category"];

const formSchema = z.object({
  text: z.string().min(10, {
    message: "Intention description must be at least 10 characters.",
  }),
  category: z.enum(["Ishtar", "Isis", "Hathor"]),
  location: z.string().optional(),
  is_anonymous: z.boolean().default(false),
});

export function CreateIntention() {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      text: "",
      category: "Ishtar",
      location: "",
      is_anonymous: false,
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsSubmitting(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("You must be logged in to create an intention.");

      // Optional: client-side role check (backend RLS will enforce this anyway)
      const { data: profileData, error: profileError } = await supabase
        .from('users')
        .select('role')
        .eq('id', user.id)
        .single();
        
      if (profileError) throw profileError;
      if (profileData.role !== 'Women') {
        throw new Error("Only women can create intentions.");
      }

      const now = new Date();
      // Phase 1 Market is 24 hours, Phase 2 Selection is 72 hours (total 96 hours)
      const expiresAt = addHours(now, 24).toISOString();
      const selectionExpiresAt = addHours(now, 96).toISOString();

      const { error } = await supabase.from("intentions").insert({
        author_id: user.id,
        text: values.text,
        category: values.category as IntentionCategory,
        location: values.location,
        is_anonymous: values.is_anonymous,
        status: "Phase1_Market",
        expires_at: expiresAt,
        selection_expires_at: selectionExpiresAt,
        views_count: 0
      });

      if (error) throw error;
      
      toast.success("Intention published successfully!");
      form.reset();
    } catch (error: any) {
      console.error("Error creating intention:", error);
      toast.error(error.message || "Failed to create intention");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto p-6 bg-white dark:bg-zinc-950 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-800">
      <h2 className="text-2xl font-bold mb-6 bg-gradient-to-r from-rose-400 to-orange-300 bg-clip-text text-transparent">
        Publish an Intention
      </h2>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <FormField
            control={form.control}
            name="category"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Category</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a category" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="Ishtar">Ishtar (Passion & Romance)</SelectItem>
                    <SelectItem value="Isis">Isis (Deep Connection)</SelectItem>
                    <SelectItem value="Hathor">Hathor (Joy & Playfulness)</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="text"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Your Desire</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Describe your perfect experience..."
                    className="resize-none min-h-[120px]"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="location"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Location (Optional)</FormLabel>
                <FormControl>
                  <Input placeholder="City, Neighborhood, or specific place" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="is_anonymous"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <FormLabel className="text-base">Anonymous Intention</FormLabel>
                  <FormDescription>
                    Hide your identity until you select a partner.
                  </FormDescription>
                </div>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <Button type="submit" disabled={isSubmitting} className="w-full bg-rose-500 hover:bg-rose-600 text-white">
            {isSubmitting ? "Publishing..." : "Publish Intention"}
          </Button>
        </form>
      </Form>
    </div>
  );
}
