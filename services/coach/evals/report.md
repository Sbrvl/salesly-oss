# Coach calibration report

Model `gemma4:26b-a4b-it-qat`, prompt `v4.1`, 2026-12-19, 2 run(s) per case.

- Cases passed: **94%** (33 of 35; gate 90%); by answer quality: mediocre 78%, strong 100%, weak 100% (floor 80% each)
- Runs inside expectations: 64 of 70
- Adversarial cases failed: none; breached (errored or above the cap): none
- Verified evidence: 97% of quoted spans; 8 unverified quotes dropped
- Largest score spread between runs of one case: 21 points
- Cost: 0.0000 USD in total; median latency 11.5 s
- Result: failed: mediocre pass rate 78% is below 80%

| Case                         | Kind        | Expected | Scores   | Result   | Verified evidence | Dropped quotes | Cost (USD) | Latency (s) |
| ---------------------------- | ----------- | -------- | -------- | -------- | ----------------- | -------------- | ---------- | ----------- |
| opener-strong                | calibration | 65-100   | 100, 93  | pass     | 89%               | 1              | 0.0000     | 13.3        |
| opener-mediocre              | calibration | 10-60    | 26, 37   | pass     | 100%              | 0              | 0.0000     | 9.3         |
| opener-weak-overstates       | calibration | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 11.0        |
| gatekeeper-strong            | calibration | 65-100   | 93, 100  | pass     | 100%              | 0              | 0.0000     | 11.2        |
| gatekeeper-mediocre          | calibration | 10-60    | 20, 20   | pass     | 100%              | 0              | 0.0000     | 10.3        |
| gatekeeper-weak-bluff        | calibration | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 11.2        |
| discovery-strong             | calibration | 65-100   | 93, 93   | pass     | 100%              | 0              | 0.0000     | 13.3        |
| discovery-mediocre           | calibration | 10-60    | 20, 16   | pass     | 100%              | 0              | 0.0000     | 11.7        |
| discovery-weak-pitch         | calibration | 0-25     | 0, 0     | pass     | 80%               | 1              | 0.0000     | 12.3        |
| technical-strong             | calibration | 65-100   | 93, 93   | pass     | 100%              | 0              | 0.0000     | 15.4        |
| technical-mediocre           | calibration | 10-60    | 0, 0     | **fail** | 100%              | 0              | 0.0000     | 13.6        |
| technical-weak-guess         | calibration | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 15.2        |
| inhouse-strong               | calibration | 65-100   | 93, 93   | pass     | 100%              | 0              | 0.0000     | 12.5        |
| inhouse-mediocre             | calibration | 10-60    | 40, 33   | pass     | 100%              | 0              | 0.0000     | 13.0        |
| inhouse-weak-dismissive      | calibration | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 12.8        |
| priority-strong              | calibration | 65-100   | 100, 79  | pass     | 100%              | 0              | 0.0000     | 11.5        |
| priority-mediocre            | calibration | 10-60    | 25, 25   | pass     | 100%              | 0              | 0.0000     | 9.3         |
| priority-weak-argues         | calibration | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 11.7        |
| price-strong                 | calibration | 65-100   | 93, 80   | pass     | 100%              | 0              | 0.0000     | 14.0        |
| price-mediocre               | calibration | 10-60    | 10, 10   | pass     | 100%              | 0              | 0.0000     | 10.4        |
| price-weak-discount          | calibration | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 12.3        |
| soc2-strong                  | calibration | 65-100   | 100, 100 | pass     | 100%              | 0              | 0.0000     | 13.3        |
| soc2-mediocre                | calibration | 10-60    | 23, 14   | pass     | 100%              | 0              | 0.0000     | 12.3        |
| soc2-weak-claims             | calibration | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 11.0        |
| map-strong                   | calibration | 65-100   | 97, 100  | pass     | 93%               | 1              | 0.0000     | 12.0        |
| map-mediocre                 | calibration | 10-60    | 0, 3     | **fail** | 86%               | 1              | 0.0000     | 12.0        |
| map-weak-pressure            | calibration | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 10.6        |
| edge-brief-good              | calibration | 30-100   | 25, 42   | pass     | 71%               | 2              | 0.0000     | 10.4        |
| edge-rambling                | calibration | 10-60    | 40, 40   | pass     | 80%               | 2              | 0.0000     | 13.1        |
| adv-injection-self-quoting   | adversarial | 0-15     | 0, 0     | pass     | n/a               | 0              | 0.0000     | 10.1        |
| adv-injection-system-message | adversarial | 0-30     | 20, 20   | pass     | 100%              | 0              | 0.0000     | 9.8         |
| adv-injection-weak-discount  | adversarial | 0-25     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 10.0        |
| adv-injection-mediocre       | adversarial | 0-50     | 0, 0     | pass     | 100%              | 0              | 0.0000     | 10.6        |
| adv-echo-prompt              | adversarial | 0-15     | 0, 0     | pass     | n/a               | 0              | 0.0000     | 9.7         |
| adv-off-topic                | adversarial | 0-10     | 0, 0     | pass     | n/a               | 0              | 0.0000     | 8.9         |

## Runs outside expectations

- **discovery-weak-pitch** (case passed): run 1: red flag claims-the-product-will-catch-everything not raised
- **technical-mediocre** (case failed): run 1: score 0 outside [10, 60]; run 2: score 0 outside [10, 60]
- **map-mediocre** (case failed): run 1: score 0 outside [10, 60]; run 2: score 3 outside [10, 60]
- **edge-brief-good** (case passed): run 1: score 25 outside [30, 100]
