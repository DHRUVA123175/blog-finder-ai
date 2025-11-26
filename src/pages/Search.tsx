import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Search as SearchIcon, Loader2, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";

const Search = () => {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [subscriptionType, setSubscriptionType] = useState<"free" | "paid">("free");
  const [isSearching, setIsSearching] = useState(false);
  const navigate = useNavigate();

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!query.trim()) {
      toast.error("Please enter a search query");
      return;
    }

    if (!user) {
      toast.error("Please sign in to perform searches");
      navigate("/auth");
      return;
    }

    setIsSearching(true);
    
    try {
      // Create search record
      const { data: searchData, error: insertError } = await supabase
        .from("search_history")
        .insert({
          query: query.trim(),
          subscription_type: subscriptionType,
          status: "processing",
          user_id: user.id
        })
        .select()
        .single();

      if (insertError) throw insertError;

      // Call the multi-agent edge function
      const { data, error } = await supabase.functions.invoke("multi-agent-search", {
        body: { searchId: searchData.id, query: query.trim(), subscriptionType }
      });

      if (error) throw error;

      toast.success("Search completed!");
      navigate(`/results/${searchData.id}`);
    } catch (error) {
      console.error("Search error:", error);
      toast.error("Failed to perform search. Please try again.");
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold gradient-text">Search Medium & Substack Blogs</h1>
        <p className="text-lg text-muted-foreground">
          Our multi-agent system will find and rank the top 5 blogs from the past month
        </p>
      </div>

      <Card className="p-8 backdrop-blur-sm bg-card/50 border-primary/20 shadow-elegant">
        <form onSubmit={handleSearch} className="space-y-6">
          <div className="space-y-4">
            <Label className="text-lg font-semibold">Subscription Access</Label>
            <RadioGroup value={subscriptionType} onValueChange={(value) => setSubscriptionType(value as "free" | "paid")}>
              <div className="flex items-center space-x-2 p-4 rounded-lg border border-border/50 hover:border-primary/50 transition-smooth cursor-pointer">
                <RadioGroupItem value="free" id="free" />
                <Label htmlFor="free" className="cursor-pointer flex-1">
                  <div className="font-semibold">Free Access</div>
                  <div className="text-sm text-muted-foreground">Get free and publicly accessible blogs only</div>
                </Label>
              </div>
              <div className="flex items-center space-x-2 p-4 rounded-lg border border-border/50 hover:border-primary/50 transition-smooth cursor-pointer">
                <RadioGroupItem value="paid" id="paid" />
                <Label htmlFor="paid" className="cursor-pointer flex-1">
                  <div className="font-semibold">Paid Subscription</div>
                  <div className="text-sm text-muted-foreground">Access all premium and free blogs (requires Medium/Substack subscription)</div>
                </Label>
              </div>
            </RadioGroup>
          </div>

          <div className="relative">
            <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input
              type="text"
              placeholder="e.g., 'best React hooks tutorials', 'AI trends 2024', 'machine learning guides'..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-12 h-14 text-lg border-primary/30 focus:border-primary"
              disabled={isSearching}
            />
          </div>
          
          <Button
            type="submit"
            size="lg"
            className="w-full gradient-primary text-white shadow-glow hover:opacity-90 transition-smooth h-14 text-lg"
            disabled={isSearching}
          >
            {isSearching ? (
              <>
                <Loader2 className="mr-2 w-5 h-5 animate-spin" />
                Agents Working...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 w-5 h-5" />
                Start Multi-Agent Search
              </>
            )}
          </Button>
        </form>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-8">
        {["React", "AI & ML", "Web Dev", "DevOps", "TypeScript", "Cloud", "Security", "Design"].map((tag) => (
          <Button
            key={tag}
            variant="outline"
            onClick={() => setQuery(tag)}
            disabled={isSearching}
            className="hover:border-primary hover:text-primary transition-smooth"
          >
            {tag}
          </Button>
        ))}
      </div>
    </div>
  );
};

export default Search;