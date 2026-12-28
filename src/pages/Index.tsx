import SEOHead from "@/components/SEOHead";
import { IntentionsFeed } from "@/components/intentions/IntentionsFeed";
import { CreateIntention } from "@/components/intentions/CreateIntention";
import { useAuth } from "@/hooks/useAuth";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

const Index = () => {
  const { user, signOut } = useAuth();
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      supabase.from('users').select('role').eq('id', user.id).single().then(({data}) => {
        if (data) setRole(data.role);
      });
    }
  }, [user]);

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <SEOHead titleKey="seo.homeTitle" descriptionKey="seo.homeDescription" />
      
      <header className="w-full p-4 flex justify-between items-center bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
        <h1 className="text-xl font-bold bg-gradient-to-r from-rose-400 to-orange-300 bg-clip-text text-transparent">YonyOne MVP</h1>
        <Button variant="ghost" size="sm" onClick={signOut} className="text-zinc-500">
          <LogOut className="w-4 h-4 mr-2" />
          Logout
        </Button>
      </header>

      <main className="container max-w-4xl mx-auto py-8 px-4 space-y-12">
        {role === 'Women' && (
          <section>
            <CreateIntention />
          </section>
        )}

        <section>
          <IntentionsFeed />
        </section>
      </main>
    </div>
  );
};

export default Index;
