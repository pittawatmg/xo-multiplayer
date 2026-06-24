const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

app.use(express.static("public"));

const rooms = new Map();

function emptyBoard() {
  return Array(9).fill(null);
}

function createRoom(roomCode) {
  return {
    code: roomCode,
    players: [],
    board: emptyBoard(),
    turn: "X",
    winner: null,
    winningLine: [],
    scores: { X: 0, O: 0 }
  };
}

function publicRoom(room) {
  return {
    code: room.code,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      symbol: p.symbol
    })),
    board: room.board,
    turn: room.turn,
    winner: room.winner,
    winningLine: room.winningLine,
    scores: room.scores
  };
}

function checkWinner(board) {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6]
  ];

  for (const line of lines) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }

  if (board.every(Boolean)) {
    return { winner: "DRAW", line: [] };
  }

  return { winner: null, line: [] };
}

function removePlayerFromRoom(socket) {
  const roomCode = socket.data.roomCode;
  if (!roomCode) return;

  const room = rooms.get(roomCode);
  if (!room) return;

  const leavingPlayer = room.players.find((p) => p.id === socket.id);
  room.players = room.players.filter((p) => p.id !== socket.id);

  if (room.players.length === 0) {
    rooms.delete(roomCode);
    return;
  }

  room.board = emptyBoard();
  room.turn = "X";
  room.winner = null;
  room.winningLine = [];

  io.to(roomCode).emit("message", `${leavingPlayer?.name || "Player"} left the room.`);
  io.to(roomCode).emit("roomUpdate", publicRoom(room));
}

io.on("connection", (socket) => {
  socket.on("joinRoom", ({ name, roomCode }) => {
    name = String(name || "").trim().slice(0, 16);
    roomCode = String(roomCode || "").trim().toUpperCase().slice(0, 12);

    if (!name || !roomCode) {
      socket.emit("errorMessage", "Please enter name and room code.");
      return;
    }

    removePlayerFromRoom(socket);

    let room = rooms.get(roomCode);
    if (!room) {
      room = createRoom(roomCode);
      rooms.set(roomCode, room);
    }

    if (room.players.length >= 2) {
      socket.emit("errorMessage", "This room is full. Use another room code.");
      return;
    }

    const symbol = room.players.length === 0 ? "X" : "O";
    room.players.push({
      id: socket.id,
      name,
      symbol
    });

    socket.join(roomCode);
    socket.data.roomCode = roomCode;
    socket.data.symbol = symbol;
    socket.data.name = name;

    socket.emit("joined", {
      roomCode,
      symbol
    });

    io.to(roomCode).emit("roomUpdate", publicRoom(room));

    if (room.players.length === 1) {
      io.to(roomCode).emit("message", "Waiting for another player...");
    } else {
      io.to(roomCode).emit("message", "Both players joined. Game started!");
    }
  });

  socket.on("makeMove", (index) => {
    const roomCode = socket.data.roomCode;
    const symbol = socket.data.symbol;
    const room = rooms.get(roomCode);

    index = Number(index);

    if (!room) return;

    if (room.players.length < 2) {
      socket.emit("errorMessage", "Wait for another player first.");
      return;
    }

    if (room.winner) {
      socket.emit("errorMessage", "Round ended. Press New Round.");
      return;
    }

    if (symbol !== room.turn) {
      socket.emit("errorMessage", "Not your turn.");
      return;
    }

    if (!Number.isInteger(index) || index < 0 || index > 8) {
      socket.emit("errorMessage", "Invalid move.");
      return;
    }

    if (room.board[index]) {
      socket.emit("errorMessage", "This box is already taken.");
      return;
    }

    room.board[index] = symbol;

    const result = checkWinner(room.board);
    room.winner = result.winner;
    room.winningLine = result.line;

    if (room.winner === "X" || room.winner === "O") {
      room.scores[room.winner] += 1;
    }

    if (!room.winner) {
      room.turn = room.turn === "X" ? "O" : "X";
    }

    io.to(roomCode).emit("roomUpdate", publicRoom(room));
  });

  socket.on("newRound", () => {
    const roomCode = socket.data.roomCode;
    const room = rooms.get(roomCode);

    if (!room) return;

    room.board = emptyBoard();
    room.turn = "X";
    room.winner = null;
    room.winningLine = [];

    io.to(roomCode).emit("roomUpdate", publicRoom(room));
    io.to(roomCode).emit("message", "New round started.");
  });

  socket.on("disconnect", () => {
    removePlayerFromRoom(socket);
  });
});

server.listen(PORT, () => {
  console.log(`XO Multiplayer is running on port ${PORT}`);
});