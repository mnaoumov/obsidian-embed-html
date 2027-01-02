import { registerDemoVaultButtonSuite } from '@mnaoumov/obsidian-dev-toolkit/demo-vault-buttons';

// Clicks every `codescript-toolkit-button` in `demo-vault/` against a real Obsidian. A button's failure is a runtime
// one at click time — a wrong `require('/demoSetup.ts')` path, or an API that changed shape under it —
// so no other gate in this repo can catch it: `lint:md` reads the markdown and the coverage suite
// checks the authoring conventions, and neither executes anything.
//
// The embed-specific half of this vault's checks (every embed resolves, and a declared numeric size
// actually renders at that many pixels) is `demo-vault-embeds.demo-vault.integration.test.ts`.
//
// Isolation: `npx vitest run --project integration-tests:demo-vault`.
registerDemoVaultButtonSuite();
