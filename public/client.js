const socket = io();

const joinBox = document.getElementById("joinBox");
const gameBox = document.getElementById("gameBox");
const nameInput = document.getElementById("nameInput");
const roomInput = document.getElementById("roomInput");
const joinBtn = document.getElementById("joinBtn");
const roomText = document.getElementById("roomText");
const youText = document.getElementById("youText");
const playersBox = document.getElementById("playersBox");
const statusText = document.getElementById("statusText");
const board = document.getElementById("board");
const messageBox = document.getElementById("messageBox");
const newRoundBtn = document.getElementById("newRoundBtn");

let mySymbol = null;

function setMessage(text) {
  messageBox.textContent = text;
}

function joinRoom() {
  const name = nameInput.value.trim();
  const roomCode = roomInput.value.trim().toUpperCase();

  if (!name || !roomCode) {
    alert("กรุณาใส่ชื่อและรหัสห้อง");
    return;
  }

  socket.emit("joinRoom", { name, roomCode });
}

joinBtn.addEventListener("click", joinRoom);

nameInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") joinRoom();
});

roomInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") joinRoom();
});

newRoundBtn.addEventListener("click", () => {
  socket.emit("newRound");
});

function renderBoard(room) {
  board.innerHTML = "";

  room.board.forEach((value, index) => {
    const button = document.createElement("button");
    button.className = "cell";
    button.textContent = value || "";
    button.dataset.index = index;

    if (room.winningLine.includes(index)) {
      button.classList.add("win");
    }

    button.addEventListener("click", () => {
      socket.emit("makeMove", index);
    });

    board.appendChild(button);
  });
}

function renderPlayers(room) {
  playersBox.innerHTML = "";

  room.players.forEach((player) => {
    const div = document.createElement("div");
    div.className = "player";
    div.innerHTML = `
      <strong>${player.name}</strong><br>
      ตัว: ${player.symbol}<br>
      คะแนน: ${room.scores[player.symbol]}
    `;
    playersBox.appendChild(div);
  });

  if (room.players.length === 1) {
    const div = document.createElement("div");
    div.className = "player";
    div.innerHTML = `
      <strong>รอผู้เล่นอีกคน</strong><br>
      ส่งลิงก์เว็บและรหัสห้องให้เพื่อน
    `;
    playersBox.appendChild(div);
  }
}

function renderStatus(room) {
  if (room.players.length < 2) {
    statusText.textContent = "รอผู้เล่นอีกคน...";
    return;
  }

  if (room.winner === "DRAW") {
    statusText.textContent = "เสมอ!";
    return;
  }

  if (room.winner) {
    statusText.textContent = `${room.winner} ชนะรอบนี้!`;
    return;
  }

  if (room.turn === mySymbol) {
    statusText.textContent = `ตาคุณ (${mySymbol})`;
  } else {
    statusText.textContent = `รออีกฝ่าย (${room.turn})`;
  }
}

socket.on("joined", ({ roomCode, symbol }) => {
  mySymbol = symbol;
  joinBox.classList.add("hidden");
  gameBox.classList.remove("hidden");
  roomText.textContent = roomCode;
  youText.textContent = `คุณคือ: ${symbol}`;
  setMessage("เข้าห้องแล้ว");
});

socket.on("roomUpdate", (room) => {
  renderPlayers(room);
  renderBoard(room);
  renderStatus(room);
});

socket.on("message", (text) => {
  setMessage(text);
});

socket.on("errorMessage", (text) => {
  alert(text);
});

socket.on("connect", () => {
  console.log("Connected to server:", socket.id);
});

socket.on("disconnect", () => {
  setMessage("หลุดจากเซิร์ฟเวอร์ ลองรีเฟรชหน้าเว็บ");
});