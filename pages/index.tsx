import Layout from "../components/Layout";

export default function HomePage() {
  return (
    <Layout>
      <div className="text-center">
        <h1 className="text-4xl font-bold mb-4">Welcome to MovieRate 🎥</h1>
        <p className="text-gray-600 max-w-2xl mx-auto">
          Discover, review, and rate your favorite movies. Built for movie lovers like you!
        </p>
      </div>
    </Layout>
  );
}