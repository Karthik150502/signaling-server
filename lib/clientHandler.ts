import WebSocket from "ws";

export class ClientHandler {

    private static rooms: Map<string, Map<string, WebSocket>> = new Map<string, Map<string, WebSocket>>();

    public static handleJoinRoom(clientId: string, roomId: string, videoEnabled: boolean, audioEnabled: boolean, ws: WebSocket) {
        console.log(`Client ${clientId} joining room ${roomId}`);

        // Remove client from any existing room
        for (const [room, roomClients] of this.rooms.entries()) {
            // Removing client from room.
            if (roomClients.has(clientId)) {
                roomClients.delete(clientId)
                // If client's previous room becomes empty, delete it from record.
                if (roomClients.size === 0) {
                    this.rooms.delete(room)
                }
            }
        }

        // Add client to new room
        if (!this.rooms.has(roomId)) {
            this.rooms.set(roomId, new Map())
        }

        const roomClients = this.rooms.get(roomId)!
        const existingClients = Array.from(roomClients.keys())
        roomClients.set(clientId, ws)
        if (ws) {
            if (existingClients.length > 0) {
                ws.send(
                    JSON.stringify({
                        type: "existing-participants",
                        participants: existingClients,
                    }),
                )

                for (const remainingParticipant of existingClients) {
                    const existingWs = roomClients.get(remainingParticipant);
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
        const roomClients = this.rooms.get(data.roomId);
        const targetWs = roomClients?.get(data.targetId)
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
        const roomClients = this.rooms.get(data.roomId);
        const targetWs = roomClients?.get(data.targetId);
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
        const roomClients = this.rooms.get(data.roomId);
        const targetWs = roomClients?.get(data.targetId)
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
        for (const [_, roomClients] of this.rooms.entries()) {
            for (const [remainingClientId, ws] of roomClients.entries()) {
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
        for (const [_, roomClients] of this.rooms.entries()) {
            for (const [remainingClientId, ws] of roomClients.entries()) {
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
                for (const [_, ws] of roomClients.entries()) {
                    if (ws && ws.readyState === WebSocket.OPEN) {
                        ws.send(
                            JSON.stringify({
                                type: "participant-left",
                                participantId: clientId,
                                remainingParticipants: Array.from(roomClients.keys()),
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
    }
}