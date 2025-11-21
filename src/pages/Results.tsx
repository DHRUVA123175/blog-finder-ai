import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, ExternalLink, Calendar, TrendingUp, Award, ArrowLeft, Lock } from "lucide-react";
import { toast } from "sonner";

interface BlogResult {
  title: string;
  url: string;
  description: string;
  score: number;
  publishedDate: string;
  reasons: string[];
  platform: string;
  isPaid: boolean;
}

const Results = () => {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<BlogResult[]>([]);

  useEffect(() => {
    const fetchResults = async () => {
      if (!id) return;

      try {
        const { data, error } = await supabase
          .from("search_history")
          .select("*")
          .eq("id", id)
          .single();

        if (error) throw error;

        setQuery(data.query);
        
        if (data.status === "completed" && data.results) {
          setResults(Array.isArray(data.results) ? data.results as unknown as BlogResult[] : []);
        } else if (data.status === "processing") {
          // Poll for updates
          const interval = setInterval(async () => {
            const { data: updated } = await supabase
              .from("search_history")
              .select("*")
              .eq("id", id)
              .single();

            if (updated?.status === "completed" && updated.results) {
              setResults(Array.isArray(updated.results) ? updated.results as unknown as BlogResult[] : []);
              clearInterval(interval);
            }
          }, 2000);

          return () => clearInterval(interval);
        }
      } catch (error) {
        console.error("Error fetching results:", error);
        toast.error("Failed to load results");
      } finally {
        setLoading(false);
      }
    };

    fetchResults();
  }, [id]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 space-y-4">
        <Loader2 className="w-12 h-12 animate-spin text-primary" />
        <p className="text-lg text-muted-foreground">Agents are analyzing blogs...</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link to="/search">
            <Button variant="ghost" className="mb-2">
              <ArrowLeft className="mr-2 w-4 h-4" />
              New Search
            </Button>
          </Link>
          <h1 className="text-3xl font-bold">Results for: {query}</h1>
          <p className="text-muted-foreground">Top {results.length} blogs analyzed and ranked</p>
        </div>
        <Link to={`/agent-activity/${id}`}>
          <Button variant="outline">View Agent Reasoning</Button>
        </Link>
      </div>

      {results.length === 0 ? (
        <Card className="p-12 text-center space-y-4">
          <p className="text-lg text-muted-foreground">No results found for this query</p>
          <Link to="/search">
            <Button>Try Another Search</Button>
          </Link>
        </Card>
      ) : (
        <div className="space-y-4">
          {results.map((result, index) => (
            <Card key={index} className="p-6 hover:shadow-glow transition-smooth">
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <div className="w-12 h-12 rounded-lg gradient-primary flex items-center justify-center text-white font-bold text-xl shadow-glow">
                    {index + 1}
                  </div>
                </div>
                
                <div className="flex-1 space-y-3">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant={result.platform === "Medium" ? "default" : "secondary"}>
                        {result.platform}
                      </Badge>
                      {result.isPaid && (
                        <Badge variant="outline" className="gap-1">
                          <Lock className="w-3 h-3" />
                          Premium
                        </Badge>
                      )}
                    </div>
                    <h3 className="text-xl font-semibold mb-1 hover:text-primary transition-smooth">
                      <a href={result.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
                        {result.title}
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </h3>
                    <p className="text-muted-foreground">{result.description}</p>
                  </div>

                  <div className="flex flex-wrap gap-3 text-sm">
                    <div className="flex items-center gap-1 text-muted-foreground">
                      <Calendar className="w-4 h-4" />
                      {result.publishedDate}
                    </div>
                    <div className="flex items-center gap-1 text-primary">
                      <Award className="w-4 h-4" />
                      Score: {result.score}/100
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {result.reasons.map((reason, idx) => (
                      <span key={idx} className="px-3 py-1 rounded-full bg-primary/10 text-primary text-sm border border-primary/20">
                        {reason}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default Results;