import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscription } from "@/hooks/useSubscription";
import { Check, Mic2, ArrowLeft, Loader2, Crown, Zap, Star } from "lucide-react";

const PLANS = {
  free: {
    name: "Free",
    price: "$0",
    period: "forever",
    dailyQuota: 10,
    features: [
      "10 generations per day",
      "All 6 AI voices",
      "50+ languages",
      "MP3 downloads",
    ],
    priceId: null,
    highlighted: false,
  },
  basic: {
    name: "Basic",
    price: "$9.99",
    period: "month",
    dailyQuota: 20,
    features: [
      "20 generations per day",
      "All 6 AI voices",
      "50+ languages",
      "MP3 downloads",
      "Priority support",
    ],
    priceId: "price_1RTjemQKIexyPqtY5vw6d6jP",
    highlighted: false,
  },
  pro: {
    name: "Pro",
    price: "$24.99",
    period: "month",
    dailyQuota: 50,
    features: [
      "50 generations per day",
      "All 6 AI voices",
      "50+ languages",
      "MP3 downloads",
      "Priority support",
      "Early access to new features",
    ],
    priceId: "price_1Sb8jHBxWSUyUDC7i9EzaUJj",
    highlighted: true,
  },
};

const Pricing = () => {
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const { toast } = useToast();
  const navigate = useNavigate();
  const { user, session } = useAuth();
  const { subscription, loading: subLoading, refetchSubscription } = useSubscription();

  const handleSubscribe = async (planKey: string) => {
    const plan = PLANS[planKey as keyof typeof PLANS];
    if (!plan.priceId) return;

    if (!session?.access_token) {
      toast({
        title: "Sign in required",
        description: "Please sign in to subscribe to a plan.",
        variant: "destructive",
      });
      navigate("/auth");
      return;
    }

    setLoadingPlan(planKey);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-checkout`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ priceId: plan.priceId }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to create checkout session");
      }

      window.open(data.url, "_blank");
    } catch (error) {
      console.error("Checkout error:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to start checkout",
        variant: "destructive",
      });
    } finally {
      setLoadingPlan(null);
    }
  };

  const handleManageSubscription = async () => {
    if (!session?.access_token) return;

    setLoadingPlan("manage");

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/customer-portal`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to open billing portal");
      }

      window.open(data.url, "_blank");
    } catch (error) {
      console.error("Portal error:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to open billing portal",
        variant: "destructive",
      });
    } finally {
      setLoadingPlan(null);
    }
  };

  const currentPlan = subscription?.plan || "free";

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
                  <h1 className="text-xl font-bold text-foreground">Mr.Text-to-Speech Studio</h1>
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
      <main className="container mx-auto px-4 py-12 max-w-6xl">
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold text-foreground mb-4">
            Choose Your Plan
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Unlock more daily generations and premium features with our subscription plans.
          </p>
        </div>

        {/* Current Subscription Status */}
        {subscription && subscription.subscribed && (
          <div className="bg-primary/10 border border-primary/20 rounded-xl p-6 mb-8 text-center">
            <div className="flex items-center justify-center gap-2 mb-2">
              <Crown className="w-5 h-5 text-primary" />
              <span className="font-semibold text-foreground">
                You're on the {subscription.plan.charAt(0).toUpperCase() + subscription.plan.slice(1)} plan
              </span>
            </div>
            {subscription.subscriptionEnd && (
              <p className="text-sm text-muted-foreground mb-4">
                Renews on {new Date(subscription.subscriptionEnd).toLocaleDateString()}
              </p>
            )}
            <Button
              variant="outline"
              onClick={handleManageSubscription}
              disabled={loadingPlan === "manage"}
            >
              {loadingPlan === "manage" ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : null}
              Manage Subscription
            </Button>
          </div>
        )}

        {/* Pricing Cards */}
        <div className="grid md:grid-cols-3 gap-6">
          {Object.entries(PLANS).map(([key, plan]) => {
            const isCurrentPlan = currentPlan === key;
            const isUpgrade = 
              (currentPlan === "free" && key !== "free") ||
              (currentPlan === "basic" && key === "pro");

            return (
              <div
                key={key}
                className={`relative bg-card rounded-xl p-6 border transition-all ${
                  plan.highlighted
                    ? "border-primary shadow-xl shadow-primary/10 scale-105"
                    : "border-border/50"
                } ${isCurrentPlan ? "ring-2 ring-primary" : ""}`}
              >
                {plan.highlighted && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="bg-primary text-primary-foreground text-xs font-semibold px-3 py-1 rounded-full flex items-center gap-1">
                      <Star className="w-3 h-3" /> Most Popular
                    </span>
                  </div>
                )}

                {isCurrentPlan && (
                  <div className="absolute -top-3 right-4">
                    <span className="bg-secondary text-secondary-foreground text-xs font-semibold px-3 py-1 rounded-full">
                      Current Plan
                    </span>
                  </div>
                )}

                <div className="text-center mb-6">
                  <h3 className="text-2xl font-bold text-foreground mb-2">{plan.name}</h3>
                  <div className="flex items-baseline justify-center gap-1">
                    <span className="text-4xl font-bold text-foreground">{plan.price}</span>
                    <span className="text-muted-foreground">/{plan.period}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-center gap-1 text-primary">
                    <Zap className="w-4 h-4" />
                    <span className="font-semibold">{plan.dailyQuota} generations/day</span>
                  </div>
                </div>

                <ul className="space-y-3 mb-6">
                  {plan.features.map((feature, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <Check className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                      <span className="text-foreground">{feature}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  className="w-full"
                  variant={plan.highlighted ? "studio" : isCurrentPlan ? "secondary" : "outline"}
                  disabled={isCurrentPlan || loadingPlan === key || !plan.priceId}
                  onClick={() => handleSubscribe(key)}
                >
                  {loadingPlan === key ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : isCurrentPlan ? (
                    "Current Plan"
                  ) : isUpgrade ? (
                    "Upgrade"
                  ) : plan.priceId ? (
                    "Subscribe"
                  ) : (
                    "Free Forever"
                  )}
                </Button>
              </div>
            );
          })}
        </div>

        {/* FAQ or Additional Info */}
        <div className="mt-16 text-center">
          <p className="text-muted-foreground">
            All plans include access to all 6 AI voices and 50+ languages.
            <br />
            Cancel anytime. Questions?{" "}
            <a href="mailto:support@example.com" className="text-primary hover:underline">
              Contact us
            </a>
          </p>
        </div>
      </main>
    </div>
  );
};

export default Pricing;
