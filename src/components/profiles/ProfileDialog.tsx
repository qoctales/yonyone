import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ShieldCheck, User } from "lucide-react";
import { ReputationBadge } from "@/components/ReputationBadge";

interface ProfileDialogProps {
  userId: string | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  spaceContext?: string; // Ishtar | Isis | Hathor
}

export function ProfileDialog({ userId, isOpen, onOpenChange, spaceContext }: ProfileDialogProps) {
  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile", userId],
    queryFn: async () => {
      if (!userId) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!userId && isOpen,
  });

  const getSpaceProfile = () => {
    if (!profile) return null;
    const ishtar = typeof profile.ishtar_profile === 'string' ? JSON.parse(profile.ishtar_profile) : profile.ishtar_profile;
    const isis = typeof profile.isis_profile === 'string' ? JSON.parse(profile.isis_profile) : profile.isis_profile;
    const hathor = typeof profile.hathor_profile === 'string' ? JSON.parse(profile.hathor_profile) : profile.hathor_profile;
    
    if (spaceContext === "Ishtar") return ishtar as any;
    if (spaceContext === "Isis") return isis as any;
    if (spaceContext === "Hathor") return hathor as any;
    return ishtar as any; // default fallback
  };

  const spaceProfile = getSpaceProfile();

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800">
        <DialogHeader>
          <DialogTitle className="text-center">Participant Profile</DialogTitle>
        </DialogHeader>
        
        {isLoading ? (
          <div className="flex justify-center p-8"><div className="animate-pulse w-8 h-8 rounded-full bg-zinc-200 dark:bg-zinc-800" /></div>
        ) : profile ? (
          <div className="flex flex-col items-center gap-4 py-4">
            <div className="w-24 h-24 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center border-4 border-white dark:border-zinc-950 shadow-sm overflow-hidden">
               {spaceProfile?.avatar_url ? (
                 <img src={spaceProfile.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
               ) : (
                 <User className="w-10 h-10 text-indigo-400" />
               )}
            </div>
            
            <div className="text-center">
              <h3 className="text-xl font-bold flex items-center justify-center gap-2 text-zinc-900 dark:text-zinc-100">
                {profile.username || "Anonymous User"} 
                {profile.is_verified && <ShieldCheck className="w-5 h-5 text-emerald-500" />}
              </h3>
              <div className="mt-2 text-center">
                 <ReputationBadge score={profile.reputation_score} totalRatings={profile.total_ratings} className="mx-auto" />
              </div>
            </div>

            <div className="w-full bg-zinc-50 dark:bg-zinc-900 rounded-xl p-5 mt-2 border border-zinc-200 dark:border-zinc-800 shadow-inner">
               <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-3 flex items-center gap-2">
                 {spaceContext || 'Ishtar'} Biography
               </h4>
               <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed italic">
                 {spaceProfile?.bio ? `"${spaceProfile.bio}"` : "This user hasn't written a biography for this space yet."}
               </p>
            </div>
            
          </div>
        ) : (
          <div className="text-center p-8 text-zinc-500">Profile data not available yet.</div>
        )}
      </DialogContent>
    </Dialog>
  );
}
