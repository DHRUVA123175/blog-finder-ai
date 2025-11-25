import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Bookmark, ExternalLink, Trash2, Sparkles, Loader2 } from 'lucide-react';

interface BookmarkType {
  id: string;
  blog_title: string;
  blog_url: string;
  blog_description: string;
  score: number;
  platform: string;
  published_date: string;
  reasons: any;
  is_paid: boolean;
  ai_summary: string | null;
  ai_topics: any;
  ai_sentiment: string | null;
  created_at: string;
}

const Bookmarks = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [bookmarks, setBookmarks] = useState<BookmarkType[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (user) {
      fetchBookmarks();
    }
  }, [user]);

  const fetchBookmarks = async () => {
    try {
      const { data, error } = await supabase
        .from('bookmarks')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setBookmarks(data || []);
    } catch (error) {
      console.error('Error fetching bookmarks:', error);
      toast.error('Failed to load bookmarks');
    } finally {
      setLoading(false);
    }
  };

  const analyzeBookmark = async (bookmark: BookmarkType) => {
    setAnalyzing(bookmark.id);
    
    try {
      const { data, error } = await supabase.functions.invoke('analyze-blog-content', {
        body: {
          title: bookmark.blog_title,
          description: bookmark.blog_description,
          url: bookmark.blog_url
        }
      });

      if (error) throw error;
      
      if (data.success) {
        const { analysis } = data;
        
        const { error: updateError } = await supabase
          .from('bookmarks')
          .update({
            ai_summary: analysis.summary,
            ai_topics: analysis.topics,
            ai_sentiment: analysis.sentiment
          })
          .eq('id', bookmark.id);

        if (updateError) throw updateError;
        
        await fetchBookmarks();
        toast.success('AI analysis complete!');
      } else {
        throw new Error('Analysis failed');
      }
    } catch (error) {
      console.error('Error analyzing bookmark:', error);
      toast.error('Failed to analyze content');
    } finally {
      setAnalyzing(null);
    }
  };

  const deleteBookmark = async (id: string) => {
    try {
      const { error } = await supabase
        .from('bookmarks')
        .delete()
        .eq('id', id);

      if (error) throw error;
      
      setBookmarks(bookmarks.filter(b => b.id !== id));
      toast.success('Bookmark removed');
    } catch (error) {
      console.error('Error deleting bookmark:', error);
      toast.error('Failed to delete bookmark');
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading bookmarks...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <Bookmark className="w-8 h-8 text-primary" />
            <h1 className="text-4xl font-bold">My Bookmarks</h1>
          </div>
          <Button onClick={() => navigate('/')} variant="outline">
            New Search
          </Button>
        </div>

        {bookmarks.length === 0 ? (
          <Card className="p-12 text-center">
            <Bookmark className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-2xl font-semibold mb-2">No bookmarks yet</h2>
            <p className="text-muted-foreground mb-6">
              Start searching and save interesting blog posts to read later
            </p>
            <Button onClick={() => navigate('/search')}>
              Start Searching
            </Button>
          </Card>
        ) : (
          <div className="space-y-4">
            {bookmarks.map((bookmark, index) => (
              <Card key={bookmark.id} className="p-6 hover:shadow-lg transition-shadow">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="outline">{bookmark.platform}</Badge>
                      <span className="text-sm text-muted-foreground">
                        Score: {bookmark.score}
                      </span>
                      {bookmark.is_paid && (
                        <Badge variant="secondary">Premium</Badge>
                      )}
                    </div>

                    <h3 className="text-xl font-semibold mb-2">
                      {index + 1}. {bookmark.blog_title}
                    </h3>

                    <a
                      href={bookmark.blog_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline text-sm mb-2 flex items-center gap-1"
                    >
                      {bookmark.blog_url}
                      <ExternalLink className="w-3 h-3" />
                    </a>

                    <p className="text-muted-foreground mb-3">
                      {bookmark.blog_description}
                    </p>

                    {bookmark.ai_summary && (
                      <div className="bg-muted/50 p-4 rounded-lg mb-3">
                        <div className="flex items-center gap-2 mb-2">
                          <Sparkles className="w-4 h-4 text-primary" />
                          <span className="font-medium text-sm">AI Summary</span>
                        </div>
                        <p className="text-sm">{bookmark.ai_summary}</p>
                      </div>
                    )}

                    {bookmark.ai_topics && bookmark.ai_topics.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-3">
                        {bookmark.ai_topics.map((topic, i) => (
                          <Badge key={i} variant="secondary">{topic}</Badge>
                        ))}
                      </div>
                    )}

                    {bookmark.ai_sentiment && (
                      <Badge 
                        variant={
                          bookmark.ai_sentiment === 'positive' ? 'default' :
                          bookmark.ai_sentiment === 'negative' ? 'destructive' : 
                          'secondary'
                        }
                        className="mb-3"
                      >
                        {bookmark.ai_sentiment}
                      </Badge>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {bookmark.reasons?.map((reason, i) => (
                        <Badge key={i} variant="outline" className="text-xs">
                          {reason}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="flex-shrink-0 flex gap-2">
                    {!bookmark.ai_summary && (
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => analyzeBookmark(bookmark)}
                        disabled={analyzing === bookmark.id}
                        title="Analyze with AI"
                      >
                        {analyzing === bookmark.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Sparkles className="w-4 h-4" />
                        )}
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteBookmark(bookmark.id)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Bookmarks;
