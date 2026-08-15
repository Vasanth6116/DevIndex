import { useState } from "react";
import "./App.css";

const API_URL = "http://localhost:5000/search";

function App() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSearch(e) {
    e.preventDefault();

    if (!query.trim()) return;

    setSearched(true);
    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}?q=${encodeURIComponent(query)}`
      );

      const data = await response.json();

      setResults(data.results || []);
    } catch (error) {
      console.error(error);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={searched ? "app results-page" : "app"}>
      <h1>DevIndex</h1>

      <form onSubmit={handleSearch} className="search-form">
        <input
          type="text"
          placeholder="Search DevIndex..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <button type="submit">Search</button>
      </form>

      {loading && <p>Searching...</p>}

      {!loading && searched && results.length === 0 && (
        <p>No results found.</p>
      )}

      {!loading && results.length > 0 && (
        <div className="results">
          {results.map((result) => (
            <div className="result" key={result.id}>
              <a
                href={result.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {result.title}
              </a>

              <div className="url">{result.url}</div>

              <p>{result.snippet}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;