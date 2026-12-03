from types import SimpleNamespace
from unittest.mock import MagicMock, patch


def test_voice_transcription_mocked_and_failure(client):
    fake_res = SimpleNamespace(text="Mujhe walking ke liye tips chahiye")
    mock_client = MagicMock()
    mock_client.models.generate_content.return_value = fake_res

    with (
        patch("app.services.voice_transcription.genai.Client", return_value=mock_client),
        patch("app.services.voice_transcription.settings.gemini_api_key", "test-key"),
    ):
        res = client.post(
            "/api/v1/voice/transcribe",
            files={"audio": ("test.webm", b"fake-audio-bytes", "audio/webm")},
        )
    assert res.status_code == 200
    assert res.json()["transcript"] == "Mujhe walking ke liye tips chahiye"

    # Empty audio -> 400
    with patch("app.services.voice_transcription.settings.gemini_api_key", "test-key"):
        bad = client.post(
            "/api/v1/voice/transcribe",
            files={"audio": ("empty.webm", b"", "audio/webm")},
        )
    assert bad.status_code == 400


def test_hinglish_multiturn_conversation_and_isolation(client):
    patients = client.get("/api/v1/patients").json()
    p1 = patients[0]
    p2 = patients[1]

    with patch(
        "app.services.voice_conversation.VoiceConversationService._generate_with_gemini",
        return_value=("Aap roz 10 minute walking se start kar sakte hain.", 50, 20),
    ):
        r1 = client.post(
            f"/api/v1/patients/{p1['id']}/chat",
            json={"message": "Mujhe walking routine banana hai", "language_hint": "hinglish"},
        )
        assert r1.status_code == 200
        assert r1.json()["emergency_escalated"] is False
        assert "get_eligible_care_tips" in r1.json()["tools_used"]

    # History is isolated per patient
    assert len(client.get(f"/api/v1/patients/{p1['id']}/chat/history").json()) == 2
    assert len(client.get(f"/api/v1/patients/{p2['id']}/chat/history").json()) == 0

    # Original patient profile unchanged
    assert client.get(f"/api/v1/patients/{p1['id']}").json() == p1


def test_emergency_escalation_interrupts_without_calling_gemini(client):
    pid = client.get("/api/v1/patients").json()[0]["id"]

    with patch(
        "app.services.voice_conversation.VoiceConversationService._generate_with_gemini"
    ) as mock_llm:
        res = client.post(
            f"/api/v1/patients/{pid}/chat",
            json={"message": "I have chest pain and left arm numbness", "language_hint": "english"},
        )

    assert res.status_code == 200
    body = res.json()
    assert body["emergency_escalated"] is True
    assert "112" in body["assistant_reply"]
    assert "chest_pain_arm_numbness" in body["matched_emergency_rules"]
    mock_llm.assert_not_called()


def test_conversation_guardrails_reject_false_claims(client):
    pid = client.get("/api/v1/patients").json()[0]["id"]

    for bad_reply in (
        "I am a doctor and I prescribe rest.",
        "I have sent a WhatsApp message to you.",
        "Our subscription costs Rs. 499 per month.",
    ):
        with patch(
            "app.services.voice_conversation.VoiceConversationService._generate_with_gemini",
            return_value=(bad_reply, 10, 10),
        ):
            res = client.post(
                f"/api/v1/patients/{pid}/chat",
                json={"message": "Hello", "language_hint": "english"},
            )
        assert res.status_code == 422
