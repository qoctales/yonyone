import { formatDistanceToNow } from "date-fns";
import { Eye, MessageCircle, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { useNavigate } from "react-router-dom";
import { Database } from "@/integrations/supabase/types";

type Intention = Database["public"]["Tables"]["intentions"]["Row"];

interface IntentionCardProps {
  intention: Intention;
}

export function IntentionCard({ intention }: IntentionCardProps) {
  const navigate = useNavigate();
  
  const timeRemaining = formatDistanceToNow(new Date(intention.expires_at), { addSuffix: false });
  
  // Temporary: responding count will default to 0 for MVP feed
  const responsesCount = 0; 
  
  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'Ishtar': return 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300 border-rose-200';
      case 'Isis': return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300 border-indigo-200';
      case 'Hathor': return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 border-amber-200';
      default: return 'bg-zinc-100 text-zinc-800';
    }
  };

  return (
    <Card 
      onClick={() => navigate(`/intentions/${intention.id}`)}
      className="cursor-pointer hover:shadow-md transition-shadow duration-200 bg-white/50 dark:bg-zinc-900/50 backdrop-blur-sm border-zinc-200/50 dark:border-zinc-800/50"
    >
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div className="flex gap-2">
          <Badge variant="outline" className={`${getCategoryColor(intention.category)}`}>
            {intention.category}
          </Badge>
          <Badge variant="secondary" className="bg-zinc-100/50 text-zinc-500 border-zinc-200/50">
            Round {intention.selection_round || 1}
          </Badge>
        </div>
        <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
          Ends in {timeRemaining}
        </span>
      </CardHeader>
      
      <CardContent className="pb-4">
        <p className="text-zinc-800 dark:text-zinc-200 text-lg leading-relaxed line-clamp-3">
          {intention.text}
        </p>
        
        {intention.location && (
          <div className="flex items-center text-zinc-500 mt-4 text-sm mt-3">
            <MapPin className="w-3.5 h-3.5 mr-1" />
            {intention.location}
          </div>
        )}
      </CardContent>
      
      <CardFooter className="pt-0 flex justify-between text-zinc-500 text-sm">
        <div className="flex items-center gap-4">
          <div className="flex items-center">
            <Eye className="w-4 h-4 mr-1.5" />
            {intention.views_count || 0} views
          </div>
          <div className="flex items-center">
            <MessageCircle className="w-4 h-4 mr-1.5" />
            {responsesCount} offers
          </div>
        </div>
        
        {intention.is_anonymous && (
          <span className="text-xs text-zinc-400 italic">Anonymous</span>
        )}
      </CardFooter>
    </Card>
  );
}
