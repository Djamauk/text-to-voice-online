import { Link } from "react-router-dom";
import SiteFooter from "@/components/SiteFooter";

const LegalPage = ({ title, sections }: { title: string; sections: [string, string][] }) => (
  <div className="min-h-screen bg-gradient-subtle">
    <main className="container mx-auto px-4 py-10 max-w-2xl">
      <Link to="/" className="text-primary text-sm">← Text2Voice</Link>
      <h1 className="text-3xl font-bold text-foreground mt-4 mb-1">{title}</h1>
      <p className="text-sm text-muted-foreground mb-8">Last updated 1 January 2027</p>
      {sections.map(([heading, body]) => (
        <section key={heading} className="mb-6">
          <h2 className="text-lg font-semibold text-foreground mb-1">{heading}</h2>
          <p className="text-muted-foreground">{body}</p>
        </section>
      ))}
    </main>
    <SiteFooter />
  </div>
);

export default LegalPage;
