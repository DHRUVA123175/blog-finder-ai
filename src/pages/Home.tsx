import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Brain, Zap, Users, Target, ArrowRight, Bookmark, Sparkles } from "lucide-react";

const Home = () => {
  const { user } = useAuth();
  
  const features = [
    {
      icon: Brain,
      title: "Multi-Agent Intelligence",
      description: "Specialized AI agents work together to analyze, rank, and present the best blogs for your query."
    },
    {
      icon: Sparkles,
      title: "AI Content Analysis",
      description: "Get AI-powered summaries, key topics, and sentiment analysis for every blog post you save."
    },
    {
      icon: Bookmark,
      title: "Personal Library",
      description: "Save your favorite blogs and build a curated reading list with smart AI insights."
    },
    {
      icon: Target,
      title: "Recent & Relevant",
      description: "Only blogs from the past month, ranked by relevance, quality, authority, and engagement."
    }
  ];

  return (
    <div className="space-y-16">
      {/* Hero Section */}
      <section className="text-center space-y-6 py-12">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-4">
          <div className="w-2 h-2 rounded-full bg-primary animate-pulse-glow"></div>
          <span className="text-sm font-medium text-primary">Production-Grade Multi-Agent System</span>
        </div>
        
        <h1 className="text-5xl md:text-6xl font-bold leading-tight">
          Discover Top Blogs with
          <br />
          <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
            AI Multi-Agent Intelligence
          </span>
        </h1>
        
        <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
          Powered by a sophisticated multi-agent system that searches, analyzes, and ranks
          the top blogs. Save your favorites and get AI-powered insights instantly.
        </p>
        
        <div className="flex gap-4 justify-center pt-4">
          <Link to="/search">
            <Button size="lg" className="gradient-primary text-white shadow-glow hover:opacity-90 transition-smooth">
              Start Searching <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
          </Link>
          {user ? (
            <Link to="/bookmarks">
              <Button size="lg" variant="outline">
                <Bookmark className="mr-2 w-4 h-4" />
                My Bookmarks
              </Button>
            </Link>
          ) : (
            <Link to="/auth">
              <Button size="lg" variant="outline">
                Sign In to Save
              </Button>
            </Link>
          )}
        </div>
      </section>

      {/* Features Grid */}
      <section className="grid md:grid-cols-2 gap-6">
        {features.map((feature, index) => (
          <div
            key={index}
            className="p-6 rounded-xl bg-card border border-border shadow-card hover:shadow-glow transition-smooth group"
          >
            <div className="w-12 h-12 rounded-lg gradient-accent flex items-center justify-center mb-4 group-hover:scale-110 transition-smooth">
              <feature.icon className="w-6 h-6 text-white" />
            </div>
            <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
            <p className="text-muted-foreground">{feature.description}</p>
          </div>
        ))}
      </section>

      {/* How It Works */}
      <section className="space-y-8">
        <h2 className="text-3xl font-bold text-center">How It Works</h2>
        <div className="grid md:grid-cols-4 gap-4">
          {[
            { step: "1", title: "Search Agent", desc: "Discovers recent blogs" },
            { step: "2", title: "Analysis Agent", desc: "Evaluates quality & relevance" },
            { step: "3", title: "Ranking Agent", desc: "Scores and prioritizes" },
            { step: "4", title: "Presentation Agent", desc: "Formats final results" }
          ].map((item) => (
            <div key={item.step} className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full gradient-primary text-white font-bold text-lg flex items-center justify-center mx-auto shadow-glow">
                {item.step}
              </div>
              <h4 className="font-semibold">{item.title}</h4>
              <p className="text-sm text-muted-foreground">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default Home;