# PassVault V3 sync development (not released)
This branch is intentionally not deployed. Existing V2.4 remains unchanged.
Use a dedicated Supabase project, not the existing finance, health or seller projects.
Database: apply schema.sql after project creation; restrict registrations to invited owner accounts, require verified email, and test RLS with two test users.
Transport: use only the publishable key and an authenticated session. Cloud sign-in password must be different from the vault master password. No master password or plaintext account data enters the transport.
Existing AES-GCM envelope format is retained. Each sync compares the encrypted local envelope and the last synchronized envelope/revision. A stale CAS write must not overwrite another device. Simultaneous changes require an explicit conflict review and backup.
Before enabling: integrate an atomic local checkpoint, serialize local writes, verify downloaded ciphertext with the unlocked key before committing, preserve offline changes, suspend sync while locked, and test interrupted writes and password changes. Native transport must whitelist the specific project and endpoints, and not allow arbitrary network access from WebView. Persist refresh tokens only after secure platform storage and revocation design are tested.
The current computer web app shares a GitHub Pages origin with other projects. Deploy the sync web app on a separate dedicated origin before use. The signed Android production workflow must remain unchanged until integration, live RLS tests and real-device validation are complete.
Tests: node privatevault-sync/tests.cjs
