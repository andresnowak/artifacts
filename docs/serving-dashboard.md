# Inference benchmark

This example compares two ways to serve the same model. **Baseline** shows the reference configuration. **Batched** shows what happens when the server processes requests in groups.

Change the **Concurrent requests** range to compare loads. The charts use sample data.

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
      {"type":"metric", "title":"Baseline peak", "column":"Baseline", "stat":"max", "unit":" tok/s"},
      {"type":"metric", "title":"Batched peak", "column":"Batched", "stat":"max", "unit":" tok/s"},
      {"type":"metric", "title":"Highest p95 latency", "column":"p95", "stat":"max", "unit":" ms"},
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
      {"type":"table", "title":"Throughput (tokens/s) and latency (ms)"}
    ]
  ]
}
```

## How to read the results

- **Throughput** is the number of tokens the server produces per second.
- **p50** is the median response time. At **p95**, 95% of requests finish within the time shown.
- **GPU utilization** and **failed requests** show percentages.

In this example, batched throughput peaks at **3,072 tokens per second** with 256 concurrent requests. At 512 requests, throughput falls to 3,012 tokens per second. The p95 response time more than doubles, from 577 ms to 1,384 ms.
