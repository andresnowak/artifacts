# When experts get too many tokens

A mixture-of-experts layer can have enough room for every token and still drop work. In this example, **192 assignments overflow** even with 25% spare capacity across the layer.

## Where the work goes

Take 1,024 tokens and eight experts. Each token chooses two different experts. That gives us 2,048 assignments. The bars compare two illustrative ways of routing the same batch.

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

*Hover to compare counts. Click a legend label to hide a series.*

With a limit of **320 assignments per expert**, E1 is over by 128 and E2 by 64. Meanwhile, E8 has 224 empty slots. Those slots cannot help E1 unless the router changes its choices.

## How much capacity is enough?

For $T$ tokens, $E$ experts and $k$ choices per token, the average load is $kT/E$. A capacity factor $\alpha$ gives each expert this many slots:

$$
C = \left\lceil \alpha \frac{kT}{E} \right\rceil
  = \left\lceil 1.25 \cdot \frac{2 \cdot 1024}{8} \right\rceil = 320.
$$

If each expert receives $n_i$ assignments and there is no rerouting, only the excess above $C$ counts as overflow:

$$
D(C) = \sum_{i=1}^{E}\max(0, n_i - C).
$$

The next plot holds both routing patterns fixed and varies the limit. Each point is computed from the counts above.

```chart
{
  "type": "line",
  "title": "Overflow assignments by per-expert capacity",
  "labels": [224, 256, 288, 320, 352, 384, 416, 448],
  "series": {
    "Skewed": [512, 384, 288, 192, 128, 64, 32, 0],
    "Balanced": [256, 56, 0, 0, 0, 0, 0, 0]
  }
}
```

The balanced curve reaches zero at **288 slots**. The skewed curve needs **448**. Raising the limit for every expert to accommodate one busy expert is expensive.

## Same batch, different outcomes

| Metric | Skewed | Balanced |
| :--- | ---: | ---: |
| Mean assignments | 256 | 256 |
| Peak assignments | 448 | 288 |
| Overflow at 320 | 192 | 0 |
| Share dropped | 9.38% | 0% |
| Slots needed for zero overflow¹ | 3,584 | 2,304 |

¹ With a uniform capacity across all eight experts. Overflow counts **assignments**, not distinct tokens. A token might lose one assignment and still be processed by its other expert.

> **Takeaway:** Check the busiest expert before allocating more capacity. Here, balancing the load eliminates overflow at the original limit and saves 1,280 slots compared with provisioning for the skewed peak.

These are constructed counts, not training measurements. To choose a real router, also measure model quality, latency and the cost of moving tokens between devices.

---

### Reproduce the curve

```python
loads = [448, 384, 320, 256, 224, 192, 128, 96]
for capacity in range(224, 449, 32):
    dropped = sum(max(0, n - capacity) for n in loads)
    print(capacity, dropped)
```
