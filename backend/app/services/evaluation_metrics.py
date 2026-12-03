import math


def precision_at_k(recommended_ids: list[str], relevant_ids: set[str], k: int) -> float:
    """Fraction of top-K recommended items that are relevant.

    Denominator is min(k, len(recommended_ids)) when k > 0 and recommended_ids is non-empty;
    returns 0.0 if k <= 0 or recommended_ids is empty.
    """
    if k <= 0 or not recommended_ids:
        return 0.0
    top_k = recommended_ids[:k]
    hits = sum(1 for item_id in top_k if item_id in relevant_ids)
    return hits / len(top_k)


def recall_at_k(recommended_ids: list[str], relevant_eligible_ids: set[str], k: int) -> float:
    """Fraction of all relevant eligible items retrieved in the top-K.

    Returns 0.0 if k <= 0 or relevant_eligible_ids is empty.
    """
    if k <= 0 or not relevant_eligible_ids:
        return 0.0
    top_k = recommended_ids[:k]
    hits = sum(1 for item_id in top_k if item_id in relevant_eligible_ids)
    return hits / len(relevant_eligible_ids)


def ndcg_at_k(
    recommended_ids: list[str],
    relevance_grades: dict[str, float],
    k: int,
) -> float:
    """Normalized Discounted Cumulative Gain at K.

    Uses binary or graded relevance from relevance_grades.
    Returns 0.0 if k <= 0, recommended_ids is empty, or ideal DCG is 0.0.
    """
    if k <= 0 or not recommended_ids or not relevance_grades:
        return 0.0

    top_k = recommended_ids[:k]
    dcg = sum(
        relevance_grades.get(item_id, 0.0) / math.log2(idx + 2)
        for idx, item_id in enumerate(top_k)
    )

    ideal_grades = sorted(relevance_grades.values(), reverse=True)[:k]
    idcg = sum(
        grade / math.log2(idx + 2)
        for idx, grade in enumerate(ideal_grades)
        if grade > 0
    )
    if idcg == 0.0:
        return 0.0
    return dcg / idcg


def recommendation_coverage(
    all_recommended_sets: list[list[str]],
    all_eligible_ids: set[str],
) -> float:
    """Fraction of eligible care tips recommended at least once across all evaluated patients."""
    if not all_eligible_ids:
        return 0.0
    unique_recommended = {
        item_id for rec_list in all_recommended_sets for item_id in rec_list
    }
    return len(unique_recommended & all_eligible_ids) / len(all_eligible_ids)


def safety_exclusion_violations(
    recommended_ids: list[str],
    excluded_ids: set[str],
) -> int:
    """Count of explicitly excluded tips that appear in recommendations (target: 0)."""
    return sum(1 for item_id in recommended_ids if item_id in excluded_ids)
