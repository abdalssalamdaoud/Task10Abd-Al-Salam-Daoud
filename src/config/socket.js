const { Server } = require("socket.io");

const initSocket = (server) => {
    const io = new Server(server, { cors: { origin: "*" } });

    const online = new Map();

    const broadcastOnline = () => {
        io.emit("online_users", { count: online.size, users: [...online.values()] });
    };

    io.on("connection", (socket) => {
        const name = String(socket.handshake.auth?.name || "زائر").trim().slice(0, 30) || "زائر";

        online.set(socket.id, name);
        broadcastOnline();

        socket.on("chat_message", (text, ack) => {
            const reply = typeof ack === "function" ? ack : () => {};
            const message = typeof text === "string" ? text.trim() : "";

            if (!message || message.length > 300) return reply({ ok: false, error: "الرسالة من 1 إلى 300 حرف" });

            io.emit("chat_message", { from: socket.id, user: name, text: message, at: new Date() });
            reply({ ok: true });
        });

        socket.on("disconnect", () => {
            online.delete(socket.id);
            broadcastOnline();
        });
    });

    return io;
};

module.exports = initSocket;
