import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Home() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const handleSearch = (e) => {
    e.preventDefault();
    if (query.trim()) {
      navigate(`/search?q=${encodeURIComponent(query.trim())}`);
    }
  };

  const handleTrendingClick = (term) => {
    navigate(`/search?q=${encodeURIComponent(term)}`);
  };

  return (
    <>
      <main className="flex-grow flex flex-col justify-center items-center w-full px-6 max-w-7xl mx-auto h-full mt-32">
        <div className="mb-12 text-center">
          <h1 className="font-headline text-6xl md:text-8xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500 tracking-tighter drop-shadow-lg">DevIndex</h1>
        </div>
        <form className="w-full max-w-[800px] relative group" onSubmit={handleSearch}>
          <div className="relative flex items-center w-full h-20 md:h-24 rounded-full bg-white/10 backdrop-blur-md border border-white/20 shadow-[0_0_30px_rgba(0,180,255,0.2)] group-hover:shadow-[0_0_40px_rgba(0,180,255,0.3)] transition-all duration-300 overflow-hidden focus-within:border-cyan-400 focus-within:ring-4 focus-within:ring-cyan-500/30 focus-within:bg-white/15">
            <div className="flex items-center justify-center pl-8 pr-4 text-cyan-400">
              <span className="material-symbols-outlined text-4xl" data-icon="search">search</span>
            </div>
            <input 
              className="flex-grow h-full bg-transparent border-none text-xl md:text-2xl font-body text-white placeholder:text-blue-200/60 focus:ring-0 focus:outline-none" 
              placeholder="Search developer docs, guides, and more..." 
              type="text" 
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="flex items-center justify-center pr-8 pl-4">
              <span className="font-label text-base font-bold text-white/90 px-5 py-3 rounded-full bg-white/10 border border-white/20 shadow-inner backdrop-blur-sm">
                CMD+K
              </span>
            </div>
          </div>
          <div className="flex justify-center flex-wrap gap-4 mt-10">
            <span className="font-body text-base font-medium text-blue-200 mr-2 flex items-center">Trending:</span>
            <button onClick={() => handleTrendingClick('React 19')} className="px-5 py-2.5 rounded-full bg-white/5 backdrop-blur-sm text-cyan-300 font-label text-base font-bold hover:bg-cyan-500/20 hover:text-cyan-100 hover:scale-105 transform transition-all border border-cyan-500/30 shadow-sm hover:shadow-[0_0_15px_rgba(34,211,238,0.4)]" type="button">React 19</button>
            <button onClick={() => handleTrendingClick('Tailwind v4')} className="px-5 py-2.5 rounded-full bg-white/5 backdrop-blur-sm text-blue-300 font-label text-base font-bold hover:bg-blue-500/20 hover:text-blue-100 hover:scale-105 transform transition-all border border-blue-500/30 shadow-sm hover:shadow-[0_0_15px_rgba(59,130,246,0.4)]" type="button">Tailwind v4</button>
            <button onClick={() => handleTrendingClick('Next.js App Router')} className="px-5 py-2.5 rounded-full bg-white/5 backdrop-blur-sm text-teal-300 font-label text-base font-bold hover:bg-teal-500/20 hover:text-teal-100 hover:scale-105 transform transition-all border border-teal-500/30 shadow-sm hover:shadow-[0_0_15px_rgba(20,184,166,0.4)]" type="button">Next.js App Router</button>
          </div>
        </form>
      </main>
      <footer className="fixed bottom-0 w-full flex flex-col md:flex-row justify-between items-center px-6 py-6 border-t border-white/10 bg-black/20 backdrop-blur-md opacity-70 hover:opacity-100 transition-opacity">
        <div className="mb-4 md:mb-0">
          <span className="font-headline font-bold text-white">DevIndex</span>
          <span className="font-body text-sm text-blue-200/70 ml-2">© 2024 DevIndex Inc.</span>
        </div>
        <nav className="flex gap-6">
          <a className="font-body text-sm font-medium text-blue-200/80 hover:text-cyan-400 transition-colors" href="#">Privacy</a>
          <a className="font-body text-sm font-medium text-blue-200/80 hover:text-cyan-400 transition-colors" href="#">Terms</a>
          <a className="font-body text-sm font-medium text-blue-200/80 hover:text-cyan-400 transition-colors" href="#">GitHub</a>
          <a className="font-body text-sm font-medium text-blue-200/80 hover:text-cyan-400 transition-colors" href="#">Status</a>
        </nav>
      </footer>
    </>
  );
}
