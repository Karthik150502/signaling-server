import WebSocket from "ws";

export class ClientHandler {

    private static clients: Map<string, WebSocket> = new Map<string, WebSocket>();
    private static rooms: Map<string, Set<string>> = new Map<string, Set<string>>();

    public static addClient(clientId: string, ws: WebSocket) {
        if (this.clients.has(clientId)) {
            return
        }
        this.clients.set(clientId, ws);
    }

    public static handleJoinRoom(clientId: string, roomId: string, videoEnabled: boolean, audioEnabled: boolean) {
        console.log(`Client ${clientId} joining room ${roomId}`)

        // Remove client from any existing room
        for (const [room, roomClients] of this.rooms.entries()) {
            if (roomClients.has(clientId)) {
                roomClients.delete(clientId)
                if (roomClients.size === 0) {
                    this.rooms.delete(room)
                }
            }
        }

        // Add client to new room
        if (!this.rooms.has(roomId)) {
            this.rooms.set(roomId, new Set())
        }

        const roomClients = this.rooms.get(roomId)!
        const existingClients = Array.from(roomClients)
        roomClients.add(clientId)

        const ws = this.clients.get(clientId)
        if (ws) {
            if (existingClients.length > 0) {
                ws.send(
                    JSON.stringify({
                        type: "existing-participants",
                        participants: existingClients,
                    }),
                )

                for (const existingClientId of existingClients) {
                    const existingWs = this.clients.get(existingClientId)
                    if (existingWs && existingWs.readyState === WebSocket.OPEN) {
                        existingWs.send(
                            JSON.stringify({
                                type: "new-participant",
                                participantId: clientId,
                                videoEnabled,
                                audioEnabled
                            }),
                        )
                    }
                }
            }

            ws.send(
                JSON.stringify({
                    type: "room-joined",
                    roomId: roomId,
                    participantCount: roomClients.size,
                    participants: Array.from(roomClients),
                }),
            )
            console.log(`Room ${roomId} now has ${roomClients.size} participants`)
        }
    }

    public static handleOffer(clientId: string, data: any) {

        console.log(`Relaying offer from ${clientId} to ${data.targetId}`);

        const targetWs = this.clients.get(data.targetId)
        if (targetWs && targetWs.readyState === WebSocket.OPEN) {
            targetWs.send(
                JSON.stringify({
                    type: "offer",
                    offer: data.offer,
                    fromId: clientId,
                }),
            )
        }
    }


    public static handleAnswer(clientId: string, data: any) {
        console.log(`Relaying answer from ${clientId} to ${data.targetId}`)

        const targetWs = this.clients.get(data.targetId)
        if (targetWs && targetWs.readyState === WebSocket.OPEN) {
            targetWs.send(
                JSON.stringify({
                    type: "answer",
                    answer: data.answer,
                    fromId: clientId,
                }),
            )
        }
    }


    public static handleIceCandidate(clientId: string, data: any) {
        console.log(`Relaying ICE candidate from ${clientId} to ${data.targetId}`)

        const targetWs = this.clients.get(data.targetId)
        if (targetWs && targetWs.readyState === WebSocket.OPEN) {
            targetWs.send(
                JSON.stringify({
                    type: "ice-candidate",
                    candidate: data.candidate,
                    fromId: clientId,
                }),
            )
        }
    }


    public static toggleAudio(clientId: string, roomId: string, value: boolean) {
        console.log(`Toggling audio track from ${clientId} to ${roomId}`)
        for (const [roomId, roomClients] of this.rooms.entries()) {
            for (const remainingClientId of roomClients) {
                const ws = this.clients.get(remainingClientId)
                if (ws && ws.readyState === WebSocket.OPEN && remainingClientId !== clientId) {
                    ws.send(
                        JSON.stringify({
                            type: "participant-audio-toggle",
                            participantId: clientId,
                            value
                        }),
                    )
                }
            }
        }
    }

    public static toggleVideo(clientId: string, roomId: string, value: boolean) {
        console.log(`Toggling video track from ${clientId} to ${roomId}`)
        for (const [roomId, roomClients] of this.rooms.entries()) {
            for (const remainingClientId of roomClients) {
                const ws = this.clients.get(remainingClientId)
                if (ws && ws.readyState === WebSocket.OPEN && remainingClientId !== clientId) {
                    ws.send(
                        JSON.stringify({
                            type: "participant-video-toggle",
                            participantId: clientId,
                            value
                        }),
                    )
                }
            }
        }
    }

    public static handleClientDisconnect(clientId: string) {
        // Remove client from all rooms and notify peers
        for (const [roomId, roomClients] of this.rooms.entries()) {
            if (roomClients.has(clientId)) {
                roomClients.delete(clientId)

                for (const remainingClientId of roomClients) {
                    const ws = this.clients.get(remainingClientId)
                    if (ws && ws.readyState === WebSocket.OPEN) {
                        ws.send(
                            JSON.stringify({
                                type: "participant-left",
                                participantId: clientId,
                                remainingParticipants: Array.from(roomClients),
                            }),
                        )
                    }
                }

                // Clean up empty rooms
                if (roomClients.size === 0) {
                    this.rooms.delete(roomId)
                }
            }
        }

        // Remove client from clients map
        this.clients.delete(clientId)
    }
}