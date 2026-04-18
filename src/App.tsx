import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, AlertTriangle, Terminal } from 'lucide-react';

const GRID_SIZE = 20;
const INITIAL_SPEED = 120;

// Dummy AI tracks (using standard CC/Public Domain examples for reliability)
const AUDIO_TRACKS = [
  { id: 1, title: 'SYS_OVERRIDE_01', artist: 'NEURAL_GHOST', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' },
  { id: 2, title: 'DATA_DECAY.wav', artist: 'NULL_POINTER', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-9.mp3' },
  { id: 3, title: 'ALGORITHM_TEAR', artist: 'AI_ANOMALY', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-16.mp3' },
];

type Point = { x: number; y: number };

export default function App() {
  const [gameState, setGameState] = useState<'IDLE' | 'PLAYING' | 'CRASHED'>('IDLE');
  const [snake, setSnake] = useState<Point[]>([{ x: 10, y: 10 }]);
  const [food, setFood] = useState<Point>({ x: 15, y: 15 });
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  
  // Directions
  const dirRef = useRef<Point>({ x: 0, y: -1 });
  const lastDirRef = useRef<Point>({ x: 0, y: -1 });

  // Audio State
  const [currentTrackIdx, setCurrentTrackIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.5);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Initialize audio
  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio(AUDIO_TRACKS[currentTrackIdx].url);
      audioRef.current.loop = false;
      audioRef.current.volume = volume;
      
      audioRef.current.addEventListener('ended', handleNextTrack);
    }
    return () => {
      audioRef.current?.removeEventListener('ended', handleNextTrack);
      audioRef.current?.pause();
    };
  }, []);

  // Handle track changes
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.src = AUDIO_TRACKS[currentTrackIdx].url;
      audioRef.current.volume = volume;
      if (isPlaying) {
        audioRef.current.play().catch(e => console.error("Audio block:", e));
      }
    }
  }, [currentTrackIdx]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [isMuted, volume]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch(e => console.error("Audio block:", e));
    }
    setIsPlaying(!isPlaying);
  };

  const handleNextTrack = useCallback(() => {
    setCurrentTrackIdx((prev) => (prev + 1) % AUDIO_TRACKS.length);
  }, []);

  const handlePrevTrack = () => {
    setCurrentTrackIdx((prev) => (prev === 0 ? AUDIO_TRACKS.length - 1 : prev - 1));
  };

  const generateFood = useCallback((currentSnake: Point[]) => {
    let newFood: Point;
    let isOccupied = true;
    while (isOccupied) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
      isOccupied = currentSnake.some((seg) => seg.x === newFood.x && seg.y === newFood.y);
    }
    return newFood!;
  }, []);

  const startGame = () => {
    setGameState('PLAYING');
    setSnake([{ x: 10, y: 10 }]);
    setScore(0);
    dirRef.current = { x: 0, y: -1 };
    lastDirRef.current = { x: 0, y: -1 };
    setFood(generateFood([{ x: 10, y: 10 }]));
  };

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'PLAYING') {
        if (e.key === 'Enter') startGame();
        return;
      }

      const { x, y } = lastDirRef.current;
      switch (e.key) {
        case 'w':
        case 'ArrowUp':
          if (y !== 1) dirRef.current = { x: 0, y: -1 };
          break;
        case 's':
        case 'ArrowDown':
          if (y !== -1) dirRef.current = { x: 0, y: 1 };
          break;
        case 'a':
        case 'ArrowLeft':
          if (x !== 1) dirRef.current = { x: -1, y: 0 };
          break;
        case 'd':
        case 'ArrowRight':
          if (x !== -1) dirRef.current = { x: 1, y: 0 };
          break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState]);

  // Game Loop
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const moveSnake = () => {
      setSnake((prevSnake) => {
        const head = prevSnake[0];
        const newHead = {
          x: head.x + dirRef.current.x,
          y: head.y + dirRef.current.y,
        };

        lastDirRef.current = dirRef.current; // Commit direction

        // Collision Check (Walls)
        if (
          newHead.x < 0 ||
          newHead.x >= GRID_SIZE ||
          newHead.y < 0 ||
          newHead.y >= GRID_SIZE
        ) {
          setGameState('CRASHED');
          setHighScore((prev) => Math.max(prev, score));
          return prevSnake;
        }

        // Collision Check (Self)
        if (prevSnake.some((seg) => seg.x === newHead.x && seg.y === newHead.y)) {
          setGameState('CRASHED');
          setHighScore((prev) => Math.max(prev, score));
          return prevSnake;
        }

        const newSnake = [newHead, ...prevSnake];

        // Food Check
        if (newHead.x === food.x && newHead.y === food.y) {
          setScore((s) => s + 10);
          setFood(generateFood(newSnake));
        } else {
          newSnake.pop();
        }

        return newSnake;
      });
    };

    const intervalId = setInterval(moveSnake, INITIAL_SPEED);
    return () => clearInterval(intervalId);
  }, [gameState, food, score, generateFood]);

  return (
    <div className="min-h-screen bg-black text-cyan-400 font-mono scanlines relative flex flex-col items-center justify-center p-4">
      {/* Glitch overlays */}
      <div className="static-overlay mix-blend-screen opacity-30"></div>
      
      {/* Header */}
      <header className="absolute top-0 left-0 w-full p-6 flex justify-between items-start border-b-2 border-magenta-500/50 tear">
        <div>
          <h1 className="text-3xl font-bold glitch uppercase tracking-widest text-shadow-glow" data-text="SERPENT_OS // v9.0.1">
            SERPENT_OS // v9.0.1
          </h1>
          <p className="text-magenta-500 mt-1 uppercase text-sm animate-pulse flex items-center gap-2">
            <Terminal size={14} /> SYS.STATUS: ONLINE
          </p>
        </div>
        <div className="text-right border border-cyan-500 p-2 bg-cyan-900/20 backdrop-blur-sm shadow-[0_0_15px_rgba(0,255,255,0.2)]">
           <div className="text-xs text-cyan-200">CYCLES_SURVIVED:</div>
           <div className="text-2xl text-magenta-400 animate-bounce">{score.toString().padStart(4, '0')}</div>
           <div className="text-xs text-cyan-600 mt-1">PEAK_CYCLES: {highScore.toString().padStart(4, '0')}</div>
        </div>
      </header>

      {/* Main Layout containing Player and Game */}
      <main className="z-10 flex flex-col lg:flex-row gap-8 mt-24 mb-16 items-center w-full max-w-6xl">
        
        {/* AUDIO CONSOLE */}
        <div className="w-full lg:w-1/3 border-2 border-magenta-500 bg-black/80 p-6 shadow-[8px_8px_0px_0px_rgba(255,0,255,0.4)] relative tear">
          <div className="absolute top-0 right-0 px-2 bg-magenta-500 text-black text-xs font-bold font-sans">
            AUDIO_CTRL
          </div>
          <AlertTriangle className="text-yellow-400 mb-4 animate-pulse opacity-50" />
          
          <div className="mb-6 space-y-1">
            <h2 className="text-xs text-cyan-600 uppercase">ACTIVE_TRACK:</h2>
            <div className="text-lg text-cyan-100 uppercase glitch" data-text={AUDIO_TRACKS[currentTrackIdx].title}>
              {AUDIO_TRACKS[currentTrackIdx].title}
            </div>
            <div className="text-sm text-magenta-400">BY {AUDIO_TRACKS[currentTrackIdx].artist}</div>
          </div>

          <div className="flex items-center gap-4 mb-6">
            <button 
              onClick={handlePrevTrack} 
              className="p-2 border border-cyan-500 hover:bg-cyan-500 hover:text-black transition-colors"
            >
              <SkipBack size={20} />
            </button>
            <button 
              onClick={togglePlay} 
              className="p-4 border-2 border-magenta-500text-magenta-500 hover:bg-magenta-500 hover:text-black transition-colors"
            >
              {isPlaying ? <Pause size={24} /> : <Play size={24} />}
            </button>
            <button 
              onClick={handleNextTrack} 
              className="p-2 border border-cyan-500 hover:bg-cyan-500 hover:text-black transition-colors"
            >
              <SkipForward size={20} />
            </button>
          </div>

          <div className="flex items-center gap-3 text-cyan-600 border-t border-cyan-900 pt-4">
            <button onClick={() => setIsMuted(!isMuted)} className="hover:text-magenta-400">
              {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <input 
              type="range" 
              min="0" max="1" step="0.01" 
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="w-full accent-magenta-500"
            />
          </div>

          {isPlaying && (
            <div className="mt-6 flex items-end gap-1 h-8 overflow-hidden">
               {[...Array(20)].map((_, i) => (
                 <div 
                   key={i} 
                   className="w-full bg-cyan-500" 
                   style={{
                     height: `${Math.random() * 100}%`,
                     animation: `flicker ${0.1 + Math.random() * 0.3}s infinite alternate`
                   }}
                 />
               ))}
            </div>
          )}
        </div>

        {/* GAME CONSOLE */}
        <div className="lg:flex-1 w-full max-w-2xl relative">
          <div className="border border-cyan-500 p-2 bg-[#020202] shadow-[0_0_30px_rgba(0,255,255,0.1)]">
            <div 
              className="relative bg-black border border-cyan-900 mx-auto"
              style={{
                width: '100%',
                aspectRatio: '1 / 1',
                maxWidth: '500px',
                display: 'grid',
                gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
                gridTemplateRows: `repeat(${GRID_SIZE}, 1fr)`,
                backgroundImage: 'linear-gradient(rgba(0,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,255,0.05) 1px, transparent 1px)',
                backgroundSize: 'calc(100% / 20) calc(100% / 20)'
              }}
            >
              {snake.map((segment, idx) => (
                <div
                  key={idx}
                  className={`border border-[#050505] ${idx === 0 ? 'bg-cyan-300 z-10' : 'bg-cyan-600 opacity-80'}`}
                  style={{
                    gridColumnStart: segment.x + 1,
                    gridRowStart: segment.y + 1,
                    boxShadow: idx === 0 ? '0 0 10px #00ffff' : 'none'
                  }}
                />
              ))}
              
              <div
                className="bg-magenta-500 animate-pulse border border-white"
                style={{
                  gridColumnStart: food.x + 1,
                  gridRowStart: food.y + 1,
                  boxShadow: '0 0 15px #ff00ff'
                }}
              />

              {gameState !== 'PLAYING' && (
                <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center z-20 tear p-6 text-center border-4 border-magenta-500/30 m-4">
                  <h2 className="text-4xl text-magenta-500 mb-2 glitch" data-text={gameState === 'IDLE' ? 'SYS_STANDBY' : 'FATAL_ERROR'}>
                    {gameState === 'IDLE' ? 'SYS_STANDBY' : 'FATAL_ERROR'}
                  </h2>
                  <p className="mb-8 text-cyan-200">
                    {gameState === 'IDLE' 
                      ? '> AWAITING INSTRUCTION TO COMMENCE PROTOCOL.' 
                      : '> ENTITY COLLISION DETECTED. CORE DUMP INITIATED.'}
                  </p>
                  <button 
                    onClick={startGame}
                    className="px-6 py-3 border-2 border-cyan-400 text-cyan-400 hover:bg-cyan-400 hover:text-black font-bold uppercase tracking-widest transition-all shadow-[0_0_15px_rgba(0,255,255,0.5)] group"
                  >
                    [ {gameState === 'IDLE' ? 'EXECUTE' : 'RESTART'} ]
                  </button>
                </div>
              )}
            </div>
          </div>
          
          <div className="mt-4 flex flex-col sm:flex-row justify-between text-xs text-cyan-700 font-sans tracking-wide">
             <span>CTRL_MAP: [W/A/S/D] OR [ARROWS]</span>
             <span>SYS_AUTH: ANONYMOUS_USER</span>
          </div>
        </div>

      </main>
    </div>
  );
}

