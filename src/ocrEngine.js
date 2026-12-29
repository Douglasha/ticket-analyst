import { execFileSync } from "node:child_process";
import crypto from "node:crypto";

const OCR_CACHE = new Map();
let _tesseractProbeCache = null;

function sha16(str) {
  return crypto.createHash("sha256").update(String(str || "")).digest("hex").slice(0, 16);
}

/**
 * Verifica se o binário nativo `tesseract` está instalado no host/container.
 */
export function probeTesseract() {
  if (_tesseractProbeCache) return _tesseractProbeCache;
  try {
    const out = execFileSync("tesseract", ["--version"], {
      encoding: "utf8",
      timeout: 2500,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const firstLine = String(out || "").split(/\r?\n/)[0]?.trim() || "tesseract";
    let langs = [];
    try {
      const langOut = execFileSync("tesseract", ["--list-langs"], {
        encoding: "utf8",
        timeout: 2500,
        stdio: ["ignore", "pipe", "pipe"],
      });
      langs = String(langOut || "")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.toLowerCase().startsWith("list of"));
    } catch {
      // ignora
    }
    _tesseractProbeCache = {
      available: true,
      engine: "tesseract",
      version: firstLine,
      langs,
      has_por: langs.includes("por"),
      has_eng: langs.includes("eng"),
    };
  } catch {
    _tesseractProbeCache = {
      available: false,
      engine: process.platform === "win32" ? "windows_media_ocr" : "none",
      version: null,
      langs: [],
      has_por: false,
      has_eng: false,
    };
  }
  return _tesseractProbeCache;
}

function runTesseractSinglePass(imgBuffer, langArg, psm = "3") {
  const args = ["stdin", "stdout", "--psm", String(psm)];
  if (langArg) args.push("-l", langArg);
  const out = execFileSync("tesseract", args, {
    input: imgBuffer,
    encoding: "utf8",
    timeout: 10000,
    maxBuffer: 4 * 1024 * 1024,
    stdio: ["pipe", "pipe", "ignore"],
  });
  return String(out || "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function runTesseractOnBuffer(imgBuffer, langArg) {
  // PSM 3 (segmentação automática) funciona melhor em prints de telas completas, tabelas e caixas de erro de ERP
  let text = runTesseractSinglePass(imgBuffer, langArg, "3");
  if (text.length < 15) {
    // Fallback para bloco único de texto (prints recortados pequenos)
    const fallback = runTesseractSinglePass(imgBuffer, langArg, "6");
    if (fallback.length > text.length) text = fallback;
  }
  return text;
}

function runWindowsMediaOcr(base64Str) {
  if (process.platform !== "win32") return "";
  try {
    const psScript = `
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$b64 = [Console]::In.ReadToEnd().Trim()
if (-not $b64) { exit 0 }
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.Streams.IRandomAccessStream,Windows.Storage.Streams,ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder,Windows.Foundation,ContentType=WindowsRuntime]
function Await($op, $type) {
  $m = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name.StartsWith('IAsyncOperation') })[0]
  $m = $m.MakeGenericMethod($type)
  $t = $m.Invoke($null, @($op))
  $t.Wait()
  return $t.Result
}
$bytes = [Convert]::FromBase64String($b64)
$mem = New-Object System.IO.MemoryStream(,$bytes)
$stream = [Windows.Storage.Streams.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($mem)
$decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
$res = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
Write-Output $res.Text
`;
    const out = execFileSync("powershell.exe", ["-NoProfile", "-Command", psScript], {
      input: base64Str,
      encoding: "utf8",
      timeout: 7000,
      stdio: ["pipe", "pipe", "ignore"],
    });
    return String(out || "").replace(/\s+/g, " ").trim();
  } catch {
    return "";
  }
}

/**
 * Executa OCR local em CPU sobre uma imagem em Base64 (com cache em memória).
 * Prioriza `tesseract` (Linux Docker / Windows com Tesseract) e faz fallback para Windows Media OCR no Windows.
 */
export function runLocalOcrOnBase64(base64Str, cacheKey = "") {
  if (!base64Str) return "";
  if ((process.env.OCR_ENABLED || "true").toLowerCase() === "false") return "";

  const cleanB64 = String(base64Str).replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "").trim();
  if (!cleanB64) return "";

  const key = cacheKey || sha16(cleanB64.slice(0, 4096));
  if (OCR_CACHE.has(key)) {
    return OCR_CACHE.get(key);
  }

  let extracted = "";
  const probe = probeTesseract();
  if (probe.available) {
    try {
      const buf = Buffer.from(cleanB64, "base64");
      const langArg =
        probe.has_por && probe.has_eng
          ? "por+eng"
          : probe.has_por
          ? "por"
          : probe.has_eng
          ? "eng"
          : "";
      extracted = runTesseractOnBuffer(buf, langArg);
    } catch {
      extracted = "";
    }
  } else if (process.platform === "win32") {
    extracted = runWindowsMediaOcr(cleanB64);
  }

  OCR_CACHE.set(key, extracted);
  if (OCR_CACHE.size > 400) {
    const firstKey = OCR_CACHE.keys().next().value;
    if (firstKey) OCR_CACHE.delete(firstKey);
  }
  return extracted;
}

/**
 * Analisa texto OCR para detectar sinais de segurança (ex.: tela de login com senha visível)
 * e higienizar/mascarar credenciais antes de enviar para logs ou prompt.
 */
export function inspectAndSanitizeOcrText(rawOcr) {
  const text = String(rawOcr || "").trim();
  if (!text) return { safeText: "", alerts: [] };

  const alerts = [];
  const isLoginScreen = /\b(esqueci\s+minha\s+senha|bem-?vindo\s+de\s+volta|acesse\s+sua\s+conta|entrar|fazer\s+login|usu[aá]rio\s+e\s+senha)\b/i.test(
    text
  );

  let safeText = text;
  if (isLoginScreen) {
    // Avalia token inteiro separado por espaços para mascarar senhas fortes em texto claro (ex.: Vminas@00256) sem jamais corromper e-mails ou URLs
    let foundExposedPassword = false;
    safeText = safeText.replace(/(^|[\s"'(\[])(\S+)(?=[\s"')\]]|$)/g, (full, prefix, token) => {
      const cleanTok = token.replace(/[.,;:!?]+$/, "");
      const trailing = token.slice(cleanTok.length);
      if (
        /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(cleanTok) ||
        /^https?:\/\//i.test(cleanTok) ||
        /\.(com|coop|org|gov|net|br)\b/i.test(cleanTok)
      ) {
        return full;
      }
      const hasSpecial = /[@#$%&*!]/.test(cleanTok);
      const hasLetter = /[A-Za-z]/.test(cleanTok);
      const hasDigit = /\d/.test(cleanTok);
      if (cleanTok.length >= 6 && hasSpecial && hasLetter && hasDigit) {
        foundExposedPassword = true;
        return `${prefix}[SENHA_OCULTADA_LGPD]${trailing}`;
      }
      return full;
    });

    if (foundExposedPassword) {
      alerts.push(
        "SEGURANÇA (LGPD): Print de tela de login com possível senha visível em texto claro — orientar o solicitante a trocar a senha imediatamente e evitar prints com o campo de senha exibido."
      );
    }
  }

  return { safeText, alerts };
}

/**
 * Executa OCR local em até 3 imagens anexadas de um chamado e anexa o resultado estruturado ao objeto `ticket`.
 */
export function enrichTicketWithOcr(ticket, maxImages = 3) {
  if (!ticket || !Array.isArray(ticket.documents)) return "";
  const imageDocs = ticket.documents.filter((d) => d.is_image && d.base64).slice(0, maxImages);
  if (imageDocs.length === 0) return ticket.ocr_text || "";

  const perDocTexts = [];
  const allAlerts = [];

  for (const doc of imageDocs) {
    const cacheKey = `${ticket.id || "t"}_${doc.id || doc.filename || ""}_${sha16(doc.base64.slice(0, 512))}`;
    const rawText = runLocalOcrOnBase64(doc.base64, cacheKey);
    if (rawText) {
      const { safeText, alerts } = inspectAndSanitizeOcrText(rawText);
      doc.ocr_text = safeText;
      perDocTexts.push(`[Print: ${doc.filename || "anexo"}] ${safeText}`);
      for (const a of alerts) {
        if (!allAlerts.includes(a)) allAlerts.push(a);
      }
    }
  }

  const combined = perDocTexts.join("\n").slice(0, 2200);
  ticket.ocr_text = combined;
  ticket.ocr_alerts = allAlerts;
  return combined;
}

/**
 * Compacta textos longos de OCR (especialmente stack traces repetitivos de ERP como @nginstack / Java / JS)
 * antes de enviar ao prompt da LLM em CPU, preservando cabeçalho, usuário, data, mensagem/código de erro
 * e a origem funcional da falha (ex.: Menu/Web Saúde/...), reduzindo em 60–75% os tokens sem perder qualidade.
 */
export function compactOcrForPrompt(rawOcr, maxChars = 680) {
  const text = String(rawOcr || "").trim();
  if (!text) return "";
  if (text.length <= maxChars) return text;

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const kept = [];
  let omittedFrames = 0;
  let internalFrameCount = 0;

  for (const line of lines) {
    // Tolerante a ruídos típicos do Tesseract OCR (ex.: "Qnginstack", "engine.modules", "engine modules", "LegacyEvent dispatcn", "Interaction-run0")
    const isInternalFrameworkFrame =
      /(?:ufs\s*:|engine[._\s-]+modules|[@q0]nginstack|web[\s._-]+framework|legacyevent|processmanager|interaction[\s._-]+run|controlchannel|environment[\s._-]+prompt|process[\s._-]+(?:run|prompt)|apply\s*\(\s*\)\s*\[\s*0|\bprocessma\b)/i.test(
        line
      ) && !/\b(Menu\/|activity_|Web\s*Sa[uú]de|Erro:|C[óo]digo\s+do\s+erro|FrameworkError|Ticket:)\b/i.test(line);

    if (isInternalFrameworkFrame) {
      internalFrameCount++;
      if (internalFrameCount <= 1) {
        kept.push(line);
      } else {
        omittedFrames++;
      }
      continue;
    }
    kept.push(line);
  }

  if (omittedFrames > 0) {
    kept.push(`[... +${omittedFrames} linhas internas de stack trace omitidas para agilizar análise]`);
  }

  let compacted = kept.join("\n");
  if (compacted.length > maxChars) {
    compacted = `${compacted.slice(0, maxChars).trim()} [...]`;
  }
  return compacted;
}

export function getOcrEngineStatus() {
  const probe = probeTesseract();
  return {
    enabled: (process.env.OCR_ENABLED || "true").toLowerCase() !== "false",
    engine: probe.engine,
    tesseract_available: probe.available,
    version: probe.version,
    languages: probe.langs,
    cached_images: OCR_CACHE.size,
  };
}
