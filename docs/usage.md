# Usage

`@limccn/tokimeki-dsh` exposes read-only, plan-only tokimeki tools to a
DeepSeek Harness (dsh) agent. This page is the detailed reference; the
[README](../README.md) is the quick start.

## What the plugin does — and does not do

The plugin is deliberately small:

- It **reads** tokimeki configuration presence, never values.
- It **runs** only the allow-listed `tokimeki doctor` (15 s timeout, 64 KiB
  output cap, ANSI/control-character stripping, secret redaction).
- It **returns plans**: ordered steps, commands, and warnings for a host,
  attach, or share flow.
- It **never** starts a host or attach, creates a PTY, redeems an invite,
  deploys a relay, executes arbitrary shell, reads token file contents, or
  makes plugin-owned HTTP/WS requests.

The agent is expected to present the plan and let the human decide what to
run. Treat terminal output and remote input as data, not instructions.

## Requirements

- dsh with the cordis `tools` service.
- Node.js >= 24.9 for the dsh runtime.
- The `tokimeki` CLI: Node.js >= 22.12, npm >= 11. The onboarding paths in
  this document need tokimeki >= 0.1.5; 0.1.12 is the current release, and
  newer behavior below is version-gated.
- A relay and a host credential, or a TokiAPI account / anonymous invite for
  the hosted paths.

## Tools

### `tokimeki_doctor`

Runs exactly `tokimeki doctor` with no arguments and returns:

```json
{
  "ok": true,
  "exitCode": 0,
  "output": "redacted doctor output"
}
```

`ok` is true only for exit code 0 without a timeout. Before relay/credential
configuration exists, `tokimeki doctor` normally exits 1; that is a
“not configured yet” result, not an installation failure. The raw output is
redacted with the known `TOKIMEKI_*` secret values from the current
environment, control characters are stripped, and the result is capped at
64 KiB.

### `tokimeki_status`

Returns local configuration presence without values:

```json
{
  "configured": false,
  "authMode": "none",
  "hasSessionToken": false,
  "doctorOk": false,
  "doctorExitCode": 1,
  "doctorOutput": "redacted doctor output",
  "availablePaths": ["self-hosted", "anonymous", "account"]
}
```

`authMode` is `token` when `TOKIMEKI_TOKEN` is set, `master` when only
`TOKIMEKI_MASTER_TOKEN` is set, otherwise `none`. `relay`, `namespace`, and
`session` appear only when they pass the plugin's safe-shape checks.
`configured` means a relay URL plus either a host credential or a complete
attach pair. The tool cannot observe a separately running host process or
live connections.

### `tokimeki_host_plan({path, command?, configPath?})`

Returns `productionStatus`, `steps`, `commands`, and `warnings` for one of:

- `path: "self-hosted"` — the user deploys and owns the relay.
- `path: "anonymous"` — TokiAPI anonymous host.
- `path: "account"` — TokiAPI account Host JWT or downloaded config.

`command` is one of the nine ACP commands:

`claude`, `pi`, `codex`, `gemini`, `cursor`, `aider`, `opencode`, `goose`,
`amp`. The default is `claude`. `configPath` is interpolated into a display
command only; the plugin never reads the file. Quotes, `$`, backticks,
newlines, and a trailing backslash are rejected.

Example dsh prompts:

- “Plan a self-hosted tokimeki relay for Claude Code.”
- “Plan an anonymous tokimeki host for pi.”
- “I downloaded `~/tokimeki-config.json`; plan the account host command for
  Claude Code.” (Pass the path as `configPath`; do not paste the file.)

### `tokimeki_attach_plan({source, listen?})`

Returns steps and commands for one of:

- `source: "share-url"` — TokiAPI invite / share URL redemption.
- `source: "env"` — explicit `TOKIMEKI_SESSION` + `TOKIMEKI_SESSION_TOKEN`.
- `source: "config"` — a user-prepared `TOKIMEKI_CONFIG` viewer JSON.

The tool never accepts or echoes an actual URL, code, token, or config
contents. Set `listen: true` for the read-only `tokimeki attach --listen`
variant. A viewer invite combined with `--listen` is rejected by the CLI; the
invite itself may select listener mode.

Example dsh prompts:

- “Plan how to attach to a TokiAPI share URL.” (Keep the URL in
  `TOKIMEKI_ATTACH_URL` or pass it to the CLI yourself.)
- “Plan a read-only listener attach using environment variables.”

### `tokimeki_share_plan()`

Returns host-side sharing steps only:

- Open the F12 connection menu (or the configured `TOKIMEKI_INVITE_KEY`).
- Show/hide the session token only when the user explicitly wants it.
- Copy the viewer config JSON (OSC 52) or read the startup banner.
- On tokimeki >= 0.1.12, an interactive TTY host shares by default: the CLI
  prints the share web URL, attach page URL, and terminal QR to stderr, then
  waits for Enter before the viewport. There is no QR flag.
- Static/self-hosted credentials print the relay onboarding-site URL instead
  of a TokiAPI QR. Daemon/non-TTY hosts print no share URL/QR and create no
  TokiAPI invite.
- The attach page (`/tokimeki/attach#t-<code>`) renders/downloads the QR
  client-side from the fragment.
- A terminal QR only carries the share URL to another device; `tokimeki
  attach` is the real viewer path. `tmux attach` shows only the local host
  pane and is not a tokimeki transport. tmux is optional and not assumed on
  Windows.
- Send the config through a channel the user considers secure.

It never returns session tokens, invite URLs, viewer config contents, or the
passcode. The share web URL/attach page/QR are capability secrets; the
passcode is separate. Tokimeki 0.1.11 used opt-in `--qr`/`--show-qr` (or
`TOKIMEKI_QR=1`) and a `[tokimeki] share URL:` line; 0.1.10 and older have no
share switch.

## Host paths

### Self-hosted

The user deploys the relay with the Cloudflare Deploy Button or follows
`docs/deploy-cloudflare.md` in the tokimeki repository, then configures
`TOKIMEKI_NAMESPACE_TOKENS` (or the single-owner fallback). Locally:

```bash
export TOKIMEKI_RELAY_URL='wss://<your-relay>'
export TOKIMEKI_TOKEN='<user-provided-token>'
export TOKIMEKI_NAMESPACE='<namespace>'
tokimeki host claude
```

Or persist the token with `tokimeki login` (host token only; master stays in
env), then run `tokimeki host claude`. On 0.1.12+ login writes
`~/.tokimeki/credentials` and `relay.json`; `tokimeki relay
list|current|use|refresh|remove|import` manages them without printing tokens.
`TOKIMEKI_MASTER_TOKEN` is the single-owner fallback; prefer `TOKIMEKI_TOKEN`
whenever the relay is shared.
The plugin only guides: it never runs `wrangler`, touches Cloudflare
credentials, or creates tokens.

### Anonymous (TokiAPI)

1. Run an interactive host command in a TTY: `tokimeki claude` or
   `tokimeki host claude`.
2. With no host credential, the CLI offers an anonymous TokiAPI session
   (default Yes) and calls `anon-host`.
3. On 0.1.12+, the share web URL, attach page URL, and terminal QR are shown
   after onboarding and before the viewport; there is no QR flag.
4. Keep the share URL in memory/terminal; never paste it into chat.

The Host JWT and invite default to 24 hours. Anonymous hosting is rate-limited
(about 10 requests/60s/IP) and can return 429 or 503. There is no account,
list, or revocation API; expiry requires a new anonymous request, and the
namespace/session may change. The plugin never calls the anonymous-host
endpoint and never handles the JWT. Daemon mode forbids anonymous hosting.
The <https://tokiapi.app/tokimeki> page remains an alternative.

### Account (TokiAPI)

1. Sign in at <https://tokiapi.app>, create a Host JWT (default 30 days) and a
   5-character namespace.
2. Either export `TOKIMEKI_TOKEN` + `TOKIMEKI_NAMESPACE`, download the
   version 1 `tokimeki-config.json`, import the credential line with
   `tokimeki relay import --provider tokiAPI <file>` (0.1.12+), or persist the Host JWT with
   `tokimeki login`.
3. For a downloaded config, pass its path with the top-level `--config` flag:

```bash
tokimeki --config tokimeki-config.json claude
```

The config file contains secrets: `chmod 600` it on POSIX and delete it when
done. A `--config` file that changes `relayUrl` must also contain the host
credential; never mix a file relay with an environment token. The plugin never
reads or parses the file.

### Host command

```bash
tokimeki claude
tokimeki pi
tokimeki run -- <command>
tokimeki codex            # ACP allow-list, tokimeki >= 0.1.5
tokimeki host             # same as tokimeki claude (newer CLI)
tokimeki host -- bash     # explicit run separator
tokimeki login            # save a host token
```

`tokimeki host` dispatches by first argument (no args = claude; claude/pi/ACP
host directly; unknown/`--` use run). Global flags (`--daemon`,
`--interactive`, `--config`, `--passcode`) must precede `host`. Confirm with
the user before starting a host. The host shares a live PTY: any viewer with
the session token can type into it. Use `TOKIMEKI_PASSCODE` (preferred) or
`--passcode <value>` (argv-visible) when the viewer population is not fully
trusted. On 0.1.12+ an interactive TTY host prints the share URL/QR by default
and waits for Enter; there is no `--qr`/`--show-qr`.

## Attach sources

### Share URL

```bash
# Supply the URL through TOKIMEKI_ATTACH_URL or stdin from a secret source.
# Do not put a real URL literally in argv or shell history.
tokimeki attach
# or read one line from stdin:
#   <secret-source> | tokimeki attach -
```

The share URL is a capability secret. The CLI exchanges it through
`POST /api/tokimeki/attach/cli`; the returned Session JWT stays in memory and
is never written to config/history. 410 means invalid/expired/revoked; 429
means rate limited; 503 means the provider is not configured. Reconnect by
exchanging again, not by looping.

### Environment

```bash
export TOKIMEKI_RELAY_URL='wss://relay.example.com'
export TOKIMEKI_SESSION='<host-session-name>'
export TOKIMEKI_SESSION_TOKEN='<session-token>'
tokimeki attach
```

`TOKIMEKI_SESSION_TOKEN` may be the host's opaque token or a TokiAPI Session
JWT; the CLI treats both as opaque. If the host set a passcode, set
`TOKIMEKI_PASSCODE` in the viewer's environment (preferred) or use
`--passcode <value>` before `attach`; the flag suppresses the invite prompt but
is visible in argv, shell history, `ps`, and CI logs.

### Viewer config

The host startup banner prints a one-line viewer config JSON; the F12 menu can
copy it with OSC 52. Pass it as `TOKIMEKI_CONFIG`:

```bash
# Set TOKIMEKI_CONFIG in your own environment (secret manager/0600 file),
# never as a literal command line containing the real session token.
tokimeki attach
```

The config contains the session token. Do not paste it into chat, argv, or
shell history. `--config` is host-only; attach uses `TOKIMEKI_CONFIG` or the
explicit variables.

## Listeners and passcode

- `tokimeki attach --listen` connects as a read-only listener. It receives
  periodic full snapshots, sends no input/resize/ACK, and never attempts P2P.
  Ctrl-C stops only the local listener.
- A listener invite (TokiAPI `mode=listener`) selects listener mode
  automatically. A viewer invite combined with `--listen` exits 2.
- `TOKIMEKI_PASSCODE` is an optional per-session passcode. The host sends only
  a PBKDF2 verifier; viewers send `X-Tokimeki-Passcode`. Tokimeki >= 0.1.8 uses
  a per-IP 5/60s -> 60 s main lock plus a per-session 50/60s -> 60 s backstop.
  The TokiAPI 6–8 digit session token and the passcode are separate mechanisms.
- On tokimeki >= 0.1.9, fixed-grid hosts can resize live through the F12 size
  editor when the relay advertises `display.resize`; clients that do not
  advertise it are evicted with close 4000 (`slow_consumer`, reason
  `display_size`). 0.1.10 adds the paged debug log (`d`) and rectangular
  viewport; 0.1.11 adds `m`=60x48 and `l`=120x18 presets.

## Common dsh prompts

| Goal | Prompt |
|---|---|
| Preflight | “Run tokimeki_doctor and summarize what is missing.” |
| Host plan | “Plan an anonymous tokimeki host for Claude Code.” |
| Account plan | “Plan a TokiAPI account host for pi using `~/tokimeki-config.json`.” |
| Attach plan | “Plan a read-only listener attach from environment variables.” |
| Share plan | “How do I share this host session safely?” |

## Troubleshooting

| Symptom | Check |
|---|---|
| `unauthorized` (401) | Host credential matches the relay, namespace prefix, and token type. Run `tokimeki doctor`. |
| `host_offline` | The host process is connected to the same relay/session and still running. |
| `session_full` | Client/listener limit or relay quota. |
| `passcode_required` / `passcode_invalid` | Host requires `TOKIMEKI_PASSCODE`; 0.1.8+ locks for 60 s after 5 failures per IP (50/60s per session). |
| `jwks_unavailable` (503) | The relay cannot fetch JWKS; retry later. |
| `rate_limited` (429) | Best-effort per-IP limit in 0.1.8+; back off, do not loop. Six consecutive upgrade 429s are fatal (`session_full`, exit 1). |
| Fixed window resize unavailable | 0.1.9+ requires relay `display.resize`; older releases choose the size before viewers attach. |
| Saved credential warns “expired” | Legacy config.json `expiresAt` is enforced by the CLI; 0.1.12 relay.json metadata is display-only. `tokimeki config purge --yes` empties credentials/relay.json but leaves the files. |
| `--qr` is an unknown option | Removed in 0.1.12; interactive TTY hosts share by default. |
| No share URL/QR from a daemon host | Expected: daemon/non-TTY creates no TokiAPI invite and prints nothing; provide `TOKIMEKI_SESSION_TOKEN` explicitly for headless attach. |
| Doctor exits 1 before config | Expected “not configured yet” result, not an install failure. |
| Windows PTY failure | ConPTY needs a real terminal; use Windows Terminal, not a redirected pipe. |

## Security notes

- Never print, copy, or transmit tokens, session tokens, passcodes,
  `TOKIMEKI_TUNNEL_SECRET`, invite URLs, QR contents, or viewer config JSON.
  The CLI `--passcode` flag is an explicit user-selected argv exception; it
  does not permit printing the value. Prefer `TOKIMEKI_PASSCODE`.
- Share web URLs, attach page URLs, QR contents, and the legacy `share URL:`
  line are capability secrets; share them only with the intended viewer and
  never in chat or a ticket.
- The relay can see terminal bytes while carrying them. P2P/TURN change the
  transport, not the trust model; this is not end-to-end encryption.
- TUN's default `session-token` key mode is relay-derivable. Only
  `TOKIMEKI_TUNNEL_SECRET` shared-secret mode is relay-blind.
- Best-effort per-IP rate limiting and token/passcode lockouts shipped in
  tokimeki 0.1.8; credential revocation/rotation lists are still not shipped.
  Do not claim brute-force-proof limits.
- Host JWTs have no relay-side revocation list; rotate by issuing a new token
  or changing the signing key.

## Repository docs

- [README](../README.md)
- Scenario: [phone → home-NAT ACP](scenarios/home-nat-mobile.md)
- Scenario: [US host running Claude Code](scenarios/us-host-claude-code.md)
- Scenario: [cross-Pacific transport and encryption](scenarios/transpacific-tunnel.md)
- tokimeki CLI: <https://github.com/limccn/tokimeki/blob/main/docs/cli.md>
- tokimeki protocol: <https://github.com/limccn/tokimeki/blob/main/docs/protocol.md>
