import Layout from "../components/Layout";

export default function AboutPage() {
  return (
    <Layout>
      <h1 className="text-3xl font-bold mb-4">About MovieRate</h1>
      <p>
        MovieRate is a platform inspired by IMDb and TMDB where users can rate and review their favorite films.
        It’s built with Next.js, Prisma, and PostgreSQL.
      </p>
    </Layout>
  );
}