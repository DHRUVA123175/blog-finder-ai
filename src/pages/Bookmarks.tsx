import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { toast } from 'sonner';
import { Bookmark, ExternalLink, Trash2, Sparkles, Loader2, Search, Filter, X } from 'lucide-react';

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
  const [filteredBookmarks, setFilteredBookmarks] = useState<BookmarkType[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState<string | null>(null);
  
  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSentiment, setSelectedSentiment] = useState<string>('all');
  const [selectedPlatform, setSelectedPlatform] = useState<string>('all');
  const [minScore, setMinScore] = useState<number>(0);
  const [selectedTopic, setSelectedTopic] = useState<string>('all');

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
      setFilteredBookmarks(data || []);
    } catch (error) {
      console.error('Error fetching bookmarks:', error);
      toast.error('Failed to load bookmarks');
    } finally {
      setLoading(false);
    }
  };

  // Apply filters whenever bookmarks or filter criteria change
  useEffect(() => {
    let filtered = [...bookmarks];

    // Search filter
    if (searchQuery) {
      filtered = filtered.filter(b => 
        b.blog_title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.blog_description?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Sentiment filter
    if (selectedSentiment !== 'all') {
      filtered = filtered.filter(b => b.ai_sentiment === selectedSentiment);
    }

    // Platform filter
    if (selectedPlatform !== 'all') {
      filtered = filtered.filter(b => b.platform === selectedPlatform);
    }

    // Score filter
    if (minScore > 0) {
      filtered = filtered.filter(b => b.score >= minScore);
    }

    // Topic filter
    if (selectedTopic !== 'all') {
      filtered = filtered.filter(b => 
        b.ai_topics && Array.isArray(b.ai_topics) && b.ai_topics.includes(selectedTopic)
      );
    }

    setFilteredBookmarks(filtered);
  }, [bookmarks, searchQuery, selectedSentiment, selectedPlatform, minScore, selectedTopic]);

  // Get unique values for filters
  const uniquePlatforms = Array.from(new Set(bookmarks.map(b => b.platform).filter(Boolean)));
  const uniqueTopics = Array.from(
    new Set(
      bookmarks
        .flatMap(b => (Array.isArray(b.ai_topics) ? b.ai_topics : []))
        .filter(Boolean)
    )
  );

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

        {/* Filters Section */}
        {bookmarks.length > 0 && (
          <Card className="p-6 mb-6">
            <div className="flex items-center gap-2 mb-4">
              <Filter className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold">Filters</h2>
              {(searchQuery || selectedSentiment !== 'all' || selectedPlatform !== 'all' || minScore > 0 || selectedTopic !== 'all') && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedSentiment('all');
                    setSelectedPlatform('all');
                    setMinScore(0);
                    setSelectedTopic('all');
                  }}
                  className="ml-auto"
                >
                  <X className="w-4 h-4 mr-1" />
                  Clear All
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Search */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Search</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search titles and descriptions..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>

              {/* Sentiment Filter */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Sentiment</label>
                <Select value={selectedSentiment} onValueChange={setSelectedSentiment}>
                  <SelectTrigger>
                    <SelectValue placeholder="All sentiments" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sentiments</SelectItem>
                    <SelectItem value="positive">Positive</SelectItem>
                    <SelectItem value="neutral">Neutral</SelectItem>
                    <SelectItem value="negative">Negative</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Platform Filter */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Platform</label>
                <Select value={selectedPlatform} onValueChange={setSelectedPlatform}>
                  <SelectTrigger>
                    <SelectValue placeholder="All platforms" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Platforms</SelectItem>
                    {uniquePlatforms.map(platform => (
                      <SelectItem key={platform} value={platform}>{platform}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Score Filter */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Minimum Score: {minScore}</label>
                <Slider
                  value={[minScore]}
                  onValueChange={(value) => setMinScore(value[0])}
                  max={100}
                  step={5}
                  className="w-full"
                />
              </div>

              {/* Topic Filter */}
              {uniqueTopics.length > 0 && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Topic</label>
                  <Select value={selectedTopic} onValueChange={setSelectedTopic}>
                    <SelectTrigger>
                      <SelectValue placeholder="All topics" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Topics</SelectItem>
                      {uniqueTopics.map(topic => (
                        <SelectItem key={topic} value={topic}>{topic}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <div className="mt-4 pt-4 border-t">
              <p className="text-sm text-muted-foreground">
                Showing {filteredBookmarks.length} of {bookmarks.length} bookmarks
              </p>
            </div>
          </Card>
        )}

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
        ) : filteredBookmarks.length === 0 ? (
          <Card className="p-12 text-center">
            <Filter className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-2xl font-semibold mb-2">No bookmarks match your filters</h2>
            <p className="text-muted-foreground mb-6">
              Try adjusting your filter criteria
            </p>
            <Button
              onClick={() => {
                setSearchQuery('');
                setSelectedSentiment('all');
                setSelectedPlatform('all');
                setMinScore(0);
                setSelectedTopic('all');
              }}
              variant="outline"
            >
              Clear All Filters
            </Button>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredBookmarks.map((bookmark, index) => (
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
