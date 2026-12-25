import Container from "@/components/shared/Container";
import SavedList from "@/components/shared/SavedList";

export const metadata = {
  title: "Saved posts",
  description: "Posts you saved to read later on SriKode.",
  alternates: { canonical: "/saved" },
  // Each reader's own list, kept in their browser: nothing here for search engines
  robots: { index: false, follow: true },
};

export default function SavedPage() {
  return (
    <section className="py-8 sm:py-12">
      <Container>
        <div className="mx-auto max-w-3xl">
          <div className="mb-6 flex items-center gap-3">
            <span className="h-5 w-1 rounded-full bg-sk-primary" />
            <h1 className="text-lg font-bold uppercase tracking-widest text-sk-text">Saved posts</h1>
          </div>
          <SavedList />
        </div>
      </Container>
    </section>
  );
}
