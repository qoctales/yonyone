import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { ShieldAlert, QrCode, ScanLine, Clock, CheckCircle2, AlertTriangle, ShieldCheck, MapPin, X } from "lucide-react";
import QRCode from "react-qr-code";
import { Scanner } from '@yudiel/react-qr-scanner';
import { toast } from "sonner";
import { formatDistanceToNow, differenceInSeconds } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ReputationBadge } from "@/components/ReputationBadge";

export default function MeetingDashboard() {
  const { id } = useParams<{ id: string }>(); // meeting_id
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [showQR, setShowQR] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [showSOSConfirm, setShowSOSConfirm] = useState(false);
  
  // Rating State
  const [ratingScore, setRatingScore] = useState(0);
  const [ratingComment, setRatingComment] = useState("");
  const [showRatingTrigger, setShowRatingTrigger] = useState(false);

  const { data: meeting, isLoading } = useQuery({
    queryKey: ["meeting", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from("meetings")
        .select(`
          *,
          intention:intentions(text, category),
          initiator:users!meetings_initiator_id_fkey(name),
          participant:users!meetings_participant_id_fkey(name)
        `)
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
    refetchInterval: (query) => {
        // Keep refreshing to see if other person scanned
        return query.state.data?.status === 'pending' ? 3000 : false;
    }
  });

  const { data: ratingExists } = useQuery({
    queryKey: ["rating", id, user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ratings")
        .select("id")
        .eq("meeting_id", id)
        .eq("reviewer_id", user?.id)
        .single();
      if (error && error.code !== 'PGRST116') throw error;
      return !!data;
    },
    enabled: !!meeting && !!user && (meeting.status === 'completed' || meeting.status === 'active')
  });

  // Fetch Partner Profile for Reputation
  const otherUserId = meeting ? (user?.id === meeting.initiator_id ? meeting.participant_id : meeting.initiator_id) : null;
  const { data: otherProfile } = useQuery({
    queryKey: ["profile", otherUserId],
    queryFn: async () => {
      if (!otherUserId) return null;
      const { data, error } = await supabase.from("profiles").select("*").eq("id", otherUserId).single();
      if (error) throw error;
      return data;
    },
    enabled: !!otherUserId,
  });

  // Calculate Timer
  const [timer, setTimer] = useState("00:00:00");
  useEffect(() => {
    if (meeting?.status !== 'active' || !meeting?.started_at) return;
    
    const interval = setInterval(() => {
      const diff = differenceInSeconds(new Date(), new Date(meeting.started_at!));
      const hours = Math.floor(diff / 3600);
      const minutes = Math.floor((diff % 3600) / 60);
      const seconds = diff % 60;
      setTimer(`${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
      
      // H+6 Check (21600 seconds = 6 hours)
      // For testing, let's say H+6 triggers rating
      if (diff > 21600 && !ratingExists) {
         setShowRatingTrigger(true);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [meeting, ratingExists]);

  const startMeetingMutation = useMutation({
    mutationFn: async (qrSecret: string) => {
      const { error } = await supabase.rpc("start_meeting", {
        p_meeting_id: id,
        p_qr_secret: qrSecret
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Meeting securely started!");
      setShowScanner(false);
      queryClient.invalidateQueries({ queryKey: ["meeting", id] });
    },
    onError: (error: any) => {
      let msg = error.message || "Invalid QR Code or unauthorized.";
      
      // Explicit Backend Error mapping
      const lowerMsg = msg.toLowerCase();
      if (lowerMsg.includes("already")) msg = "Meeting already started.";
      else if (lowerMsg.includes("invalid qr code")) msg = "Invalid QR Code.";
      else if (lowerMsg.includes("unauthorized")) msg = "Unauthorized.";
      else if (lowerMsg.includes("not found")) msg = "Meeting not found.";
      
      toast.error(msg);
      setShowScanner(false);
    }
  });

  const sosMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("trigger_sos", { p_meeting_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.error("Emergency Alert Triggered. Safety protocol initiated.");
      setShowSOSConfirm(false);
      queryClient.invalidateQueries({ queryKey: ["meeting", id] });
    }
  });

  const completeMeetingMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("complete_meeting", { p_meeting_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Meeting completed!");
      queryClient.invalidateQueries({ queryKey: ["meeting", id] });
      setShowRatingTrigger(true); // Always pop rating when manually completed
    }
  });

  const releaseEscrowMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("release_escrow", { p_meeting_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["meeting", id] });
    }
  });

  // Auto-trigger release escrow
  useEffect(() => {
    if (meeting?.status === "completed" && meeting?.payment_status === "releasable" && !releaseEscrowMutation.isPending && !releaseEscrowMutation.isSuccess) {
      const timer = setTimeout(() => {
        releaseEscrowMutation.mutate();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [meeting?.status, meeting?.payment_status, releaseEscrowMutation.isPending, releaseEscrowMutation.isSuccess, releaseEscrowMutation.mutate]);

  const submitRatingMutation = useMutation({
    mutationFn: async () => {
      if(ratingScore === 0) throw new Error("Please select a rating score.");
      const reviewee_id = user?.id === meeting?.initiator_id ? meeting?.participant_id : meeting?.initiator_id;
      const { error } = await supabase.from("ratings").insert({
        meeting_id: id,
        reviewer_id: user?.id,
        reviewee_id,
        score: ratingScore,
        comment: ratingComment
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Review submitted. Thank you for keeping YonyOne safe!");
      queryClient.invalidateQueries({ queryKey: ["rating", id, user?.id] });
      setShowRatingTrigger(false);
    },
    onError: (error: any) => {
      toast.error(error.message);
    }
  });

  if (isLoading) return <div className="min-h-screen pt-20 flex justify-center"><div className="animate-pulse">Loading secure space...</div></div>;
  if (!meeting) return <div className="min-h-screen pt-20 text-center">Meeting not found.</div>;

  const isPending = meeting.status === 'pending';
  const isActive = meeting.status === 'active';
  const isCompleted = meeting.status === 'completed';
  const isSOS = meeting.status === 'sos_alert';

  const otherUserName = otherProfile?.username || "Participant";

  const getPaymentStatusDisplay = (status: string) => {
    switch(status) {
      case 'locked': return "Funds secured";
      case 'releasable': return "Processing payment...";
      case 'released': return "Payment completed";
      case 'frozen': return "Payment on hold (safety review)";
      default: return "";
    }
  };

  return (
    <div className={`min-h-screen flex flex-col ${isSOS ? 'bg-rose-950 text-rose-50' : 'bg-slate-50 dark:bg-zinc-950'}`}>
      <Navbar />
      
      <main className="flex-1 container max-w-md mx-auto py-8 px-4 pt-24 space-y-6 flex flex-col">
        {/* Header */}
        <div className="text-center space-y-2">
           <ShieldCheck className={`w-12 h-12 mx-auto ${isSOS ? 'text-red-500' : 'text-emerald-500'}`} />
           <h1 className="text-2xl font-bold tracking-tight">Secure Meeting</h1>
           <div className="flex items-center justify-center gap-2">
             <p className="text-sm opacity-80">With {otherUserName}</p>
             {otherProfile && (
               <ReputationBadge score={otherProfile.reputation_score} totalRatings={otherProfile.total_ratings} showText={false} />
             )}
           </div>
           <div className="flex justify-center gap-2 mt-2">
             <Badge variant="outline" className="text-xs border-indigo-200 text-indigo-700 bg-indigo-50">
               {meeting.intention?.category} - "{meeting.intention?.text}"
             </Badge>
             {meeting.payment_status && (
               <Badge variant="secondary" className={`text-xs ${
                 meeting.payment_status === 'released' ? 'bg-emerald-100 text-emerald-800' :
                 meeting.payment_status === 'frozen' ? 'bg-red-100 text-red-800' :
                 'bg-zinc-100 text-zinc-800'
               }`}>
                 {getPaymentStatusDisplay(meeting.payment_status)}
               </Badge>
             )}
           </div>
        </div>

        {/* Status Card */}
        <div className={`p-6 rounded-3xl border shadow-sm ${
           isPending ? 'bg-white dark:bg-zinc-900 border-zinc-200' : 
           isActive ? 'bg-indigo-600 outline outline-4 outline-indigo-200 text-white border-transparent' : 
           isSOS ? 'bg-red-600 text-white' : 'bg-zinc-100 dark:bg-zinc-800'
        }`}>
          <div className="flex flex-col items-center text-center space-y-4">
             {isPending && (
               <>
                 <QrCode className="w-10 h-10 text-zinc-400" />
                 <div>
                   <h3 className="text-lg font-bold">Waiting to Start</h3>
                   <p className="text-sm text-zinc-500 px-4">Scan your partner's QR code or ask them to scan yours to confirm physical presence globally.</p>
                 </div>
                 <div className="flex flex-col gap-3 w-full mt-4">
                   <Button onClick={() => setShowScanner(true)} className="w-full" size="lg" disabled={startMeetingMutation.isPending}>
                     <ScanLine className="w-5 h-5 mr-2" /> Scan QR Code
                   </Button>
                   <Button onClick={() => setShowQR(true)} variant="outline" className="w-full" size="lg" disabled={startMeetingMutation.isPending}>
                     <QrCode className="w-5 h-5 mr-2" /> Show My QR
                   </Button>
                 </div>
               </>
             )}

             {isActive && (
               <>
                 <div className="p-4 rounded-full bg-indigo-500/50">
                   <Clock className="w-8 h-8 text-indigo-50 animate-pulse" />
                 </div>
                 <div>
                   <h3 className="text-xl font-bold">Meeting Active</h3>
                   <p className="text-4xl font-mono mt-2">{timer}</p>
                 </div>
                 <p className="text-indigo-200 text-sm mt-4">GPS Live Sharing: Enabled (Mock)</p>

                 <div className="w-full mt-6 space-y-3">
                    <Button onClick={() => setShowSOSConfirm(true)} variant="destructive" size="lg" className="w-full font-bold h-14 bg-red-500 hover:bg-red-600">
                      <ShieldAlert className="w-6 h-6 mr-2" /> EMERGENCY / SOS
                    </Button>
                    <Button onClick={() => completeMeetingMutation.mutate()} variant="secondary" size="lg" className="w-full glass">
                      End Meeting Safely
                    </Button>
                 </div>
               </>
             )}

             {isCompleted && (
               <>
                 <CheckCircle2 className="w-12 h-12 text-emerald-500" />
                 <h3 className="text-xl font-bold">Meeting Completed</h3>
                 <p className="text-sm opacity-70">This meeting ended elegantly on {new Date(meeting.ended_at!).toLocaleString()}</p>
                 
                 {!ratingExists ? (
                     <Button onClick={() => setShowRatingTrigger(true)} className="mt-4 w-full">Leave a Review</Button>
                 ) : (
                     <div className="text-emerald-600 text-sm font-bold mt-4">Review Submitted ✓</div>
                 )}
               </>
             )}

             {isSOS && (
               <>
                 <AlertTriangle className="w-16 h-16 animate-pulse" />
                 <h3 className="text-2xl font-bold">EMERGENCY PROTOCOL ACTIVE</h3>
                 <p className="text-sm opacity-90">Authorities and Guardians have been notified. Please move to a safe location.</p>
               </>
             )}
          </div>
        </div>

      </main>

      {/* Modals go here */}
      
      {/* 1. Show QR Modal */}
      <Dialog open={showQR} onOpenChange={setShowQR}>
        <DialogContent className="sm:max-w-md text-center flex flex-col items-center p-8">
          <DialogHeader>
            <DialogTitle className="text-center">Your Secure QR</DialogTitle>
          </DialogHeader>
          <div className="bg-white p-4 rounded-xl shadow-inner mt-4">
             <QRCode value={meeting?.qr_secret || ""} size={200} />
          </div>
          <p className="text-sm text-zinc-500 mt-4">Ask your partner to scan this code.</p>
        </DialogContent>
      </Dialog>

      {/* 2. Scanner Modal */}
      <Dialog open={showScanner} onOpenChange={setShowScanner}>
        <DialogContent className="sm:max-w-md p-0 overflow-hidden bg-black text-white border-0">
           <div className="relative">
             <div className="absolute top-4 right-4 z-50">
               <Button variant="ghost" size="icon" onClick={() => setShowScanner(false)} className="text-white hover:bg-white/20">
                 <X className="w-6 h-6" />
               </Button>
             </div>
             <Scanner 
               onScan={(result) => {
                  if(result && result.length > 0 && !startMeetingMutation.isPending) {
                     startMeetingMutation.mutate(result[0].rawValue);
                  }
               }}
               components={{ audio: false, finder: true }}
             />
             <div className="p-6 text-center absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent">
               <p className="text-sm font-medium">Point your camera at the screen</p>
             </div>
           </div>
        </DialogContent>
      </Dialog>

      {/* 3. SOS Confirm Modal */}
      <Dialog open={showSOSConfirm} onOpenChange={setShowSOSConfirm}>
        <DialogContent className="sm:max-w-sm border-red-200">
          <DialogHeader>
            <DialogTitle className="text-red-600 flex items-center"><AlertTriangle className="mr-2" /> Confirm SOS</DialogTitle>
          </DialogHeader>
          <p className="text-zinc-600 dark:text-zinc-400 py-4">Are you sure you want to trigger the emergency protocol? This cannot be undone and notifies YonyOne safety teams.</p>
          <div className="flex gap-4 w-full">
            <Button variant="outline" className="flex-1" onClick={() => setShowSOSConfirm(false)}>Cancel</Button>
            <Button variant="destructive" className="flex-1" onClick={() => sosMutation.mutate()} disabled={sosMutation.isPending}>Trigger SOS</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* 4. Rating Modal (H+6 Flow) */}
      <Dialog open={showRatingTrigger && (!ratingExists || isCompleted)} onOpenChange={setShowRatingTrigger}>
        <DialogContent className="sm:max-w-md text-center">
          <DialogHeader>
            <DialogTitle className="text-center text-xl">Rate your experience</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-zinc-500 mt-2">Your feedback keeps the YonyOne community safe.</p>
          
          <div className="flex justify-center gap-2 my-6">
            {[1,2,3,4,5].map(star => (
              <button 
                key={star} 
                onClick={() => setRatingScore(star)}
                className={`text-4xl transition-all ${ratingScore >= star ? 'text-amber-400 scale-110' : 'text-zinc-200 grayscale hover:grayscale-0'}`}
              >
                ★
              </button>
            ))}
          </div>

          <Textarea 
            placeholder="Share any additional details (optional, private)" 
            value={ratingComment}
            onChange={(e) => setRatingComment(e.target.value)}
            className="mb-4"
          />

          <Button 
             className="w-full bg-indigo-600 hover:bg-indigo-700 text-white" 
             onClick={() => submitRatingMutation.mutate()}
             disabled={ratingScore === 0 || submitRatingMutation.isPending}
          >
            Submit Secure Review
          </Button>
        </DialogContent>
      </Dialog>

    </div>
  );
}

function Badge({ children, variant, className }: any) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${className}`}>{children}</span>;
}
