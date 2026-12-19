export class PresenceRegistry {
  private readonly sessions =
    new Map<string, Set<string>>();

  join(userId: string, socketId: string) {
    let sockets = this.sessions.get(userId);

    if (!sockets) {
      sockets = new Set();

      this.sessions.set(userId, sockets);
    }

    sockets.add(socketId);
  }

  leave(userId: string, socketId: string) {
    const sockets = this.sessions.get(userId);

    if (!sockets) return;

    sockets.delete(socketId);

    if (sockets.size === 0) {
      this.sessions.delete(userId);
    }
  }

  count(): number {
    return this.sessions.size;
  }
}

export const presence = new PresenceRegistry();
