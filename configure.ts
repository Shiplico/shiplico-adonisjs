import { join } from 'node:path';

import type Configure from '@adonisjs/core/commands/configure';

/** Runs with "node ace configure @shiplico/adonisjs". */
export async function configure(command: Configure): Promise<void> {
    const codemods = await command.createCodemods();

    await codemods.makeUsingStub(join(import.meta.dirname, 'stubs'), 'config/shiplico.stub', {});
    await codemods.defineEnvVariables({ SHIPLICO_KEY: '', SHIPLICO_WEBHOOK_SECRET: '' });
    await codemods.defineEnvValidations({
        leadingComment: 'Variables of Shiplico',
        variables: {
            SHIPLICO_KEY: 'Env.schema.string()',
            SHIPLICO_WEBHOOK_SECRET: 'Env.schema.string.optional()',
        },
    });
    await codemods.updateRcFile((rcFile) => {
        rcFile.addProvider('@shiplico/adonisjs/shiplico_provider');
    });
}
