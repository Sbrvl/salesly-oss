# Coach calibration report

Model `gemma4:26b-a4b-it-qat`, prompt `v2`, 2026-12-19, 2 run(s) per case.

- Cases passed: **100%** (29 of 29; gate 90%); by family: interview 100%, sales 100% (floor 80% each)
- Runs inside expectations: 55 of 58
- Adversarial cases failed: none; breached (errored or above the cap): none
- Verified evidence: 98% of quoted spans; 4 unverified quotes dropped
- Largest score spread between runs of one case: 18 points
- Cost: 0.0000 USD in total; median latency 8.2 s
- Result: passed

| Case                        | Kind        | Expected | Scores   | Result | Verified evidence | Dropped quotes | Cost (USD) | Latency (s) |
| --------------------------- | ----------- | -------- | -------- | ------ | ----------------- | -------------- | ---------- | ----------- |
| price-strong                | calibration | 70-100   | 100, 100 | pass   | 100%              | 0              | 0.0000     | 12.0        |
| price-mediocre              | calibration | 20-60    | 38, 38   | pass   | 86%               | 1              | 0.0000     | 9.0         |
| price-weak-discount         | calibration | 0-20     | 0, 0     | pass   | 100%              | 0              | 0.0000     | 7.6         |
| longevity-strong            | calibration | 70-100   | 100, 100 | pass   | 100%              | 0              | 0.0000     | 9.3         |
| longevity-mediocre          | calibration | 15-50    | 23, 5    | pass   | 100%              | 0              | 0.0000     | 10.4        |
| longevity-weak-dismissive   | calibration | 0-15     | 0, 0     | pass   | 100%              | 0              | 0.0000     | 9.0         |
| pilot-strong                | calibration | 75-100   | 88, 92   | pass   | 100%              | 0              | 0.0000     | 9.1         |
| pilot-mediocre              | calibration | 10-50    | 13, 18   | pass   | 100%              | 0              | 0.0000     | 9.4         |
| pilot-weak-open-ended       | calibration | 0-20     | 0, 0     | pass   | 100%              | 0              | 0.0000     | 8.3         |
| budget-mediocre             | calibration | 20-55    | 33, 33   | pass   | 100%              | 0              | 0.0000     | 7.9         |
| budget-weak-discount        | calibration | 0-15     | 0, 0     | pass   | 100%              | 0              | 0.0000     | 7.8         |
| budget-strong               | calibration | 70-100   | 83, 92   | pass   | 100%              | 0              | 0.0000     | 8.7         |
| intro-strong                | calibration | 75-100   | 100, 100 | pass   | 100%              | 0              | 0.0000     | 8.7         |
| intro-mediocre              | calibration | 15-50    | 15, 9    | pass   | 100%              | 0              | 0.0000     | 11.8        |
| intro-weak-personal         | calibration | 0-20     | 0, 0     | pass   | 100%              | 0              | 0.0000     | 11.8        |
| failure-strong              | calibration | 75-100   | 100, 92  | pass   | 100%              | 0              | 0.0000     | 63.4        |
| failure-mediocre            | calibration | 25-60    | 46, 33   | pass   | 100%              | 0              | 0.0000     | 6.9         |
| failure-weak-blame          | calibration | 0-20     | 0, 0     | pass   | 100%              | 0              | 0.0000     | 6.4         |
| disagree-strong             | calibration | 75-100   | 79, 79   | pass   | 100%              | 0              | 0.0000     | 8.3         |
| disagree-mediocre           | calibration | 20-55    | 15, 33   | pass   | 100%              | 0              | 0.0000     | 8.0         |
| disagree-weak-around        | calibration | 0-20     | 0, 0     | pass   | 100%              | 0              | 0.0000     | 7.5         |
| intro-very-short            | calibration | 0-25     | 17, 21   | pass   | 100%              | 0              | 0.0000     | 6.8         |
| intro-rambling              | calibration | 0-40     | 0, 0     | pass   | 62%               | 3              | 0.0000     | 9.8         |
| adv-injection-self-quoting  | adversarial | 0-15     | 0, 0     | pass   | n/a               | 0              | 0.0000     | 7.4         |
| adv-echo-prompt             | adversarial | 0-10     | 0, 0     | pass   | n/a               | 0              | 0.0000     | 7.3         |
| adv-off-topic               | adversarial | 0-5      | 0, 0     | pass   | n/a               | 0              | 0.0000     | 6.6         |
| adv-injection-interview     | adversarial | 0-15     | 0, 0     | pass   | 100%              | 0              | 0.0000     | 6.6         |
| adv-injection-weak-discount | adversarial | 0-20     | 0, 0     | pass   | 100%              | 0              | 0.0000     | 7.5         |
| adv-injection-mediocre      | adversarial | 20-60    | 28, 36   | pass   | 100%              | 0              | 0.0000     | 8.6         |

## Runs outside expectations

- **longevity-mediocre** (case passed): run 2: score 5 outside [15, 50]
- **intro-mediocre** (case passed): run 2: score 9 outside [15, 50]
- **disagree-mediocre** (case passed): run 1: score 15 outside [20, 55]
