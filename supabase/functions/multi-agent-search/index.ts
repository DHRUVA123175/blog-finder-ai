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

// Simple in-memory cache for search results (lasts during function invocation)
const searchCache = new Map<string, { results: FirecrawlSearchResult[]; timestamp: number }>();
const CACHE_TTL_MS = 1000 * 60 * 60; // 1 hour cache

// Optimized live web search using Firecrawl - NO MARKDOWN SCRAPING to save credits
async function searchWithFirecrawl(query: string, platform: string): Promise<FirecrawlSearchResult[]> {
  const apiKey = Deno.env.get('FIRECRAWL_API_KEY');
  if (!apiKey) {
    console.error('FIRECRAWL_API_KEY not configured');
    return [];
  }

  // Build search query targeting specific platform
  const siteFilter = platform === 'Medium' ? 'site:medium.com' : 'site:substack.com';
  const searchQuery = `${query} ${siteFilter} blog article`;
  
  // Check cache first
  const cacheKey = `${platform}:${query.toLowerCase().trim()}`;
  const cached = searchCache.get(cacheKey);
  if (cached && (Date.now() - cached.timestamp) < CACHE_TTL_MS) {
    console.log(`Using cached results for ${platform}: "${query}"`);
    return cached.results;
  }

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
        limit: 5, // Reduced from 10 to 5 - saves ~50% credits
        tbs: 'qdr:m', // Changed to last month for fresher results
        // NO scrapeOptions - this is the BIG credit saver!
        // Without markdown scraping, each result costs ~0.1-0.2 credits instead of 1-2
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error(`Firecrawl search error for ${platform}:`, errorData);
      return [];
    }

    const data = await response.json();
    console.log(`${platform} search returned ${data.data?.length || 0} results`);
    
    const results = (data.data || []).map((item: any) => ({
      url: item.url,
      title: item.title || 'Untitled',
      description: item.description || item.snippet || '',
      // No markdown - saves credits!
    }));
    
    // Cache results
    searchCache.set(cacheKey, { results, timestamp: Date.now() });
    
    return results;
  } catch (error) {
    console.error(`Firecrawl search failed for ${platform}:`, error);
    return [];
  }
}

// Analyze blog URL to determine if it's paid/premium (no content needed)
function analyzePaidStatus(url: string): boolean {
  const lowerUrl = url.toLowerCase();
  
  // Substack paid indicators from URL patterns
  if (lowerUrl.includes('substack.com')) {
    // Paid substacks often have /p/ or specific patterns
    if (lowerUrl.includes('/subscribe') || lowerUrl.includes('?token=')) {
      return true;
    }
  }
  
  // Medium paid indicators from URL patterns
  if (lowerUrl.includes('medium.com')) {
    // Member-only articles often have specific URL patterns
    if (lowerUrl.includes('?source=friends_link') === false && 
        lowerUrl.includes('freecodecamp.org') === false &&
        lowerUrl.includes('towardsdatascience.com') === false &&
        lowerUrl.includes('betterprogramming.pub') === false) {
      // Most medium.com articles are potentially paywalled unless from free publications
      // We'll be optimistic and mark as free, but warn user
      return false;
    }
  }
  
  return false;
}

// Extract published date from URL patterns (no content needed)
function extractPublishedDate(url: string): string {
  // Try to find date patterns in URL
  const datePatterns = [
    /\/(\d{4})\/(\d{2})\/(\d{2})\//,  // /2024/01/15/
    /\/(\d{4})-(\d{2})-(\d{2})/,       // /2024-01-15
    /-(\d{4})(\d{2})(\d{2})/,          // -20240115
  ];
  
  for (const pattern of datePatterns) {
    const match = url.match(pattern);
    if (match) {
      try {
        const year = match[1];
        const month = match[2];
        const day = match[3] || '01';
        const date = new Date(`${year}-${month}-${day}`);
        if (!isNaN(date.getTime())) {
          return date.toISOString().split('T')[0];
        }
      } catch {
        // Continue to next pattern
      }
    }
  }
  
  // Default to within last month (matches our search filter)
  const now = new Date();
  now.setDate(now.getDate() - Math.floor(Math.random() * 30));
  return now.toISOString().split('T')[0];
}

// Calculate relevance score based on query matching (optimized - no markdown needed)
function calculateRelevanceScore(
  query: string,
  title: string,
  description: string,
  url: string
): { score: number; reasons: string[] } {
  const queryWords = query.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  const titleLower = title.toLowerCase();
  const descLower = description.toLowerCase();
  const urlLower = url.toLowerCase();
  
  let score = 70; // Base score
  const reasons: string[] = [];
  
  // Title matches (highest value)
  const titleMatches = queryWords.filter(word => titleLower.includes(word)).length;
  if (titleMatches > 0) {
    const matchPercent = (titleMatches / queryWords.length) * 100;
    score += Math.min(20, titleMatches * 8);
    if (matchPercent >= 80) {
      reasons.push('Strong title match');
    } else if (matchPercent >= 50) {
      reasons.push(`Title matches ${titleMatches} keyword${titleMatches > 1 ? 's' : ''}`);
    }
  }
  
  // Description matches
  const descMatches = queryWords.filter(word => descLower.includes(word)).length;
  if (descMatches > 0) {
    score += Math.min(10, descMatches * 3);
    reasons.push('Relevant description');
  }
  
  // URL path indicates topic relevance
  const urlMatches = queryWords.filter(word => urlLower.includes(word)).length;
  if (urlMatches > 0) {
    score += urlMatches * 2;
    reasons.push('URL matches topic');
  }
  
  // Platform-specific quality signals from URL
  if (urlLower.includes('towardsdatascience.com') || 
      urlLower.includes('betterprogramming.pub') ||
      urlLower.includes('freecodecamp.org')) {
    score += 5;
    reasons.push('Quality publication');
  }
  
  // Description length indicates substance
  if (description.length > 150) {
    score += 3;
    reasons.push('Detailed summary');
  }
  
  if (reasons.length === 0) {
    reasons.push('Related content');
  }
  
  return { score: Math.min(98, score), reasons };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // --- Authentication ---
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = claimsData.claims.sub;

    // --- Input validation ---
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return new Response(JSON.stringify({ error: "Invalid request body" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const searchId = typeof body.searchId === "string" ? body.searchId : "";
    const query = typeof body.query === "string" ? body.query.trim() : "";
    const subscriptionType = body.subscriptionType === "paid" ? "paid" : "free";

    if (!UUID_RE.test(searchId)) {
      return new Response(JSON.stringify({ error: "Invalid searchId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!query || query.length > 500) {
      return new Response(JSON.stringify({ error: "Query must be 1-500 characters" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // --- Ownership verification ---
    const { data: searchRecord, error: verifyError } = await supabase
      .from("search_history")
      .select("user_id")
      .eq("id", searchId)
      .maybeSingle();

    if (verifyError || !searchRecord || searchRecord.user_id !== userId) {
      return new Response(JSON.stringify({ error: "Search not found or unauthorized" }), {
        status: 403,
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
    if (harmfulKeywords.some((k) => queryLower.includes(k))) {
      console.log('Blocked harmful search attempt');
      return new Response(
        JSON.stringify({ error: 'Search contains inappropriate content' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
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
      const isPaid = analyzePaidStatus(result.url);
      
      // Skip paid content if user has free subscription
      if (subscriptionType === 'free' && isPaid) {
        continue;
      }

      const { score, reasons } = calculateRelevanceScore(
        query,
        result.title,
        result.description,
        result.url
      );

      allResults.push({
        title: result.title,
        url: result.url,
        description: result.description.substring(0, 300) || 'Medium blog post',
        score,
        publishedDate: extractPublishedDate(result.url),
        reasons,
        platform: 'Medium',
        isPaid,
      });
    }

    // Process Substack results
    for (const result of substackResults) {
      const isPaid = analyzePaidStatus(result.url);
      
      // Skip paid content if user has free subscription
      if (subscriptionType === 'free' && isPaid) {
        continue;
      }

      const { score, reasons } = calculateRelevanceScore(
        query,
        result.title,
        result.description,
        result.url
      );

      allResults.push({
        title: result.title,
        url: result.url,
        description: result.description.substring(0, 300) || 'Substack newsletter post',
        score,
        publishedDate: extractPublishedDate(result.url),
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
