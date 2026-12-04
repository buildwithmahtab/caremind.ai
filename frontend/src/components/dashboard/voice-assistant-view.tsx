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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import type { ConversationTurn, Patient } from "@/types/caremind";

interface VoiceAssistantViewProps {
  patients: Patient[];
  loading: boolean;
}

const QUICK_PROMPTS = [
  "Mujhe walking tips chahiye",
  "Daily hydration routine batao",
  "Aaj ka care follow-up kya hai?",
];

function getInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "P"
  );
}

export function VoiceAssistantView({
  patients,
  loading,
}: VoiceAssistantViewProps) {
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const activePatientId = selectedPatientId || patients[0]?.id || "";
  const activePatient =
    patients.find((p) => p.id === activePatientId) ?? patients[0] ?? null;

  const [history, setHistory] = useState<ConversationTurn[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [messageInput, setMessageInput] = useState("");
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [sending, setSending] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [micPermission, setMicPermission] = useState<
    "ready" | "granted" | "denied" | "unsupported"
  >("ready");
  const [emergencyBanner, setEmergencyBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const scrollBottomRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    scrollBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, sending, transcribing]);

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

  const voiceStatusLabel = recording
    ? "Listening..."
    : transcribing
      ? "Transcribing audio..."
      : sending
        ? "Thinking..."
        : speaking
          ? "Speaking response..."
          : "Tap mic to speak";

  return (
    <div className="space-y-4">
      {emergencyBanner && (
        <Alert variant="destructive">
          <ShieldAlert className="size-4" />
          <AlertTitle>Emergency Escalation (Call 112)</AlertTitle>
          <AlertDescription className="text-xs font-medium">
            {emergencyBanner}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left: Real Voice Assistant Console */}
        <Card className="flex flex-col justify-between gap-6 p-5 lg:col-span-4">
          <div className="space-y-2">
            <label
              htmlFor="voice-patient-select"
              className="text-xs font-medium text-muted-foreground"
            >
              Active patient
            </label>
            <select
              id="voice-patient-select"
              className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm"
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

          <div className="flex flex-col items-center justify-center py-6 text-center">
            <div className="relative flex items-center justify-center">
              {(recording || speaking) && (
                <span
                  className={`absolute size-28 rounded-full animate-ping opacity-20 ${
                    recording ? "bg-destructive" : "bg-primary"
                  }`}
                />
              )}
              <button
                type="button"
                onClick={() => {
                  if (recording) {
                    stopRecording();
                  } else {
                    void startRecording();
                  }
                }}
                disabled={!activePatientId || transcribing || sending}
                aria-label={recording ? "Stop recording" : "Start recording"}
                className={`relative flex size-24 items-center justify-center rounded-full border-4 transition-all ${
                  recording
                    ? "border-destructive/40 bg-destructive text-destructive-foreground scale-105"
                    : speaking
                      ? "border-primary/40 bg-primary text-primary-foreground"
                      : "border-border bg-secondary text-foreground hover:border-primary/50 hover:bg-primary hover:text-primary-foreground"
                } disabled:opacity-50`}
              >
                {transcribing || sending ? (
                  <Loader2 className="size-8 animate-spin" />
                ) : recording ? (
                  <Square className="size-7" />
                ) : (
                  <Mic className="size-8" />
                )}
              </button>
            </div>

            <div className="mt-5 flex h-5 items-center justify-center gap-1">
              {[0, 1, 2, 3, 4].map((bar) => (
                <span
                  key={bar}
                  className={`w-1 rounded-full transition-all ${
                    recording || speaking
                      ? "animate-pulse bg-primary"
                      : "bg-muted-foreground/30"
                  }`}
                  style={{
                    height:
                      recording || speaking
                        ? `${10 + ((bar * 7) % 12)}px`
                        : "6px",
                    animationDelay: `${bar * 110}ms`,
                  }}
                />
              ))}
            </div>

            <p className="mt-2 text-sm font-medium text-foreground">
              {voiceStatusLabel}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Hindi, Hinglish, or English
            </p>

            {speaking && (
              <Button
                variant="outline"
                size="sm"
                className="mt-3 gap-1.5"
                onClick={stopSpeaking}
              >
                <VolumeX className="size-3.5" />
                Stop audio
              </Button>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Quick voice prompts
            </p>
            <div className="flex flex-col gap-1.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={!activePatientId || sending || transcribing}
                  onClick={() => void sendMessage(prompt)}
                  className="rounded-lg border border-border/80 bg-background/50 px-3 py-2 text-left text-xs text-foreground transition-colors hover:bg-accent disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </Card>

        {/* Right: ado-desk style Chat Workspace */}
        <Card className="flex h-[560px] flex-col gap-0 overflow-hidden p-0 lg:col-span-8">
          <header className="flex items-center justify-between gap-3 border-b px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar className="size-9">
                <AvatarFallback>
                  {activePatient ? getInitials(activePatient.display_name) : "P"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold text-foreground">
                  {activePatient?.display_name ?? "Care Assistant"}
                </h2>
                <p className="truncate text-xs text-muted-foreground">
                  {recording
                    ? "Listening..."
                    : speaking
                      ? "Speaking..."
                      : activePatient
                        ? `${activePatient.age} yrs · ${activePatient.language}`
                        : "Select a patient"}
                </p>
              </div>
            </div>

            <Badge variant="outline" className="text-xs font-medium">
              Mic: {micPermission}
            </Badge>
          </header>

          {error && (
            <div className="border-b px-4 py-2.5">
              <Alert variant="destructive">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs">{error}</AlertDescription>
              </Alert>
            </div>
          )}

          <ScrollArea className="min-h-0 flex-1">
            <div className="flex min-h-full flex-col gap-3 p-4">
              {historyLoading ? (
                <div className="flex flex-1 flex-col gap-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div
                      key={i}
                      className={`flex max-w-[60%] flex-col gap-1.5 ${
                        i % 2 === 0 ? "self-start" : "self-end items-end"
                      }`}
                    >
                      <div className="h-3 w-16 animate-pulse rounded bg-muted" />
                      <div
                        className={`h-10 animate-pulse rounded-2xl bg-muted ${
                          i % 2 === 0 ? "w-52" : "w-40"
                        }`}
                      />
                    </div>
                  ))}
                </div>
              ) : history.length === 0 ? (
                <div className="m-auto flex max-w-sm flex-col items-center gap-2 py-10 text-center">
                  <Avatar className="size-12">
                    <AvatarFallback>
                      <Mic className="size-5" />
                    </AvatarFallback>
                  </Avatar>
                  <p className="text-sm font-medium text-foreground">
                    Start a voice or text follow-up
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Tap the microphone or type a message in Hindi, Hinglish, or
                    English below.
                  </p>
                </div>
              ) : (
                history.map((turn) => {
                  const isUser = turn.role === "user";
                  return (
                    <div
                      key={turn.id}
                      className={`flex max-w-[82%] flex-col gap-1.5 ${
                        isUser ? "ml-auto items-end" : "items-start"
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {isUser ? "You" : "CareMind"}
                        </span>
                        {!isUser && (
                          <button
                            type="button"
                            onClick={() => speakText(turn.content)}
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] hover:bg-muted hover:text-foreground"
                          >
                            <Volume2 className="size-3" />
                            Play
                          </button>
                        )}
                      </div>
                      <div
                        className={`w-fit max-w-full rounded-xl px-3.5 py-2.5 text-sm whitespace-pre-wrap ${
                          isUser
                            ? "bg-primary text-primary-foreground"
                            : turn.emergency_escalated
                              ? "border border-destructive/40 bg-destructive/10 text-foreground"
                              : "bg-secondary text-secondary-foreground"
                        }`}
                      >
                        <p>{turn.content}</p>
                      </div>
                    </div>
                  );
                })
              )}

              {(sending || transcribing) && (
                <div className="flex items-start gap-2.5">
                  <Avatar className="size-7 shrink-0">
                    <AvatarFallback className="text-[10px]">CM</AvatarFallback>
                  </Avatar>
                  <div className="flex items-center gap-1 rounded-xl bg-secondary px-3 py-2.5">
                    {[0, 1, 2].map((dot) => (
                      <span
                        key={dot}
                        className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60"
                        style={{ animationDelay: `${dot * 120}ms` }}
                      />
                    ))}
                  </div>
                </div>
              )}
              <div ref={scrollBottomRef} />
            </div>
          </ScrollArea>

          <form
            className="flex items-end gap-2 border-t p-3"
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
          >
            <Button
              type="button"
              variant={recording ? "destructive" : "outline"}
              size="icon"
              className="size-10 shrink-0 rounded-xl"
              onClick={() => {
                if (recording) {
                  stopRecording();
                } else {
                  void startRecording();
                }
              }}
              disabled={!activePatientId || transcribing || sending}
              aria-label={recording ? "Stop recording" : "Start recording"}
            >
              {recording ? (
                <Square className="size-4" />
              ) : (
                <Mic className="size-4" />
              )}
            </Button>

            <Textarea
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder={
                transcribing
                  ? "Transcribing audio..."
                  : "Type in Hindi, Hinglish, or English..."
              }
              rows={1}
              className="min-h-10 max-h-28 flex-1 resize-none rounded-xl py-2.5"
              disabled={!activePatientId || transcribing || sending}
            />

            <Button
              type="submit"
              size="icon"
              className="size-10 shrink-0 rounded-xl"
              disabled={
                !activePatientId || !messageInput.trim() || transcribing || sending
              }
              aria-label="Send message"
            >
              {sending || transcribing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
