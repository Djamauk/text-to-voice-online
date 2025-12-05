import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscription } from "@/hooks/useSubscription";
import { useQuota } from "@/hooks/useQuota";
import { Button } from "@/components/ui/button";
import {
  Mic2,
  ArrowLeft,
  Loader2,
  BarChart3,
  Calendar,
  Zap,
  TrendingUp,
  FileText,
  Clock,
} from "lucide-react";

interface UsageRecord {
  usage_date: string;
  generation_count: number;
  characters_used: number;
}

interface UsageStats {
  totalGenerations: number;
  totalCharacters: number;
  averagePerDay: number;
  mostActiveDay: string;
  last7Days: UsageRecord[];
  last30Days: UsageRecord[];
}

const Analytics = () => {
  const { user } = useAuth();
  const { subscription } = useSubscription();
  const { quota } = useQuota();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<UsageStats | null>(null);

  useEffect(() => {
    const fetchAnalytics = async () => {
      if (!user) return;

      try {
        // Fetch all usage records for the user
        const { data, error } = await supabase
          .from("tts_usage")
          .select("usage_date, generation_count, characters_used")
          .eq("user_id", user.id)
          .order("usage_date", { ascending: false })
          .limit(30);

        if (error) throw error;

        const records = (data || []) as UsageRecord[];

        // Calculate stats
        const totalGenerations = records.reduce((sum, r) => sum + r.generation_count, 0);
        const totalCharacters = records.reduce((sum, r) => sum + r.characters_used, 0);
        const averagePerDay = records.length > 0 ? Math.round(totalGenerations / records.length) : 0;

        // Find most active day
        const mostActive = records.reduce(
          (max, r) => (r.generation_count > max.generation_count ? r : max),
          { usage_date: "N/A", generation_count: 0, characters_used: 0 }
        );

        // Get last 7 days
        const last7Days = records.slice(0, 7);
        const last30Days = records;

        setStats({
          totalGenerations,
          totalCharacters,
          averagePerDay,
          mostActiveDay: mostActive.usage_date !== "N/A" 
            ? new Date(mostActive.usage_date).toLocaleDateString("en-US", { weekday: "long" })
            : "N/A",
          last7Days,
          last30Days,
        });
      } catch (error) {
        console.error("Error fetching analytics:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, [user]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-subtle flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-subtle">
      {/* Header */}
      <header className="border-b border-border/50 backdrop-blur-sm bg-card/30">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Link to="/" className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-gradient-primary flex items-center justify-center shadow-glow">
                  <Mic2 className="w-5 h-5 text-primary-foreground" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-foreground">Usage Analytics</h1>
                </div>
              </Link>
            </div>
            <Link to="/">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Studio
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8 max-w-6xl">
        {/* Current Status Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {/* Today's Usage */}
          <div className="bg-card rounded-xl p-6 border border-border/50">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Zap className="w-5 h-5 text-primary" />
              </div>
              <span className="text-sm text-muted-foreground">Today's Usage</span>
            </div>
            <div className="text-3xl font-bold text-foreground">
              {quota ? `${quota.used}/${quota.quota}` : "0/0"}
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              {quota ? `${quota.remaining} remaining` : "Loading..."}
            </p>
          </div>

          {/* Current Plan */}
          <div className="bg-card rounded-xl p-6 border border-border/50">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-primary" />
              </div>
              <span className="text-sm text-muted-foreground">Current Plan</span>
            </div>
            <div className="text-3xl font-bold text-foreground capitalize">
              {subscription?.plan || "Free"}
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              {subscription?.dailyQuota || 10} daily limit
            </p>
          </div>

          {/* Total Generations */}
          <div className="bg-card rounded-xl p-6 border border-border/50">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-primary" />
              </div>
              <span className="text-sm text-muted-foreground">All Time</span>
            </div>
            <div className="text-3xl font-bold text-foreground">
              {stats?.totalGenerations || 0}
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              total generations
            </p>
          </div>

          {/* Characters Processed */}
          <div className="bg-card rounded-xl p-6 border border-border/50">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <FileText className="w-5 h-5 text-primary" />
              </div>
              <span className="text-sm text-muted-foreground">Characters</span>
            </div>
            <div className="text-3xl font-bold text-foreground">
              {stats?.totalCharacters?.toLocaleString() || 0}
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              total processed
            </p>
          </div>
        </div>

        {/* Usage Insights */}
        <div className="grid lg:grid-cols-2 gap-6 mb-8">
          {/* Average & Peak Usage */}
          <div className="bg-card rounded-xl p-6 border border-border/50">
            <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5 text-primary" />
              Usage Insights
            </h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center p-3 bg-secondary/30 rounded-lg">
                <span className="text-muted-foreground">Average per day</span>
                <span className="font-semibold text-foreground">
                  {stats?.averagePerDay || 0} generations
                </span>
              </div>
              <div className="flex justify-between items-center p-3 bg-secondary/30 rounded-lg">
                <span className="text-muted-foreground">Most active day</span>
                <span className="font-semibold text-foreground">
                  {stats?.mostActiveDay || "N/A"}
                </span>
              </div>
              <div className="flex justify-between items-center p-3 bg-secondary/30 rounded-lg">
                <span className="text-muted-foreground">Avg characters/generation</span>
                <span className="font-semibold text-foreground">
                  {stats && stats.totalGenerations > 0
                    ? Math.round(stats.totalCharacters / stats.totalGenerations)
                    : 0}
                </span>
              </div>
            </div>
          </div>

          {/* Upgrade CTA */}
          {subscription && !subscription.subscribed && (
            <div className="bg-gradient-to-br from-primary/20 to-primary/5 rounded-xl p-6 border border-primary/20">
              <h3 className="text-lg font-semibold text-foreground mb-2">
                Unlock More Generations
              </h3>
              <p className="text-muted-foreground mb-4">
                You're on the Free plan with {subscription.dailyQuota} daily generations. 
                Upgrade to get up to 50 generations per day!
              </p>
              <Link to="/pricing">
                <Button variant="studio">
                  View Plans
                </Button>
              </Link>
            </div>
          )}

          {subscription?.subscribed && (
            <div className="bg-card rounded-xl p-6 border border-border/50">
              <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary" />
                Subscription Details
              </h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center p-3 bg-secondary/30 rounded-lg">
                  <span className="text-muted-foreground">Plan</span>
                  <span className="font-semibold text-foreground capitalize">
                    {subscription.plan}
                  </span>
                </div>
                <div className="flex justify-between items-center p-3 bg-secondary/30 rounded-lg">
                  <span className="text-muted-foreground">Daily Limit</span>
                  <span className="font-semibold text-foreground">
                    {subscription.dailyQuota} generations
                  </span>
                </div>
                {subscription.subscriptionEnd && (
                  <div className="flex justify-between items-center p-3 bg-secondary/30 rounded-lg">
                    <span className="text-muted-foreground">Renews</span>
                    <span className="font-semibold text-foreground">
                      {new Date(subscription.subscriptionEnd).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="bg-card rounded-xl p-6 border border-border/50">
          <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-primary" />
            Recent Activity (Last 7 Days)
          </h3>
          
          {stats?.last7Days && stats.last7Days.length > 0 ? (
            <div className="space-y-3">
              {stats.last7Days.map((record) => (
                <div
                  key={record.usage_date}
                  className="flex justify-between items-center p-4 bg-secondary/30 rounded-lg"
                >
                  <div>
                    <p className="font-medium text-foreground">
                      {new Date(record.usage_date).toLocaleDateString("en-US", {
                        weekday: "long",
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {record.characters_used.toLocaleString()} characters
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-foreground">
                      {record.generation_count}
                    </p>
                    <p className="text-sm text-muted-foreground">generations</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-muted-foreground">No usage data yet. Start generating speech!</p>
              <Link to="/" className="mt-4 inline-block">
                <Button variant="outline">Go to Studio</Button>
              </Link>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default Analytics;
