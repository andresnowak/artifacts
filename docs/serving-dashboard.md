# Inference benchmark

Illustrative load test · same model, two serving configurations. Filter by concurrency to compare the runs.

```dashboard
{
  "xLabel": "Concurrent requests",
  "labels": [1, 2, 4, 8, 16, 32, 64, 128, 256, 512],
  "series": {
    "Baseline": [48, 91, 171, 314, 546, 831, 1020, 1152, 1105, 984],
    "Batched": [45, 88, 179, 339, 663, 1197, 1931, 2680, 3072, 3012],
    "p50": [21, 22, 23, 26, 31, 41, 61, 103, 188, 385],
    "p95": [37, 39, 42, 48, 60, 85, 146, 282, 577, 1384],
    "GPU %": [8, 12, 20, 29, 41, 58, 73, 89, 96, 98],
    "Errors %": [0, 0, 0, 0, 0, 0, 0.01, 0.05, 0.25, 2.8]
  },
  "rows": [
    [
      {"type":"metric", "title":"Peak · baseline", "column":"Baseline", "stat":"max", "unit":" tok/s"},
      {"type":"metric", "title":"Peak · batched", "column":"Batched", "stat":"max", "unit":" tok/s"},
      {"type":"metric", "title":"Worst p95", "column":"p95", "stat":"max", "unit":" ms"},
      {"type":"progress", "title":"Peak GPU load", "column":"GPU %", "stat":"max", "goal":100, "unit":"%"}
    ],
    [
      {"type":"line", "logX":true, "title":"Throughput", "columns":["Baseline","Batched"], "yLabel":"tokens / s"},
      {"type":"area", "logX":true, "title":"Batched latency", "columns":["p50","p95"], "yLabel":"ms"}
    ],
    [
      {"type":"bar", "logX":true, "title":"GPU utilization", "columns":["GPU %"], "yLabel":"%"},
      {"type":"scatter", "logX":true, "title":"Failed requests", "columns":["Errors %"], "yLabel":"%"}
    ],
    [
      {"type":"table", "title":"Measurements · rates in tokens/s, latencies in ms"}
    ]
  ]
}
```

**Where to stop:** Batched throughput peaks at 256 concurrent requests. Doubling concurrency again lowers throughput and more than doubles p95 latency.
