import type { HttpContext } from '@adonisjs/core/http';
import type { EmitterService } from '@adonisjs/core/types';
import {
    type DeliveryModeCache,
    SignatureVerificationError,
    type WebhookEvent,
    constructEvent,
} from '@shiplico/sdk';

import { MemoryWebhookStore, type WebhookStore } from './webhook_store.js';

/** Checks a message of Shiplico, then gives it to the listeners once. */
export class WebhookHandler {
    constructor(
        private readonly emitter: EmitterService,
        private readonly modes: () => Promise<DeliveryModeCache>,
        private readonly secret: string,
        private readonly store: WebhookStore = new MemoryWebhookStore(),
    ) {}

    async handle({ request, response }: HttpContext): Promise<void> {
        let event: WebhookEvent;
        try {
            event = constructEvent(request.raw() ?? '', request.headers(), this.secret);
        } catch (error) {
            if (error instanceof SignatureVerificationError) {
                return response.unauthorized(error.message);
            }
            throw error;
        }

        if (!(await this.store.has(event.id))) {
            // Before the listeners, so they find the new modes.
            if (event.type === 'delivery_modes.updated') {
                await (await this.modes()).refresh();
            }
            await this.emitter.emit('shiplico:event', event);
            await this.emitter.emit(`shiplico:${event.type}`, event as never);
            // After the listeners: when one of them fails, the next attempt must reach it.
            await this.store.add(event.id);
        }

        response.noContent();
    }
}
