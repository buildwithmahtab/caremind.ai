def test_health_check(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_seeded_profiles_and_tips_are_available(client):
    assert len(client.get("/api/v1/patients").json()) == 3
    tips = client.get("/api/v1/care-tips").json()
    assert len(tips) >= 20
    assert all(tip["is_demo"] for tip in tips)


def test_patient_crud_and_validation(client):
    patient = {"display_name": "Taylor Rivera", "age": 35, "conditions": ["Asthma"]}
    created = client.post("/api/v1/patients", json=patient)
    assert created.status_code == 201
    patient_id = created.json()["id"]
    assert client.get(f"/api/v1/patients/{patient_id}").status_code == 200
    updated = client.patch(f"/api/v1/patients/{patient_id}", json={"age": 36})
    assert updated.status_code == 200
    assert updated.json()["age"] == 36
    assert client.delete(f"/api/v1/patients/{patient_id}").status_code == 204
    assert client.get(f"/api/v1/patients/{patient_id}").status_code == 404
    assert client.post("/api/v1/patients", json={**patient, "age": 999}).status_code == 422


def test_care_tip_category_filter(client):
    response = client.get("/api/v1/care-tips", params={"category": "Sleep"})
    assert response.status_code == 200
    assert response.json()
    assert {tip["category"] for tip in response.json()} == {"Sleep"}
