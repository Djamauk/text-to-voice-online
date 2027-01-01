import { Link } from "react-router-dom";

const SiteFooter = () => (
  <footer className="border-t border-border/50 py-8 text-sm text-muted-foreground">
    <div className="container mx-auto px-4 flex flex-wrap gap-x-6 gap-y-2 justify-center">
      <span>© {new Date().getFullYear()} Enatingal Ltd</span>
      <Link to="/pricing" className="hover:text-foreground">Pricing</Link>
      <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
      <Link to="/terms" className="hover:text-foreground">Terms</Link>
      <a href="mailto:saiddirie@enatingal.com" className="hover:text-foreground">Contact</a>
    </div>
  </footer>
);

export default SiteFooter;
