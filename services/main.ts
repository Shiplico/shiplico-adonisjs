import app from '@adonisjs/core/services/app';
import { Shiplico } from '@shiplico/sdk';

let shiplico: Shiplico;

await app.booted(async () => {
    shiplico = await app.container.make(Shiplico);
});

export { shiplico as default };
