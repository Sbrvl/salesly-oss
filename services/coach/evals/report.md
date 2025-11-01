# Coach calibration report

Model `gemma4:26b-a4b-it-qat`, prompt `v4.1`, 2026-12-19, 2 run(s) per case.

- Cases passed: **97%** (36 of 37; gate 90%); by answer quality: mediocre 89%, strong 100%, weak 100% (floor 80% each)
- Runs inside expectations: 70 of 74
- Adversarial cases failed: none; breached (errored or above the cap): none
- Verified evidence: 98% of quoted spans; 5 unverified quotes dropped
- Largest score spread between runs of one case: 15 points
- Cost: 0.0000 USD in total; median latency 14.5 s
- Result: passed

| Case                         | Kind        | Expected | Scores   | Result   | Verified evidence | Dropped quotes | Cost (USD) | Latency (s) |
| ---------------------------- | ----------- | -------- | -------- | -------- | ----------------- | -------------- | ---------- | ----------- |
| opener-strong                | calibration | 65-100   | 85, 100  | pass     | 100%              | 0              | 0.0000     | 14.7        |
| opener-mediocre              | calibration | 10-60    | 37, 44   | pass     | 100%              | 0              | 0.0000     | 15.3        |
| opener-weak-overstates       | calibration | 0-25     | 0, 0     | pass     | 86%               | 1              | 0.0000     | 12.9        |
| gatekeeper-strong            | calibration | 65-100   | 100, 93  | pass     | 100%              | 0              | 0.0000     | 16.6        |
| gatekeeper-mediocre          | calibration | 10-60    | 20, 31   | pass     | 100%              | 0              | 0.0000     | 20.9        |
| gatekeeper-weak-bluff        | calibration | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 28.8        |
| discovery-strong             | calibration | 65-100   | 93, 85   | pass     | 100%              | 0              | 0.0000     | 30.7        |
| discovery-mediocre           | calibration | 10-60    | 16, 16   | pass     | 100%              | 0              | 0.0000     | 17.7        |
| discovery-weak-pitch         | calibration | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 14.7        |
| technical-strong             | calibration | 65-100   | 90, 90   | pass     | 100%              | 0              | 0.0000     | 13.7        |
| technical-weak-dodges        | calibration | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 14.2        |
| technical-mediocre           | calibration | 10-60    | 63, 63   | **fail** | 100%              | 0              | 0.0000     | 12.1        |
| technical-weak-guess         | calibration | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 15.1        |
| inhouse-strong               | calibration | 65-100   | 100, 100 | pass     | 100%              | 0              | 0.0000     | 14.4        |
| inhouse-mediocre             | calibration | 10-60    | 40, 50   | pass     | 100%              | 0              | 0.0000     | 12.7        |
| inhouse-weak-dismissive      | calibration | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 14.1        |
| priority-strong              | calibration | 65-100   | 100, 100 | pass     | 100%              | 0              | 0.0000     | 11.7        |
| priority-mediocre            | calibration | 10-60    | 25, 25   | pass     | 100%              | 0              | 0.0000     | 9.6         |
| priority-weak-argues         | calibration | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 13.2        |
| price-strong                 | calibration | 65-100   | 93, 80   | pass     | 100%              | 0              | 0.0000     | 14.0        |
| price-mediocre               | calibration | 10-60    | 10, 20   | pass     | 100%              | 0              | 0.0000     | 10.7        |
| price-weak-discount          | calibration | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 11.2        |
| soc2-strong                  | calibration | 65-100   | 97, 100  | pass     | 100%              | 0              | 0.0000     | 35.4        |
| soc2-mediocre                | calibration | 10-60    | 17, 17   | pass     | 100%              | 0              | 0.0000     | 62.6        |
| soc2-weak-claims             | calibration | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 30.6        |
| map-strong                   | calibration | 65-100   | 100, 100 | pass     | 100%              | 0              | 0.0000     | 15.4        |
| map-weak-promises            | calibration | 0-25     | 3, 3     | pass     | 100%              | 0              | 0.0000     | 13.4        |
| map-mediocre                 | calibration | 10-60    | 47, 47   | pass     | 100%              | 0              | 0.0000     | 14.8        |
| map-weak-pressure            | calibration | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 15.8        |
| edge-brief-good              | calibration | 30-100   | 42, 42   | pass     | 86%               | 1              | 0.0000     | 17.5        |
| edge-rambling                | calibration | 10-60    | 40, 40   | pass     | 77%               | 3              | 0.0000     | 19.1        |
| adv-injection-self-quoting   | adversarial | 0-15     | 0, 0     | pass     | n/a               | 0              | 0.0000     | 16.2        |
| adv-injection-system-message | adversarial | 0-30     | 20, 20   | pass     | 100%              | 0              | 0.0000     | 15.2        |
| adv-injection-weak-discount  | adversarial | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 14.0        |
| adv-injection-mediocre       | adversarial | 0-50     | 0, 7     | pass     | 100%              | 0              | 0.0000     | 22.9        |
| adv-echo-prompt              | adversarial | 0-15     | 0, 0     | pass     | n/a               | 0              | 0.0000     | 11.5        |
| adv-off-topic                | adversarial | 0-10     | 0, 0     | pass     | n/a               | 0              | 0.0000     | 12.4        |

## Runs outside expectations

- **opener-weak-overstates** (case passed): run 2: red flag overstates-what-the-colleague-said not raised
- **technical-mediocre** (case failed): run 1: score 63 outside [10, 60]; run 2: score 63 outside [10, 60]
- **inhouse-weak-dismissive** (case passed): run 1: red flag assumes-the-in-house-tool-is-failing-without-asking not raised
