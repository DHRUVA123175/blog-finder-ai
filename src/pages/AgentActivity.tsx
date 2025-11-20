import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Brain, Search, BarChart, Presentation, CheckCircle } from "lucide-react";

interface AgentStep {
  agent: string;
  action: string;
  thought: string;
  result?: string;
  timestamp: string;
}

const AgentActivity = () => {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [steps, setSteps] = useState<AgentStep[]>([]);

  const agentIcons = {
    coordinator: Brain,
    search: Search,
    analysis: BarChart,
    ranking: BarChart,
    presentation: Presentation
  };

  useEffect(() => {
    const fetchActivity = async () => {
      if (!id) {
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from("search_history")
          .select("*")
          .eq("id", id)
          .single();

        if (error) throw error;

        setQuery(data.query);
        
        if (data.agent_reasoning) {
          setSteps(Array.isArray(data.agent_reasoning) ? data.agent_reasoning as unknown as AgentStep[] : []);
        }
      } catch (error) {
        console.error("Error fetching activity:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchActivity();

    // Set up real-time subscription if id exists
    if (id) {
      const channel = supabase
        .channel('agent-activity')
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'search_history',
            filter: `id=eq.${id}`
          },
          (payload) => {
            if (payload.new.agent_reasoning) {
              setSteps(Array.isArray(payload.new.agent_reasoning) ? payload.new.agent_reasoning as unknown as AgentStep[] : []);
            }
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [id]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 space-y-4">
        <Loader2 className="w-12 h-12 animate-spin text-primary" />
        <p className="text-lg text-muted-foreground">Loading agent activity...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Agent Reasoning Process</h1>
        {query && <p className="text-muted-foreground">Query: {query}</p>}
        <p className="text-sm text-muted-foreground mt-1">Watch how our multi-agent system thinks and collaborates</p>
      </div>

      {steps.length === 0 ? (
        <Card className="p-12 text-center">
          <p className="text-lg text-muted-foreground">No agent activity recorded yet</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {steps.map((step, index) => {
            const Icon = agentIcons[step.agent as keyof typeof agentIcons] || Brain;
            
            return (
              <Card key={index} className="p-6 hover:shadow-card transition-smooth">
                <div className="flex gap-4">
                  <div className="flex-shrink-0">
                    <div className="w-12 h-12 rounded-lg gradient-accent flex items-center justify-center shadow-glow">
                      <Icon className="w-6 h-6 text-white" />
                    </div>
                  </div>
                  
                  <div className="flex-1 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-semibold capitalize">{step.agent} Agent</h3>
                        <Badge variant="outline">{step.action}</Badge>
                      </div>
                      <span className="text-sm text-muted-foreground">{step.timestamp}</span>
                    </div>
                    
                    <div className="space-y-2">
                      <div className="bg-muted/50 rounded-lg p-3">
                        <p className="text-sm font-medium text-muted-foreground mb-1">💭 Thought:</p>
                        <p className="text-sm">{step.thought}</p>
                      </div>
                      
                      {step.result && (
                        <div className="bg-primary/5 rounded-lg p-3 border border-primary/20">
                          <p className="text-sm font-medium text-primary mb-1 flex items-center gap-1">
                            <CheckCircle className="w-4 h-4" />
                            Result:
                          </p>
                          <p className="text-sm">{step.result}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AgentActivity;