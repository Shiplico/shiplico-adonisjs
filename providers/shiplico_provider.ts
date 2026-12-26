import type { ApplicationService } from '@adonisjs/core/types';
import { DeliveryModeCache, Shiplico } from '@shiplico/sdk';

import type { ShiplicoConfig } from '../src/types.js';
import { WebhookHandler } from '../src/webhook_handler.js';

export default class ShiplicoProvider {
    constructor(protected app: ApplicationService) {}

    register(): void {
        this.app.container.singleton(Shiplico, () => {
            const { webhook, ...options } = this.config();

            return new Shiplico(options);
        });
        this.app.container.singleton(
            DeliveryModeCache,
            async (resolver) => new DeliveryModeCache(await resolver.make(Shiplico)),
        );
    }

    async boot(): Promise<void> {
        const { secret = '', path = '/shiplico/webhook', store } = this.config().webhook ?? {};
        if (path === false) {
            return;
        }

        const router = await this.app.container.make('router');
        const handler = new WebhookHandler(
            await this.app.container.make('emitter'),
            () => this.app.container.make(DeliveryModeCache),
            secret,
            store,
        );
        router.post(path, (context) => handler.handle(context)).as('shiplico.webhook');
    }

    private config(): ShiplicoConfig {
        return this.app.config.get('shiplico', {});
    }
}
