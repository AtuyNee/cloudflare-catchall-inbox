# Security policy

Please do not open a public issue containing access codes, tokens, real email contents, or other secrets.

If you find a security problem, contact the repository owner privately through GitHub and include only the minimum details needed to reproduce it with synthetic data.

## Operator reminders

- Treat `ACCESS_CODE` like a password. Rotate it by replacing the Worker secret.
- Prefer scoped, alias-limited, expiring tokens for other people and AI agents.
- Protect the Cloudflare account with MFA; D1 contains email bodies and token hashes.
- Review Email Routing rules before enabling a catch-all rule on a domain that already receives mail.
