# Loop State

The loop has not started yet.
Phase 1 is next: the loop plans its first slice on its first wake.
The JSON block below is the loop's own state; edit it only if you know what you are doing.

## Machine state

```json
{
  "version": 1,
  "phase": 1,
  "slice": null,
  "phases": {
    "1": {
      "status": "not_started",
      "blocked": []
    },
    "2": {
      "status": "not_started",
      "blocked": []
    },
    "3": {
      "status": "not_started",
      "blocked": []
    },
    "4": {
      "status": "not_started",
      "blocked": []
    },
    "5": {
      "status": "not_started",
      "blocked": []
    },
    "6": {
      "status": "not_started",
      "blocked": []
    }
  },
  "lastWake": "",
  "nextAction": "plan first slice of Phase 1",
  "blockers": []
}
```

## Verified / Assumed

- Verified: nothing yet.
- Assumed: nothing yet.
