# Shiplico for AdonisJS

[![CI](https://github.com/Shiplico/shiplico-adonisjs/actions/workflows/ci.yml/badge.svg)](https://github.com/Shiplico/shiplico-adonisjs/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/Shiplico/shiplico-adonisjs)](LICENSE)

This package gives the client of the [Shiplico TypeScript SDK](https://github.com/Shiplico/shiplico-sdk-typescript) to an AdonisJS application. It also receives the webhooks of Shiplico and turns them into events.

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

