import React, { useState, useEffect, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { nanoid } from 'nanoid';
import { motion, AnimatePresence } from 'motion/react';
import { Share2, RefreshCw, Trophy, Users, Copy, Check, X, Circle } from 'lucide-react';

type PlayerSymbol = 'X' | 'O' | null;

interface GameState {
  board: PlayerSymbol[];
  playerSymbol: PlayerSymbol;
  isMyTurn: boolean;
  playersCount: number;
  winner: PlayerSymbol;
  isDraw: boolean;
}

export default function App() {
  const [roomId, setRoomId] = useState<string | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [gameState, setGameState] = useState<GameState>({
    board: Array(9).fill(null),
    playerSymbol: null,
    isMyTurn: false,
    playersCount: 0,
    winner: null,
    isDraw: false,
  });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('room');
    if (id) {
      setRoomId(id);
    }
  }, []);

  useEffect(() => {
    if (roomId) {
      const newSocket = io();
      setSocket(newSocket);

      newSocket.emit('join-room', roomId);

      newSocket.on('init-state', (state) => {
        setGameState(prev => ({ ...prev, ...state }));
      });

      newSocket.on('player-joined', ({ count }) => {
        setGameState(prev => ({ ...prev, playersCount: count }));
      });

      newSocket.on('update-state', (data) => {
        setGameState(prev => ({
          ...prev,
          board: data.board,
          isMyTurn: data.players[data.turn] === newSocket.id,
          winner: data.winner,
          isDraw: data.isDraw,
          playersCount: data.players.length
        }));
      });

      return () => {
        newSocket.disconnect();
      };
    }
  }, [roomId]);

  const createGame = () => {
    const id = nanoid(10);
    window.history.pushState({}, '', `?room=${id}`);
    setRoomId(id);
  };

  const makeMove = (index: number) => {
    if (socket && roomId && gameState.isMyTurn && !gameState.board[index] && !gameState.winner && !gameState.isDraw) {
      socket.emit('make-move', { roomId, index });
    }
  };

  const resetGame = () => {
    if (socket && roomId) {
      socket.emit('reset-game', roomId);
    }
  };

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!roomId) {
    return (
      <div className="min-h-screen bg-[#0f172a] text-white flex flex-col items-center justify-center p-4 font-sans">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full text-center space-y-8"
        >
          <div className="space-y-2">
            <h1 className="text-6xl font-black tracking-tighter bg-gradient-to-br from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
              TIC TAC TOE
            </h1>
            <p className="text-slate-400 font-medium">Juega en línea con tus amigos al instante.</p>
          </div>

          <div className="grid grid-cols-3 gap-2 max-w-[200px] mx-auto opacity-20">
            {Array(9).fill(null).map((_, i) => (
              <div key={i} className="aspect-square border-2 border-slate-700 rounded-lg" />
            ))}
          </div>

          <button
            onClick={createGame}
            className="w-full py-4 px-8 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-2xl transition-all transform hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 group"
          >
            Crear Nueva Partida
            <Share2 className="w-5 h-5 group-hover:rotate-12 transition-transform" />
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f172a] text-white flex flex-col items-center justify-center p-4 font-sans">
      <div className="max-w-md w-full space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between bg-slate-800/50 p-4 rounded-2xl border border-slate-700/50 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/20 rounded-xl">
              <Users className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Jugadores</p>
              <p className="font-mono text-lg">{gameState.playersCount}/2</p>
            </div>
          </div>
          
          <button
            onClick={copyLink}
            className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-xl transition-colors text-sm font-medium"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copiado!' : 'Invitar'}
          </button>
        </div>

        {/* Status */}
        <div className="text-center space-y-2">
          <AnimatePresence mode="wait">
            {gameState.winner ? (
              <motion.div
                key="winner"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center gap-2"
              >
                <div className="p-3 bg-yellow-500/20 rounded-full">
                  <Trophy className="w-8 h-8 text-yellow-500" />
                </div>
                <h2 className="text-3xl font-black text-yellow-500 uppercase tracking-tight">
                  ¡{gameState.winner} ha ganado!
                </h2>
              </motion.div>
            ) : gameState.isDraw ? (
              <motion.h2
                key="draw"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-3xl font-black text-slate-400 uppercase tracking-tight"
              >
                ¡Empate!
              </motion.h2>
            ) : (
              <motion.div
                key="turn"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-1"
              >
                <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">
                  {gameState.playersCount < 2 ? 'Esperando oponente...' : 'En curso'}
                </p>
                <h2 className={`text-2xl font-black uppercase tracking-tight ${gameState.isMyTurn ? 'text-indigo-400' : 'text-slate-400'}`}>
                  {gameState.playersCount < 2 ? '---' : (gameState.isMyTurn ? 'Tu turno' : 'Turno del rival')}
                </h2>
                <p className="text-sm text-slate-500 font-medium italic">
                  Eres el jugador <span className="text-indigo-400 font-bold not-italic">{gameState.playerSymbol}</span>
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Board */}
        <div className="grid grid-cols-3 gap-3 bg-slate-800/30 p-3 rounded-[2rem] border border-slate-700/30 shadow-2xl">
          {gameState.board.map((cell, i) => (
            <button
              key={i}
              onClick={() => makeMove(i)}
              disabled={!gameState.isMyTurn || !!cell || !!gameState.winner || !!gameState.isDraw || gameState.playersCount < 2}
              className={`
                aspect-square rounded-2xl flex items-center justify-center text-5xl transition-all duration-200
                ${!cell && gameState.isMyTurn && gameState.playersCount === 2 ? 'hover:bg-slate-700/50 cursor-pointer' : 'cursor-default'}
                ${cell ? 'bg-slate-800/80 shadow-inner' : 'bg-slate-900/40'}
                border border-slate-700/50
              `}
            >
              <AnimatePresence>
                {cell === 'X' && (
                  <motion.div
                    initial={{ scale: 0, rotate: -45 }}
                    animate={{ scale: 1, rotate: 0 }}
                    exit={{ scale: 0 }}
                  >
                    <X className="w-12 h-12 text-indigo-400 stroke-[3]" />
                  </motion.div>
                )}
                {cell === 'O' && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                  >
                    <Circle className="w-10 h-10 text-cyan-400 stroke-[3]" />
                  </motion.div>
                )}
              </AnimatePresence>
            </button>
          ))}
        </div>

        {/* Actions */}
        {(gameState.winner || gameState.isDraw) && (
          <motion.button
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            onClick={resetGame}
            className="w-full py-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-2xl transition-all flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-5 h-5" />
            Reiniciar Partida
          </motion.button>
        )}

        <div className="pt-4 text-center">
          <button 
            onClick={() => {
              window.history.pushState({}, '', window.location.pathname);
              setRoomId(null);
            }}
            className="text-slate-500 hover:text-slate-400 text-sm font-medium transition-colors"
          >
            Volver al inicio
          </button>
        </div>
      </div>
    </div>
  );
}
