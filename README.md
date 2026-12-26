# Shiplico for AdonisJS

[![CI](https://github.com/Shiplico/shiplico-adonisjs/actions/workflows/ci.yml/badge.svg)](https://github.com/Shiplico/shiplico-adonisjs/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/Shiplico/shiplico-adonisjs)](LICENSE)

This package gives the client of the [Shiplico TypeScript SDK](https://github.com/Shiplico/shiplico-sdk-typescript) to an AdonisJS application. It covers the two parts of a delivery:

- **At the checkout**: your buyers see the carriers of the shop, with the delay and the price for their address.
- **After the payment**: Shiplico gets the order, checks the address and makes the label.

The package also receives the webhooks of Shiplico and turns them into events.

The API cannot create a label: a person confirms each batch in Shiplico.

## Requirements

- AdonisJS 7
- Node.js 24 or later
- A Shiplico plan that includes the API: Pro, Business or Scale

## Installation

```bash
npm install @shiplico/adonisjs @shiplico/sdk
node ace configure @shiplico/adonisjs
```

The second command creates `config/shiplico.ts`, adds the provider and declares the variables.

Create a key under **API keys** in Shiplico. Keep it on your server: it opens the whole shop. Put it in `SHIPLICO_KEY`.

## Calls to the API

```ts
import shiplico from '@shiplico/adonisjs/services/main';

await shiplico.orders.send('1001', { reference: 'CMD-1001' });
```

The container also gives the class `Shiplico` of the SDK. The [SDK](https://github.com/Shiplico/shiplico-sdk-typescript) describes each call.

### Checkout

The merchant chooses the delivery modes, their countries and their prices under **Delivery modes** in Shiplico. Your checkout shows the ones that go to the buyer. The weight is in grams, and the amounts are in cents.

```ts
import { deliveryModes } from '@shiplico/adonisjs/services/main';
import { priceOf } from '@shiplico/sdk';

router.post('/checkout/delivery', async ({ request }) => {
    const cart = await request.validateUsing(cartValidator); // country, postalCode, weight and goods

    return (await deliveryModes.list())
        .map((mode) => ({
            name: mode.name,
            carrier: mode.carrierName,
            delay: mode.description,
            price: priceOf(mode, cart),
        }))
        .filter((offer) => offer.price !== null);
});
```

`priceOf()` gives `null` when the mode does not go to the country, or when the cart is too heavy. The price is 0 when the goods reach the amount of the free delivery. Show only the modes in the currency of the cart. The price does not include the customs duties of the destination country.

The memory of the process keeps a copy for ten minutes, so the checkout does not wait for the API. When the API does not answer, the checkout keeps the old modes. The package reads the modes again when the [webhook](#webhooks) `delivery_modes.updated` arrives.

When the buyer pays, send the `name` of the mode in the field `deliveryMode` of the order: Shiplico then knows the carrier and the service of the label.

### Pickup points

When the buyer chose a service with a pickup point, your page can show the points near their address. The weight is in grams.

```ts
router.get('/pickup-points', ({ request }) =>
    shiplico.pickupPoints.list({
        deliveryMode: 'Pickup point',
        country: 'FR',
        postalCode: request.input('postalCode'),
        weight: 1600,
    }),
);
```

Save the choice of the buyer, then send its `id` and its `network` in the fields `pickupPoint` and `pickupNetwork` of the order. The delivery mode is the one of your shop. A delivery rule in Shiplico must link it to a service with a pickup point.

## Webhooks

The package adds the route `/shiplico/webhook`. In Shiplico, open **Webhooks** and add the address `https://<your application>/shiplico/webhook`. Copy the secret into `SHIPLICO_WEBHOOK_SECRET`. Without the secret, every message is refused.

If your application uses the CSRF guard of `@adonisjs/shield`, exclude the route in `config/shield.ts`:

```ts
csrf: {
  enabled: true,
  exceptRoutes: ['/shiplico/webhook'],
}
```

Then listen to an event in `start/events.ts`:

```ts
import emitter from '@adonisjs/core/services/emitter';

emitter.on('shiplico:label.created', async ({ data }) => {
    // data.order.id, data.trackingNumber
});
```

The types are `label.created`, `label.refused`, `label.cancelled`, `return.created`, `batch.completed`, `delivery_modes.updated` and `ping`. The event `shiplico:event` comes for all of them.

Shiplico waits 5 seconds for the answer, so put long work in a queue. When a listener fails, the answer is an error and Shiplico sends the message again, for almost six hours. After a success, a repeat of the message is ignored for one day.

When `simulated` is `true` in the data, the label is a specimen: do not send its number to the buyer.

If your application calls `emitter.onError()`, AdonisJS gives the errors of the listeners to that function. Shiplico then sees a success and does not send the message again.

The memory of the process keeps the messages by default. If your application has several processes, give a store that they share:

```ts
import type { WebhookStore } from '@shiplico/adonisjs';

const store: WebhookStore = {
    has: async (id) => (await redis.exists(`shiplico:${id}`)) === 1,
    add: (id) => redis.set(`shiplico:${id}`, 1, 'EX', 86400),
};
```

Give it in the option `webhook.store` of `config/shiplico.ts`.

## Development

```bash
npm install
npm test
npm run typecheck
npm run format
```

### Release

The commits follow [Conventional Commits](https://www.conventionalcommits.org/). To publish a version, merge `main` into `stable`:

```bash
git switch stable
git merge main
git push
```

GitHub runs the tests, chooses the number from the commits, writes the changelog and creates the release. It also publishes the package on npm.

## License

The package is available under the [MIT License](LICENSE).
