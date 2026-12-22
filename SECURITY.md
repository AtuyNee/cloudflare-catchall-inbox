# Security policy

Please do not open a public issue containing access codes, tokens, real email contents, or other secrets.

If you find a security problem, contact the repository owner privately through GitHub and include only the minimum details needed to reproduce it with synthetic data.

## Operator reminders

- Treat `ACCESS_CODE` like a password. Rotate it by replacing the Worker secret.
- Prefer scoped, alias-limited, expiring tokens for other people and AI agents.
- If sending is enabled, the shared access code (with default scopes) can also send as any alias on the domain. Hand out alias-limited `send` tokens instead of the shared code, keep the provider API key sending-only and domain-restricted, and rotate it by replacing the `MAIL_SEND_API_KEY` Worker secret.
- Protect the Cloudflare account with MFA; D1 contains email bodies and token hashes.
- Review Email Routing rules before enabling a catch-all rule on a domain that already receives mail.
