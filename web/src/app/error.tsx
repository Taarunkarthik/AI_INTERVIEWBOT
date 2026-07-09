export default function GlobalError({ error }: { error: Error }) {
  console.error(error);
  return (
    <html lang="en">
      <body className="flex items-center justify-center min-h-screen bg-gray-900 text-white">
        <div className="text-center">
          <h1 className="text-4xl font-bold mb-4">Something went wrong</h1>
          <p className="mb-2">{error.message}</p>
          <p className="text-sm text-gray-400">Please try refreshing the page.</p>
        </div>
      </body>
    </html>
  );
}
