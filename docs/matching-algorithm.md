# Rules and controls

Trim CSV cells. Keep leading zeros and case in references. Names compare lowercase. Score 40 for a nonempty matching reference, 30 for equal paise, 20 for name, 10 for dates within three calendar days. Scores are heuristics. Confirm only a score of 100 and exactly one occurrence on each side. This produces disjoint edges without assignment optimization.

For review, union up to 16 free credits per reference, case-sensitive name and remaining balance. Sort by score. Equal scores preserve input order. Check for a same-name pair summing to the balance among shortlisted credits. Other free credits remain manually available. Reject removes a pair. Undo pops a human action on replay.

Amounts use integer paise up to INR 1 billion per row, at most 10,000 rows per side. Reject extra decimals. Apply the lesser of credit and outstanding once. Lock surplus on that credit. Gross credits equal confirmed plus unallocated. Expected equals confirmed plus outstanding. Negative rows contribute only to refunds.

In Lab, reference takes the first bank row for a reference and greedy takes the first free equal amount. Safe uses production rules. B1 belongs to 02 and B2 to 01. Input order tricks greedy into swapping them. The labels never enter production scoring.