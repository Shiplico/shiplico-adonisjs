import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import Configure from '@adonisjs/core/commands/configure';
import { AceFactory } from '@adonisjs/core/factories';
import { expect, test } from 'vitest';

test('the command writes the configuration', async () => {
    const folder = await mkdtemp(join(import.meta.dirname, 'application-'));
    try {
        await mkdir(join(folder, 'start'));
        await writeFile(join(folder, '.env'), '');
        await writeFile(join(folder, 'tsconfig.json'), '{"include": ["**/*"]}');
        await writeFile(
            join(folder, 'adonisrc.ts'),
            "import { defineConfig } from '@adonisjs/core/app'\nexport default defineConfig({ providers: [] })\n",
        );
        await writeFile(
            join(folder, 'start/env.ts'),
            "import { Env } from '@adonisjs/core/env'\nexport default await Env.create(new URL('../', import.meta.url), {})\n",
        );

        const ace = await new AceFactory().make(new URL(`${pathToFileURL(folder)}/`), {
            importer: () => import('../index.js'),
        });
        await ace.app.init();
        ace.ui.switchMode('raw');
        const command = await ace.create(Configure, ['@shiplico/adonisjs']);
        await command.exec();

        expect(command.error).toBeUndefined();
        const read = (path: string) => readFile(join(folder, path), 'utf8');
        expect(await read('config/shiplico.ts')).toContain("secret: env.get('SHIPLICO_WEBHOOK_SECRET')");
        expect(await read('.env')).toContain('SHIPLICO_KEY=');
        expect(await read('start/env.ts')).toContain('SHIPLICO_KEY: Env.schema.string()');
        expect(await read('adonisrc.ts')).toContain("import('@shiplico/adonisjs/shiplico_provider')");
    } finally {
        await rm(folder, { recursive: true });
    }
});
