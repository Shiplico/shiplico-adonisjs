import app from '@adonisjs/core/services/app';
import { DeliveryModeCache, Shiplico } from '@shiplico/sdk';

let shiplico: Shiplico;
let deliveryModes: DeliveryModeCache;

await app.booted(async () => {
    shiplico = await app.container.make(Shiplico);
    deliveryModes = await app.container.make(DeliveryModeCache);
});

export { shiplico as default, deliveryModes };
