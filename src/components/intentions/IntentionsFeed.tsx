import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { IntentionCard } from "./IntentionCard";
import { Database } from "@/integrations/supabase/types";

type IntentionCategory = Database["public"]["Enums"]["intention_category"];
type Intention = Database["public"]["Tables"]["intentions"]["Row"];

export function IntentionsFeed() {
  const [activeTab, setActiveTab] = useState<IntentionCategory>("Ishtar");

  const { data: intentions, isLoading, error } = useQuery({
    queryKey: ["intentions", activeTab],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("intentions")
        .select("*")
        .eq("category", activeTab)
        .eq("status", "Phase1_Market") 
        // We probably only want to show Phase1_Market in the initial feed. 
        // But the prompt does not specify filtering on status explicitly for feed. 
        // Typically a market feed shows active items. We'll leave it simple.
        .order("created_at", { ascending: false });
        
      if (error) {
        console.error("Fetch Intentions Error:", error);
        throw error;
      }
      return data as Intention[];
    },
  });

  return (
    <div className="w-full max-w-2xl mx-auto space-y-6">
      <div className="flex flex-col items-center mb-8">
        <h2 className="text-3xl font-bold bg-gradient-to-r from-rose-400 to-indigo-500 bg-clip-text text-transparent">
          The Marketplace of Intentions
        </h2>
        <p className="text-zinc-500 mt-2 text-center">
          Explore and respond to desires published by Women.
        </p>
      </div>

      <Tabs 
        defaultValue="Ishtar" 
        className="w-full" 
        onValueChange={(val) => setActiveTab(val as IntentionCategory)}
      >
        <TabsList className="grid w-full grid-cols-3 bg-zinc-100/50 dark:bg-zinc-900/50 p-1 mb-6 rounded-full h-14">
          <TabsTrigger value="Ishtar" className="rounded-full data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-800 data-[state=active]:text-rose-500 shadow-sm transition-all duration-300">
            Ishtar
          </TabsTrigger>
          <TabsTrigger value="Isis" className="rounded-full data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-800 data-[state=active]:text-indigo-500 shadow-sm transition-all duration-300">
            Isis
          </TabsTrigger>
          <TabsTrigger value="Hathor" className="rounded-full data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-800 data-[state=active]:text-amber-500 shadow-sm transition-all duration-300">
            Hathor
          </TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-0 focus-visible:outline-none focus-visible:ring-0">
          {isLoading ? (
            <div className="flex flex-col gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-48 rounded-xl bg-zinc-100 dark:bg-zinc-800 animate-pulse" />
              ))}
            </div>
          ) : error ? (
            <div className="p-8 text-center text-rose-500 bg-rose-50 dark:bg-rose-950/20 rounded-xl">
              Failed to load intentions. Please try again.
            </div>
          ) : intentions && intentions.length > 0 ? (
            <div className="flex flex-col gap-4">
              {intentions.map((intention) => (
                <div key={intention.id} className="animate-in fade-in slide-in-from-bottom-4 duration-500 ease-out">
                  <IntentionCard intention={intention} />
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 text-center border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl">
              <p className="text-zinc-500 dark:text-zinc-400">
                No active intentions in this category right now.
              </p>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
