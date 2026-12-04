
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const fs = require("fs");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, "board-data.json");

let boards = {};
const processedOperations = new Set();
const roomUsers = new Map();

function loadBoards() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      boards = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    }
  } catch (error) {
    console.error("Could not load board data:", error);
    boards = {};
  }
}

function saveBoards() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(boards, null, 2));
  } catch (error) {
    console.error("Could not save board data:", error);
  }
}

function getBoard(room) {
  if (!boards[room]) boards[room] = [];
  return boards[room];
}

app.use(express.static(__dirname));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

io.on("connection", socket => {
  let currentRoom = null;
  let currentUserId = null;

  socket.on("room:join", data => {
    if (!data || typeof data.room !== "string") return;

    currentRoom = data.room.slice(0, 100);
    currentUserId = String(data.userId || "").slice(0, 100);

    socket.join(currentRoom);

    if (!roomUsers.has(currentRoom)) {
      roomUsers.set(currentRoom, new Map());
    }

    const users = roomUsers.get(currentRoom);
    users.set(socket.id, {
      userId: currentUserId,
      userName: String(data.userName || "Member").slice(0, 40)
    });

    socket.emit("board:state", getBoard(currentRoom));

    io.to(currentRoom).emit("users:count", users.size);
  });

  socket.on("board:operation", operation => {
    if (!currentRoom || !operation) return;

    if (operation.room !== currentRoom) return;

    if (
      typeof operation.operationId !== "string" ||
      processedOperations.has(operation.operationId)
    ) return;

    processedOperations.add(operation.operationId);

    // Keep the deduplication set from growing indefinitely.
    if (processedOperations.size > 10000) {
      const first = processedOperations.values().next().value;
      processedOperations.delete(first);
    }

    const board = getBoard(currentRoom);

    if (operation.type === "set" && operation.note?.id) {
      const index = board.findIndex(
        note => note.id === operation.note.id
      );

      if (index >= 0) {
        board[index] = operation.note;
      } else {
        board.push(operation.note);
      }
    }

    if (operation.type === "delete" && operation.id) {
      boards[currentRoom] = board.filter(
        note => note.id !== operation.id
      );
    }

    if (operation.type === "clear") {
      boards[currentRoom] = [];
    }

    saveBoards();

    // Send to everyone in the room, including the sender.
    io.to(currentRoom).emit("board:operation", operation);
  });

  socket.on("chat:send", data => {
    if (!currentRoom || !data) return;
    if (data.room !== currentRoom) return;

    const message = String(data.message || "").trim();
    if (!message || message.length > 500) return;

    io.to(currentRoom).emit("chat:message", {
      author: String(data.author || "Member").slice(0, 40),
      message,
      time: Date.now()
    });
  });

  socket.on("disconnect", () => {
    if (!currentRoom || !roomUsers.has(currentRoom)) return;

    const users = roomUsers.get(currentRoom);
    users.delete(socket.id);

    io.to(currentRoom).emit("users:count", users.size);

    if (users.size === 0) {
      roomUsers.delete(currentRoom);
    }
  });
});

loadBoards();

server.listen(PORT, () => {
  console.log(`SyncBoard server running at http://localhost:${PORT}`);
});
