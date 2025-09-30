import http from "http";
import { WebSocketServer } from "ws";
import { randomUUID } from "crypto";
import { ClientHandler } from "./lib/clientHandler";

const server = http.createServer((req, res) => {
    // Add CORS headers
    res.setHeader("Access-Control-Allow-Origin", "*")
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
    res.setHeader("Access-Control-Allow-Headers", "Content-Type")

    // Handle preflight OPTIONS request
    if (req.method === "OPTIONS") {
        res.writeHead(204)
        res.end()
        return
    }

    if (req.url === "/" && req.method === "GET") {
        res.writeHead(200, { "Content-Type": "application/json" })
        res.end(JSON.stringify({ status: "ok", message: "Signaling server is running" }))
    } else {
        res.writeHead(404)
        res.end()
    }
})

// Create WebSocket server
const wss = new WebSocketServer({ server });

console.log("WebRTC Signaling Server starting...")

wss.on("connection", (ws, req) => {

    console.log("New client connected")
    const fullUrl = req.url;

    console.log({ fullUrl })

    // Generate unique client ID
    const clientId = randomUUID();
    ClientHandler.addClient(clientId, ws);

    // Send client their ID
    ws.send(
        JSON.stringify({
            type: "client-id",
            clientId: clientId,
        }),
    )

    ws.on("message", (message) => {
        try {
            const data = JSON.parse(message.toString())
            console.log("Received message:", data.type, "from client:", clientId)

            switch (data.type) {
                case "join-room":
                    ClientHandler.handleJoinRoom(clientId, data.roomId, data.videoEnabled, data.audioEnabled)
                    break

                case "offer":
                    ClientHandler.handleOffer(clientId, data)
                    break

                case "answer":
                    ClientHandler.handleAnswer(clientId, data)
                    break

                case "ice-candidate":
                    ClientHandler.handleIceCandidate(clientId, data)
                    break
                case "toggle-audio":
                    ClientHandler.toggleAudio(clientId, data.roomId, data.value)
                    break
                case "toggle-video":
                    ClientHandler.toggleVideo(clientId, data.roomId, data.value)
                    break

                default:
                    console.log("Unknown message type:", data.type)
            }
        } catch (error) {
            console.error("Error parsing message:", error)
        }
    })

    ws.on("close", () => {
        console.log("Client disconnected:", clientId)
        ClientHandler.handleClientDisconnect(clientId)
    })

    ws.on("error", (error) => {
        console.error("WebSocket error:", error)
    })
})

// Start server
const PORT = process.env.PORT || 3001
server.listen(PORT, () => {
    console.log(`WebRTC Signaling Server running on port ${PORT}`)
    console.log(`WebSocket endpoint: ws://localhost:${PORT}`)
})

// Graceful shutdown
process.on("SIGTERM", () => {
    console.log("Shutting down signaling server...")
    wss.close(() => {
        server.close(() => {
            console.log("Server closed")
            process.exit(0)
        })
    })
})