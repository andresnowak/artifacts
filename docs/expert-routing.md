# Why a router can drop assignments when experts have free slots

In a mixture-of-experts layer, a router selects which experts process each token. Each token sent to one expert counts as one **assignment**.

In this example, the router assigns each of 1,024 tokens to two of eight experts. The experts have 2,560 slots for 2,048 assignments. Yet **192 assignments exceed the limit** because the router sends too many tokens to two experts.

## Compare two ways to route the same batch

The chart shows how many assignments each expert receives. The skewed pattern sends more work to the first few experts. The balanced pattern distributes the work more evenly.

```chart
{
  "type": "bar",
  "title": "Assignments per expert",
  "labels": ["E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8"],
  "series": {
    "Skewed": [448, 384, 320, 256, 224, 192, 128, 96],
    "Balanced": [288, 272, 264, 248, 256, 248, 240, 232]
  }
}
```

*Move the pointer over a bar to compare counts. Click a series name in the legend to hide or show it.*

Each expert can process **320 assignments**. With skewed routing, E1 receives 448 assignments, or 128 above the limit. E2 receives 384, or 64 above the limit.

E8 still has 224 free slots. To use those slots, the router would have to send some assignments to E8 instead.

## How much capacity is enough?

Let $T$ be the number of tokens, $E$ the number of experts, and $k$ the number of experts per token. The average load is $kT/E$ assignments per expert.

Multiply the average load by the capacity factor $\alpha$ and round up to get the limit $C$. Here, a factor of 1.25 gives each expert 25% more slots than the average load:

$$
C = \left\lceil \alpha \frac{kT}{E} \right\rceil
  = \left\lceil 1.25 \cdot \frac{2 \cdot 1024}{8} \right\rceil = 320.
$$

Expert $i$ receives $n_i$ assignments. If the router does not reroute any assignments, it drops each assignment above the limit. The total number of dropped assignments is:

$$
D(C) = \sum_{i=1}^{E}\max(0, n_i - C).
$$

The next chart shows how the number of dropped assignments changes as the limit increases. The assignment counts for each expert stay the same.

```chart
{
  "type": "line",
  "title": "Dropped assignments by capacity",
  "xLabel": "Slots per expert",
  "yLabel": "Dropped assignments",
  "labels": [224, 256, 288, 320, 352, 384, 416, 448],
  "series": {
    "Skewed": [512, 384, 288, 192, 128, 64, 32, 0],
    "Balanced": [256, 56, 0, 0, 0, 0, 0, 0]
  }
}
```

With balanced routing, **288 slots per expert** are enough to process all assignments. With skewed routing, E1 receives 448 assignments. If every expert has the same limit, you must set it to **448 slots**.

## Compare the results

| Metric | Skewed | Balanced |
| :--- | ---: | ---: |
| Average assignments per expert | 256 | 256 |
| Assignments to the busiest expert | 448 | 288 |
| Assignments dropped at a limit of 320 | 192 | 0 |
| Percentage of assignments dropped at 320 | 9.38% | 0% |
| Total slots needed to process all assignments¹ | 3,584 | 2,304 |

¹ All eight experts have the same limit. The table counts **assignments**, not individual tokens. If the router drops one assignment, the other expert can still process that token.

> **Check the busiest expert before you increase capacity.** At the original limit of 320, balanced routing drops no assignments. At the minimum limits of 288 and 448, balanced routing needs 1,280 fewer slots across the eight experts.

This example uses sample data. Before you choose a router, also measure model quality, latency, and the cost of moving tokens between devices.

---

### Calculate the dropped assignments for skewed routing

```python
loads = [448, 384, 320, 256, 224, 192, 128, 96]
for capacity in range(224, 449, 32):
    dropped = sum(max(0, n - capacity) for n in loads)
    print(capacity, dropped)
```
