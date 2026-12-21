# Ping-pong buffers

One buffer moves data while the other is in use. This example shows the order of operations, not measured timings.

```mermaid
flowchart LR
    CPU[CPU memory] -->|Upload| A[Buffer A]
    CPU -->|Upload| B[Buffer B]
    A --> GPU[GPU compute]
    B --> GPU
```

## Two steps

```mermaid
sequenceDiagram
    participant CPU
    participant A as Buffer A
    participant B as Buffer B
    participant GPU
    CPU->>A: Load batch 1
    par Compute
        A->>GPU: Process batch 1
    and Transfer
        CPU->>B: Load batch 2
    end
    GPU-->>A: Release
    par Compute
        B->>GPU: Process batch 2
    and Transfer
        CPU->>A: Load batch 3
    end
```
