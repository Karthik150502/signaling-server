import http from "http";
import { WebSocketServer } from "ws";
import { ClientHandler } from "./lib/clientHandler";
import { verifySupabaseJWT } from "./utils/auth";
import type { UserProfile } from "./types/auth";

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

    const searchParams = req.url ? new URLSearchParams(req.url.split("?")[1]) : null;
    const token = searchParams?.get("token");
    let user: UserProfile | null = null;
    try {
        if (!token) {
            throw new Error("token undefined.")
        }
        const decoded = verifySupabaseJWT(token);
        if (!decoded) {
            throw new Error("token unable verify")
        }
        user = {
            name: decoded.user_metadata?.full_name,
            email: decoded.user_metadata?.email,
            emailVerified: decoded.user_metadata?.email_verified,
            id: decoded.sub?.toString(),
            avatar_url: decoded.user_metadata?.avatar_url
        }
        if (!user) {
            throw new Error("user not defined")
        }
    } catch (e) {
        console.log({ e })
        ws.send(JSON.stringify({ type: "error-restart-server", cause: "unauthorized" }));
        ws.close();
        return;
    }

    const clientId = user.id

    if (!clientId) {
        console.warn("Client connected without a clientId");
        ws.send(JSON.stringify({ type: "error-restart-server", cause: "Missing clientId" }));
        ws.close();
        return;
    }

    ws.on("message", (message) => {
        try {
            const data = JSON.parse(message.toString())
            console.log("Received message:", data.type, "from client:", clientId)

            switch (data.type) {
                case "join-room":
                    ClientHandler.handleJoinRoom(clientId, data.roomId, data.videoEnabled, data.audioEnabled, ws)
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