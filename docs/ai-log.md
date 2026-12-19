# AI Assistance Log

This log records AI-assisted work visible in the repository and the checks performed on it. “Accepted” describes whether the resulting artifact or approach was kept in the project; it does not claim that an unrun test or workflow passed.

| Task | Tool | Accepted | Verified / Changed |
| --- | --- | --- | --- |
| Lab 05 design patterns for ticket lifecycle rules | Codex (AI coding assistant) | Yes. Kept the `TicketTransitionStrategy` contract, admin/technician strategies, `TicketTransitionStrategyFactory`, and ticket event observer structure. | Reviewed the model and diagram dependencies; PHP syntax checks passed. The Lab 05 work left `database/database.sql` untouched. |
| Lab 07 PHPUnit unit testing and EP/BVA cases | Codex (AI coding assistant) | Yes. Retained the policy-focused unit suite and its data-provider examples for status transitions and requester/device eligibility. | Compared the test cases and assertions in `tests/Unit/` with `docs/test-design.md` and the policies in `backend/services/`. Test execution should be reported from the actual PHPUnit run, not inferred from this review. |
| Lab 08 SQLite integration tests and test doubles | Codex (AI coding assistant) | Yes. Added in-memory SQLite integration flows using the real `Device` and `Ticket` classes, plus recording/failing observer doubles in unit tests. | Ran PHP syntax lint on the changed PHP files. The integration database is `sqlite::memory:`; PHPUnit itself was not run during that work session. |
| Lab 09 GitHub Actions and DevSecOps documentation | Codex (AI coding assistant) | Yes. Added the PHP 8.3 CI workflow, Semgrep job, weekly Composer and Actions Dependabot updates, security guidance, and local CI instructions. | Linted all 24 PHP files outside `vendor/`; checked that the workflow contains no `continue-on-error` and no embedded credentials. No GitHub Actions run was available locally. |
| Lab 10 release README and project retrospective | Codex (AI coding assistant) | Yes. Updated the release-prep README and created this log and the team retrospective template. | Cross-checked paths, suite names, and workflow stages against files in the workspace. Test counts and GitHub results remain demo-time values to record from actual runs. |

## Verification and changes to AI output

- A PHP syntax lint was run manually during Lab 08/09 work; Lab 09 lint reported 24 PHP files passed, excluding `vendor/`.
- Test assertions and suite paths were checked against the actual `tests/Unit/`, `tests/Integration/`, `phpunit.xml`, and `docs/test-design.md` files. PHPUnit was not run as part of the Lab 10 documentation pass.
- The README demo checklist asks presenters to record fresh test metrics instead of copying historical counts from `docs/test-design.md`.
- The original SQL schema was treated as fixed throughout the labs; `database/database.sql` was not edited for these deliverables.
