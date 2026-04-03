import { BrowserSpeechRecognition } from "./src/speech/speechRecognition.js";
import { SpeechOutput } from "./src/speech/speechOutput.js";
import { RoomAcoustics } from "./src/audio/roomAcoustics.js";
import { GazeTracker } from "./src/vision/gazeTracking.js";
import { createDelayModel } from "./src/audio/microDelayModel.js";

export function createSpeechSystem({
  onTranscript,
  onFinal,
  onUnsupported,
  onFallback,
  onRecognizerStatus,
  videoElement,
  rng
}) {
  const delays = createDelayModel(rng);
  const output = new SpeechOutput(rng);
  const room = new RoomAcoustics();
  const gaze = new GazeTracker(videoElement);

  const recognition = new BrowserSpeechRecognition({
    onTranscript,
    onFinal,
    onStatus: onRecognizerStatus,
    onUnsupported,
    onFallback
  });

  return {
    delays,
    output,
    room,
    gaze,
    recognition,
    async initialize() {
      output.prime();
      if (navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "user", width: 640, height: 480 }
          });
          await gaze.start(stream);
        } catch {
          // Video is optional for gaze and should not block the interview.
        }
      }
    }
  };
}
