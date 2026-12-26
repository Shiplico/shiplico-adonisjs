import { createHmac } from 'node:crypto';
import { type Server, createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { IgnitorFactory } from '@adonisjs/core/factories';
import type { ApplicationService } from '@adonisjs/core/types';
import { DeliveryModeCache, Shiplico } from '@shiplico/sdk';
import { afterEach, expect, test, vi } from 'vitest';

import { type ShiplicoConfig, defineConfig } from '../index.js';

const SECRET = 'whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw';

let app: ApplicationService;
let http: Server;

afterEach(async () => {
    http.close();
    await app.terminate();
});

async function start(config: ShiplicoConfig = {}) {
    const ignitor = new IgnitorFactory()
        .withCoreConfig()
        .withCoreProviders()
        .merge({
            config: {
                shiplico: defineConfig({ apiKey: 'shiplico_test', webhook: { secret: SECRET }, ...config }),
            },
            rcFileContents: { providers: [() => import('../providers/shiplico_provider.js')] },
        })
        .create(new URL('./', import.meta.url), { importer: (path) => import(path) });
    app = ignitor.createApp('web');
    await app.init();
    await app.boot();
    await app.start(async () => {});

    const server = await app.container.make('server');
    server.use([() => import('@adonisjs/core/bodyparser_middleware')]);
    await server.boot();
    http = createServer(server.handle.bind(server));
    await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve));

    return app.container.make('emitter');
}

async function receive({ id = 'msg_1', type = 'label.created', secret = SECRET } = {}) {
    const body = JSON.stringify({
        type,
        timestamp: '2026-12-25T09:30:00+00:00',
        data: { trackingNumber: '6A123' },
    });
    const time = Math.floor(Date.now() / 1000);
    const key = Buffer.from(secret.slice(6), 'base64');
    const response = await fetch(
        `http://127.0.0.1:${(http.address() as AddressInfo).port}/shiplico/webhook`,
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Webhook-Id': id,
                'Webhook-Timestamp': `${time}`,
                'Webhook-Signature': `v1,${createHmac('sha256', key).update(`${id}.${time}.${body}`).digest('base64')}`,
            },
            body,
        },
    );

    return response.status;
}

test('the container gives the client', async () => {
    const send = vi.fn<typeof fetch>(async () => Response.json({ member: [], totalItems: 0 }));
    await start({ fetch: send });

    await (await app.container.make(Shiplico)).orders.list();

    expect(String(send.mock.calls[0]![0])).toMatch(/\/orders$/);
    expect((await import('../services/main.js')).default).toBe(await app.container.make(Shiplico));
});

test('a message reaches the listeners once', async () => {
    const emitter = await start();
    const calls: string[] = [];
    emitter.on('shiplico:event', (event) => void calls.push(`any ${event.type}`));
    emitter.on('shiplico:label.created', (event) => void calls.push(`label ${event.data.trackingNumber}`));

    expect(await receive()).toBe(204);
    expect(await receive()).toBe(204);
    expect(calls).toEqual(['any label.created', 'label 6A123']);

    await receive({ id: 'msg_2' });
    expect(calls).toHaveLength(4);
});

test('a message refreshes the delivery modes', async () => {
    const send = vi.fn<typeof fetch>(async () => Response.json({ member: [], totalItems: 0 }));
    await start({ fetch: send });
    const modes = await app.container.make(DeliveryModeCache);

    await modes.list();
    await modes.list();
    expect(send).toHaveBeenCalledTimes(1);

    expect(await receive({ type: 'delivery_modes.updated' })).toBe(204);
    expect(send).toHaveBeenCalledTimes(2);
});

test('a message comes back after a failure', async () => {
    const emitter = await start();
    let calls = 0;
    emitter.on('shiplico:label.created', async () => {
        if (++calls === 1) {
            throw new Error('The listener fails.');
        }
    });

    expect(await receive()).toBe(500);
    expect(await receive()).toBe(204);
    expect(calls).toBe(2);
});

test('a bad signature is refused', async () => {
    const emitter = await start();
    const listener = vi.fn();
    emitter.on('shiplico:event', listener);

    expect(await receive({ secret: 'whsec_c2VjcmV0' })).toBe(401);
    expect(listener).not.toHaveBeenCalled();
});

test('the route can be removed', async () => {
    await start({ webhook: { path: false } });

    expect(await receive()).toBe(404);
});
