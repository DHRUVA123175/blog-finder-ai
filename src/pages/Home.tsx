import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Brain, Zap, Users, Target, ArrowRight, Bookmark, Sparkles } from "lucide-react";
const Home = () => {
  const {
    user
  } = useAuth();
  const features = [{
    icon: Brain,
    title: "Multi-Agent Intelligence",
    description: "Specialized AI agents work together to analyze, rank, and present the best blogs for your query."
  }, {
    icon: Sparkles,
    title: "AI Content Analysis",
    description: "Get AI-powered summaries, key topics, and sentiment analysis for every blog post you save."
  }, {
    icon: Bookmark,
    title: "Personal Library",
    description: "Save your favorite blogs and build a curated reading list with smart AI insights."
  }, {
    icon: Target,
    title: "Recent & Relevant",
    description: "Only blogs from the past month, ranked by relevance, quality, authority, and engagement."
  }];
  return <div className="space-y-16 gradient-hero min-h-screen">
      {/* Hero Section */}
      <section className="text-center space-y-6 py-12 animate-slide-up">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-primary text-white border-0 mb-4 shadow-glow animate-bounce-in">
          <div className="w-2 h-2 rounded-full bg-white animate-pulse-glow"></div>
          <span className="text-sm font-medium">Production-Grade Multi-Agent System</span>
        </div>
        
        <h1 className="text-5xl md:text-6xl font-bold leading-tight animate-float text-primary">
          Discover Top Blogs with
          <br />
          <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text animate-shimmer text-secondary bg-destructive">
            AI Multi-Agent Intelligence
          </span>
        </h1>
        
        <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
          Powered by a sophisticated multi-agent system that searches, analyzes, and ranks
          the top blogs. Save your favorites and get AI-powered insights instantly.
        </p>
        
        <div className="flex gap-4 justify-center pt-4">
          <Link to="/search">
            <Button size="lg" className="bg-gradient-primary text-white shadow-glow hover:shadow-glow-accent hover:scale-105 transition-all duration-300">
              Start Searching <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
          </Link>
          {user ? <Link to="/bookmarks">
              <Button size="lg" className="bg-gradient-secondary text-white shadow-glow-secondary hover:scale-105 transition-all duration-300">
                <Bookmark className="mr-2 w-4 h-4" />
                My Bookmarks
              </Button>
            </Link> : <Link to="/auth">
              <Button size="lg" className="bg-gradient-accent text-white shadow-glow-accent hover:scale-105 transition-all duration-300">
                Sign In to Save
              </Button>
            </Link>}
        </div>
      </section>

      {/* Features Grid */}
      <section className="grid md:grid-cols-2 gap-6">
        {features.map((feature, index) => <div key={index} className="p-6 rounded-xl gradient-card border border-primary/20 shadow-elegant hover:shadow-glow hover:scale-105 transition-all duration-300 group animate-slide-up" style={{
        animationDelay: `${index * 0.1}s`
      }}>
            <div className="w-12 h-12 rounded-lg bg-gradient-accent flex items-center justify-center mb-4 group-hover:rotate-12 group-hover:scale-110 transition-all duration-300 shadow-glow-accent">
              <feature.icon className="w-6 h-6 text-white" />
            </div>
            <h3 className="text-xl font-semibold mb-2 bg-gradient-primary bg-clip-text text-transparent">{feature.title}</h3>
            <p className="text-muted-foreground">{feature.description}</p>
          </div>)}
      </section>

      {/* How It Works */}
      <section className="space-y-8">
        <h2 className="text-3xl font-bold text-center bg-gradient-primary bg-clip-text text-transparent">How It Works</h2>
        <div className="grid md:grid-cols-4 gap-4">
          {[{
          step: "1",
          title: "Search Agent",
          desc: "Discovers recent blogs",
          gradient: "bg-gradient-primary"
        }, {
          step: "2",
          title: "Analysis Agent",
          desc: "Evaluates quality & relevance",
          gradient: "bg-gradient-secondary"
        }, {
          step: "3",
          title: "Ranking Agent",
          desc: "Scores and prioritizes",
          gradient: "bg-gradient-accent"
        }, {
          step: "4",
          title: "Presentation Agent",
          desc: "Formats final results",
          gradient: "bg-gradient-primary"
        }].map((item, index) => <div key={item.step} className="text-center space-y-2 animate-slide-up" style={{
          animationDelay: `${index * 0.15}s`
        }}>
              <div className={`w-16 h-16 rounded-full ${item.gradient} text-white font-bold text-xl flex items-center justify-center mx-auto shadow-glow hover:scale-110 hover:rotate-12 transition-all duration-300 animate-float`} style={{
            animationDelay: `${index * 0.3}s`
          }}>
                {item.step}
              </div>
              <h4 className="font-semibold">{item.title}</h4>
              <p className="text-sm text-muted-foreground">{item.desc}</p>
            </div>)}
        </div>
      </section>
    </div>;
};
export default Home;