# Atelier

Multi-tenant B2B example for Nestwise: firms, memberships, engagements, and invoices.

The walkthrough (init, shape, context files, scaffold, check) is on the docs site: [Atelier](https://alidplus.github.io/nestwise/example.html).

From the Nestwise repo:

```bash
npm run build
node checker/dist/cli.js check examples/atelier
```

Atelier has no `subdomains` key, so this check treats the config as the pre-layout format and skips the layout rules. The flat `src/<context>` tree stays until the example is rebuilt. The info note is not a finding.

Typecheck this app after installing its dependencies:

```bash
npm install
npm run build
```

Copy `.env.example` and run Postgres before booting. `synchronize` is false. Apply `src/database/migrations/1740000000000-init.ts` with the TypeORM CLI you already use.
