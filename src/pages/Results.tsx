import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, ExternalLink, Calendar, TrendingUp, Award, ArrowLeft, Lock, Bookmark, BookmarkCheck } from "lucide-react";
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
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<BlogResult[]>([]);
  const [bookmarkedUrls, setBookmarkedUrls] = useState<Set<string>>(new Set());
  const [savingBookmark, setSavingBookmark] = useState<string | null>(null);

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

  useEffect(() => {
    const fetchBookmarks = async () => {
      if (!user) return;
      
      const { data } = await supabase
        .from('bookmarks')
        .select('blog_url');
      
      if (data) {
        setBookmarkedUrls(new Set(data.map(b => b.blog_url)));
      }
    };

    fetchBookmarks();
  }, [user]);

  const handleBookmark = async (result: BlogResult) => {
    if (!user) {
      toast.error('Please sign in to save bookmarks');
      return;
    }

    setSavingBookmark(result.url);

    try {
      const isBookmarked = bookmarkedUrls.has(result.url);

      if (isBookmarked) {
        const { error } = await supabase
          .from('bookmarks')
          .delete()
          .eq('blog_url', result.url)
          .eq('user_id', user.id);

        if (error) throw error;
        
        setBookmarkedUrls(prev => {
          const next = new Set(prev);
          next.delete(result.url);
          return next;
        });
        
        toast.success('Bookmark removed');
      } else {
        // Insert the bookmark
        const { data: insertedBookmark, error: insertError } = await supabase
          .from('bookmarks')
          .insert({
            user_id: user.id,
            blog_title: result.title,
            blog_url: result.url,
            blog_description: result.description,
            score: result.score,
            platform: result.platform,
            published_date: result.publishedDate,
            reasons: result.reasons,
            is_paid: result.isPaid,
          })
          .select()
          .single();

        if (insertError) throw insertError;
        
        setBookmarkedUrls(prev => new Set(prev).add(result.url));
        toast.success('Bookmark saved! Analyzing with AI...');

        // Trigger AI analysis in the background
        setTimeout(async () => {
          try {
            const { data: analysisData, error: analysisError } = await supabase.functions.invoke('analyze-blog-content', {
              body: {
                title: result.title,
                description: result.description,
                url: result.url
              }
            });

            if (!analysisError && analysisData.success) {
              const { analysis } = analysisData;
              
              await supabase
                .from('bookmarks')
                .update({
                  ai_summary: analysis.summary,
                  ai_topics: analysis.topics,
                  ai_sentiment: analysis.sentiment
                })
                .eq('id', insertedBookmark.id);
              
              toast.success('AI analysis complete!');
            }
          } catch (analysisError) {
            console.error('AI analysis failed:', analysisError);
          }
        }, 0);
      }
    } catch (error) {
      console.error('Error saving bookmark:', error);
      toast.error('Failed to save bookmark');
    } finally {
      setSavingBookmark(null);
    }
  };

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
            <Card key={index} className="p-6 gradient-card border-primary/20 hover:shadow-glow hover:scale-[1.02] transition-all duration-300 animate-slide-up" style={{ animationDelay: `${index * 0.1}s` }}>
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <div className="w-12 h-12 rounded-lg bg-gradient-accent flex items-center justify-center text-white font-bold text-xl shadow-glow-accent hover:rotate-12 transition-all duration-300">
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
                      <span key={idx} className="px-3 py-1 rounded-full bg-gradient-primary text-white text-sm shadow-glow hover:scale-110 transition-all duration-300">
                        {reason}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex-shrink-0">
                  <Button
                    variant={bookmarkedUrls.has(result.url) ? "default" : "outline"}
                    size="icon"
                    onClick={() => handleBookmark(result)}
                    disabled={savingBookmark === result.url}
                  >
                    {bookmarkedUrls.has(result.url) ? (
                      <BookmarkCheck className="w-4 h-4" />
                    ) : (
                      <Bookmark className="w-4 h-4" />
                    )}
                  </Button>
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