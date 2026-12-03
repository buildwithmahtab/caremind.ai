"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Loader2,
  Mic,
  Send,
  ShieldAlert,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import type { ConversationTurn, Patient } from "@/types/caremind";

interface VoiceAssistantViewProps {
  patients: Patient[];
  loading: boolean;
}

export function VoiceAssistantView({
  patients,
  loading,
}: VoiceAssistantViewProps) {
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const activePatientId = selectedPatientId || patients[0]?.id || "";

  const [history, setHistory] = useState<ConversationTurn[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [messageInput, setMessageInput] = useState("");
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [sending, setSending] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [micPermission, setMicPermission] = useState<
    "unknown" | "granted" | "denied" | "unsupported"
  >("unknown");
  const [emergencyBanner, setEmergencyBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (!activePatientId) return;
    let cancelled = false;
    api.patients
      .chatHistory(activePatientId)
      .then((turns) => {
        if (!cancelled) {
          setHistory(turns);
          const lastEmergency = [...turns]
            .reverse()
            .find((t) => t.role === "assistant" && t.emergency_escalated);
          setEmergencyBanner(lastEmergency ? lastEmergency.content : null);
        }
      })
      .catch(() => {
        if (!cancelled) setHistory([]);
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activePatientId]);

  function speakText(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-IN";
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }

  async function startRecording() {
    setError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setMicPermission("unsupported");
      setError("Microphone recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setMicPermission("granted");
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setTranscribing(true);
        try {
          const stt = await api.voice.transcribe(blob);
          setMessageInput(stt.transcript);
          await sendMessage(stt.transcript);
        } catch (err) {
          setError(
            err instanceof Error ? err.message : "Voice transcription failed."
          );
        } finally {
          setTranscribing(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setMicPermission("denied");
      setError(
        "Microphone permission was denied. Allow microphone access or type your message below."
      );
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  }

  async function sendMessage(textOverride?: string) {
    const text = (textOverride ?? messageInput).trim();
    if (!text || !activePatientId) return;

    setSending(true);
    setError(null);
    try {
      const res = await api.patients.chat(activePatientId, text, "hinglish");
      setMessageInput("");
      if (res.emergency_escalated) {
        setEmergencyBanner(res.assistant_reply);
      } else {
        setEmergencyBanner(null);
      }
      const updated = await api.patients.chatHistory(activePatientId);
      setHistory(updated);
      speakText(res.assistant_reply);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to send message."
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6">
      <Alert className="border-primary/20 bg-primary/5">
        <Mic className="size-4 text-primary" />
        <AlertTitle className="text-xs font-semibold">
          Push-to-Talk Hinglish Voice Assistant (MVP)
        </AlertTitle>
        <AlertDescription className="text-xs">
          Records audio only when you click Start Recording, transcribes via
          Gemini on the backend, enforces deterministic emergency escalation
          (112) and guardrails, and plays back responses using browser speech
          synthesis.
        </AlertDescription>
      </Alert>

      {emergencyBanner && (
        <Alert variant="destructive">
          <ShieldAlert className="size-4" />
          <AlertTitle>Emergency Escalation (Call 112)</AlertTitle>
          <AlertDescription className="text-xs font-medium">
            {emergencyBanner}
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Patient Follow-up Session</CardTitle>
          <CardDescription>
            Select a synthetic patient and speak in Hindi, Hinglish, or English
            (or type below).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="voice-patient-select"
                className="text-xs font-medium text-muted-foreground"
              >
                Patient profile
              </label>
              <select
                id="voice-patient-select"
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
                value={activePatientId}
                onChange={(e) => {
                  setSelectedPatientId(e.target.value);
                  setHistoryLoading(true);
                  setError(null);
                  setEmergencyBanner(null);
                }}
                disabled={loading || patients.length === 0}
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.display_name} ({p.age} yrs · {p.language})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="text-[11px]">
                Mic: {micPermission}
              </Badge>
              {!recording ? (
                <Button
                  variant="outline"
                  className="gap-1.5"
                  onClick={() => void startRecording()}
                  disabled={!activePatientId || transcribing || sending}
                >
                  <Mic className="size-4 text-primary" />
                  Start Recording
                </Button>
              ) : (
                <Button
                  variant="destructive"
                  className="gap-1.5"
                  onClick={stopRecording}
                >
                  <Square className="size-4" />
                  Stop Recording
                </Button>
              )}

              {speaking ? (
                <Button variant="outline" size="sm" onClick={stopSpeaking}>
                  <VolumeX className="mr-1.5 size-4" />
                  Stop Audio
                </Button>
              ) : null}
            </div>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs">{error}</AlertDescription>
            </Alert>
          )}

          <div className="max-h-80 space-y-3 overflow-y-auto rounded-md border bg-muted/20 p-4">
            {historyLoading ? (
              <p className="text-xs text-muted-foreground">Loading history...</p>
            ) : history.length === 0 ? (
              <p className="text-center text-xs text-muted-foreground">
                No conversation turns yet. Click Start Recording or type a
                Hinglish message below (e.g. &quot;Mujhe walking tips chahiye&quot;).
              </p>
            ) : (
              history.map((turn) => (
                <div
                  key={turn.id}
                  className={`rounded-md p-3 text-xs ${
                    turn.role === "user"
                      ? "ml-8 bg-primary/10 text-foreground"
                      : turn.emergency_escalated
                        ? "mr-8 border border-destructive/40 bg-destructive/10 text-foreground"
                        : "mr-8 border bg-background text-foreground"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="font-semibold capitalize">
                      {turn.role}
                    </span>
                    {turn.role === "assistant" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-[11px]"
                        onClick={() => speakText(turn.content)}
                      >
                        <Volume2 className="mr-1 size-3" />
                        Play
                      </Button>
                    )}
                  </div>
                  <p>{turn.content}</p>
                </div>
              ))
            )}
          </div>

          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
          >
            <Input
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              placeholder={
                transcribing
                  ? "Transcribing audio..."
                  : "Type in Hindi, Hinglish, or English..."
              }
              disabled={!activePatientId || transcribing || sending}
            />
            <Button
              type="submit"
              disabled={
                !activePatientId || !messageInput.trim() || transcribing || sending
              }
            >
              {sending || transcribing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
