import type { ShiplicoOptions, WebhookEvent, WebhookEventType } from '@shiplico/sdk';

import type { WebhookStore } from './webhook_store.js';

export interface ShiplicoConfig extends ShiplicoOptions {
    webhook?: {
        /** The secret that Shiplico gives with the address. Without it, every message is refused. */
        secret?: string;
        /** The path that receives the messages, or false to remove the route. The default is "/shiplico/webhook". */
        path?: string | false;
        /** Remembers the messages. The default is the memory of the process. */
        store?: WebhookStore;
    };
}

type ShiplicoEvents = {
    [Type in WebhookEventType as `shiplico:${Type}`]: Extract<WebhookEvent, { type: Type }>;
};

declare module '@adonisjs/core/types' {
    interface EventsList extends ShiplicoEvents {
        /** Any message of Shiplico. */
        'shiplico:event': WebhookEvent;
    }
}
