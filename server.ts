import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
    },
  });

  const PORT = process.env.PORT || 3000;

  // Game state storage (in-memory for this demo)
  const rooms = new Map();

  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("join-room", (roomId) => {
      socket.join(roomId);
      
      if (!rooms.has(roomId)) {
        rooms.set(roomId, {
          board: Array(9).fill(null),
          players: [socket.id],
          turn: 0, // index of players array
          winner: null,
          isDraw: false
        });
      } else {
        const room = rooms.get(roomId);
        if (room.players.length < 2 && !room.players.includes(socket.id)) {
          room.players.push(socket.id);
        }
      }

      const room = rooms.get(roomId);
      const playerSymbol = room.players.indexOf(socket.id) === 0 ? "X" : "O";
      
      socket.emit("init-state", {
        board: room.board,
        playerSymbol,
        isMyTurn: room.players[room.turn] === socket.id,
        playersCount: room.players.length,
        winner: room.winner,
        isDraw: room.isDraw
      });

      io.to(roomId).emit("player-joined", {
        count: room.players.length
      });
    });

    socket.on("make-move", ({ roomId, index }) => {
      const room = rooms.get(roomId);
      if (!room) return;

      const playerIndex = room.players.indexOf(socket.id);
      if (playerIndex !== room.turn || room.board[index] || room.winner || room.isDraw) return;

      const symbol = playerIndex === 0 ? "X" : "O";
      room.board[index] = symbol;
      
      // Check winner
      const winPatterns = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
        [0, 3, 6], [1, 4, 7], [2, 5, 8], // cols
        [0, 4, 8], [2, 4, 6]             // diags
      ];

      for (const pattern of winPatterns) {
        const [a, b, c] = pattern;
        if (room.board[a] && room.board[a] === room.board[b] && room.board[a] === room.board[c]) {
          room.winner = room.board[a];
          break;
        }
      }

      if (!room.winner && !room.board.includes(null)) {
        room.isDraw = true;
      }

      room.turn = (room.turn + 1) % 2;

      io.to(roomId).emit("update-state", {
        board: room.board,
        turn: room.turn,
        players: room.players,
        winner: room.winner,
        isDraw: room.isDraw
      });
    });

    socket.on("reset-game", (roomId) => {
      const room = rooms.get(roomId);
      if (!room) return;
      
      room.board = Array(9).fill(null);
      room.turn = 0;
      room.winner = null;
      room.isDraw = false;

      io.to(roomId).emit("update-state", {
        board: room.board,
        turn: room.turn,
        players: room.players,
        winner: room.winner,
        isDraw: room.isDraw
      });
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
      // Optional: Handle player leaving room
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
