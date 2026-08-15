import { useState, useEffect } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';

export default function Search() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [metadata, setMetadata] = useState(null);

  useEffect(() => {
    const q = searchParams.get('q');
    if (q) {
      setQuery(q);
      fetchResults(q);
    } else {
      setResults([]);
      setMetadata(null);
    }
  }, [searchParams]);

  const fetchResults = async (searchQuery) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`http://localhost:3000/api/v1/search?q=${encodeURIComponent(searchQuery)}`);
      if (!response.ok) {
        throw new Error('Failed to fetch results');
      }
      const data = await response.json();
      setResults(data.results || []);
      setMetadata({
        totalResults: data.totalResults,
        tookMs: data.tookMs,
        page: data.page,
        totalPages: data.totalPages
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (query.trim()) {
      navigate(`/search?q=${encodeURIComponent(query.trim())}`);
    }
  };

  return (
    <>
      <header className="fixed top-0 w-full z-50 bg-black/20 backdrop-blur-md border-b border-white/10">
        <div className="flex justify-between items-center px-lg py-md w-full max-w-full mx-auto">
          <div className="flex items-center gap-xl w-full max-w-[800px]">
            <Link className="font-headline-md text-headline-md font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500 flex items-center gap-2 drop-shadow-lg tracking-tight" to="/">
              <span className="material-symbols-outlined text-cyan-400" style={{ fontVariationSettings: "'FILL' 1" }}>terminal</span>
              DevIndex
            </Link>
            <form onSubmit={handleSearchSubmit} className="relative w-full max-w-xl hidden md:block group">
              <span className="material-symbols-outlined absolute left-sm top-1/2 -translate-y-1/2 text-cyan-400 pointer-events-none">search</span>
              <input 
                className="w-full bg-white/10 backdrop-blur-md border border-white/20 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/30 rounded-full pl-xl py-sm pr-sm font-body-md text-body-md text-white placeholder:text-blue-200/60 shadow-[0_0_15px_rgba(0,180,255,0.1)] group-hover:shadow-[0_0_20px_rgba(0,180,255,0.2)] outline-none transition-all duration-300" 
                placeholder="Search documentation..." 
                type="text" 
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className="absolute right-sm top-1/2 -translate-y-1/2 flex items-center gap-1 border border-white/20 rounded px-1.5 py-0.5 bg-white/10 text-white/90 font-code-md text-code-md text-[10px] backdrop-blur-sm">
                <span>⌘</span><span>K</span>
              </div>
            </form>
          </div>
          <div className="hidden md:flex items-center gap-lg">
            <nav className="flex items-center gap-md font-body-md text-body-md">
              <a className="text-cyan-400 font-bold border-b-2 border-cyan-400 pb-1" href="#">Docs</a>
              <a className="text-blue-200/80 hover:text-cyan-400 transition-colors duration-200" href="#">API</a>
              <a className="text-blue-200/80 hover:text-cyan-400 transition-colors duration-200" href="#">Community</a>
            </nav>
            <button className="bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 px-md py-sm rounded-full font-body-md text-body-md font-bold hover:bg-cyan-500/40 hover:shadow-[0_0_15px_rgba(34,211,238,0.4)] transition-all duration-300 active:scale-95">
              Sign In
            </button>
          </div>
          <button className="md:hidden text-blue-200">
            <span className="material-symbols-outlined">menu</span>
          </button>
        </div>
      </header>

      <main className="flex-grow pt-[88px] pb-xl w-full px-md md:px-lg lg:px-xl flex flex-col gap-lg mt-md">
        <form onSubmit={handleSearchSubmit} className="md:hidden relative w-full mb-sm group">
          <span className="material-symbols-outlined absolute left-sm top-1/2 -translate-y-1/2 text-cyan-400 pointer-events-none">search</span>
          <input 
            className="w-full bg-white/10 backdrop-blur-md border border-white/20 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/30 rounded-full pl-xl py-sm pr-sm font-body-md text-body-md text-white shadow-[0_0_15px_rgba(0,180,255,0.1)] outline-none" 
            type="text" 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>
        
        {loading && (
          <div className="w-full text-center py-10">
            <p className="font-body-lg text-blue-200/70 animate-pulse">Searching the dev index...</p>
          </div>
        )}

        {error && (
          <div className="w-full p-4 border border-red-500/30 rounded-xl bg-red-500/10 text-red-200">
            <p>Error: {error}</p>
          </div>
        )}

        {!loading && !error && metadata && (
          <div className="w-full">
            <p className="font-body-sm text-body-sm text-blue-200/70">
              About {metadata.totalResults} results · {metadata.tookMs} ms
            </p>
          </div>
        )}

        {!loading && !error && results.length === 0 && metadata && (
          <div className="w-full text-center py-10 border border-white/10 rounded-2xl bg-white/5 backdrop-blur-md">
            <span className="material-symbols-outlined text-6xl text-blue-200/40 mb-4 block">search_off</span>
            <h2 className="font-headline-md text-white mb-2">No results found for "{searchParams.get('q')}"</h2>
            <p className="font-body-md text-blue-200/70">Try adjusting your search or checking for typos.</p>
          </div>
        )}

        {!loading && !error && results.length > 0 && (
          <div className="w-full flex flex-col gap-md">
            {results.map((result) => (
              <article key={result.id} className="w-full flex flex-col p-lg border border-white/10 rounded-2xl bg-white/5 backdrop-blur-md hover:bg-white/10 hover:border-white/20 hover-glow transition-all duration-300 group">
                <div className="flex items-center gap-xs font-body-sm text-body-sm text-blue-200/60 mb-xs">
                  <img 
                    alt={`${result.domain} Icon`} 
                    className="w-4 h-4 rounded-full bg-white/20" 
                    src={`https://www.google.com/s2/favicons?domain=${result.domain}&sz=64`}
                    onError={(e) => { e.target.style.display = 'none' }}
                  />
                  <span>{result.domain}</span>
                  <span className="material-symbols-outlined text-[14px] text-blue-200/40">chevron_right</span>
                  <span>{result.sourceType}</span>
                </div>
                <a className="font-headline-lg-mobile md:font-headline-md text-headline-lg-mobile md:text-headline-md text-cyan-400 group-hover:text-cyan-300 drop-shadow-sm group-hover:underline w-fit mb-sm" href={result.url} target="_blank" rel="noopener noreferrer">
                  {result.title}
                </a>
                <p className="font-body-md text-body-md text-blue-100/90 max-w-full">
                  {result.snippet.length > 150 ? `${result.snippet.substring(0, 150)}...` : result.snippet}
                </p>
                <div className="mt-md flex items-center gap-sm">
                  <span className="inline-flex items-center px-xs py-0.5 rounded bg-blue-500/20 border border-blue-500/30 text-blue-200 text-label-caps font-label-caps backdrop-blur-sm">
                    {result.sourceType === 'official_docs' ? 'Official Docs' : 'Community'}
                  </span>
                  {result.score && (
                     <span className="font-code-md text-code-md text-blue-200/50">Score: {result.score.toFixed(4)}</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {!loading && !error && metadata && metadata.totalPages > 1 && (
          <div className="w-full flex justify-center items-center gap-sm mt-xl py-lg border-t border-white/10">
            <button 
              className="w-10 h-10 flex items-center justify-center rounded-full text-blue-200/50 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-50" 
              disabled={metadata.page <= 1}
            >
              <span className="material-symbols-outlined">chevron_left</span>
            </button>
            <button className="w-10 h-10 flex items-center justify-center rounded-full bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 font-body-md text-body-md font-bold shadow-[0_0_15px_rgba(34,211,238,0.2)]">
              {metadata.page}
            </button>
            <button 
              className="w-10 h-10 flex items-center justify-center rounded-full text-blue-200/70 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-50"
              disabled={metadata.page >= metadata.totalPages}
            >
              <span className="material-symbols-outlined">chevron_right</span>
            </button>
          </div>
        )}
      </main>

      <footer className="bg-black/20 backdrop-blur-md border-t border-white/10 mt-auto w-full">
        <div className="flex flex-col md:flex-row justify-between items-center px-lg py-lg w-full max-w-full mx-auto gap-md">
          <div className="font-label-caps text-label-caps text-blue-200/70">
            © 2024 DevIndex Inc.
          </div>
          <nav className="flex items-center gap-lg font-body-sm text-body-sm">
            <a className="text-blue-200/80 hover:text-cyan-400 hover:underline transition-all" href="#">About</a>
            <a className="text-blue-200/80 hover:text-cyan-400 hover:underline transition-all" href="#">Privacy</a>
            <a className="text-blue-200/80 hover:text-cyan-400 hover:underline transition-all" href="#">Terms</a>
            <a className="text-blue-200/80 hover:text-cyan-400 hover:underline transition-all" href="#">GitHub</a>
          </nav>
        </div>
      </footer>
    </>
  );
}
