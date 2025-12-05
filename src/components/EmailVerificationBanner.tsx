import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Mail, Loader2, CheckCircle } from "lucide-react";

interface EmailVerificationBannerProps {
  email: string;
}

const EmailVerificationBanner = ({ email }: EmailVerificationBannerProps) => {
  const [isSending, setIsSending] = useState(false);
  const [sent, setSent] = useState(false);
  const { toast } = useToast();

  const handleResendVerification = async () => {
    setIsSending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
        },
      });

      if (error) throw error;

      setSent(true);
      toast({
        title: "Verification email sent",
        description: "Please check your inbox and click the verification link.",
      });
    } catch (error) {
      toast({
        title: "Failed to send email",
        description: error instanceof Error ? error.message : "Please try again later.",
        variant: "destructive",
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-subtle flex flex-col items-center justify-center px-4">
      <div className="bg-card rounded-xl p-8 shadow-lg border border-border/50 max-w-md w-full text-center">
        <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
          <Mail className="w-8 h-8 text-primary" />
        </div>
        
        <h2 className="text-2xl font-bold text-foreground mb-2">
          Verify Your Email
        </h2>
        
        <p className="text-muted-foreground mb-6">
          We've sent a verification link to <strong className="text-foreground">{email}</strong>. 
          Please check your inbox and click the link to activate your account.
        </p>

        <div className="space-y-4">
          {sent ? (
            <div className="flex items-center justify-center gap-2 text-primary">
              <CheckCircle className="w-5 h-5" />
              <span>Email sent! Check your inbox.</span>
            </div>
          ) : (
            <Button
              onClick={handleResendVerification}
              variant="outline"
              disabled={isSending}
              className="w-full"
            >
              {isSending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Sending...
                </>
              ) : (
                "Resend Verification Email"
              )}
            </Button>
          )}

          <p className="text-sm text-muted-foreground">
            Didn't receive the email? Check your spam folder or click the button above to resend.
          </p>
        </div>
      </div>
    </div>
  );
};

export default EmailVerificationBanner;
