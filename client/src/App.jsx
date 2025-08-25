import React, { useState, useCallback, useEffect, useRef, useReducer } from 'react';
import { useDropzone } from 'react-dropzone';

// --- Custom CSS for advanced animations and effects ---
const GlobalStyles = () => (
  <style>{`
    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes fadeInUp {
      from { opacity: 0; transform: translateY(20px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .animate-fade-in { animation: fadeIn 0.6s ease-out forwards; }
    .animate-fade-in-up { animation: fadeInUp 0.6s ease-out forwards; }

    .glassmorphism {
      background: rgba(15, 15, 25, 0.5);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid rgba(255, 255, 255, 0.1);
      box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.37);
    }
    .line-clamp-4 {
      overflow: hidden;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 4;
    }
    @keyframes text-gradient {
        to { background-position: 200% center; }
    }
    .glowing-border {
        position: relative;
        overflow: hidden;
    }
    .glowing-border::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        border-radius: inherit;
        padding: 1px;
        background: linear-gradient(120deg, rgba(0, 255, 255, 0), rgba(0, 255, 255, 0.5), rgba(0, 255, 255, 0));
        background-size: 200% 100%;
        background-position: 150% 0;
        -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
        mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
        -webkit-mask-composite: xor;
        mask-composite: exclude;
        transition: background-position 0.3s ease-in-out;
    }
    .glowing-border:hover::before, .active-card::before {
        background-position: -50% 0;
    }
    .active-card {
        transform: translateY(-1px) scale(1.05) !important;
        box-shadow: 0 0 30px rgba(0, 255, 255, 0.6);
        border-color: rgba(0, 255, 255, 0.8);
    }
    @keyframes spin {
        to { transform: rotate(360deg); }
    }
    .loader {
        width: 24px;
        height: 24px;
        border: 2px solid rgba(255, 255, 255, 0.3);
        border-top-color: #fff;
        border-radius: 50%;
        animation: spin 1s linear infinite;
    }
     @keyframes breathing-gradient {
        0% { background-size: 200% auto; }
        50% { background-size: 250% auto; }
        100% { background-size: 200% auto; }
    }
  `}</style>
);

// --- Ripple Grid Background Component ---
const RippleGrid = ({
    gridColor = "#ffffff",
    rippleIntensity = 0.05,
    gridSize = 10,
    gridThickness = 15,
    mouseInteraction = true,
    mouseInteractionRadius = 1.2,
    opacity = 0.8,
}) => {
    const canvasRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        let width = canvas.width = window.innerWidth;
        let height = canvas.height = window.innerHeight;
        let mouse = { x: null, y: null };
        let points = [];

        class Point {
            constructor(x, y) {
                this.x = x;
                this.y = y;
                this.z = 0;
                this.baseZ = 0;
                this.targetZ = 0;
                this.vz = 0;
            }

            update() {
                this.vz += (this.targetZ - this.z) * 0.1;
                this.vz *= 0.9;
                this.z += this.vz;

                if (mouseInteraction && mouse.x !== null) {
                    const dx = this.x - mouse.x;
                    const dy = this.y - mouse.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    const maxDist = gridSize * mouseInteractionRadius;
                    if (dist < maxDist) {
                        const ripple = Math.sin((dist / maxDist) * Math.PI) * rippleIntensity;
                        this.targetZ = ripple * 100;
                    } else {
                        this.targetZ = this.baseZ;
                    }
                } else {
                    this.targetZ = this.baseZ;
                }
            }
        }

        function init() {
            points = [];
            for (let y = 0; y <= height / gridSize + 1; y++) {
                let row = [];
                for (let x = 0; x <= width / gridSize + 1; x++) {
                    row.push(new Point(x * gridSize, y * gridSize));
                }
                points.push(row);
            }
        }

        function animate() {
            ctx.clearRect(0, 0, width, height);
            ctx.strokeStyle = gridColor;
            ctx.lineWidth = gridThickness / 10;
            ctx.globalAlpha = opacity;

            for (let y = 0; y < points.length - 1; y++) {
                for (let x = 0; x < points[y].length - 1; x++) {
                    points[y][x].update();
                    const p1 = points[y][x];
                    const p2 = points[y][x + 1];
                    const p3 = points[y + 1][x];
                    
                    ctx.beginPath();
                    ctx.moveTo(p1.x + p1.z, p1.y + p1.z);
                    ctx.lineTo(p2.x + p2.z, p2.y + p2.z);
                    ctx.lineTo(p3.x + p3.z, p3.y + p3.z);
                    ctx.stroke();
                }
            }
            requestAnimationFrame(animate);
        }

        const handleMouseMove = (e) => {
            mouse.x = e.clientX;
            mouse.y = e.clientY;
        };

        const handleMouseLeave = () => {
            mouse.x = null;
            mouse.y = null;
        };

        const handleResize = () => {
            width = canvas.width = window.innerWidth;
            height = canvas.height = window.innerHeight;
            init();
        };

        init();
        animate();
        if (mouseInteraction) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseleave', handleMouseLeave);
        }
        window.addEventListener('resize', handleResize);

        return () => {
            if (mouseInteraction) {
                window.removeEventListener('mousemove', handleMouseMove);
                window.removeEventListener('mouseleave', handleMouseLeave);
            }
            window.removeEventListener('resize', handleResize);
        };
    }, [gridColor, rippleIntensity, gridSize, gridThickness, mouseInteraction, mouseInteractionRadius, opacity]);

    return <canvas ref={canvasRef} style={{ position: 'absolute', top: 0, left: 0, zIndex: -1, width: '100%', height: '100%' }} />;
};


// --- Helper Components (Icons) ---
const UploadCloudIcon = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
    <path d="M12 12v9" />
    <path d="m16 16-4-4-4 4" />
  </svg>
);

const SearchIcon = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </svg>
);

const FileIcon = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
    <polyline points="14 2 14 8 20 8" />
  </svg>
);

const XIcon = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </svg>
);

const ChevronDownIcon = (props) => (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m6 9 6 6 6-6"/>
    </svg>
);

// --- Main UI Components ---

const Uploader = ({ files, setFiles, disabled }) => {
  const onDrop = useCallback((acceptedFiles) => {
    setFiles(prevFiles => {
        const newFiles = acceptedFiles.filter(file => !prevFiles.some(f => f.path === file.path));
        return [...prevFiles, ...newFiles];
    });
  }, [setFiles]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ onDrop, disabled });

  return (
    <div className="w-full max-w-3xl mx-auto animate-fade-in-up" style={{ animationDelay: '300ms' }}>
      <div
        {...getRootProps()}
        className={`relative flex flex-col items-center justify-center w-full p-8 rounded-xl transition-all duration-300 glassmorphism glowing-border
        ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}
        ${isDragActive ? 'scale-105 shadow-lg shadow-cyan-500/20' : ''}`}
      >
        <input {...getInputProps()} />
        <div className="transform transition-transform duration-300 group-hover:scale-110">
            <UploadCloudIcon className={`w-12 h-12 text-gray-400 mb-4 transition-colors duration-300 ${isDragActive ? 'text-cyan-400' : ''}`} />
        </div>
        <p className="text-lg font-semibold text-gray-200">
          {isDragActive ? "Drop the files here..." : "Drag & drop files, or click to select"}
        </p>
        <p className="text-sm text-gray-500">Supports text, images, and PDFs</p>
      </div>
      {files.length > 0 && (
        <div className="mt-6 animate-fade-in">
          <h3 className="text-lg font-medium text-white mb-3">Uploaded Files:</h3>
          <ul className="space-y-2">
            {files.map((file, index) => (
              <li key={file.path} className="flex items-center justify-between glassmorphism p-3 rounded-lg animate-fade-in-up" style={{ animationDelay: `${index * 50}ms` }}>
                <div className="flex items-center space-x-3 overflow-hidden">
                  <FileIcon className="w-5 h-5 text-cyan-400 flex-shrink-0" />
                  <span className="text-gray-300 truncate">{file.name}</span>
                </div>
                <button onClick={() => removeFile(file.path)} disabled={disabled} className="text-gray-500 hover:text-red-500 transition-colors disabled:opacity-50 flex-shrink-0 ml-4">
                  <XIcon className="w-5 h-5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

const SearchBar = ({ searchQuery, setSearchQuery, handleSearch, handleClear, status }) => {
  const isLoading = status !== 'idle' && status !== 'error';
  const canSearch = searchQuery.trim().length > 0 && !isLoading;

  return (
    <div className="w-full max-w-3xl mx-auto mt-8 animate-fade-in-up" style={{ animationDelay: '400ms' }}>
      <form onSubmit={(e) => { e.preventDefault(); if(canSearch) handleSearch(); }} className="relative flex items-center gap-2">
        <div className="relative w-full">
            <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Ask a question about your documents..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              disabled={isLoading}
              className="w-full pl-12 pr-32 py-3 glassmorphism rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-all duration-300 disabled:opacity-50"
            />
            <button 
              type="submit" 
              disabled={!canSearch}
              className="absolute right-2 top-1/2 -translate-y-1/2 px-4 py-2 bg-cyan-600 text-white rounded-md font-semibold hover:bg-cyan-700 disabled:bg-gray-600 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105"
            >
              {isLoading ? <div className="loader"></div> : 'Search'}
            </button>
        </div>
        <button 
          type="button" 
          onClick={handleClear}
          disabled={isLoading}
          className="px-4 py-3 glassmorphism text-white rounded-md font-semibold hover:bg-gray-700/50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          Clear
        </button>
      </form>
    </div>
  );
};

const LoadingState = ({ text }) => (
    <div className="flex flex-col items-center justify-center mt-12 text-gray-400 animate-fade-in">
        <div className="loader mb-4"></div>
        <p>{text}</p>
    </div>
);

const SummaryDisplay = ({ summary, status }) => {
    if (status === 'summarizing') {
        return <LoadingState text="Generating summary..." />;
    }
    if (!summary) return null;
    return (
        <div className="w-full max-w-4xl mx-auto mt-12 animate-fade-in-up">
            <h2 className="text-2xl font-bold text-white mb-4">AI Summary</h2>
            <div className="glassmorphism rounded-lg p-6 text-gray-300 leading-relaxed whitespace-pre-wrap shadow-lg glowing-border">
                {summary}
            </div>
        </div>
    );
};

const ResultsDisplay = ({ results, status, error, activeIndex, expandedIndex, setExpandedIndex }) => {
  if (status === 'searching' || status === 'uploading') {
    return <LoadingState text="Searching for relevant documents..." />;
  }
  if (status === 'error') {
    return <div className="text-center mt-12 text-red-400 bg-red-900/30 p-4 rounded-lg max-w-3xl mx-auto animate-fade-in">{error}</div>;
  }
  if (results.length === 0 && status === 'idle') {
    return null;
  }
  if (results.length === 0 && status !== 'idle') {
    return <div className="text-center mt-12 text-gray-500 animate-fade-in">No relevant documents found.</div>;
  }
  return (
    <div className="w-full mx-auto mt-12">
      <h2 className="text-2xl font-bold text-white mb-6 animate-fade-in">Retrieved Documents</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {results.map((result, index) => {
            const isExpanded = index === expandedIndex;
            return (
              <div 
                key={index} 
                onClick={() => setExpandedIndex(isExpanded ? -1 : index)}
                className={`glassmorphism rounded-lg overflow-hidden transition-all duration-300 transform hover:-translate-y-1 animate-fade-in-up glowing-border cursor-pointer ${index === activeIndex ? 'active-card' : ''}`} 
                style={{ animationDelay: `${index * 100}ms` }}
              >
                {result.type === 'image' && (
                  <img src={result.url} alt={result.source} className="w-full h-48 object-cover bg-gray-900" />
                )}
                <div className="p-4">
                  <p className={`text-gray-300 text-sm transition-all duration-300 break-words ${isExpanded ? '' : 'line-clamp-4'}`}>{isExpanded ? result.fullContent : result.content}</p>
                  <div className="flex justify-between items-center mt-4">
                    <p className="text-xs text-gray-500 truncate">Source: {result.source}</p>
                    <ChevronDownIcon className={`w-5 h-5 text-gray-400 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} />
                  </div>
                </div>
              </div>
            )
        })}
      </div>
    </div>
  );
};

const Footer = () => (
    <footer className="text-center mt-16 py-6 animate-fade-in-up" style={{ animationDelay: '500ms' }}>
        <p className="text-sm text-gray-500">
            Built by <span className="font-semibold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500">TEAM BSIOTR ⚡</span>
        </p>
    </footer>
);

const initialState = {
    status: 'idle', // 'idle', 'uploading', 'searching', 'summarizing', 'error'
    results: [],
    summary: '',
    error: null,
};

function reducer(state, action) {
    switch (action.type) {
        case 'SEARCH_START':
            return { ...initialState, status: 'uploading' };
        case 'UPLOAD_COMPLETE':
            return { ...state, status: 'searching' };
        case 'SEARCH_SUCCESS':
            return { ...state, results: action.payload };
        case 'SUMMARIZE_START':
            return { ...state, status: 'summarizing' };
        case 'SUMMARIZE_SUCCESS':
            return { ...state, status: 'idle', summary: action.payload };
        case 'SEARCH_COMPLETE':
            return { ...state, status: 'idle' };
        case 'ERROR':
            return { ...state, status: 'error', error: action.payload };
        case 'CLEAR':
            return initialState;
        default:
            throw new Error();
    }
}

function App() {
  const [files, setFiles] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [state, dispatch] = useReducer(reducer, initialState);
  const [initialLoad, setInitialLoad] = useState(true);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [expandedIndex, setExpandedIndex] = useState(-1);

  useEffect(() => {
    const timer = setTimeout(() => setInitialLoad(false), 100);
    return () => clearTimeout(timer);
  }, []);
  
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (state.results.length === 0) return;
      if (e.key === 'ArrowRight') {
        setActiveIndex((prevIndex) => (prevIndex + 1) % state.results.length);
      } else if (e.key === 'ArrowLeft') {
        setActiveIndex((prevIndex) => (prevIndex - 1 + state.results.length) % state.results.length);
      } else if (e.key === 'Enter' && activeIndex !== -1) {
        setExpandedIndex(prev => prev === activeIndex ? -1 : activeIndex);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [state.results, activeIndex]);

  const API_URL = 'http://localhost:3001';

  const handleSearch = async () => {
    dispatch({ type: 'SEARCH_START' });
    setActiveIndex(-1);
    setExpandedIndex(-1);

    try {
      if (files.length > 0) {
        const formData = new FormData();
        files.forEach(file => formData.append('files', file));
        const uploadResponse = await fetch(`${API_URL}/api/upload`, { method: 'POST', body: formData });
        if (!uploadResponse.ok) throw new Error('File upload failed.');
        await uploadResponse.json();
      }
      dispatch({ type: 'UPLOAD_COMPLETE' });

      const searchResponse = await fetch(`${API_URL}/api/search?query=${encodeURIComponent(searchQuery)}`);
      if (!searchResponse.ok) throw new Error('Search request failed.');
      const searchData = await searchResponse.json();
      dispatch({ type: 'SEARCH_SUCCESS', payload: searchData });

      if (searchData.length > 0) {
        dispatch({ type: 'SUMMARIZE_START' });
        const context = searchData.map(r => r.fullContent).join('\n\n---\n\n');
        const summaryResponse = await fetch(`${API_URL}/api/summarize`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ context, query: searchQuery }),
        });
        if (!summaryResponse.ok) {
            const errorData = await summaryResponse.json();
            throw new Error(errorData.message || 'Summarization failed.');
        }
        const summaryData = await summaryResponse.json();
        dispatch({ type: 'SUMMARIZE_SUCCESS', payload: summaryData.summary });
      } else {
        dispatch({ type: 'SEARCH_COMPLETE' });
      }
    } catch (err) {
      dispatch({ type: 'ERROR', payload: err.message || 'An unexpected error occurred.' });
    }
  };

  const handleClear = () => {
    setFiles([]);
    setSearchQuery("");
    dispatch({ type: 'CLEAR' });
    setActiveIndex(-1);
    setExpandedIndex(-1);
  };

  return (
    <>
      <GlobalStyles />
      <div className="relative min-h-screen bg-black text-white font-sans overflow-hidden">
        <RippleGrid
            gridColor="#00ffff"
            rippleIntensity={0.03}
            gridSize={20}
            gridThickness={0.5}
            mouseInteraction={true}
            mouseInteractionRadius={1.5}
            opacity={0.5}
        />
        <div className="relative z-10 p-4 sm:p-6 lg:p-8">
            <div className="w-full max-w-screen-2xl mx-auto">
              <header className={`text-center mb-12 transition-all duration-500 ${initialLoad ? 'opacity-0 translate-y-[-10px]' : 'opacity-100 translate-y-0'}`}>
                <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500 bg-[200%_auto] animate-fade-in" style={{ animation: 'text-gradient 3s linear infinite, breathing-gradient 6s ease-in-out infinite, fadeIn 0.6s ease-out forwards', animationDelay: '100ms' }}>
                  Multi-Modal AI Search Agent
                </h1>
                <p className="mt-4 text-lg text-gray-400 max-w-2xl mx-auto animate-fade-in" style={{ animationDelay: '200ms' }}>
                  Upload documents and images, then ask a question to search across all content.
                </p>
              </header>

              <main>
                <Uploader files={files} setFiles={setFiles} disabled={state.status !== 'idle'} />
                <SearchBar 
                  searchQuery={searchQuery} 
                  setSearchQuery={setSearchQuery} 
                  handleSearch={handleSearch}
                  handleClear={handleClear}
                  status={state.status}
                />
                <SummaryDisplay summary={state.summary} status={state.status} />
                <ResultsDisplay 
                    results={state.results} 
                    status={state.status} 
                    error={state.error} 
                    activeIndex={activeIndex}
                    expandedIndex={expandedIndex}
                    setExpandedIndex={setExpandedIndex}
                />
              </main>
              <Footer />
            </div>
        </div>
      </div>
    </>
  );
}

export default App;
