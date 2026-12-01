# Lifecycle coverage and simulation opportunities

The four lifecycle phases can accommodate the missing checks. The main gaps appeared at transitions. A test can pass against one version of a service, while data written during an upgrade can prevent rollback. A backup can finish successfully, while the restored application still fails to serve reservations.

| Phase | Practice | What the learner can now verify |
| --- | --- | --- |
| Pre-production | Acceptance tests | Follow a changed discount requirement to its implementation and its boundary test. |
| Pre-production | Architecture and CI | Connect an architecture decision to an executable dependency rule. Run the documented reservation example against a clean database. |
| Deploy | Integration tests | Write with both versions, roll back, and read both reservations with the original service. |
| Release | Canarying | Inspect request counts alongside rates. At full rollout there is no concurrent control group. |
| Post-release | On-call experience | Restore an isolated copy, check a reservation through the application, and measure data loss and time to recovery separately. |

## Next simulations, in priority order

1. **Extend the contract simulator with a rollback rehearsal.** The current exercise checks a consumer against a provider response. Let the learner choose when writers adopt a renamed price field and when readers accept both names. Keep the records between stages. After rollback, report exactly which reservation each version can read. A passing forward deployment followed by a failing rollback is the critical case.
2. **Add a restore drill to on-call experience.** Give the learner a timeline of bookings, backups and a corrupt write. Let them choose a snapshot and a replay cutoff. Report missing bookings, invalid reservations and elapsed recovery time. Include a recent snapshot that already contains the corruption, so choosing the newest backup has a visible cost.
3. **Extend the canary simulator with an inconclusive result.** It currently draws 2,000 requests per stage. Let the learner replay one traffic sequence with short and long observation windows. At low volume, show the raw counts and let the learner hold promotion until enough requests arrive. Compare false rollbacks and exposure before detection across the two runs.

Start with the rollback exercise. It reuses the contract checker and teaches a failure that the current single-response exercise cannot expose. The restore drill then covers a separate operational decision after release.
