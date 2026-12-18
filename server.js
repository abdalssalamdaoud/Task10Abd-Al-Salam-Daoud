require("dotenv").config();

const path = require("path");
const http = require("http");
const express = require("express");
const cors = require("cors");

const connectDB = require("./src/config/db");
const initSocket = require("./src/config/socket");
const itemRoutes = require("./src/routes/itemRoutes");
const errorHandler = require("./src/middlewares/errorHandler");

const app = express();

const server = http.createServer(app);
const io = initSocket(server);

app.set("io", io);

app.use(cors());
app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (req, res) => res.json({ ok: true }));
app.use("/api/items", itemRoutes);

app.use("/api", (req, res) => res.status(404).json({ message: "Route Not Found" }));

app.use(errorHandler);

const start = async () => {
    await connectDB();
    const PORT = process.env.PORT || 4000;
    server.listen(PORT, () => console.log(`Server is running on http://localhost:${PORT}`));
};

start().catch((err) => {
    console.log("Failed to start:", err.message);
    process.exit(1);
});
