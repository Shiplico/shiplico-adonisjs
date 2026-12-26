/** Remembers the messages that the application already handled. */
export interface WebhookStore {
    has(id: string): boolean | Promise<boolean>;
    /** Shiplico sends a message again for almost six hours, so keep the identifier for one day. */
    add(id: string): unknown;
}

const DAY = 86_400_000;

/** Only knows the messages of its own process. */
export class MemoryWebhookStore implements WebhookStore {
    private readonly ids = new Map<string, number>();

    has(id: string): boolean {
        return (this.ids.get(id) ?? 0) > Date.now();
    }

    add(id: string): void {
        const now = Date.now();
        // A Map keeps the order of insertion, so the oldest identifiers come first.
        for (const [old, end] of this.ids) {
            if (end > now) {
                break;
            }
            this.ids.delete(old);
        }
        this.ids.set(id, now + DAY);
    }
}
