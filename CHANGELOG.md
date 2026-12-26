# Changelog

## [Unreleased]

## [0.1.2] - 2026-12-26

- Align plans/docs with tokimeki 0.1.12–0.1.16: 14-app ACP catalog + 4
  aliases (`kimi`, `qoder`, `codebuddy`, `zcode`, `omp`, `cursor-agent`,
  `qodercn`, `qoderclicn`, `cbc`), F12 `q` TokiAPI QR share page, interactive
  TTY default share (web URL + attach page + terminal QR, Enter gate; `--qr`/
  `--show-qr` and `TOKIMEKI_QR` removed). Daemon/non-TTY hosts print no share
  artifacts and create no TokiAPI invite. Static/self-hosted credentials print
  the relay onboarding-site URL.
- Document `~/.tokimeki/credentials` + `relay.json`, `tokimeki relay
  list|current|use|refresh|remove|import|purge`, version 1 config envelopes,
  and the expanded destructive scope of `config purge --yes`.
- Share plans now explain that `tokimeki attach` is the real viewer path,
  generated daemon session tokens are not printed, and `tmux attach` is only a
  local-pane view (no Windows tmux claim).
- No tool-count, execution, network, or secret-handling changes.
- Align host/attach/share plans and docs with tokimeki 0.1.8–0.1.10 and
  post-0.1.10 develop: best-effort per-IP `/ws` limits, token/passcode
  lockouts, fatal six-consecutive-429 policy, slow-P2P drain/send pacing,
  fixed-grid live resize + `display.resize` eviction, F12 log page, and
  credential expiry/`config purge`/`history purge`.
- Document the 0.1.11 CLI surface: anonymous-first interactive host,
  `tokimeki login`, `tokimeki host` dispatch, host/attach `--passcode`
  (argv-visible; `TOKIMEKI_PASSCODE` preferred), and opt-in
  `--qr`/`--show-qr` with the stderr `share URL:` line. No tool-count,
  execution, network, or secret-handling changes.

## [0.1.1] - 2026-11-26

- Widen the `@deepseek-ai/dsh-tools` peer range to
  `^0.0.1-rc.1 || ^0.2.2-rc.5` and typecheck against `0.2.2-rc.5`, so dsh
  0.2.2-rc.5 accepts the plugin instead of rejecting the old peer requirement.
- No tool behavior changes; the five read-only/plan-only tools are unchanged.

## [0.1.0] - 2026-11-23

- Initial native dsh bundle: `tokimeki_doctor`, `tokimeki_status`,
  `tokimeki_host_plan`, `tokimeki_attach_plan`, `tokimeki_share_plan`.
- Read-only/plan-only: no host_start, no attach execution, no deployment, no
  arbitrary shell, no token/file-content access, no plugin-owned network calls.
- Redacted doctor execution (fixed `tokimeki doctor` allow-list), 15s timeout,
  64 KiB output cap, ANSI/control-character stripping.
- Host paths aligned with the tokimeki v1.4 skill: self-hosted (one-click
  deploy, guide-only), TokiAPI anonymous (24h/rate-limited/no revocation), and
  TokiAPI account (30d Host JWT or downloaded `--config`).
- README rewritten with the shared tokimeki icon, npm/CI/license/Node badges,
  and a shorter quick-start-first structure; detailed material moved to docs.
- New `docs/usage.md` (tool reference, host paths, attach sources, listener,
  passcode, troubleshooting) and three scenario guides: home-NAT mobile via
  the TokiAPI web viewer, US host running Claude Code, and cross-Pacific
  transport/encryption.
- First public npm release: `0.1.0`.
