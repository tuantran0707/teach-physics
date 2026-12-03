const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { execFile, spawn } = require('node:child_process');

let mainWindow;
let serialPort;
let serialBuffer = '';
let serialConnecting = false;
let reconnectTimer;
const DEFAULT_FORCE_PORT = '/dev/ttyUSB0';
const SERIAL_BAUD_RATE = 115200;
const RECONNECT_DELAY_MS = 3000;
function configureLinuxSerial(serialPath, baudRate) {
  return new Promise((resolve, reject) => {
    execFile('stty', ['-F', serialPath, String(baudRate), 'cs8', '-cstopb', '-parenb', '-ixon', '-ixoff', 'raw', '-echo'], (error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

function sendSerialChunk(chunk) {
  serialBuffer += chunk.toString('utf8');
  const lines = serialBuffer.split(/\r?\n/);
  serialBuffer = lines.pop() || '';
  for (const line of lines) {
    const input = line.trim();
    if (!input) continue;
    try {
      const decoded = JSON.parse(input);
      const payload = typeof decoded === 'number' ? { type: 'force', value: decoded } : decoded;
      mainWindow?.webContents.send('sensor:data', payload);
    } catch {
      const forceMatch = input.match(/^value\s*:\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*N?$/i);
      if (forceMatch) {
        mainWindow?.webContents.send('sensor:data', { type: 'force', value: Number(forceMatch[1]) });
      } else {
        mainWindow?.webContents.send('sensor:warning', `Dữ liệu không hợp lệ: ${line}`);
      }
    }
  }
}

async function closeSerialPort() {
  if (!serialPort?.isOpen) return;
  serialPort.intentionalClose = true;
  await new Promise((resolve) => serialPort.close(resolve));
}

async function openLinuxSerial(serialPath, baudRate, options) {
  await configureLinuxSerial(serialPath, baudRate);
  const stream = fs.createReadStream(serialPath, { flags: 'r', autoClose: true });
  const port = {
    path: serialPath,
    intentionalClose: false,
    get isOpen() { return !stream.destroyed; },
    close(callback) {
      stream.once('close', callback);
      stream.destroy();
    }
  };
  serialPort = port;
  stream.on('data', sendSerialChunk);
  stream.on('error', (error) => {
    if (port.isOpen) mainWindow?.webContents.send('sensor:error', error.message);
  });
  stream.on('close', () => {
    if (options?.automatic && !port.intentionalClose) {
      scheduleSerialReconnect(new Error('Cổng serial đã ngắt kết nối'));
    }
  });
  await new Promise((resolve, reject) => {
    stream.once('open', resolve);
    stream.once('error', reject);
  });
}

function scheduleSerialReconnect(error) {
  clearTimeout(reconnectTimer);
  mainWindow?.webContents.send('sensor:connection', {
    connected: false,
    path: DEFAULT_FORCE_PORT,
    error: error?.message || String(error),
    retrying: true
  });
  reconnectTimer = setTimeout(() => {
    connectSerial(null, { path: DEFAULT_FORCE_PORT, baudRate: SERIAL_BAUD_RATE, automatic: true });
  }, RECONNECT_DELAY_MS);
  reconnectTimer.unref?.();
}

function createWindow() {
  const display = screen.getPrimaryDisplay();
  const isPi = process.platform === 'linux' && ['arm', 'arm64'].includes(process.arch);
  // Chế độ nhẹ: trên Pi 3 Chromium không dùng được GPU (VC4 chỉ có GLES 2.0) nên
  // mọi hiệu ứng blur/bóng đổ/animation đều do CPU vẽ. PHYSICS_LITE=1/0 để ép bật/tắt.
  const liteMode = process.env.PHYSICS_LITE ? process.env.PHYSICS_LITE === '1' : isPi;

  mainWindow = new BrowserWindow({
    width: Math.min(1024, display.workAreaSize.width),
    height: Math.min(600, display.workAreaSize.height),
    minWidth: 800,
    minHeight: 480,
    fullscreen: isPi && !process.argv.includes('--dev'),
    autoHideMenuBar: true,
    backgroundColor: '#07111f',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      additionalArguments: liteMode ? ['--physics-lite'] : [],
      // Lời hướng dẫn được đọc ngay khi mở trang, không phải chờ học sinh chạm màn hình trước.
      autoplayPolicy: 'no-user-gesture-required'
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.webContents.once('did-finish-load', () => {
    if (process.platform === 'linux') {
      connectSerial(null, { path: DEFAULT_FORCE_PORT, baudRate: SERIAL_BAUD_RATE, automatic: true });
    }
  });
  if (process.argv.includes('--dev')) mainWindow.webContents.openDevTools({ mode: 'detach' });
}

async function listSerialPorts() {
  try {
    const { SerialPort } = require('serialport');
    return await SerialPort.list();
  } catch (error) {
    return [];
  }
}

async function connectSerial(_event, options) {
  const serialPath = options?.path || DEFAULT_FORCE_PORT;
  if (serialConnecting) return { ok: false, error: 'Đang kết nối cổng serial' };
  if (serialPort?.isOpen && serialPort.path === serialPath) return { ok: true, path: serialPath };

  serialConnecting = true;
  clearTimeout(reconnectTimer);
  try {
    await closeSerialPort();
    serialBuffer = '';
    const baudRate = options?.baudRate || SERIAL_BAUD_RATE;
    if (process.platform === 'linux' && serialPath.startsWith('/dev/')) {
      await openLinuxSerial(serialPath, baudRate, options);
    } else {
      const { SerialPort } = require('serialport');
      serialPort = new SerialPort({ path: serialPath, baudRate });
      serialPort.on('data', sendSerialChunk);
      await new Promise((resolve, reject) => {
        serialPort.once('open', resolve);
        serialPort.once('error', reject);
      });
    }
    mainWindow?.webContents.send('sensor:connection', { connected: true, path: serialPath });
    return { ok: true, path: serialPath };
  } catch (error) {
    if (options?.automatic) scheduleSerialReconnect(error);
    return { ok: false, error: error.message };
  } finally {
    serialConnecting = false;
  }
}

ipcMain.handle('serial:list', listSerialPorts);
ipcMain.handle('serial:connect', connectSerial);
ipcMain.handle('serial:disconnect', async () => {
  await closeSerialPort();
  return { ok: true };
});
// ---------------------------------------------------------------- nhận giọng nói (Bài 1)
// speech/stt_server.py dùng Vosk (offline) đọc micro USB; nói chuyện bằng JSON từng dòng.
// Tiến trình chỉ được bật khi bài 1 cần tới micro lần đầu, sau đó giữ lại để khỏi nạp lại mô hình.
const SPEECH_DIR = path.join(__dirname, '..', 'speech');
const stt = { proc: null, ready: false, error: null, buffer: '' };

function sttPython() {
  if (process.env.STT_PYTHON) return process.env.STT_PYTHON;
  const venv = process.platform === 'win32'
    ? path.join(SPEECH_DIR, '.venv', 'Scripts', 'python.exe')
    : path.join(SPEECH_DIR, '.venv', 'bin', 'python');
  if (fs.existsSync(venv)) return venv;
  return process.platform === 'win32' ? 'python' : 'python3';
}

function sendStt(message) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('stt:event', message);
}

function sttStatus() {
  return { running: Boolean(stt.proc), ready: stt.ready, error: stt.error };
}

function startStt() {
  if (stt.proc) return sttStatus();
  stt.ready = false;
  stt.error = null;
  stt.buffer = '';
  let proc;
  try {
    proc = spawn(sttPython(), ['-u', path.join(SPEECH_DIR, 'stt_server.py')], {
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true
    });
  } catch (error) {
    stt.error = { code: 'spawn', message: error.message };
    return sttStatus();
  }
  stt.proc = proc;
  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data', (chunk) => {
    stt.buffer += chunk;
    const lines = stt.buffer.split('\n');
    stt.buffer = lines.pop();
    for (const line of lines) {
      let message;
      try { message = JSON.parse(line); } catch { continue; }
      if (message.type === 'ready') stt.ready = true;
      if (message.type === 'error' && !message.session) stt.error = { code: message.code, message: message.message };
      sendStt(message);
    }
  });
  proc.stderr.setEncoding('utf8');
  proc.stderr.on('data', (text) => console.warn('[stt]', text.trim()));
  proc.on('error', (error) => {
    stt.error = { code: 'spawn', message: error.message };
    sendStt({ type: 'error', code: 'spawn', message: error.message });
  });
  proc.on('exit', (code) => {
    if (stt.proc !== proc) return;
    stt.proc = null;
    stt.ready = false;
    if (!stt.error && code) stt.error = { code: 'exit', message: `stt_server thoát (mã ${code})` };
    sendStt({ type: 'exit', code });
  });
  return sttStatus();
}

function writeStt(message) {
  if (!stt.proc || !stt.proc.stdin.writable) return false;
  stt.proc.stdin.write(`${JSON.stringify(message)}\n`);
  return true;
}

function stopSttProcess() {
  if (!stt.proc) return;
  writeStt({ cmd: 'quit' });
  const proc = stt.proc;
  setTimeout(() => { if (proc.exitCode === null) proc.kill(); }, 1500).unref?.();
}

ipcMain.handle('stt:start', () => startStt());
ipcMain.handle('stt:listen', (_event, options = {}) => {
  const grammar = Array.isArray(options.grammar) ? options.grammar.filter((p) => typeof p === 'string').slice(0, 200) : [];
  return { ok: writeStt({ cmd: 'listen', session: Number(options.session) || 0, grammar }) };
});
ipcMain.handle('stt:stop', () => ({ ok: writeStt({ cmd: 'stop' }) }));
app.on('will-quit', stopSttProcess);

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  clearTimeout(reconnectTimer);
  if (process.platform !== 'darwin') app.quit();
});
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

