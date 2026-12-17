import React, { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { File } from "expo-file-system";
import { Link, Row, Small, T, rust } from "./ui";

function erase(uri) {
  if (!uri) return;
  try {
    const clip = new File(uri);
    if (clip.exists) clip.delete();
  } catch {
    /* The temporary file may have been purged. */
  }
}
function Playback({ uri }) {
  const player = useAudioPlayer(uri);
  const [error, warn] = useState(false);
  return (
    <>
      <Link
        onPress={async () => {
          try {
            await player.seekTo(0);
            player.play();
          } catch {
            warn(true);
          }
        }}
      >
        Прослушать
      </Link>
      {error && <Small>Не удалось воспроизвести запись.</Small>}
    </>
  );
}
export function Voice() {
  const [active, set] = useState(false),
    [error, warn] = useState("");
  if (active)
    return (
      <Recorder
        close={(message) => {
          warn(message || "");
          set(false);
        }}
      />
    );
  return (
    <>
      <Link onPress={() => set(true)}>Голос</Link>
      {!!error && (
        <Small accessibilityRole="alert" color={rust}>
          {error}
        </Small>
      )}
    </>
  );
}
function Recorder({ close }) {
  const [status, change] = useState("waiting");
  const phase = useRef("waiting"),
    path = useRef(null);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY, (s) => {
    if (s.hasError) fail();
    else if (s.isFinished) complete(s.url);
  });
  const { durationMillis } = useAudioRecorderState(recorder);
  function fail() {
    if (phase.current !== "closed")
      close("Не удалось записать голос. Попробуйте ещё раз.");
  }
  function complete(uri) {
    if (phase.current === "closed") {
      erase(uri);
      return;
    }
    if (phase.current === "ready") return;
    path.current = uri || recorder.uri;
    if (!path.current) return fail();
    phase.current = "ready";
    setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    change("ready");
  }
  async function stop() {
    if (phase.current !== "recording") return;
    phase.current = "stopping";
    change("stopping");
    try {
      await recorder.stop();
      complete(path.current || recorder.uri);
    } catch {
      fail();
    }
  }
  useEffect(() => {
    let mode = false;
    async function start() {
      try {
        const permission = await requestRecordingPermissionsAsync();
        if (phase.current === "closed") return;
        if (!permission.granted)
          return close(
            "Разрешите доступ к микрофону в настройках или введите текст.",
          );
        mode = true;
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
        if (phase.current === "closed") return;
        await recorder.prepareToRecordAsync();
        path.current = recorder.uri;
        if (phase.current === "closed") {
          erase(path.current);
          return;
        }
        recorder.record({ forDuration: 60 });
        phase.current = "recording";
        change("recording");
      } catch {
        fail();
      }
    }
    start();
    const sub = AppState?.addEventListener("change", (state) => {
      if (state === "background") close();
    });
    return () => {
      sub?.remove();
      const recording = phase.current === "recording";
      phase.current = "closed";
      if (recording) {
        try {
          recorder
            .stop()
            .catch(() => {})
            .finally(() => erase(path.current));
        } catch {
          erase(path.current);
        }
      } else erase(path.current);
      if (mode)
        setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: false,
        }).catch(() => {});
    };
  }, [recorder]);
  const seconds = Math.floor(durationMillis / 1000);
  return (
    <>
      {status === "ready" ? (
        <>
          <Small>
            Запись на устройстве. Введите запрос текстом. При выходе запись
            удалится.
          </Small>
          <Row adapt>
            <Playback uri={path.current} />
            <Link onPress={() => close()}>Удалить запись</Link>
          </Row>
        </>
      ) : (
        <>
          <T center>
            {status === "waiting"
              ? "Готовим микрофон…"
              : status === "stopping"
                ? "Завершаем запись…"
                : "Запись · " +
                  (seconds >= 60
                    ? "01:00"
                    : "00:" + String(seconds).padStart(2, "0"))}
          </T>
          <Row adapt>
            {status === "recording" && <Link onPress={stop}>Остановить</Link>}
            <Link onPress={() => close()}>Отменить запись</Link>
          </Row>
        </>
      )}
    </>
  );
}
