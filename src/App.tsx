import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Mic, Square } from "lucide-react";
import "./App.css";

function App() {
  const [greetMsg, setGreetMsg] = useState("");
  const [name, setName] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    const unlisten = listen("toggle-recording", () => {
      toggleRecording();
    });

    return () => {
      unlisten.then((f) => f());
    };
  }, [isRecording]); // depend on isRecording to get current state

  const toggleRecording = async () => {
    // We need to use the functional update or ref to get the current isRecording value
    // because the event listener closure might capture stale state.
    // However, since we're calling this from an event listener, let's look at how to best handle state.
    // Actually, checking the state inside the listener is tricky with closures.
    // A ref pattern is better for the current state.

    // Changing approach to use a ref for isRecording to access it inside the listener
    // But since I can't easily change the useEffect dependency to include the function without recreating the listener
    // I will use a ref to track recording state for the event listener.
    handleToggle();
  };

  // Use a ref to track recording state for the event listener
  const isRecordingRef = useRef(false);

  // Update ref when state changes
  useEffect(() => {
    isRecordingRef.current = isRecording;
  }, [isRecording]);

  const handleToggle = async () => {
    if (isRecordingRef.current) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Determine supported MIME type
      let mimeType = "";
      if (MediaRecorder.isTypeSupported("audio/mp4")) {
        mimeType = "audio/mp4"; // Safari/WebKit preferred
      } else if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
        mimeType = "audio/webm;codecs=opus";
      } else {
        mimeType = "audio/webm";
      }
      console.log("Using MIME type:", mimeType);

      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        console.log("Blob Created. Size:", blob.size, "Type:", blob.type);

        if (blob.size === 0) {
          console.error("Recording failed: Blob is empty");
          return;
        }

        const url = URL.createObjectURL(blob);
        console.log("Recording stopped, audio URL created:", url);
        setAudioUrl(url);
        setPlaybackError(null);

        // Stop all tracks to release microphone
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Error accessing microphone:", err);
      setPlaybackError("Could not access microphone: " + String(err));
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  async function greet() {
    setGreetMsg(await invoke("greet", { name }));
  }

  return (
    <main className="container flex flex-col items-center justify-center h-screen bg-background text-foreground p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Voice to Text</CardTitle>
          <CardDescription>Press Right Command to record</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4">
          <div className="flex items-center justify-center p-8 bg-muted rounded-full w-32 h-32 relative">
            {isRecording ? (
              <div className="absolute inset-0 rounded-full animate-ping bg-red-400 opacity-75"></div>
            ) : null}
            {isRecording ? <Mic className="w-12 h-12 text-red-500 z-10" /> : <Mic className="w-12 h-12 text-muted-foreground z-10" />}
          </div>

          <div className="text-center">
            {isRecording ? "Recording..." : audioUrl ? "Recording saved" : "Ready to record"}
          </div>

          {audioUrl && !isRecording && (
            <div className="w-full mt-4">
              {playbackError && (
                <div className="text-red-500 text-sm mb-2">
                  Playback Error: {playbackError}
                </div>
              )}
              <audio
                controls
                src={audioUrl}
                className="w-full"
                onError={(e) => {
                  const error = e.currentTarget.error;
                  console.error("Audio playback error detailed:", error);
                  setPlaybackError(error ? `Code ${error.code}: ${error.message}` : "Unknown error");
                }}
              />
            </div>
          )}

        </CardContent>
        <CardFooter className="flex justify-center">
          <Button
            onClick={isRecording ? stopRecording : startRecording}
            variant={isRecording ? "destructive" : "default"}
          >
            {isRecording ? <><Square className="w-4 h-4 mr-2" /> Stop Recording</> : <><Mic className="w-4 h-4 mr-2" /> Start Recording</>}
          </Button>
        </CardFooter>
      </Card>

      <div className="mt-8 p-4 border rounded-lg bg-card text-card-foreground w-full max-w-md hidden">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            greet();
          }}
        >
          <input
            id="greet-input"
            className="flex-1 p-2 border rounded bg-background"
            onChange={(e) => setName(e.currentTarget.value)}
            placeholder="Enter a name..."
          />
          <Button type="submit">Greet</Button>
        </form>
        <p className="mt-2 text-center">{greetMsg}</p>
      </div>
    </main>
  );
}

export default App;
