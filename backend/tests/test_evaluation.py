import pytest
from app.services.evaluation_metrics import (
    ndcg_at_k,
    precision_at_k,
    recall_at_k,
    recommendation_coverage,
    safety_exclusion_violations,
)


def test_metrics_basic_and_edge_cases():
    # Precision@K
    assert precision_at_k(["a", "b", "c"], {"a", "c"}, k=3) == pytest.approx(2 / 3)
    assert precision_at_k(["a", "b"], {"a", "c"}, k=5) == pytest.approx(0.5)  # fewer than K
    assert precision_at_k([], {"a"}, k=5) == 0.0  # empty results

    # Recall@K
    assert recall_at_k(["a", "b"], {"a", "c", "d"}, k=2) == pytest.approx(1 / 3)
    assert recall_at_k(["a"], set(), k=5) == 0.0  # no relevant tips

    # NDCG@K
    assert ndcg_at_k(["a", "b"], {"a": 2.0, "b": 1.0}, k=2) == pytest.approx(1.0)
    assert ndcg_at_k([], {"a": 1.0}, k=2) == 0.0

    # Coverage
    assert recommendation_coverage([["a", "b"], ["b", "c"]], {"a", "b", "c", "d"}) == pytest.approx(0.75)
    assert recommendation_coverage([["a"]], set()) == 0.0

    # Safety violations
    assert safety_exclusion_violations(["a", "b"], {"b", "c"}) == 1
    assert safety_exclusion_violations(["a"], {"b", "c"}) == 0


def test_evaluation_endpoint_reproducibility_and_safety(client):
    patients_before = client.get("/api/v1/patients").json()

    run1 = client.post("/api/v1/evaluation/run", json={"k": 5, "random_seed": 42})
    run2 = client.post("/api/v1/evaluation/run", json={"k": 5, "random_seed": 42})

    assert run1.status_code == 200
    assert run2.status_code == 200

    b1 = run1.json()
    b2 = run2.json()

    assert b1["dataset_version"] == "eval_dataset_v1"
    assert b1["evaluated_patients"] == 4
    assert b1["k"] == 5
    assert b1["random_seed"] == 42

    # Reproducible baseline & CareMind metrics
    assert b1["caremind_metrics"] == b2["caremind_metrics"]
    assert b1["baseline_metrics"] == b2["baseline_metrics"]

    # Zero safety exclusion violations for both systems
    assert b1["caremind_metrics"]["safety_exclusion_violations"] == 0
    assert b1["baseline_metrics"]["safety_exclusion_violations"] == 0

    # No patient profile mutation
    patients_after = client.get("/api/v1/patients").json()
    assert patients_after == patients_before
