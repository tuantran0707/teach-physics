#!/usr/bin/env python3
"""Nhận dạng giọng nói tiếng Việt offline (Vosk) cho phần trả lời câu hỏi ở Bài 1.

Electron (src/main.js) chạy file này như một tiến trình con và nói chuyện bằng JSON,
mỗi dòng một thông điệp.

Vào (stdin):
  {"cmd": "listen", "session": 3, "grammar": ["a", "bê", "đáp án a", ...]}
  {"cmd": "stop"}
  {"cmd": "quit"}
Ra (stdout):
  {"type": "ready", "model": "..."}                      mô hình đã nạp xong
  {"type": "listening", "session": 3, "device": "..."}   micro bắt đầu thu
  {"type": "partial", "session": 3, "text": "..."}       đang nói dở
  {"type": "final", "session": 3, "text": "...", "conf": 0.93}
  {"type": "stopped", "session": 3}
  {"type": "error", "code": "...", "message": "..."}

Biến môi trường (không bắt buộc):
  STT_MODEL   thư mục mô hình Vosk (mặc định speech/model)
  STT_DEVICE  thiết bị ALSA cho arecord, ví dụ plughw:CARD=Lite,DEV=0
  STT_TEST_AUDIO  file PCM 16 kHz 16 bit mono dùng thay micro (để kiểm thử, không cần nói)
"""
import json
import os
import queue
import re
import shutil
import subprocess
import sys
import threading
import time

RATE = 16000
CHUNK_BYTES = 4000  # 0,125 giây âm thanh 16 bit mono
# Bỏ 0,3 giây đầu sau khi mở micro: còn tiếng "bụp" của mạch thu và đuôi tiếng loa
# (loa nằm gần micro).
SKIP_START_BYTES = int(RATE * 2 * 0.3)
HERE = os.path.dirname(os.path.abspath(__file__))
_out_lock = threading.Lock()


def emit(message):
    with _out_lock:
        sys.stdout.write(json.dumps(message, ensure_ascii=False) + "\n")
        sys.stdout.flush()


# ---------------------------------------------------------------- nguồn âm thanh
class ArecordSource:
    """Thu âm bằng arecord (có sẵn trên Raspberry Pi OS)."""

    def __init__(self, device):
        self.device = device
        self.proc = subprocess.Popen(
            ["arecord", "-q", "-D", device, "-f", "S16_LE", "-r", str(RATE), "-c", "1", "-t", "raw"],
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, bufsize=0)
        time.sleep(0.25)
        if self.proc.poll() is not None:
            err = self.proc.stderr.read().decode("utf-8", "replace").strip()
            raise OSError(err or "arecord thoát ngay")

    def read(self):
        return self.proc.stdout.read(CHUNK_BYTES)

    def close(self):
        if self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(timeout=1)
            except subprocess.TimeoutExpired:
                self.proc.kill()


class SoundDeviceSource:
    """Thu âm bằng thư viện sounddevice (dùng khi chạy thử trên laptop Windows/macOS)."""

    def __init__(self):
        import sounddevice  # noqa: import trễ vì Pi không cần
        self.queue = queue.Queue()
        self.stream = sounddevice.RawInputStream(
            samplerate=RATE, channels=1, dtype="int16", blocksize=CHUNK_BYTES // 2,
            callback=lambda data, frames, t, status: self.queue.put(bytes(data)))
        self.stream.start()
        self.device = "sounddevice:default"
        self.closed = False

    def read(self):
        while not self.closed:
            try:
                return self.queue.get(timeout=0.3)
            except queue.Empty:
                continue
        return b""

    def close(self):
        self.closed = True
        self.stream.stop()
        self.stream.close()


class FileSource:
    """Đọc file PCM thay micro, đúng nhịp thời gian thật, hết file thì phát im lặng."""

    def __init__(self, path):
        with open(path, "rb") as f:
            self.data = f.read()
        self.pos = 0
        self.device = f"file:{os.path.basename(path)}"
        self.closed = False

    def read(self):
        if self.closed:
            return b""
        time.sleep(CHUNK_BYTES / 2 / RATE)
        chunk = self.data[self.pos:self.pos + CHUNK_BYTES]
        self.pos += CHUNK_BYTES
        return chunk.ljust(CHUNK_BYTES, bytes(1))

    def close(self):
        self.closed = True


def alsa_devices():
    """Thứ tự thử: STT_DEVICE → micro USB → mọi card thu âm khác → default.

    Raspberry Pi không có micro sẵn, nên card thu âm nào `arecord -l` liệt kê cũng là micro
    cắm thêm (micro USB thường, ReSpeaker…). "default" qua PipeWire có thể không thu được,
    nên thu thẳng card bằng plughw (tự đổi về 16 kHz mono).
    """
    devices = []
    if os.environ.get("STT_DEVICE"):
        devices.append(os.environ["STT_DEVICE"])
    try:
        listing = subprocess.run(["arecord", "-l"], capture_output=True, text=True, timeout=3).stdout
        cards = re.findall(r"card \d+: (\S+) \[([^\]]*)\], device (\d+)", listing)
        usb_first = sorted(cards, key=lambda card: not re.search(r"usb|mic|respeaker|seeed", " ".join(card[:2]), re.I))
        devices += [f"plughw:CARD={card_id},DEV={dev}" for card_id, _name, dev in usb_first]
    except (OSError, subprocess.SubprocessError):
        pass
    devices.append("default")
    return list(dict.fromkeys(devices))


def open_source():
    if os.environ.get("STT_TEST_AUDIO"):
        return FileSource(os.environ["STT_TEST_AUDIO"])
    errors = []
    if shutil.which("arecord"):
        for device in alsa_devices():
            try:
                return ArecordSource(device)
            except OSError as error:
                errors.append(f"{device}: {error}")
    try:
        return SoundDeviceSource()
    except Exception as error:  # thiếu thư viện hoặc không có micro
        errors.append(f"sounddevice: {error}")
    raise OSError("; ".join(errors) or "không tìm thấy micro")


# ---------------------------------------------------------------- nghe một câu hỏi
class Listener(threading.Thread):
    def __init__(self, model, recognizer_class, grammar, session):
        super().__init__(daemon=True)
        self.model = model
        self.recognizer_class = recognizer_class
        self.grammar = grammar
        self.session = session
        self.stop_event = threading.Event()
        self.source = None

    def stop(self):
        self.stop_event.set()
        if self.source:
            self.source.close()

    def run(self):
        try:
            if self.grammar:
                phrases = list(dict.fromkeys(self.grammar + ["[unk]"]))
                rec = self.recognizer_class(self.model, RATE, json.dumps(phrases, ensure_ascii=False))
            else:
                rec = self.recognizer_class(self.model, RATE)
            rec.SetWords(True)
            self.source = open_source()
        except Exception as error:
            emit({"type": "error", "code": "mic", "session": self.session, "message": str(error)})
            return
        if self.stop_event.is_set():
            self.source.close()
            return
        emit({"type": "listening", "session": self.session, "device": self.source.device})
        last_partial = ""
        skipped = 0
        while not self.stop_event.is_set():
            data = self.source.read()
            if not data:
                break
            if skipped < SKIP_START_BYTES:
                skipped += len(data)
                continue
            if rec.AcceptWaveform(data):
                self.report(json.loads(rec.Result()))
                last_partial = ""
            else:
                partial = json.loads(rec.PartialResult()).get("partial", "")
                if partial and partial != last_partial:
                    last_partial = partial
                    emit({"type": "partial", "session": self.session, "text": partial})
        self.source.close()
        emit({"type": "stopped", "session": self.session})

    def report(self, result):
        words = [w for w in result.get("result", []) if w.get("word") != "[unk]"]
        text = " ".join(w["word"] for w in words).strip()
        if not text:
            return
        conf = sum(w.get("conf", 1.0) for w in words) / len(words)
        emit({"type": "final", "session": self.session, "text": text, "conf": round(conf, 3)})


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stdin.reconfigure(encoding="utf-8")
    except AttributeError:
        pass
    try:
        from vosk import KaldiRecognizer, Model, SetLogLevel
    except ImportError:
        emit({"type": "error", "code": "vosk_missing", "message": "Chưa cài thư viện vosk (pip install vosk)"})
        return
    SetLogLevel(-1)
    model_path = os.environ.get("STT_MODEL") or os.path.join(HERE, "model")
    if not os.path.isdir(model_path):
        emit({"type": "error", "code": "model_missing", "message": f"Không thấy mô hình Vosk ở {model_path}"})
        return
    model = Model(model_path)
    emit({"type": "ready", "model": os.path.basename(os.path.realpath(model_path))})

    listener = None
    for line in sys.stdin:
        try:
            message = json.loads(line)
        except ValueError:
            continue
        cmd = message.get("cmd")
        if listener and cmd in ("listen", "stop", "quit"):
            listener.stop()
            listener.join(timeout=2)
            listener = None
        if cmd == "listen":
            grammar = [str(p).strip().lower() for p in message.get("grammar") or [] if str(p).strip()]
            listener = Listener(model, KaldiRecognizer, grammar, message.get("session"))
            listener.start()
        elif cmd == "quit":
            break
    if listener:
        listener.stop()


if __name__ == "__main__":
    main()
