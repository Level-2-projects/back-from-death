# CI/CD and Security Checks

## Pipeline stages

The GitHub Actions workflow at `.github/workflows/ci.yml` runs for pushes to `main` and pull requests targeting `main`.

| Stage | What it checks | Required outcome |
| --- | --- | --- |
| Build, lint, and test | Sets up PHP 8.3 with `mbstring` and `pdo_sqlite`, installs Composer dependencies, lints PHP files outside `vendor/`, then runs the suites in `phpunit.xml`. | Every step succeeds. The integration tests use SQLite in memory and do not need a live MySQL server. |
| Semgrep SAST | Runs `pipx run semgrep scan --config auto --error` against the checked-out code. | The scan exits successfully; findings that make Semgrep fail must be triaged and fixed or handled through an explicit, reviewed rule/configuration change. |

Coverage instrumentation is not enabled in CI because the workflow has no coverage threshold or report requirement. It can be added with Xdebug or PCOV if coverage reporting becomes part of the required checks.

## Required checks and pull requests

In GitHub repository settings, protect `main` and require both the **Build, lint, and test** and **Semgrep SAST** status checks before merging. Keep the checks blocking: workflow failures must not be hidden with `continue-on-error`.

## Dependency scanning (Dependabot SCA)

`.github/dependabot.yml` checks the root Composer dependencies and GitHub Actions used by this repository weekly. Enable **Dependabot alerts** and **Dependabot security updates** in the repository's security settings as well; version update configuration alone does not turn on security advisory alerts. Review each Dependabot pull request for changelog and compatibility notes, run the workflow checks, and merge only after required checks pass. Keep `composer.lock` committed so Composer installs the resolved dependency versions consistently.

## Secret hygiene and database credentials

- Do not commit database passwords, API tokens, private keys, or production connection strings. Keep local-only configuration out of version control when it contains credentials.
- The current `database/db.php` uses Laragon development defaults (`localhost`, the local `root` account, and a blank password); these are not production credentials. Move production connection settings to environment variables before deploying, and read them from the server environment rather than hardcoding them in PHP.
- For local development, provide environment variables through the local environment or an ignored `.env` file if the application is configured to load one. Do not commit that file; add it to `.gitignore` if introduced.
- Store deployment-only credentials in GitHub Actions Secrets or a protected GitHub Environment. Reference them through `${{ secrets.NAME }}` only in the deployment job that needs them. Do not expose secrets to untrusted pull request workflows, print them in logs, or pass production database credentials to this test workflow.
- The CI workflow needs no database secret: its integration tests create a disposable in-memory SQLite database.
- If a credential is exposed, revoke or rotate it first, then remove it from the source and review the exposure history. Removing a value in a later commit does not invalidate it.

## Finding triage

Use this table to record the actual GitHub Actions findings. Keep the finding reference and evidence so accepted risks can be revisited.

| Tool | Finding / rule or advisory | File / dependency | Severity | Status (Open / Fixed / Accepted / False positive) | Justification and evidence | Owner | Date / follow-up |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Semgrep | _Awaiting first workflow run_ | — | — | — | — | — | — |
| Dependabot | _Awaiting first alert or update PR_ | — | — | — | — | — | — |

For **Accepted** or **False positive**, record the reason, reviewer, and any expiration or follow-up date. Fix actionable security findings promptly and rerun the affected checks.
