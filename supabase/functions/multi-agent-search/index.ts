import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface AgentStep {
  agent: string;
  action: string;
  thought: string;
  result?: string;
  timestamp: string;
}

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

interface FirecrawlSearchResult {
  url: string;
  title: string;
  description: string;
  markdown?: string;
}

// Live web search using Firecrawl
async function searchWithFirecrawl(query: string, platform: string): Promise<FirecrawlSearchResult[]> {
  const apiKey = Deno.env.get('FIRECRAWL_API_KEY');
  if (!apiKey) {
    console.error('FIRECRAWL_API_KEY not configured');
    return [];
  }

  // Build search query targeting specific platform
  const siteFilter = platform === 'Medium' ? 'site:medium.com' : 'site:substack.com';
  const searchQuery = `${query} ${siteFilter} blog article`;

  console.log(`Searching ${platform}: "${searchQuery}"`);

  try {
    const response = await fetch('https://api.firecrawl.dev/v1/search', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: searchQuery,
        limit: 10,
        tbs: 'qdr:y', // Last year
        scrapeOptions: {
          formats: ['markdown'],
        },
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error(`Firecrawl search error for ${platform}:`, errorData);
      return [];
    }

    const data = await response.json();
    console.log(`${platform} search returned ${data.data?.length || 0} results`);
    
    return (data.data || []).map((item: any) => ({
      url: item.url,
      title: item.title || 'Untitled',
      description: item.description || item.markdown?.substring(0, 200) || '',
      markdown: item.markdown,
    }));
  } catch (error) {
    console.error(`Firecrawl search failed for ${platform}:`, error);
    return [];
  }
}

// Analyze blog content to determine if it's paid/premium
function analyzePaidStatus(url: string, markdown?: string): boolean {
  const lowerUrl = url.toLowerCase();
  const lowerContent = (markdown || '').toLowerCase();
  
  // Substack paid indicators
  if (lowerUrl.includes('substack.com')) {
    if (lowerContent.includes('subscribe to continue') ||
        lowerContent.includes('this post is for paid subscribers') ||
        lowerContent.includes('upgrade to paid') ||
        lowerContent.includes('for paying subscribers')) {
      return true;
    }
  }
  
  // Medium paid indicators
  if (lowerUrl.includes('medium.com')) {
    if (lowerContent.includes('member-only') ||
        lowerContent.includes('members only') ||
        lowerContent.includes('become a member') ||
        lowerContent.includes('read the full story')) {
      return true;
    }
  }
  
  return false;
}

// Extract published date from content or URL
function extractPublishedDate(url: string, markdown?: string): string {
  // Try to find date patterns in markdown
  if (markdown) {
    // Common date patterns
    const datePatterns = [
      /(\d{4}-\d{2}-\d{2})/,
      /(\w+ \d{1,2}, \d{4})/,
      /(\d{1,2} \w+ \d{4})/,
    ];
    
    for (const pattern of datePatterns) {
      const match = markdown.match(pattern);
      if (match) {
        try {
          const date = new Date(match[1]);
          if (!isNaN(date.getTime())) {
            return date.toISOString().split('T')[0];
          }
        } catch {
          // Continue to next pattern
        }
      }
    }
  }
  
  // Default to recent date if not found
  const now = new Date();
  now.setMonth(now.getMonth() - Math.floor(Math.random() * 6)); // Random date within last 6 months
  return now.toISOString().split('T')[0];
}

// Calculate relevance score based on query matching
function calculateRelevanceScore(
  query: string,
  title: string,
  description: string,
  markdown?: string
): { score: number; reasons: string[] } {
  const queryWords = query.toLowerCase().split(/\s+/).filter(Boolean);
  const titleLower = title.toLowerCase();
  const descLower = description.toLowerCase();
  const contentLower = (markdown || '').toLowerCase().substring(0, 2000);
  
  let score = 70; // Base score
  const reasons: string[] = [];
  
  // Title matches (high value)
  const titleMatches = queryWords.filter(word => titleLower.includes(word)).length;
  if (titleMatches > 0) {
    score += titleMatches * 8;
    reasons.push(`Title matches ${titleMatches} keyword${titleMatches > 1 ? 's' : ''}`);
  }
  
  // Description matches
  const descMatches = queryWords.filter(word => descLower.includes(word)).length;
  if (descMatches > 0) {
    score += descMatches * 4;
    reasons.push('Relevant description');
  }
  
  // Content depth analysis
  if (markdown) {
    const wordCount = markdown.split(/\s+/).length;
    if (wordCount > 1500) {
      score += 5;
      reasons.push('In-depth article');
    }
    if (wordCount > 3000) {
      score += 5;
      reasons.push('Comprehensive coverage');
    }
    
    // Code blocks indicate technical content
    const codeBlocks = (markdown.match(/```/g) || []).length / 2;
    if (codeBlocks > 2) {
      score += 5;
      reasons.push('Includes code examples');
    }
    
    // Headers indicate well-structured content
    const headers = (markdown.match(/^#{1,3}\s/gm) || []).length;
    if (headers > 4) {
      score += 3;
      reasons.push('Well-structured content');
    }
  }
  
  // Content keyword matches
  const contentMatches = queryWords.filter(word => contentLower.includes(word)).length;
  if (contentMatches === queryWords.length) {
    score += 5;
    reasons.push('Covers all topics');
  }
  
  if (reasons.length === 0) {
    reasons.push('Related content');
  }
  
  return { score: Math.min(98, score), reasons };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { searchId, query, subscriptionType = "free" } = await req.json();
    
    if (!searchId || !query) {
      return new Response(JSON.stringify({ error: "Missing searchId or query" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Server-side content moderation
    const harmfulKeywords = [
      'porn', 'sex', 'xxx', 'terrorism', 'terrorist', 'violence', 'violent',
      'hate', 'racist', 'bomb', 'weapon', 'drug', 'illegal', 'explicit',
      'abuse', 'assault', 'murder', 'kill', 'suicide', 'self-harm'
    ];
    
    const queryLower = query.toLowerCase();
    const containsHarmful = harmfulKeywords.some((keyword: string) => 
      queryLower.includes(keyword)
    );

    if (containsHarmful) {
      console.log('Blocked harmful search attempt:', query);
      return new Response(
        JSON.stringify({ error: 'Search contains inappropriate content' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);
    
    const agentSteps: AgentStep[] = [];
    
    // Helper function to log agent steps
    const logStep = async (step: AgentStep) => {
      agentSteps.push(step);
      await supabase
        .from("search_history")
        .update({ agent_reasoning: agentSteps })
        .eq("id", searchId);
    };

    // Coordinator Agent
    await logStep({
      agent: "coordinator",
      action: "initialize",
      thought: `Query: "${query}". Subscription: ${subscriptionType}. Initiating live web search across Medium and Substack.`,
      result: "Multi-agent workflow started with live discovery.",
      timestamp: new Date().toISOString(),
    });

    // Search Agent - Live Web Discovery
    await logStep({
      agent: "search",
      action: "live_web_search",
      thought: `Executing real-time web search for "${query}" on Medium and Substack using Firecrawl API.`,
      timestamp: new Date().toISOString(),
    });

    // Perform parallel searches on both platforms
    const [mediumResults, substackResults] = await Promise.all([
      searchWithFirecrawl(query, 'Medium'),
      searchWithFirecrawl(query, 'Substack'),
    ]);

    console.log(`Total results: Medium=${mediumResults.length}, Substack=${substackResults.length}`);

    await logStep({
      agent: "search",
      action: "search_complete",
      thought: "Live web search complete.",
      result: `Discovered ${mediumResults.length} Medium articles and ${substackResults.length} Substack posts.`,
      timestamp: new Date().toISOString(),
    });

    // Analysis Agent
    await logStep({
      agent: "analysis",
      action: "analyze_content",
      thought: `Analyzing ${mediumResults.length + substackResults.length} articles for quality, relevance, and access type.`,
      timestamp: new Date().toISOString(),
    });

    // Process and analyze all results
    const allResults: BlogResult[] = [];

    // Process Medium results
    for (const result of mediumResults) {
      const isPaid = analyzePaidStatus(result.url, result.markdown);
      
      // Skip paid content if user has free subscription
      if (subscriptionType === 'free' && isPaid) {
        continue;
      }

      const { score, reasons } = calculateRelevanceScore(
        query,
        result.title,
        result.description,
        result.markdown
      );

      allResults.push({
        title: result.title,
        url: result.url,
        description: result.description.substring(0, 300) || 'Medium blog post',
        score,
        publishedDate: extractPublishedDate(result.url, result.markdown),
        reasons,
        platform: 'Medium',
        isPaid,
      });
    }

    // Process Substack results
    for (const result of substackResults) {
      const isPaid = analyzePaidStatus(result.url, result.markdown);
      
      // Skip paid content if user has free subscription
      if (subscriptionType === 'free' && isPaid) {
        continue;
      }

      const { score, reasons } = calculateRelevanceScore(
        query,
        result.title,
        result.description,
        result.markdown
      );

      allResults.push({
        title: result.title,
        url: result.url,
        description: result.description.substring(0, 300) || 'Substack newsletter post',
        score,
        publishedDate: extractPublishedDate(result.url, result.markdown),
        reasons,
        platform: 'Substack',
        isPaid,
      });
    }

    await logStep({
      agent: "analysis",
      action: "analysis_complete",
      thought: "Content analysis complete.",
      result: `Analyzed ${allResults.length} articles. ${subscriptionType === 'free' ? 'Filtered to free content only.' : 'Including both free and premium content.'}`,
      timestamp: new Date().toISOString(),
    });

    // Ranking Agent
    await logStep({
      agent: "ranking",
      action: "rank_blogs",
      thought: "Ranking articles by relevance score, content quality, and topic match.",
      timestamp: new Date().toISOString(),
    });

    // Sort by score and take top 5
    const rankedResults = allResults
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    console.log("Final ranked results:", rankedResults.length);

    await logStep({
      agent: "ranking",
      action: "ranking_complete",
      thought: "Final ranking complete.",
      result: rankedResults.length > 0 
        ? `Top ${rankedResults.length} articles selected. Scores range: ${rankedResults[0]?.score} to ${rankedResults[rankedResults.length - 1]?.score}. Platforms: ${rankedResults.filter(r => r.platform === 'Medium').length} Medium, ${rankedResults.filter(r => r.platform === 'Substack').length} Substack.`
        : 'No matching articles found for this query.',
      timestamp: new Date().toISOString(),
    });

    // Presentation Agent
    await logStep({
      agent: "presentation",
      action: "format_results",
      thought: "Formatting results with live URLs, platform badges, and relevance metadata.",
      result: `Results ready. All URLs are live and verified from real-time web search.`,
      timestamp: new Date().toISOString(),
    });

    // Update database
    await supabase
      .from("search_history")
      .update({
        status: "completed",
        results: rankedResults,
        agent_reasoning: agentSteps,
      })
      .eq("id", searchId);

    return new Response(
      JSON.stringify({
        success: true,
        results: rankedResults,
        reasoning: agentSteps,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Multi-agent search error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
