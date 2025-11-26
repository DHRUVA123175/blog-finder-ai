import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Search, Calendar, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

interface SearchRecord {
  id: string;
  query: string;
  status: string;
  created_at: string;
  results: any;
}

const History = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [searches, setSearches] = useState<SearchRecord[]>([]);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth");
      return;
    }

    if (user) {
      const fetchHistory = async () => {
        try {
          const { data, error } = await supabase
            .from("search_history")
            .select("*")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(20);

          if (error) throw error;

          setSearches(data || []);
        } catch (error) {
          console.error("Error fetching history:", error);
          toast.error("Failed to load search history");
        } finally {
          setLoading(false);
        }
      };

      fetchHistory();
    }
  }, [user, authLoading, navigate]);

  if (authLoading || loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 space-y-4">
        <Loader2 className="w-12 h-12 animate-spin text-primary" />
        <p className="text-lg text-muted-foreground">Loading search history...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Search History</h1>
          <p className="text-muted-foreground">Your recent blog discovery searches</p>
        </div>
        <Link to="/search">
          <Button className="gradient-primary text-white shadow-glow">
            <Search className="mr-2 w-4 h-4" />
            New Search
          </Button>
        </Link>
      </div>

      {searches.length === 0 ? (
        <Card className="p-12 text-center space-y-4">
          <p className="text-lg text-muted-foreground">No search history yet</p>
          <Link to="/search">
            <Button>Start Your First Search</Button>
          </Link>
        </Card>
      ) : (
        <div className="space-y-4">
          {searches.map((search) => (
            <Card key={search.id} className="p-6 hover:shadow-card transition-smooth">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-3">
                    <h3 className="text-lg font-semibold">{search.query}</h3>
                    <Badge
                      variant={search.status === "completed" ? "default" : "secondary"}
                    >
                      {search.status}
                    </Badge>
                  </div>
                  
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="w-4 h-4" />
                    {new Date(search.created_at).toLocaleString()}
                  </div>

                  {search.results && Array.isArray(search.results) && (
                    <p className="text-sm text-muted-foreground">
                      {search.results.length} blogs found
                    </p>
                  )}
                </div>

                <div className="flex gap-2">
                  <Link to={`/results/${search.id}`}>
                    <Button variant="outline" size="sm">
                      <ExternalLink className="mr-2 w-4 h-4" />
                      View Results
                    </Button>
                  </Link>
                  <Link to={`/agent-activity/${search.id}`}>
                    <Button variant="outline" size="sm">
                      View Reasoning
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default History;